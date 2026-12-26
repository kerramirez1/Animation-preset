import * as T from 'three';
import { course, swimmingActions, climbingActions } from './adventure.mjs';

// Preview scenery lives outside the cast so it never affects motionBounds or
// transparent exports. Reuse geometry across seeks and overlapping shots.
export function coursePreview(scene) {
  const root = new T.Group();
  root.name = 'Adventure scenery';
  scene.add(root);
  const cube = new T.BoxGeometry(),
    orb = new T.SphereGeometry(1, 14, 10);
  const mats = new Map(),
    parts = [];
  function piece(color, x, y, z, w, h, d, shape = cube, opacity = 1) {
    const key = color + '-' + opacity;
    if (!mats.has(key))
      mats.set(
        key,
        new T.MeshBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: opacity === 1 }),
      );
    const m = new T.Mesh(shape, mats.get(key));
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    root.add(m);
    return m;
  }
  const sea = new T.Group();
  root.add(sea);
  sea.add(piece(0x347fa0, 0, -7, -1.5, 92, 14, 0.05));
  sea.add(piece(0x1e547b, 0, -8.2, -1.44, 92, 12, 0.05));
  const film = piece(0x1ca7cb, 0, -7, 0.87, 92, 14, 0.025, cube, 0.31);
  film.renderOrder = 1;
  sea.add(film);
  const bubbles = Array.from({ length: 32 }, (_, i) => {
    const r = 0.018 + 0.008 * (i % 4);
    const m = piece(0xb1e9ee, 0, 0, -0.94, r, r, 0.012, orb);
    sea.add(m);
    return m;
  });
  const foam = Array.from({ length: 43 }, (_, i) => {
    const m = piece(0xb8f7fa, i * 0.55 - 11, 0, 0.91, 0.31, 0.035, 0.018, orb, 0.83);
    m.renderOrder = 2;
    sea.add(m);
    return m;
  });
  // Pool the small number of solid blocks that form the selected obstacle.
  let count = 0,
    lastId,
    lastActor;
  function block(color, ...args) {
    let m = parts[count];
    if (!m || m.material.color.getHex() !== color) {
      m?.removeFromParent();
      m = parts[count] = piece(color, ...args);
    }
    m.visible = true;
    m.position.fromArray(args);
    m.scale.fromArray(args, 3);
    count++;
  }
  function build(actor, id) {
    count = 0;
    const { rail, pitch, steps, bar, platform, handRung, ropeX } = course(actor.profile);
    const dark = 0x253947,
      wood = 0xb16a37,
      trim = 0xf1ba69;
    if (id === 'climbLadder' || id === 'climbDown') {
      const n = steps + handRung + 2;
      for (const s of [-1, 1])
        block(wood, s * rail, (n * pitch) / 2, -0.31, 0.102, n * pitch + 0.23, 0.15);
      for (let i = 0; i <= n; i++) block(trim, 0, i * pitch - 0.038, -0.27, 2 * rail, 0.076, 0.13);
    } else if (id === 'climbWall') {
      block(0x44546a, 0, 2, -0.54, 3.4, 8, 0.23);
      for (let i = 0; i <= steps + handRung + 1; i++) {
        for (const s of [-1, 1]) {
          block(
            (i + s) % 3 ? trim : 0xeb805c,
            s * (rail - 0.07),
            i * pitch - 0.047,
            -0.315,
            0.235,
            0.094,
            0.24,
          );
        }
      }
    } else if (id === 'climbRope' || id === 'slideRope') {
      block(wood, ropeX, 3, -0.026, 0.093, 8, 0.09);
      for (let i = 0; i < 40; i++) block(trim, ropeX, i * 0.18, 0.02, 0.09, 0.037, 0.015);
    } else if (id === 'climbLedge') {
      block(dark, 0, bar - 2, -0.85, 3.6, 4, 1.15);
      block(trim, 0, bar - 0.071, -0.81, 3.75, 0.142, 1.28);
    } else if (id === 'jumpOff') {
      block(dark, -1.24, platform * 0.5, 0, 3, platform, 1.36);
      block(trim, -1.23, platform - 0.056, 0, 3.08, 0.112, 1.42);
    } else if (climbingActions.includes(id)) {
      block(dark, 0, bar, -0.27, 3.3, 0.086, 0.12);
      for (const s of [-1, 1]) block(trim, s * 1.53, bar + 2, -0.27, 0.104, 4.17, 0.14);
    }
    for (let i = count; i < parts.length; i++) parts[i].visible = false;
  }
  function at(actor, id, t) {
    const swim = swimmingActions.includes(id);
    root.visible = swim || climbingActions.includes(id);
    if (!root.visible) return false;
    if (lastId !== id || lastActor !== actor) {
      build(actor, id);
      lastId = id;
      lastActor = actor;
    }
    root.position.copy(actor.root.position);
    root.quaternion.copy(actor.root.quaternion);
    root.scale.copy(actor.root.scale).multiplyScalar(actor.profile.height);
    root.scale.x *= Math.sign(actor.body.scale.x);
    sea.visible = swim;
    if (swim) {
      sea.position.y = course(actor.profile).water;
      const center = actor.body.position.x / actor.body.scale.x;
      sea.position.z = actor.body.position.z / actor.profile.height;
      for (let i = 0; i < foam.length; i++) {
        const m = foam[i];
        m.position.x = Math.floor(center / 0.55) * 0.55 + (i - 21) * 0.55;
        m.position.y = 0.036 * Math.sin(3 * t + 2.1 * m.position.x);
        m.rotation.z = 0.06 * Math.cos(3 * t + 2.1 * m.position.x);
      }
      for (let i = 0; i < bubbles.length; i++) {
        const m = bubbles[i];
        const column = i - 16 + Math.floor(center / 0.36);
        m.position.x = column * 0.36 + 0.09 * Math.sin(t + column);
        m.position.y = -0.11 - 4 * ((column * 0.27 + 32 - ((t * 0.29) % 1)) % 1);
      }
    }
    return true;
  }
  function dispose() {
    root.removeFromParent();
    cube.dispose();
    orb.dispose();
    for (const mat of mats.values()) mat.dispose();
  }
  return { root, at, dispose };
}
