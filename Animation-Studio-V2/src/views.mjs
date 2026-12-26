export const directions = Object.freeze([
  'front',
  'frontRight',
  'right',
  'backRight',
  'back',
  'backLeft',
  'left',
  'frontLeft',
]);
export const views = Object.freeze(['bodyFront', 'bodySide']);

export function viewPose(o, a, body) {
  // Direction still drives the gait and the mirrored limbs. A glance toward
  // the horizon conveys depth while both eyes stay on the same drawing.
  let glance = o.view === 'bodySide' ? 1 : o.yaw;
  if (o.direction != null) {
    let d = typeof o.direction === 'string' ? directions.indexOf(o.direction) : o.direction;
    if (!Number.isFinite(d) || d < 0 || d > 8) throw new RangeError('Invalid direction');
    o.facing = d > 4 ? -1 : 1;
    if (d > 4) d = 8 - d;
    o.turn = Math.sin((d * Math.PI) / 4);
    o.view = d > 1.45 && d < 2.55 ? 'bodySide' : 'bodyFront';
    glance = o.turn;
    o.look = Math.min(1, o.look + .85 * Math.max(0, (d - 2) / 2));
  }
  if (!o.manualGaze) o.gaze = glance + (1 - Math.abs(glance)) * o.gaze;
  const side = o.view === 'bodySide';
  const flip = o.facing === -1 ? -1 : 1;
  body.scale.set(a.height * flip, a.height, a.height);
  body.rotation.z = o.recline * flip;
  body.position.fromArray(o.offset).multiplyScalar(a.height);
  body.position.x *= flip;
  if (side) {
    o.lean *= 0.7;
    o.gripL ??= [-0.164, a.legs + 0.023, 0.275];
    o.gripR ??= [0.19, a.legs + 0.05, -0.15];
    o.footL ??= [-0.156, 0, 0.055];
    o.footR ??= [0.145, 0, -0.054];
  }
}
