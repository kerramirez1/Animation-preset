import { connected, connectedPath, bakeFollow } from './connected-camera.mjs';
import { flightPath, flightAnchor } from './aerial.mjs';
import { Quaternion, Vector3, PerspectiveCamera } from 'three';
import { protectShot, phoneFrame } from './story-camera.mjs';
import { captionChoices, captionObstacles } from './composition.mjs';
import { aimDetail, measureDetail } from './camera-detail.mjs';
import { curve, smooth, reelProfiles, reelProgress } from '../Camera-Presets/Camera-Kit.mjs';

function center(camera, items, ids) {
  const point = new Vector3();
  for (const id of ids) {
    const row = items.get(id);
    const local = row.physical.center.clone();
    point.add(row.root.localToWorld(local));
  }
  return point.divideScalar(ids.length).applyMatrix4(camera.matrixWorldInverse);
}

// Bake a bounded trajectory once. Speeds are in camera-local metres/s.
// A stopping-distance envelope leaves a stationary handle before a hold.
function boundedTrack(path, samples, key) {
  const start = samples[0].t,
    end = samples.at(-1).t;
  const steps = Math.max(2, Math.ceil((end - start) * 120));
  const dt = (end - start) / steps;
  const times = [start],
    values = [path(start)];
  let speed = 0,
    k = 0;
  for (let i = 1; i <= steps; i++) {
    const t = start + i * dt;
    while (k + 1 < samples.length && samples[k + 1].t <= t) k++;
    const { maxSpeed = 6, maxAcceleration = 18, anticipation = 0, axes = 'xy' } = samples[k].motion;
    const factor = (axes === 'xy' ? Math.SQRT1_2 : 1) * (key==='y' ? samples[k].verticalBudget??1 : 1);
    const accel = maxAcceleration * factor;
    const goal = path(Math.min(end, t + anticipation));
    const gap = goal - values.at(-1);
    const n = Math.max(1, Math.ceil((Math.sqrt(1 + (8 * Math.abs(gap)) / (accel * dt * dt)) - 1) / 2));
    const limit = Math.min(
      maxSpeed * factor,
      accel * (steps - i) * dt,
      Math.abs(gap) / (dt * n) + ((n - 1) * accel * dt) / 2,
    );
    const target = Math.sign(gap) * limit;
    speed += Math.max(-accel * dt, Math.min(accel * dt, target - speed));
    times.push(t);
    values.push(values.at(-1) + speed * dt);
  }
  const track = curve(times, values);
  for (const s of samples) s[key] = track(s.t);
  return track;
}
// Hysteresis on projected root centers. Integrate each change against a
// finite quintic response once, then interpolate the absolute-time path.
function follow(samples, aspect, landing) {
  const tracks = {};
  for (const [i, key] of ['x', 'y'].entries()) {
    let shift = landing[key],
      dir = 0,
      anchor;
    const values = [];
    for (const { point, tan, motion, zoneSize } of samples) {
      const { strength = 1, axes = 'xy' } = motion;
      const zone = zoneSize[i],
        inner = zone * (motion.hysteresis ?? .65);
      const scale = Math.max(0.001, -2 * point.z * tan * (i ? 1 : aspect));
      anchor ??= (point[key] - shift) / scale;
      const error = (point[key] - shift) / scale - anchor;
      if (dir && error * dir <= inner) dir = 0;
      if (!dir && Math.abs(error) > zone) dir = Math.sign(error);
      if (dir && axes.includes(key)) shift += (error - dir * inner) * scale * strength;
      values.push(shift);
    }
    const times = samples.map((s) => s.t);
    let begin = 0;
    const spans = samples.map(
      ({ motion: m }) =>
        (m.response ?? (m.mode === 'actionTracking' ? 0.3 : 0.38)) + (m.settle ?? 0.5) * 0.5,
    );
    for (let j = 0; j < values.length; j++) {
      while (begin < j && times[j] - times[begin + 1] >= spans[begin + 1]) begin++;
      let x = values[begin];
      for (let k = begin + 1; k <= j; k++)
        x += (values[k] - values[k - 1]) * smooth((times[j] - times[k]) / spans[k]);
      samples[j][key] = x;
    }
    tracks[key] = curve(
      times,
      samples.map((s) => s[key]),
    );
    if (samples.some(s=>s.bounded)) tracks[key] = boundedTrack(tracks[key],samples,key);
  }
  return tracks;
}

