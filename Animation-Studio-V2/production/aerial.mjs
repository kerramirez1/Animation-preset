import { obstruction } from './flight-check.mjs';
import { CatmullRomCurve3, Vector3, MathUtils, Raycaster, Matrix4 } from 'three';
import { aerialProfiles, lensPose, reelProgress } from '../Camera-Presets/Camera-Kit.mjs';

const rad = MathUtils.degToRad;

export function flightAnchor(world, row, key = 'subjectCenter') {
  const mount = world.set?.mount ?? world.root;
  const root = row?.root ?? mount;
  const socket = world.aerial?.anchors.get(key) ?? row?.asset?.anchors?.get(key);
  if (socket) return socket.getWorldPosition(new Vector3());
  const center = row ? row.physical.center.clone() : new Vector3();
  const half = row ? row.physical.size.clone().multiplyScalar(0.5) : new Vector3();
  switch (key) {
    case 'vehicleCenter':
    case 'subjectCenter':
    case 'buildingCenter':
    case 'aerialPivot':
    case 'destination':
    case 'revealTarget':
      return root.localToWorld(center);
    case 'roofCenter':
      return root.localToWorld(center.add(new Vector3(0, half.y, 0)));
    case 'subjectRoot':
      return root.getWorldPosition(new Vector3());
    case 'vehicleHeading':
      return root.localToWorld(center.add(new Vector3(0, 0, -Math.max(1, half.z))));
    case 'deckCenter':
      return mount.getWorldPosition(new Vector3());
    case 'roadCenter':
    case 'terrainCenter':
    case 'waterSurface': {
      const v = root.getWorldPosition(new Vector3());
      v.y = key === 'waterSurface' ? 0 : world.ground(v.x, v.z);
      return v;
    }
    case 'routeAhead': {
      if (!world.plan) break;
      const s = Math.min(world.plan.length, world.position.s + 5),
        q = world.plan.profile(s);
      return new Vector3(q.x, q.y, -s);
    }
  }
  throw RangeError('Missing measured aerial anchor ' + key);
}

function orbit(pivot, distance, elevation, yaw, fov) {
  const a = rad(elevation),
    b = rad(yaw);
  const eye = new Vector3(Math.sin(b) * Math.cos(a), Math.sin(a), Math.cos(b) * Math.cos(a))
    .multiplyScalar(distance)
    .add(pivot);
  return { ...lensPose({ eye, target: pivot, fov }), zoom: 1 };
}
function connect(from, to, u) {
  if (!u) return from;
  if (u === 1) return to;
  // Slerp turns smoothly, then remove the banking produced by changing yaw and pitch together.
  const rotation = from.rotation.clone().slerp(to.rotation, u);
  const backward = new Vector3(0, 0, 1).applyQuaternion(rotation);
  rotation.setFromRotationMatrix(new Matrix4().lookAt(backward, new Vector3(), new Vector3(0, 1, 0)));
  return {
    eye: from.eye.clone().lerp(to.eye, u),
    rotation,
    fov: MathUtils.lerp(from.fov, to.fov, u),
    zoom: MathUtils.lerp(from.zoom, to.zoom, u),
    focus: MathUtils.lerp(from.focus, to.focus, u),
  };
}

