import { Vector3, Quaternion, Matrix4, MathUtils } from 'three';
import { connectedStudies } from '../Camera-Presets/Camera-Kit.mjs';

export const connected = (id) => Object.hasOwn(connectedStudies, id);
export function validatePath(e, p, { record, check, list, scalar, key }) {
  const m = e.motion;
  const wipe = e.camera.endsWith('Wipe'),
    relative = ['objectRelativeTrack', 'macroClueReveal', 'explodedViewReveal'].includes(e.camera);
  record(
    m,
    'mode eye aim lens hold settle clearance' +
      (wipe ? ' panel edit window' : '') +
      (relative ? ' anchor' : '') +
      (e.camera === 'explodedViewReveal' ? ' joint' : ''),
    p,
  );
  m.mode ??= 'reveal';
  check(m.mode === 'reveal', p + '.mode');
  for (const field of ['eye', 'aim', 'lens']) {
    const arr = list(m[field], 8, p + '.' + field);
    check(arr.length >= 2, p + '.' + field);
    for (const v of arr) {
      if (field === 'lens') scalar(v, 25, 70, p + '.lens');
      else {
        check(list(v, 3, p).length === 3, p + '.' + field);
        for (const x of v) scalar(x, -1000, 1000, p + '.' + field);
      }
    }
  }
  check(
    m.eye.some((v) => v.some((x, i) => Math.abs(x - m.eye[0][i]) > 0.001)) ||
      e.camera === 'objectRelativeTrack',
    p + ' zero travel',
  );
  m.hold ??= 0;
  m.settle ??= 0.2;
  m.clearance ??= 0.12;
  scalar(m.hold, 0, 600, p);
  scalar(m.settle, 0.1, 3, p);
  scalar(m.clearance, 0.05, 2, p);
  if (relative) {
    key(m.anchor, p + '.anchor');
    key(e.focus, p + '.focus');
  }
  if (e.camera === 'explodedViewReveal') key(m.joint, p + '.joint');
  if (wipe) {
    key(e.focus, p + '.focus');
    key(m.panel, p + '.panel');
    check(e.focus!==m.panel,p+' separate panel and subject');
    scalar(m.edit, 0.1, 600, p + '.edit');
    scalar(m.window, 0.05, 0.75, p + '.window');
    check(m.edit - m.window > m.hold, p + '.window');
  }
}

// De Casteljau control polygons have no per-key stops or local clocks.
function bezier(points, u) {
  const work = points.map((v) => v.clone());
  for (let n = work.length - 1; n; n--) for (let i = 0; i < n; i++) work[i].lerp(work[i + 1], u);
  return work[0];
}
function byDistance(eye) {
  const steps = 512,
    lengths = [0];
  let prev = eye[0];
  for (let i = 1; i <= steps; i++) {
    const next = bezier(eye, i / steps);
    lengths.push(lengths[i - 1] + prev.distanceTo(next));
    prev = next;
  }
  return (u) => {
    if (u === 0 || u === 1 || lengths[steps] < 1e-6) return u;
    const d = u * lengths[steps];
    let lo = 0,
      hi = steps;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (lengths[mid] < d) lo = mid;
      else hi = mid;
    }
    return (lo + (d - lengths[lo]) / (lengths[hi] - lengths[lo])) / steps;
  };
}