// Start from the actual authored opening pose or the preceding landing.
// The same pure sampler runs during the safety solve and every random seek.
function reelPath(shot, first, items) {
  const m = shot.motion;
  const pivot = items.get(shot.focus ?? shot.actor);
  const target = items.get(shot.target);
  const arc = shot.camera === 'gentleArc';
  const transfer = shot.camera === 'subjectTransfer';
  const centerOf = (row) => row.root.localToWorld(row.physical.center.clone());
  const origin = arc || transfer ? centerOf(pivot) : null;
  const delta = transfer ? centerOf(target).sub(origin) : null;
  return (t) => {
    const u = reelProgress(t - shot.time, m);
    if (!u) return first;
    if (transfer) return { ...first, eye: first.eye.clone().addScaledVector(delta, u) };
    if (arc) {
      const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (u * Math.PI) / 20);
      return {
        ...first,
        eye: first.eye.clone().sub(origin).applyQuaternion(turn).add(origin),
        rotation: turn.multiply(first.rotation),
      };
    }
    return { ...first, zoom: first.zoom * (1 + u * m.amount) };
  };
}
function pose(c) {
  return {
    eye: c.position.clone(),
    rotation: c.quaternion.clone(),
    fov: c.fov,
    zoom: c.zoom,
    focus: c.focus,
  };
}
function setPose(c, p, offset) {
  c.position.copy(p.eye);
  c.quaternion.copy(p.rotation);
  if (offset) c.position.add(offset.clone().applyQuaternion(p.rotation));
  c.fov = p.fov;
  c.zoom = p.zoom;
  c.focus = p.focus + (offset?.z ?? 0);
  c.updateProjectionMatrix();
  c.updateMatrixWorld(true);
}

// Each subject silhouette gives four linear camera-space inequalities.
// Intersect them across the take before choosing the smallest safe dolly.
function fit(samples, padding = 0, margin=0) {
  let z = 0;
  for (const { limits, depth=0 } of samples) if (limits?.subjects) z = Math.max(z, limits.minDistance-depth);
  function interval(z) {
    let l = -Infinity,
      r = Infinity,
      b = -Infinity,
      t = Infinity;
    for (const { limits, x, y, depth=0 } of samples) {
      if (!limits) continue;
      const { frame, left, right, top, bottom } = limits,
        d = z + depth - frame.max.z;
      const reserve = padding && limits.subjects ? padding : margin;
      l = Math.max(l, frame.max.x - right * d - x + reserve);
      r = Math.min(r, frame.min.x + left * d - x - reserve);
      b = Math.max(b, frame.max.y - top * d - y + reserve);
      t = Math.min(t, frame.min.y + bottom * d - y - reserve);
    }
    if (l <= r && b <= t)
      return new Vector3(Math.max(l, Math.min(r, 0)), Math.max(b, Math.min(t, 0)), z);
  }
  let result = interval(z);
  if (result) return result;
  let hi = z + 1;
  while (!interval(hi)) {
    if (hi > 10000) throw RangeError('Unsafe framing. Recompose the shot.');
    hi *= 2;
  }
  for (let i = 0; i < 24; i++) {
    const m = (z + hi) / 2;
    if (interval(m)) hi = m;
    else z = m;
  }
  return interval(hi);
}

