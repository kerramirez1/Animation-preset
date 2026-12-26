import { Quaternion, Vector3 } from 'three';
import { seaLevel } from '../world/weather.mjs';
import { inert } from './spatial.mjs';

const dt = 1 / 120;
const up = new Vector3(0, 1, 0);
const dynamic = (row) => ['dynamic', 'breakable'].includes(row.physical.kind);
const sample = (row, velocity) => ({
  point: row.root.position.clone(),
  velocity,
  rotation: row.root.quaternion.clone(),
  state: 'falling',
});

// Integrate in platform coordinates. The second difference of the same local
// point across deck transforms supplies translational and rotational inertia.
function advance(track, frame, obstacles, world, time) {
  const { row, history } = track;
  const p = row.physical;
  const last = history.at(-1);
  if (last.state === 'broken') return last;
  const point = last.point.clone(),
    velocity = last.velocity.clone(),
    rotation = last.rotation.clone();
  const inverse = new Quaternion().setFromRotationMatrix(frame).invert();
  const g = new Vector3(0, -p.gravity, 0).applyQuaternion(inverse);
  if (track.older) {
    const acceleration = point
      .clone()
      .applyMatrix4(frame)
      .add(point.clone().applyMatrix4(track.older))
      .addScaledVector(point.clone().applyMatrix4(track.previous), -2)
      .multiplyScalar(1 / (dt * dt))
      .applyQuaternion(inverse);
    if (acceleration.length() < 100) g.sub(acceleration);
  }
  track.older = track.previous;
  track.previous = frame.clone();
  const offset = track.offset;
  const half = track.half;
  const start = point.clone().add(offset);
  let state = 'falling';
  if (p.buoyancy && (world.model.marine || world.model.water)) {
    const center = start.clone().applyMatrix4(frame);
    const depth = seaLevel(center.x, center.z, time, world.model.amplitude) - center.y + half.y;
    const fraction = Math.min(1, Math.max(0, depth / (half.y * 2)));
    if (fraction > 0) {
      g.addScaledVector(up.clone().applyQuaternion(inverse), p.gravity * p.buoyancy * fraction);
      velocity.multiplyScalar(Math.exp(-3 * fraction * dt));
      state = 'floating';
    }
  }
  velocity.addScaledVector(g, dt);
  const center = start.clone();
  let impact = 0;
  // Resolve the first solid face crossed on each axis, including thin hulls.
  for (const axis of ['x', 'z', 'y']) {
    const speed = velocity[axis];
    if (!speed) continue;
    const sign = Math.sign(speed);
    let step = speed * dt;
    const face = center[axis] + sign * half[axis];
    for (const box of obstacles) {
      if (
        ['x', 'y', 'z'].some(
          (k) =>
            k !== axis &&
            (center[k] + half[k] <= box.min[k] + 1e-6 || center[k] - half[k] >= box.max[k] - 1e-6),
        )
      )
        continue;
      const distance = (sign > 0 ? box.min : box.max)[axis] - face;
      if (distance * sign >= -1e-5 && distance * sign <= step * sign) step = distance;
    }
    if (axis === 'y' && speed < 0) {
      const floor = world.ground(center.x, center.z, face);
      if (floor >= face + step) step = floor - face;
    }
    center[axis] += step;
    if (step === speed * dt) continue;
    impact = Math.max(impact, Math.abs(speed));
    velocity[axis] = Math.abs(speed) > 0.25 ? -speed * p.restitution : 0;
    if (axis === 'y' && speed < 0 && velocity.y < 0.12) {
      velocity.y = 0;
      const v = velocity.length();
      if (v) velocity.setLength(Math.max(0, v - p.friction * Math.abs(g.y) * dt));
      state = velocity.lengthSq() < 1e-8 ? 'resting' : 'sliding';
      if (p.shape === 'sphere' && state === 'sliding') {
        const axis = up.clone().cross(velocity).normalize();
        rotation.premultiply(new Quaternion().setFromAxisAngle(axis, (velocity.length() * dt) / half.y));
      }
    }
  }
  if (p.kind === 'breakable' && impact >= (p.breakSpeed ?? 4)) state = 'broken';
  point.copy(center).sub(offset);
  return { point, velocity, rotation, state, impulse: impact * p.mass };
}

export function dynamics(doc, items, world, mount, people) {
  const tracks = [];
  for (const row of items.values()) {
    if (dynamic(row)) tracks.push({ row, time: 0 });
    for (const release of row.releases ?? []) tracks.push({ row, time: release.time, release });
  }
  tracks.sort((a, b) => a.time - b.time);
  const fixed = [...items.values()].filter((r) => !r.actor && !dynamic(r) && !inert(r.physical.kind));
  function prepare(t, stage, seek) {
    for (const track of tracks) {
      const { row, time } = track;
      if (time > t) continue;
      if (!track.history) {
        if (track.release && time > 0) seek(Math.max(0, time - 1e-6));
        else stage(time);
        const velocity = new Vector3(...(row.physical.velocity ?? [0, 0, 0]));
        if (track.release?.throwing && !row.physical.velocity)
          velocity.set(0, 3.4, 3.9).applyQuaternion(items.get(track.release.actor).root.quaternion);
        track.history = [sample(row, velocity)];
        row.root.updateMatrix();
        const box = row.physical.local.clone().applyMatrix4(row.root.matrix);
        track.offset = box.getCenter(new Vector3()).sub(row.root.position);
        track.half = box.getSize(new Vector3()).multiplyScalar(0.5);
      }
      const n = Math.ceil((t - time) / dt);
      while (track.history.length <= n) {
        const now = Math.min(doc.duration, time + track.history.length * dt);
        world.set?.seek?.(now, now / doc.duration);
        mount.updateWorldMatrix(true, false);
        const boxes = [...(world.set?.walls ?? [])];
        for (const support of fixed) {
          if (
            support === row ||
            !(support.physical.mask & row.physical.layer) ||
            !(support.physical.layer & row.physical.mask) ||
            people.some((p) => p.carryAt?.(now)?.object === support)
          )
            continue;
          support.update(now);
          boxes.push(support.physical.local.clone().applyMatrix4(support.root.matrix));
        }
        track.history.push(advance(track, mount.matrixWorld, boxes, world, now));
      }
    }
  }
  function apply(t) {
    for (const { row, time, history } of tracks) {
      if (t < time || !history || people.some((p) => p.carryAt?.(t)?.object === row)) continue;
      const x = (t - time) / dt;
      const i = Math.floor(x);
      if (!history[i]) continue;
      const a = history[i],
        b = history[i + 1] ?? a;
      row.root.position.copy(a.point).lerp(b.point, x - i);
      row.root.quaternion.copy(a.rotation).slerp(b.rotation, x - i);
      row.dynamicState = a.state;
      row.impulse = a.impulse ?? 0;
      row.broken = a.state === 'broken';
      row.root.visible = !row.broken || !!row.asset?.showDamage;
      if (row.broken) row.asset?.showDamage?.();
      row.support = null;
      row.root.updateWorldMatrix(true, true);
    }
  }
  return { prepare, apply };
}