function passage(shot, world, evidence, prior) {
  const m = shot.motion,
    vertical = shot.camera !== 'droneThroughWindow';
  const key = m.opening ?? (vertical ? 'hatchOpening' : 'windowOpening');
  const openings = world.aerial?.openings;
  let o = openings?.get(key);
  const usable = (v) =>
    v &&
    !v.sealed &&
    (vertical ? ['hatch', 'section'] : ['window', 'door']).includes(v.kind) &&
    Math.min(...v.size) * Math.min(...v.node.getWorldScale(new Vector3()).toArray()) >
      2 * (evidence.clearance + 0.09);
  if (!usable(o) && o?.alternate && usable(openings.get(o.alternate))) {
    evidence.repairs.push('Blocked opening ' + key + ' replaced by ' + o.alternate);
    o = openings.get(o.alternate);
  }
  if (!usable(o)) {
    evidence.errors.push([
      'opening',
      'Missing, sealed, incompatible or narrow opening ' + key,
      'Measure a free passage, build a section or cut.',
    ]);
    const still = prior ?? orbit(new Vector3(), 10, 20, 0, 44);
    return { path: () => still, evidence };
  }
  const section = o.kind === 'section',
    hatch = o.kind === 'hatch';
  evidence.opening = o.id;
  if (section) {
    evidence.section = o.id;
    evidence.openThroughHold = !!o.openThroughHold;
  }
  const landing = (u) => {
    const reverse=shot.camera==='verticalCutawayDive'?section:shot.camera==='verticalCutawayRise'?hatch:m.reverse;
    if (reverse) u = 1 - u;
    const approach = MathUtils.clamp(o.size[0] * 2.65, 2.6, 4.4);
    const eye = new Vector3(
      0,
      section ? (u - 0.5) * o.size[1] * 0.56 : 0,
      section ? o.size[0] * 1.08 : MathUtils.lerp(approach, -1.25, u),
    );
    const aim = eye.clone().add(new Vector3(0, hatch ? 1 + u * 2.5 : section ? 0 : -0.6, -5));
    return {
      ...lensPose({ eye: o.node.localToWorld(eye), target: o.node.localToWorld(aim), fov: 44 }),
      zoom: 1,
    };
  };
  const path = (t) => {
    const u = MathUtils.clamp(reelProgress(t - shot.time, m), 0, 1);
    return prior && u < 0.25
      ? connect(prior, landing(0), MathUtils.smootherstep(u, 0, 0.25))
      : landing(prior ? MathUtils.smootherstep(u, 0.25, 1) : u);
  };
  return { path, evidence };
}