function times(doc, start, end) {
  const points = new Set([start, end - Math.min(1e-7, (end - start) / 2)]);
  for (let i = Math.ceil(start * doc.fps); i / doc.fps < end; i++) points.add(i / doc.fps);
  for (const { time } of [...(doc.blueprint ?? []), ...doc.captions])
    if (time > start && time < end) points.add(time);
  if(doc.polish)for(const {until} of doc.blueprint??[])
    if(until>start+1e-7 && until<=end)points.add(until-1e-7);
  return [...points].sort((a, b) => a - b);
}

// Planning is a sequential pass on the same absolute-time sampler. It runs
// outside seek callbacks and retains only one aspect per production.
export function planCamera(doc, items, aspect, read, reuse=[], world) {
  const safeArea = doc.stability.safeArea ?? phoneFrame;
  const shots = doc.sequence.filter((e) => e.camera);
  const scores = new Map(),
    total = new Map();
  const projection = new PerspectiveCamera();
  projection.aspect = aspect;
  function score(take,camera, t, caption, stability, geometry) {
    if (!take.costs.has(caption)) take.costs.set(caption, new Map());
    const costs=take.costs.get(caption);
    const overlays = doc.overlays.filter((o) => t >= o.time && t < o.time + o.duration);
    for (const { y, conflicts } of captionChoices(
      { doc, items },
      { caption, camera, overlays, stability },
      geometry,
    ))
      costs.set(y, (costs.get(y) ?? 0) + conflicts.length);
  }
  // Budget matrix snapshots per section. Long productions can resample the
  // caption pass rather than retaining thousands of complete actor poses.
  const cacheGeometry = doc.duration * doc.fps * items.size < 120000;
  const takes = [];
  let section = [];
  for (const [i, shot] of shots.entries()) {
    if(reuse[i]){takes.push(reuse[i]);continue}
    const end = shots[i + 1]?.time ?? doc.duration;
    const mode = shot.motion?.mode ?? 'locked';
    const tracking = ['dampedFollow', 'actionTracking'].includes(mode);
    const samples = [];
    const locked = ['locked', 'reaction', 'twoShotHold', 'detailInsert'].includes(mode);
    const prior = takes.at(-1);
    let first =
      (locked || tracking) && (prior?.locked || prior?.tracking) && !shot.cut ? prior.first : undefined;
    const profile = reelProfiles[shot.camera];
    if (profile && !shot.cut && prior) first = prior.landing;
    let path, flight;
    const follower=bakeFollow(shot,items,read,end);
    for (const t of times(doc, shot.time, end)) {
      read(t, (camera) => {
        if (mode === 'detailInsert' && !first) aimDetail(camera, items.get(shot.focus), shot.motion);
        if(connected(shot.camera)){
          path ??= connectedPath(shot,end,items,shot.cut?undefined:prior?.landing,follower);
          setPose(camera,path(t));
          first ??= pose(camera);
        } else if(profile?.aerial) {
          if(!flight) {
            flight=flightPath(shot,items,world,aspect,shot.cut?undefined:prior?.landing,doc,end,prior?.tracking);
            path=flight.path;
            first=path(shot.time);
          }
          setPose(camera,path(t));
        } else first ??= pose(camera);
        if (profile?.seconds && !profile.aerial) {
          path ??= reelPath(shot,first,items);
          setPose(camera,path(t));
        } else if (!profile?.aerial && (locked || tracking)) setPose(camera, first);
        const limits = protectShot(doc, items, camera, t, true);
        const point = tracking && profile?.aerial
            ? flightAnchor(world,items.get(shot.focus??shot.actor),shot.motion.anchor).applyMatrix4(camera.matrixWorldInverse)
            : tracking ? center(camera, items, profile ? [shot.focus ?? shot.actor] : camera.userData.story.required) : undefined;
        const caption = doc.captions.findLast((c) => t >= c.time && t < c.time + c.duration);
        const sample = {
          t,
          limits,
          x: 0,
          y: 0,
          point,
          tan: Math.tan((camera.getEffectiveFOV() * Math.PI) / 360),
          pose: pose(camera),
        };
        if (caption && cacheGeometry) {
          for (const row of items.values()) row.actor?.faceCamera(camera);
          sample.caption = caption;
          sample.geometry = captionObstacles(items);
          if (mode === 'detailInsert')
            sample.detail = measureDetail(camera, items.get(shot.focus), shot.motion);
        }
        samples.push(sample);
      });
    }
    const tracks = {};
    const take = { shot, mode, index: i, start: shot.time, end, first, tracks, locked, tracking, costs:new Map() };
    take.flight=flight?.evidence;
    take.pathAt = path;
    take.landing = path ? path(end) : samples.at(-1).pose;
    if (tracking) {
      const { point, tan } = samples[0],
        size = Math.max(0.001, -2 * point.z * tan);
      take.center = [0.5 + point.x / (size * aspect), 0.5 - point.y / size];
      const [zx, zy] = shot.motion.deadzone ?? [0.12, 0.06];
      take.zone = [
        Math.min(zx, (safeArea.right - safeArea.left) / 2),
        Math.min(zy, (safeArea.bottom - safeArea.top) / 2),
      ];
      for (const sample of samples) {
        sample.motion = shot.motion;
        sample.bounded = !!profile;
        sample.zoneSize = take.zone;
      }
    }
    takes.push(take);
    section.push({ take, samples });
    // One safety translation for every connected path. A narration marker
    // cannot independently reset the offset or change its velocity.
    if (!shots[i + 1] || shots[i + 1].cut) {
      // Cues need not end the filter. Carry the response through adjacent
      // follow markers and retain the landing in a subsequent hold.
      let landing = new Vector3();
      for (let k = 0; k < section.length; ) {
        const segment = section[k],
          current = segment.take;
        if (current.tracking) {
          let j = k + 1;
          while (j < section.length && section[j].take.tracking &&
            !!section[j].take.flight===!!current.flight) j++;
          const points = section.slice(k, j).flatMap((s) => s.samples);
          // Decompose screen-up into ground travel for high-angle tracking.
          // A car driving away must not pull the drone upward with it.
          const back=new Vector3(0,0,1).applyQuaternion(current.first.rotation);
          const up=new Vector3(0,1,0).applyQuaternion(current.first.rotation);
          const slope=current.flight && back.y>.32 ? -up.y/back.y : 0;
          if(slope)for(const s of points)s.verticalBudget=1/Math.hypot(1,slope);
          const path = follow(points, aspect, landing);
          const y0=landing.y,z0=landing.z;
          path.z=t=>z0+(path.y(t)-y0)*slope;
          for(const s of points)s.depth=path.z(s.t);
          for (const entry of section.slice(k, j)) entry.take.tracks = path;
          const last = points.at(-1);
          landing.set(last.x, last.y, last.depth);
          k = j;
        } else {
          if (current.locked || current.pathAt) {
            const { x, y, z } = landing;
            current.tracks = { x: () => x, y: () => y, z: () => z };
            for (const sample of segment.samples) Object.assign(sample, { x, y, depth:z });
          } else landing.set(0, 0, 0);
          k++;
        }
      }
      // Reserve clearance for the small head turn when the portrait rig
      // faces its final lens, especially during lateral tracking.
      const offset = fit(
        section.flatMap((s) => s.samples),
        0.1,
        section.some(({take})=>connected(take.shot.camera)) ? .003 : 0,
      );
      for (const { take, samples } of section) {
        take.offset = offset;
        take.path = [];
        for (const [j, s] of samples.entries()) {
          const key = j % Math.ceil(samples.length / 40) === 0 || j === samples.length - 1;
          if (!s.caption && !key) continue;
          setPose(projection, s.pose, offset.clone().add(new Vector3(s.x, s.y, s.depth??0)));
          if (key) take.path.push(projection.position.clone());
          if (s.caption)
            score(
              take,
              projection,
              s.t,
              s.caption,
              { detail: s.detail, subject: take.shot.focus },
              s.geometry,
            );
        }
      }
      section = [];
    }
  }
  const captions = new Map();
  function apply(camera, t) {
    const take = takes.findLast((k) => k.start <= t);
    const { mode, first, tracks, index } = take;
    const offset = take.offset.clone();
    offset.x += tracks.x?.(t) ?? 0;
    offset.y += tracks.y?.(t) ?? 0;
    offset.z += tracks.z?.(t) ?? 0;
    const authored = pose(camera);
    const base = take.pathAt?.(t) ?? (take.locked || take.tracking ? first : authored);
    setPose(camera, base, offset);
    if(doc.polish && mode==='detailInsert')camera.userData.aperture=take.shot.aperture??.28;
    const limits = protectShot(doc, items, camera, t, true);
    const residual = fit([{ limits, x: 0, y: 0 }]);
    const caption = doc.captions.findLast((c) => t >= c.time && t < c.time + c.duration);
    const detail =
      mode === 'detailInsert'
        ? measureDetail(camera, items.get(take.shot.focus), take.shot.motion)
        : undefined;
    return {
      mode,
      index,
      subject: take.shot.camera==='subjectTransfer' && camera.userData.story.required.includes(take.shot.target)
        ? take.shot.target : take.shot.focus ?? take.shot.actor,
      authored: take.pathAt || reelProfiles[take.shot.camera] ? base : authored,
      planned: pose(camera),
      offset,
      residual,
      detail,
      correction: take.offset.clone(),
      locked: take.locked,
      captionY: captions.get(caption),
      path: take.path,
      center: take.center,
      flight: take.flight,
      deadzone: take.zone,
      safeArea,
    };
  }
  // Minimize conflicts over the full cue. Prefer a common safe slot for
  // the entire timeline, then the previous slot when a change is necessary.
  if (!cacheGeometry)
    for (const take of takes) {
      if(reuse[take.index])continue;
      if (!doc.captions.length) break;
      for (const t of times(doc, take.start, take.end)) {
        const caption = doc.captions.findLast((c) => t >= c.time && t < c.time + c.duration);
        if (!caption) continue;
        read(t, (camera) => {
          const stability = apply(camera, t);
          for (const row of items.values()) row.actor?.faceCamera(camera);
          score(take,camera, t, caption, stability);
        });
      }
    }
  for(const take of takes)for(const [c,costs] of take.costs){
    if(!scores.has(c))scores.set(c,new Map());
    for(const [y,n] of costs)for(const m of [scores.get(c),total])m.set(y,(m.get(y)??0)+n);
  }
  const ordered = [...total.keys()].sort(
    (a, b) => total.get(a) - total.get(b) || Math.abs(a - 0.16) - Math.abs(b - 0.16),
  );
  let prev = ordered[0];
  for (const [c, m] of scores) {
    prev = [prev, ...ordered].sort((a, b) => m.get(a) - m.get(b))[0];
    captions.set(c, prev);
  }
  function finish(camera, t, s) {
    s.final = pose(camera);
    s.collision = s.final.eye.clone().sub(s.planned.eye);
    if (s.collision.lengthSq() > 0) {
      const limits = protectShot(doc, items, camera, t, true);
      s.residual = fit([{ limits, x: 0, y: 0 }]);
      if (s.detail) s.detail = measureDetail(camera, items.get(s.subject), takes[s.index].shot.motion);
    }
  }
  // Shared tangents and offsets require invalidating up to both surrounding cuts.
  function excluding(times){
    const retained=takes.slice();
    for(const t of times){
      let start=takes.findLastIndex(k=>k.start<=t);
      while(start>0&&!takes[start].shot.cut)start--;
      for(let i=start;i<takes.length && (i===start||!takes[i].shot.cut);i++)retained[i]=undefined;
    }
    return retained;
  }
  return { aspect, apply, finish, excluding };
}
