import * as T from 'three';
import { applyPose, blendPoses } from '../Camera-Presets/Camera-Kit.mjs';
import { resolveCamera } from './registry.mjs';

const clamp = T.MathUtils.clamp;
function snapshot(c) {
  return {
    eye: c.position.clone(),
    rotation: c.quaternion.clone(),
    fov: c.fov,
    focus: c.focus,
    aperture: c.userData.aperture ?? 0,
  };
}
// A normalized, hemisphere-aligned cubic spline through uniformly spaced
// control poses. All channels share a clock. Never integrate previous frames.
function spline(poses, u) {
  const v = 1 - u;
  const weights = [v ** 3, 4 - 6 * u * u + 3 * u ** 3, 4 - 6 * v * v + 3 * v ** 3, u ** 3].map(
    (x) => x / 6,
  );
  const pose = {
    eye: new T.Vector3(),
    rotation: new T.Quaternion(0, 0, 0, 0),
    focus: 0,
    aperture: 0,
    fov: 0,
  };
  poses.forEach((p, i) => {
    const w = weights[i],
      q = p.rotation,
      k = q.dot(poses[1].rotation) < 0 ? -w : w;
    pose.eye.addScaledVector(p.eye, w);
    for (const key of ['x', 'y', 'z', 'w']) pose.rotation[key] += k * q[key];
    for (const key of ['focus', 'aperture', 'fov']) pose[key] += w * p[key];
  });
  pose.rotation.normalize();
  return pose;
}
export function continuousCamera(doc, poseAt, stage) {
  const keys = doc.sequence.filter((e) => e.camera);
  if (!keys.length || keys[0].time > 0)
    keys.unshift({
      time: 0,
      camera: doc.characters.length && !doc.locations ? 'cinematicDrift' : 'worldRoute',
    });
  const shots = keys.map((event, i) => {
    const start = event.time,
      end = keys[i + 1]?.time ?? doc.duration;
    const span = Math.max(0.001, event.duration ?? end - start);
    const radius =
      event.cut || !i
        ? 0
        : Math.min((event.blend ?? 1.45) / 2, (start - keys[i - 1].time) * 0.48, (end - start) * 0.48);
    return { event, start, end, span, radius, id: resolveCamera(event.camera) };
  });
  const camera = new T.PerspectiveCamera(45, 1, 0.045, 300);
  const cuts = [0, ...shots.filter((s) => s.start > 0 && s.event.cut).map((s) => s.start), doc.duration];
  let aspect = 0;
  const cache = new Map();
  // A planned episode already samples every control pose. Reuse these
  // small snapshots on playback, including across long takes and rewinds.
  const capacity = doc.stability ? Math.ceil(doc.duration*8)+2*cuts.length : 160;
  function sample(t) {
    const i = shots.findLastIndex((s) => s.start <= t);
    const read = (shot) => {
      const elapsed = clamp(t - shot.start, 0, shot.span);
      return snapshot(poseAt({ ...shot, time: t, elapsed, u: elapsed / shot.span }, aspect));
    };
    stage(t);
    const current = shots[i],
      next = shots[i + 1];
    if (current.radius && t < current.start + current.radius)
      return blendPoses(
        read(shots[i - 1]),
        read(current),
        0.5 + (t - current.start) / (2 * current.radius),
      );
    if (next?.radius && t > next.start - next.radius)
      return blendPoses(read(current), read(next), 0.5 + (t - next.start) / (2 * next.radius));
    return read(current);
  }
  return (time, ratio) => {
    if (aspect !== ratio) {
      aspect = ratio;
      cache.clear();
    }
    const section = Math.max(
      0,
      cuts.findLastIndex((s, i) => s <= time && i < cuts.length - 1),
    );
    const start = cuts[section],
      end = cuts[section + 1],
      steps = Math.max(1, Math.ceil((end - start) * 8));
    const f = ((time - start) * steps) / Math.max(0.000001, end - start),
      index = Math.floor(f);
    const samples = [-1, 0, 1, 2].map((d) => {
      const n = clamp(index + d, 0, steps);
      const key = section + '/' + n;
      if (!cache.has(key)) {
        const t =
          n === steps && end < doc.duration
            ? Math.max(start, end - 1e-7)
            : start + ((end - start) * n) / steps;
        cache.set(key, sample(t));
        if (cache.size > capacity) cache.delete(cache.keys().next().value);
      }
      return cache.get(key);
    });
    return applyPose(camera, spline(samples, f - index), aspect);
  };
}

// Safe authored corridors can include walls or props. Move in along the
// viewing ray, allowing a margin for the near plane.
export function clearSight(camera, target, boxes) {
  const delta = camera.position.clone().sub(target),
    length = delta.length();
  const ray = new T.Ray(target, delta.normalize()),
    hit = new T.Vector3();
  let limit = length;
  for (const b of boxes) {
    if (b.containsPoint(target)) continue;
    if (ray.intersectBox(b, hit)) limit = Math.min(limit, hit.distanceTo(target) - 0.16);
  }
  if (limit >= length || limit < 0.3) return false;
  camera.position.copy(ray.at(limit, hit));
  camera.focus = Math.max(0.1, camera.focus - length + limit);
  camera.updateMatrixWorld(true);
  return true;
}
