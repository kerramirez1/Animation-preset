import * as T from 'three';
import { random, smooth } from './land.mjs';
import { batch, freeTile } from './kit.mjs';
import { landmark } from './landmarks.mjs';
import { estate } from './estates.mjs';
import { room } from './rooms.mjs';
import { bridge, ship, cab } from './transport.mjs';
import { belowDeck } from './below-deck.mjs';
import { lanternCourt } from './lantern-court.mjs';

// Each rigid assembly is instanced in its own local coordinates. Keep a
// separate cast mount so releasing a set never frees a pooled performer.
export function makeSet(w, lib) {
  const root = new T.Group(),
    mount = new T.Group(),
    ticks = [];
  root.name = w.location;
  root.add(mount);
  function moving(name, x, y, z, draw, pose, parent = root) {
    const node = new T.Group(),
      parts = batch(lib, 0);
    node.name = name;
    node.position.set(x, y, z);
    draw(parts);
    parts.finish(node);
    parent.add(node);
    if (pose) ticks.push((t, u, c) => pose(node, t, u, c));
    return node;
  }
  function light(x, y, z, color, power, range = 8, flicker = false, parent = root) {
    const lamp = new T.PointLight(color, power, range, 2);
    lamp.position.set(x, y, z);
    parent.add(lamp);
    if (flicker)
      ticks.push(
        (t) => (lamp.intensity = power * (1 + 0.066 * Math.sin(9 * t + x) + 0.032 * Math.sin(17 * t))),
      );
    return lamp;
  }
  const b = batch(lib, 0);
  const ctx = { b, w, id: w.location, r: random(11, 24, w.seed), moving, light, root, mount };
  if (w.location === 'lanternCourt') lanternCourt(ctx);
  else if (w.belowDeck) belowDeck(ctx);
  else if (w.room) room(ctx);
  else if (w.vehicle) cab(ctx);
  else if (w.sea) ship(ctx);
  else if (w.rail) bridge(ctx);
  else if (w.districtName) landmark(ctx);
  else estate(ctx);
  b.finish(root);
  // Keep each static piece separate so openings remain navigable.
  const walls = [],
    matrix = new T.Matrix4();
  if ((!w.sea || w.belowDeck) && !w.vehicle)
    for (const mesh of root.children) {
      if (!mesh.isInstancedMesh || mesh.material.transparent) continue;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        const box = mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
        if (
          box.max.y < 0.25 ||
          box.min.y > 4.5 ||
          box.max.y - box.min.y < 0.07 ||
          box.max.x - box.min.x < 0.04 ||
          box.max.z - box.min.z < 0.04
        )
          continue;
        walls.push(box);
      }
    }
  function seek(t, u, cue) {
    const progress = Math.min(1, Math.max(0, u));
    const action = cue ?? smooth(0.18, 0.64, progress);
    for (const tick of ticks) tick(t, progress, action);
    root.updateMatrixWorld(true);
  }
  seek(0, 0);
  return {
    root,
    mount,
    walls,
    seek,
    dispose() {
      mount.clear();
      freeTile(root);
      ticks.length = 0;
    },
  };
}