export function flightPath(shot, items, world, aspect, prior, doc, until, continuedTracking) {
  const id = shot.camera,
    p = aerialProfiles[id],
    m = shot.motion;
  const row = items.get(shot.focus ?? shot.actor);
  const evidence = {
    id,
    clearance: m.clearance ?? p.clearance,
    repairs: [],
    errors: [],
    fallback: p.fallback,
  };
  if (p.seconds && m.duration < p.seconds)
    evidence.repairs.push('Using shorter ' + m.duration + ' s profile for this beat');
  const startTime = shot.time + (m.start ?? 0);
  evidence.start = startTime;
  evidence.end = startTime + (m.duration ?? until - shot.time);
  if (id === 'droneThroughWindow' || id === 'verticalCrossSection' || id.startsWith('verticalCutaway'))
    return passage(shot, world, evidence, prior);
  if (id === 'droneLocationTransition') {
    const route = world.plan;
    if (route.stops.some((s) => s.indoor) || route.links.some((s) => s.lift || s.stairs || s.hall))
      evidence.errors.push(['flightRoute', 'Enclosed connection', 'Use a measured aperture or cut.']);
    // Spread the climb across the leg instead of concentrating it in a short connector.
    const sample = (f) => route.pose((startTime + f * m.duration) / doc.duration);
    const start = sample(0),
      end = sample(1);
    const base = world.cameraAt(startTime / doc.duration, aspect, 'droneTransition', false).position.clone();
    const points = Array.from({ length: 5 }, (_, i) => {
      const f = i / 4,
        q = sample(f);
      return new Vector3(q.x, q.y + base.y - start.y + Math.sin(Math.PI * f) * 3.5, -q.s);
    });
    points[0] = prior?.eye ?? base;
    const spline = new CatmullRomCurve3(points);
    const path = (t) => {
      const u = reelProgress(t - shot.time, m),
        eye = spline.getPointAt(MathUtils.clamp(u, 0, 1));
      const target = new Vector3(eye.x, MathUtils.lerp(start.y, end.y, u) + 1.25, eye.z - 8);
      const pose = { ...lensPose({ eye, target, fov: 56 }), zoom: 1 };
      return prior ? { ...connect(prior, pose, MathUtils.smootherstep(u, 0, 0.45)), eye } : pose;
    };
    return { path, evidence };
  }
  const focus = flightAnchor(world, row, m.anchor);
  const dest = shot.target ? flightAnchor(world, items.get(shot.target)) : focus;
  let fov = 44;
  let roomLimit;
  if (world.set && row?.asset && m.distance === undefined && id === 'birdEyeReveal') {
    const set = world.set.root;
    set.updateWorldMatrix(true, true);
    const mesh = [];
    set.traverseVisible((n) => {
      if (n.isMesh && n.material.depthWrite) mesh.push(n);
    });
    const ray = new Raycaster(focus, new Vector3(0, 1, 0), row.physical.size.y * row.desc.scale * 0.51, 12);
    const ceiling = ray.intersectObjects(mesh, false)[0];
    if (ceiling) {
      roomLimit = ceiling.distance - evidence.clearance - 0.12;
      fov = 82;
      evidence.repairs.push(
        'Measured ceiling at ' + ceiling.point.y.toFixed(2) + ' m, using interior overhead lens',
      );
    }
  }
  const yaw = m.yaw ?? p.yaw[0],
    sweep = m.orbit ?? p.yaw[1] - p.yaw[0];
  let pitch = m.elevation ?? p.pitch[1],
    startPitch = p.pitch[0];
  if (row?.actor && Math.max(startPitch, pitch) > 45) {
    evidence.repairs.push('Limited elevation to 42 degrees for the face and feet');
    startPitch = Math.min(startPitch, 42);
    pitch = Math.min(pitch, 42);
  }
  if (!p.seconds) startPitch = pitch;
  const ratio = roomLimit ? 1.04 : p.distance[0] / p.distance[1];
  let distance = m.distance ?? Math.max(p.distance[1], row?.actor ? 9.7 : 0);
  if (roomLimit) distance = Math.min(distance, roomLimit / ratio);
  if (row?.asset) {
    const box = row.asset.bounds.clone().applyMatrix4(row.root.matrixWorld);
    const size = box.getSize(new Vector3());
    const tan = Math.tan(rad(fov / 2));
    let needed = 0;
    for (const u of [0, 0.5, 1]) {
      const a = rad(MathUtils.lerp(startPitch, pitch, u)),
        b = rad(yaw + sweep * u);
      const dx = Math.abs(Math.cos(b)) * size.x + Math.abs(Math.sin(b)) * size.z;
      const dz = Math.abs(Math.sin(b)) * size.x + Math.abs(Math.cos(b)) * size.z;
      const dy = Math.cos(a) * size.y + Math.sin(a) * dz;
      const depth = Math.sin(a) * size.y + Math.cos(a) * dz;
      needed = Math.max(
        needed,
        (depth / 2 + Math.max(dx / aspect, dy) / (2 * tan * 0.74)) / MathUtils.lerp(ratio, 1, u),
      );
    }
    if (distance < needed) {
      evidence.repairs.push('Widened for projected subject bounds');
      distance = needed;
    }
  }
  const startDistance = distance * ratio;
  const target = ['droneDescentReveal', 'droneFlyover'].includes(id) ? dest : focus;
  function course(heading, lift = 0) {
    const end = orbit(target, distance, pitch + lift, heading + sweep, fov);
    return (t) => {
      const u = p.seconds ? MathUtils.clamp(reelProgress(t - shot.time, m), 0, 1) : 0;
      if (prior) {
        if (!p.seconds) {
          if (continuedTracking) return prior;
          // Ease to flight altitude on a continuous handoff from a ground camera.
          const climb = Math.min(1.35, until - shot.time);
          return connect(prior, end, MathUtils.smootherstep(t - shot.time, 0, climb));
        }
        return connect(prior, end, u);
      }
      return orbit(
        focus.clone().lerp(target, u),
        MathUtils.lerp(startDistance, distance, u),
        MathUtils.lerp(startPitch, pitch, u) + lift,
        heading + sweep * u,
        fov,
      );
    };
  }
  let path = course(yaw);
  if (world.aerial?.solids.length) {
    const blocked = (fn) => {
      let a = fn(shot.time).eye;
      for (let i = 1; i <= 24; i++) {
        const b = fn(startTime + ((m.duration ?? 0) * i) / 24).eye;
        const kind = obstruction(world, a, b, evidence.clearance + 0.09);
        if (kind) return kind;
        a = b;
      }
    };
    const first = blocked(path);
    if (first) {
      for (const [shift, lift] of [
        [14, 0],
        [-14, 0],
        [0, 6],
        [-25, 0],
        [25, 0],
      ]) {
        if (Math.max(pitch, startPitch) + lift > (row?.actor ? 45 : 89)) continue;
        const candidate = course(yaw + shift, lift);
        if (!blocked(candidate)) {
          path = candidate;
          evidence.repairs.push(
            'Cleared ' + first + ' by adjusting heading ' + shift + ' and elevation ' + lift + ' degrees',
          );
          break;
        }
      }
    }
  }
  return { path, evidence };
}