// Bake the socket before fitting. Average symmetric world samples so a direct
// seek, reverse scrub and export agree, even when the prop spins in place.
export function bakeFollow(shot, items, read, end) {
  if (shot.camera !== 'objectRelativeTrack') return;
  const node = items.get(shot.focus)?.asset?.anchors.get(shot.motion.anchor);
  if (!node) throw RangeError('Missing camera anchor ' + shot.motion.anchor);
  const start = shot.time,
    N = Math.ceil(60 * (end - start)),
    dt = (end - start) / N;
  const raw = [];
  for (let i = 0; i <= N; i++)
    read(Math.min(end - 1e-7, start + i * dt), () => raw.push(node.getWorldPosition(new Vector3())));
  const at = (rows, i) => rows[MathUtils.clamp(i, 0, N)];
  const positions = raw.map((p, i) => {
    const q = p.clone().multiplyScalar(5);
    for (let j = 1; j <= 4; j++)
      q.addScaledVector(at(raw, i + j), 5 - j).addScaledVector(at(raw, i - j), 5 - j);
    return q.multiplyScalar(1 / 25);
  });
  const axis = new Vector3(0, 1, 0);
  const heading = positions.map((p, i) => {
    const d = at(positions, i + 6)
      .clone()
      .sub(at(positions, i - 6));
    // Bounded lateral lead fades out at a stop instead of flipping on reversal.
    return (
      0.14 * Math.tanh(d.z / 0.08) * MathUtils.smootherstep(i, 0, 8) * MathUtils.smootherstep(N - i, 0, 8)
    );
  });
  return (t) => {
    const u = MathUtils.clamp((t - start) / dt, 0, N),
      i = Math.min(N - 1, Math.floor(u)),
      f = u - i;
    const yaw = MathUtils.lerp(heading[i], heading[i + 1], f);
    return {
      position: positions[i].clone().lerp(positions[i + 1], f),
      turn: new Quaternion().setFromAxisAngle(axis, yaw),
    };
  };
}
export function connectedPath(shot, end, items, prior, follow) {
  const m = shot.motion,
    vec = (v) => new Vector3(...v);
  const eyes = m.eye.map(vec),
    aims = m.aim.map(vec),
    lens = m.lens.map((x) => new Vector3(x, 0, 0));
  const anchor = m.anchor && items.get(shot.focus)?.asset?.anchors.get(m.anchor);
  if (m.anchor && !anchor) throw RangeError('Missing camera anchor ' + m.anchor);
  if (m.joint && !items.get(shot.focus)?.asset?.joints?.includes(m.joint))
    throw RangeError('Missing mechanism joint ' + m.joint);
  const origin = () => (anchor ? anchor.getWorldPosition(new Vector3()) : new Vector3());
  const start = follow?.(shot.time).position ?? origin();
  if (prior) {
    eyes[0] = prior.eye.clone().sub(start);
    aims[0] = new Vector3(0, 0, -prior.focus).applyQuaternion(prior.rotation).add(eyes[0]);
    lens[0].x = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(prior.fov / 2)) / prior.zoom));
  }
  const parameter = byDistance(eyes);
  const up = new Vector3(0, 1, 0),
    right = new Vector3(1, 0, 0);
  // Parallel transport along the authored sightline prevents pole flips, independent of seek order.
  const basis = [];
  const direction = (u) => bezier(eyes, parameter(u)).sub(bezier(aims, u));
  for (let i = 0; i <= 128; i++) {
    const z = direction(i / 128).normalize();
    if (!i && Math.abs(z.y) < 0.999) right.crossVectors(up, z).normalize();
    if (!i && prior) right.set(1, 0, 0).applyQuaternion(prior.rotation);
    right.addScaledVector(z, -right.dot(z)).normalize();
    if (right.lengthSq() < 0.5) throw RangeError('Ambiguous camera reversal');
    basis.push(right.clone());
  }
  return (t) => {
    const u = MathUtils.smootherstep(t - shot.time, m.hold, end - shot.time - m.settle);
    const eye = bezier(eyes, parameter(u)),
      z = eye.clone().sub(bezier(aims, u)),
      focus = z.length();
    if (focus < 0.001) throw RangeError('Camera intersects target');
    z.normalize();
    const k = u * 128,
      i = Math.min(127, Math.floor(k)),
      x = basis[i].clone().lerp(basis[i + 1], k - i);
    const y = z.clone().cross(x).normalize();
    x.crossVectors(y, z);
    const rotation = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
    const rig = follow?.(t);
    if (rig) {
      eye.applyQuaternion(rig.turn);
      rotation.premultiply(rig.turn);
    }
    return { eye: eye.add(rig?.position ?? origin()), rotation, focus, fov: bezier(lens, u).x, zoom: 1 };
  };
}
