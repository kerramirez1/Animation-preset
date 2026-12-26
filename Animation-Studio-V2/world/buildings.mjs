import { runner, mug } from './furnishings.mjs';
import * as T from 'three';
import { ink } from './kit.mjs';

const wood = 0x714532,
  brass = 0xe5ad56,
  cream = 0xffe8b4;

// The house uses a shared plan for visible solids, collision boxes and levels.
export const HOME = { base: 1.2, rise: 3.8, steps: 20, stepDepth: 0.3, start: 8, end: 2 };
export function home(b, solids, group) {
  const { part, box, beam } = b,
    { base: Y, rise: H, steps } = HOME;
  const paint = 0xffcf8e,
    navy = 0x234557,
    teal = 0x438480;
  function footprint(x, y, z, w, h, d) {
    solids.push({ x, z, hx: w / 2, hz: d / 2, min: Y + y - h / 2, max: Y + y + h / 2 });
  }
  function solid(c, x, y, z, w, h, d, k = 'wood') {
    box(c, x, Y + y, z, w, h, d, k);
    footprint(x, y, z, w, h, d);
  }
  box(0xbc7946, 0, Y - 0.065, 6, 14, 0.2, 12, 'wood');
  for (let j = 0; j < 2; j++) {
    const base = j * H;
    const floor = Y + base + 0.035;
    // Exposed lintels and narrow trim catch the raking light from the entry.
    for (const z of [2.6, 9.1]) {
      if (b.detail < 2) {
        const lamp = new T.PointLight(0xffc077, 10.2, 6.48);
        lamp.position.set(0, floor + 2.69, z);
        group.add(lamp);
      }
      runner(b, 0, floor + 0.024, z - 1.22, 1.86, 0.48, teal);
      runner(b, 0, floor + 0.024, z + 1.22, 1.86, 0.48, teal);
      for (let n = 0; n < 4; n++)
        box(
          n % 2 ? 0xb26439 : brass,
          0,
          floor + 0.027 + n * 0.005,
          z,
          0.83 - 0.16 * n,
          0.006,
          0.83 - 0.16 * n,
          'plain',
          Math.PI * 0.25,
        );
    }
    for (const side of [-1, 1]) {
      const x = side * 1.915;
      for (const z of [0.237, 6.245]) {
        box(wood, x, floor + 2.149, z, 0.241, 0.594, 0.076, 'wood');
        box(brass, x, floor + 2.19, z + 0.099, 0.073, 0.291, 0.237);
        part('trunk', 0xffe3a2, x, floor + 2.29, z + 0.24, 0.327, 0.379, 0.327, 'lamp');
        for (const s of [-1, 1])
          part(
            'pole',
            brass,
            x,
            floor + 2.299 + s * 0.19,
            z + 0.24,
            0.343 - s * 0.057,
            0.047,
            0.343 - s * 0.057,
          );
      }
      box(wood, side * 4.215, floor + 1.01, 0.231, 5.61, 0.114, 0.17, 'wood');
      box(brass, side * 4.215, floor + 1.077, 0.224, 5.62, 0.033, 0.114);
      const X = side < 0 ? -4.23 : 2.26,
        W = side < 0 ? 5.49 : 1.482;
      box(wood, X, floor + 1.053, 6.21, W, 0.103, 0.159, 'wood');
      box(brass, X, floor + 1.119, 6.225, W, 0.034, 0.136);
      box(wood, X, floor + 0.091, 6.206, W, 0.182, 0.155, 'wood');
      for (let k = 0; k < Math.floor(W / 0.46); k++)
        box(0x315663, X - W / 2 + 0.28 + k * 0.46, floor + 0.587, 6.206, 0.056, 0.812, 0.118);
    }
    for (let k = 0; k < 3; k++) {
      const x = -2.723 - k * 1.275;
      box(wood, x, floor + 2.042, 6.17, 1.07, 1.19, 0.125, 'wood');
      box(cream, x, floor + 2.042, 6.253, 0.941, 1.057, 0.052);
      part('ball', [teal, brass, 0xbc5338][k], x, floor + 2.13, 6.29, 0.657, 0.657, 0.022);
      for (let i = 0; i < 3; i++)
        part(
          'cone',
          i % 2 ? ink : 0x53785e,
          x + (i - 1) * 0.172,
          floor + 1.916,
          6.333,
          0.33,
          0.483 + 0.106 * (i % 2),
          0.039,
        );
    }
    for (let n = 0; n < 12; n++) {
      const a = (n * Math.PI) / 6;
      box(
        ink,
        -3.59 + 0.417 * Math.sin(a),
        Y + base + 2.14 + 0.417 * Math.cos(a),
        0.412,
        0.021,
        0.063,
        0.013,
        'plain',
        0,
        -a,
      );
    }
    mug(b, -3.064, Y + base + 1.206, 3, teal);
    b.shadow(-4, floor, 3, 5.08, 2.19);
    b.shadow(-4.6, floor, 9.92, 5.12, 1.95);
    solid(wood, 5.77, base + 0.313, 8.923, 1.095, 0.589, 2.352);
    part('cushion', teal, 5.77, floor + 0.682, 8.923, 1.122, 0.207, 2.41, 'linen');
    for (const s of [-1, 1])
      part('pillow', cream, 6.12, floor + 1.11, 8.923 + s * 0.658, 0.415, 0.771, 0.812, 'linen');
    b.shadow(5.77, floor, 8.923, 2.23, 3.82);
    for (const s of [-1, 1]) {
      // A continuous collision wall with two open window bays.
      const level = Y + base;
      footprint(s * 7, base + H / 2, 6, 0.18, H, 12);
      for (const [mid, height] of [
        [0.5675, 1.135],
        [(H + 3.085) / 2, H - 3.085],
      ])
        box(teal, s * 7, level + mid, 6, 0.18, height, 12, 'wood');
      for (const [mid, d] of [
        [0.7675, 1.535],
        [6, 3.07],
        [11.2325, 1.535],
      ])
        box(teal, s * 7, level + 2.11, mid, 0.18, 1.95, d, 'wood');
      for (const h of [0.123, H - 0.128]) box(cream, s * 6.87, level + h, 6, 0.14, 0.173, 11.97, 'wood');
      solid(paint, s * 4.2, base + H / 2, 0, 5.6, H, 0.22, 'plaster');
      box(navy, s * 4.2, Y + base + 0.52, 0.13, 5.6, 1.04, 0.08, 'wood');
      solid(wood, s * 1.36, base + 1.51, 0, 0.18, 3.02, 0.38);
      const wallX = s < 0 ? -4.25 : 2.24,
        wallWidth = s < 0 ? 5.5 : 1.48;
      solid(paint, wallX, base + H / 2, 6, wallWidth, H, 0.18, 'plaster');
      box(navy, wallX, Y + base + 0.54, 6.13, wallWidth, 1.08, 0.09, 'wood');
      solid(wood, s * 1.54, base + 1.58, 6, 0.14, 3.16, 0.38);
      for (const z of [3, 9]) {
        const X = s * 6.86;
        box(wood, X, level + 3.129, z, 0.31, 0.181, 3.34, 'wood');
        for (const t of [-1, 1]) {
          box(cream, X, level + 2.11, z + t * 1.486, 0.235, 2.119, 0.139);
          for (let k = 0; k < 4; k++)
            part(
              'pole',
              k % 2 ? 0xce8242 : 0xe7af6c,
              X - 0.31 * s,
              level + 2.013,
              z + t * (1.238 + k * 0.107),
              0.136,
              2.139,
              0.142,
              'linen',
            );
        }
        if (s < 0 && b.mood !== 'night')
          part(
            'ray',
            0xffe4a7,
            X + 1.53,
            level + 1.427,
            z,
            2.36,
            4.256,
            1,
            'shaft',
            Math.PI / 2,
            0,
            -0.893,
          );
        for (const t of [-1, 1])
          box(cream, X - s * 0.21, Y + base + 2.11, z + t * 0.5, 0.14, 2.05, 0.085);
        box(cream, X - s * 0.23, Y + base + 2.13, z, 0.15, 0.11, 3.06);
        box(wood, X - s * 0.2, Y + base + 1.07, z, 0.47, 0.12, 3.25);
      }
    }
    solid(wood, 0, base + 3.4, 0, 2.8, 0.8, 0.32);
    solid(wood, 0, base + 3.49, 6, 3, 0.62, 0.35);
    solid(paint, 0, base + H / 2, 12, 14, H, 0.2);
    if (j) solid(teal, 0, base + 1.51, 0, 2.63, 3.02, 0.2);
    for (const z of [2.6, 9.1]) {
      part('pole', ink, 0, Y + base + 3.45, z, 0.06, 0.62, 0.06);
      part('cone', brass, 0, Y + base + 3.09, z, 0.86, 0.46, 0.86);
      part('ball', 0xffeb9c, 0, Y + base + 2.89, z, 0.4, 0.28, 0.4, 'lamp');
      box(0xac4541, 0, Y + base + 0.046, z, 2.03, 0.018, 3.32, 'linen');
      for (const s of [-1, 1]) box(brass, s * 0.91, Y + base + 0.061, z, 0.041, 0.016, 3.23);
    }
    solid(wood, -4, base + 0.56, 3, 3.4, 1.08, 1.28);
    box(brass, -4, Y + base + 1.14, 3, 3.53, 0.12, 1.42, 'wood');
    for (let k = 0; k < 6; k++)
      box(k % 2 ? teal : cream, -4.7, Y + base + 1.23 + k * 0.076, 3, 0.82, 0.073, 0.59);
    solid(navy, -4.6, base + 1.44, 10, 3.6, 2.88, 0.92);
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 10; k++)
        box(
          [brass, cream, teal, 0xb4543e][(k + r) % 4],
          -6.1 + k * 0.33,
          Y + base + 0.42 + r * 0.65,
          9.46,
          0.27,
          0.45 + 0.045 * (k % 3),
          0.24,
        );
    part('pole', ink, -3.59, Y + base + 2.14, 0.24, 1.1, 0.16, 1.1, 'plain', 0, 0, 1.57);
    part('pole', cream, -3.59, Y + base + 2.14, 0.33, 0.97, 0.13, 0.97, 'plain', 0, 0, 1.57);
    beam(ink, [-3.59, Y + base + 2.14, 0.41], [-3.59, Y + base + 2.52, 0.41], 0.043);
    beam(ink, [-3.59, Y + base + 2.14, 0.41], [-3.31, Y + base + 2.01, 0.41], 0.044);
  }
  // Continuous landing, with a clear stairwell through the upper slab.
  box(wood, -2, Y + H - 0.077, 6, 10, 0.224, 12, 'wood');
  box(wood, 6, Y + H - 0.077, 6, 2, 0.224, 12, 'wood');
  for (const z of [1, 10]) box(wood, 4, Y + H - 0.077, z, 2, 0.224, z === 1 ? 2 : 4, 'wood');
  box(0x864136, 0, Y + 2 * H + 0.1, 6, 14.9, 0.3, 12.93, 'slate');
  for (let k = 0; k < steps; k++) {
    const y = Y + ((k + 1) * H) / steps,
      z = 8 - (k + 0.5) * HOME.stepDepth;
    box(k % 2 ? 0x9d603c : 0xb97748, 4, y - 0.073, z, 1.98, 0.217, 0.315, 'wood');
    if (k % 3 === 0) for (const s of [-1, 1]) box(wood, 4 + s * 0.93, y + 0.41, z, 0.082, 0.86, 0.083);
  }
  for (const s of [-1, 1])
    beam(wood, [4 + s * 0.93, Y + 0.98, 8], [4 + s * 0.93, Y + H + 0.98, 2], 0.115);
  // Open wooden leaf parked beside the exit, leaving a 2.5-unit clear opening.
  solid(0x287575, 1.24, 1.5, -1.17, 0.14, 2.99, 2.31);
  for (const z of [-0.28, -2.06]) box(brass, 1.142, Y + 1.51, z, 0.075, 2.66, 0.074);
  part('ball', brass, 1.07, Y + 1.26, -1.96, 0.21, 0.21, 0.21);
}
