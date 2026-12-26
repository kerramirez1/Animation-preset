import * as T from 'three';
import { batch, freeTile } from '../world/kit.mjs';

export const sides = [-1, 1],
  ink = 0x263046,
  steel = 0x98b1bf,
  gold = 0xe7ac49,
  cream = 0xffeac0,
  wood = 0x955d36,
  ruby = 0xb43239,
  teal = 0x167987;
export const { sin, cos, PI } = Math;
export const clamp = (x) => Math.max(0, Math.min(1, x));
export const smooth = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
export function rig(lib, id, strict = false) {
  const root = new T.Group(),
    anchors = new Map(),
    ticks = [],
    b = batch(lib, 0, strict);
  root.name = id;
  function part(name, x, y, z, draw, update, parent = root) {
    const g = new T.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    if (draw) {
      const m = batch(lib, 0, strict);
      draw(m);
      m.finish(g);
    }
    if (update) ticks.push((t, u, v) => update(g, t, u, v));
    return g;
  }
  function anchor(name, x, y, z, parent = root) {
    if(strict && (anchors.has(name) || ![x,y,z].every(Number.isFinite)))
      throw RangeError('Invalid anchor ' + id + '.' + name);
    const g = part(name, x, y, z, null, null, parent);
    anchors.set(name, g);
    return g;
  }
  function finish() {
    b.finish(root);
    root.updateMatrixWorld(true);
    const bounds = new T.Box3().setFromObject(root);
    if (!anchors.has('grip')) {
      const center = bounds.getCenter(new T.Vector3());
      anchor('grip', ...center.toArray());
    }
    return {
      root,
      anchors,
      bounds,
      at(t, u = 0, v = 0) {
        for (const f of ticks) f(t, u, v);
      },
      dispose() {
        freeTile(root);
        ticks.length = 0;
        anchors.clear();
      },
    };
  }
  return { b, part, root, anchor, finish };
}
export function wheel(m, d, width = 0.2) {
  m.part('ring', 0x222433, 0, 0, 0, d, d, width * 6.5, 'matte', PI / 2);
  m.part('pole', steel, 0, 0, 0, d * 0.73, width * 0.94, d * 0.73, 'patina', 0, PI / 2);
  for (const s of sides) {
    for (let j = 0; j < 5; j++)
      m.box(ink, width * 0.49 * s, 0, 0, 0.02, d * 0.58, 0.036, 'wornSteel', 0, 0, (j * PI) / 5);
    m.part('pole', gold, s * 0.51 * width, 0, 0, d * 0.18, 0.042, d * 0.18, 'patina', 0, PI / 2);
  }
}
