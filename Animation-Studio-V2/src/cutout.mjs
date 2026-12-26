import { ExtrudeGeometry, MeshBasicMaterial, ShapeGeometry } from 'three';
import { dye, geometry, group, mesh, outlineRadius, pathShape } from './ink.mjs';

const defaults = Object.freeze({
  version: 1,
  enabled: true,
  ink: '#271824',
  headDepth: 0.1,
  bodyDepth: 0.065,
  maxHeadYaw: 15,
  maxHeadPitch: 12,
  maxBodyYaw: 25,
});

export function cutoutSettings(value, style) {
  if (
    !value ||
    typeof value !== 'object' ||
    ![null, Object.prototype].includes(Object.getPrototypeOf(value)) ||
    value.version !== defaults.version ||
    style !== 'hybrid'
  )
    throw RangeError('Invalid polish.cutout version or style');
  for (const key of Object.keys(value))
    if (!Object.hasOwn(defaults, key)) throw RangeError('Unknown cutout.' + key);
  const config = { ...defaults, ...value };
  if (!('bodyDepth' in value))
    config.bodyDepth = (defaults.bodyDepth * config.headDepth) / defaults.headDepth;
  if (typeof config.enabled !== 'boolean') throw RangeError('Invalid cutout.enabled');
  if (
    typeof config.ink !== 'string' ||
    !/^#[0-9a-f]{6}$/i.test(config.ink) ||
    config.ink
      .slice(1)
      .match(/../g)
      .some((channel) => parseInt(channel, 16) > 64)
  )
    throw RangeError('Invalid cutout.ink');
  for (const [key, lo, hi] of [
    ['headDepth', 0.08, 0.12],
    ['bodyDepth', 0.01, 0.75 * config.headDepth],
    ['maxHeadYaw', 1, defaults.maxHeadYaw],
    ['maxHeadPitch', 1, defaults.maxHeadPitch],
    ['maxBodyYaw', 1, defaults.maxBodyYaw],
  ]) {
    const n = config[key];
    if (!Number.isFinite(n) || n < lo || n > hi) throw RangeError('Invalid cutout.' + key);
  }
  return config.enabled ? Object.freeze(config) : undefined;
}

const inks = new Map();
function ink(color) {
  if (!inks.has(color)) {
    const m = new MeshBasicMaterial({ color, toneMapped: false });
    m.name = 'Cutout ink';
    m.addEventListener('dispose', () => inks.delete(color));
    inks.set(color, m);
  }
  return inks.get(color);
}

// Both caps use the very same Beziers. A single front lip replaces the
// tube, with solid walls down to the rear cap. Depth lives on the instance.
export function cutoutPaper(plate, contour, milk, config) {
  const key = JSON.stringify(contour);
  const shape = pathShape(...contour[0], contour.slice(1));
  const piece = group(plate);
  const face = mesh(
    piece,
    geometry('paper' + key, () => new ShapeGeometry(shape, 18)),
    dye(milk),
  );
  face.position.z = 0.0105;
  face.scale.set(0.974, 0.97, 1);
  const geo = geometry('cutout' + key, () => {
    const shell = new ExtrudeGeometry(shape, {
      depth: 1,
      bevelEnabled: false,
      curveSegments: 18,
    }).translate(0, 0, -1);
    // A shallow flare retains the far cap in perspective without adding a
    // second outline. Move the wall endpoints and cap together.
    const p = shell.attributes.position;
    for (let i = 0; i < p.count; i++)
      if (p.getZ(i) < 0) p.setXY(i, 1.017 * p.getX(i), 1.017 * p.getY(i));
    shell.computeVertexNormals();
    return shell;
  });
  const back = mesh(piece, geo, ink(config.ink));
  back.userData.visualOnly = back.userData.cutoutInk = true;
  back.name = 'Cutout ink';
  back.scale.set(1 + outlineRadius / 0.489, 1 + outlineRadius / 0.414, config.headDepth);
  back.position.z = face.position.z - 0.004;
  back.updateMatrix();
  back.matrixAutoUpdate = false;
  return piece;
}
