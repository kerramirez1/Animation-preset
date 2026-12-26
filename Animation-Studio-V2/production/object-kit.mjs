import { geometryBounds } from './spatial.mjs';
import { Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';
import { rig, cream, steel, gold, ink, wood, ruby, teal, PI, sides, sin, cos } from './rig.mjs';
export { cream, steel, gold, ink, wood, ruby, teal, PI, sides, sin, cos };
export const leaf = 0x419960,
  ivory = 0xfff5df,
  clay = 0xcc5c3b,
  blue = 0x4187bc,
  oak = 0xc18652,
  dark = 0x433046;

export function group(name, source, recipes) {
  return Object.entries(recipes).map(([id, [keywords, placement, draw, phases]]) => ({
    id,
    group: name,
    source: 'production/object-' + source + '.mjs',
    keywords: keywords.split(' '),
    placement,
    draw,
    phases,
  }));
}

// Dimensions in metres. Front is +Z. Solid parts use the same batches and materials as a world.
export function tools(b) {
  const box = (...args) => b.box(...args);
  const ball = (c, x, y, z, w, h = w, d = w, k = 'plain', roll = 0) =>
    b.part('ball', c, x, y, z, w, h, d, k, 0, roll);
  const cyl = (c, x, y, z, w, h, k = 'plain', front = false) =>
    b.part('pole', c, x, y, z, w, h, w, k, 0, 0, front ? PI / 2 : 0);
  const ring = (c, x, y, z, w, h = w, d = 0.2, flat = false) =>
    b.part('ring', c, x, y, z, w, h, d, 'patina', 0, 0, flat ? PI / 2 : 0);
  const rod = (c, a, d, w, k = 'plain') => b.beam(c, a, d, w, k);
  const cone = (c, x, y, z, w, h, d = w, k = 'plain', roll = 0) =>
    b.part('cone', c, x, y, z, w, h, d, k, 0, roll);
  return { b, box, ball, cyl, ring, rod, cone };
}

export function createObject(lib, recipe, strict = false) {
  const { id, placement, draw, phases } = recipe;
  const { b, root, anchor, finish, part } = rig(lib, id, strict);
  const variants = new Map();
  const variant = (key, fn) => {
    if (!phases?.includes(key)) throw Error('Undeclared phase ' + id + '/' + key);
    if (strict && variants.has(key)) throw Error('Duplicate phase ' + id + '/' + key);
    variants.set(
      key,
      part(key, 0, 0, 0, (m) => fn(tools(m))),
    );
  };
  const joints = [];
  const joint = (name, x, y, z, fn, at) => {
    if (strict && joints.includes(name)) throw Error('Duplicate joint ' + id + '/' + name);
    joints.push(name);
    return part(name, x, y, z, (m) => fn(tools(m)), at);
  };
  draw({ ...tools(b), anchor, joint, variant });
  const automaticGrip = !root.getObjectByName('grip');
  const asset = finish();
  asset.joints = joints;
  asset.at(0);
  root.userData.physical = {
    shape: 'obb',
    friction: 0.53,
    restitution: 0.09,
    mass: placement === 'floor' ? 15 : placement === 'hand' ? 0.28 : 1.3,
  };
  if (phases) {
    if (variants.size !== phases.length) throw Error('Incomplete phases ' + id);
    asset.phase = (name = phases[0]) => {
      if (!variants.has(name)) throw RangeError('Invalid phase ' + id + '/' + name);
      for (const [key, node] of variants) node.visible = name === key;
    };
    asset.phase();
    if (variants.has('broken')) asset.showDamage = () => asset.phase('broken');
  }
  if (phases || joints.length) asset.bounds.copy(geometryBounds(root));
  const { bounds } = asset,
    center = bounds.getCenter(new Vector3());
  if (automaticGrip) asset.anchors.get('grip').position.copy(center);
  anchor('base', center.x, bounds.min.y, center.z);
  if (placement === 'wall' && !asset.anchors.has('attachment'))
    anchor('attachment', center.x, center.y, bounds.min.z);
  if (placement === 'ceiling') anchor('attachment', center.x, bounds.max.y, center.z);
  return asset;
}

// Borrow a caller-owned local texture. Release only the image plane and its own material.
export function imageSlot(asset) {
  const anchor = asset.anchors.get('image');
  if (!anchor) return asset;
  const { width, height } = anchor.userData;
  const mesh = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ toneMapped: false }));
  mesh.name = 'Custom artwork';
  mesh.visible = false;
  mesh.userData.visualOnly = true;
  anchor.add(mesh);
  asset.setArtwork = (texture) => {
    if (texture !== null && !texture?.isTexture) throw TypeError('Use a Three.js texture or null');
    if (mesh.material.map === texture) return;
    mesh.material.map = texture;
    mesh.material.needsUpdate = true;
    mesh.visible = !!texture;
  };
  const dispose = asset.dispose;
  asset.dispose = () => {
    mesh.material.map = null;
    mesh.material.dispose();
    dispose();
  };
  return asset;
}
