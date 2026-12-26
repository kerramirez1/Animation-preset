import { ink, surface } from './kit.mjs';
import * as T from 'three';

const { sin, cos, PI } = Math;
const wood = 0x5b3527,
  oak = 0x8a492d,
  ivory = 0xffecc7,
  blue = 0x205374;
export function sailboat(b, group, lib, x, z) {
  const { part, beam, box } = b;
  const points = [],
    indices = [],
    colors = [],
    uv = [];
  const c = new T.Color();
  function point(x, y, z, u, v, color) {
    points.push(x, y, z);
    uv.push(u, v);
    c.set(color).toArray(colors, colors.length);
  }
  // Two cambered triangular panels. Use separate strips for the sailcloth
  // bands so the fabric stripes have crisp edges on both faces.
  for (const s of [-1, 1]) {
    const span = s > 0 ? 1.76 : 1.34,
      foot = s > 0 ? 0.97 : 1.17;
    for (let row = 0; row < 7; row++) {
      const color = row % 3 === 1 ? (s > 0 ? 0xc94834 : blue) : ivory;
      for (let j = 0; j <= 8; j++) {
        const t = j / 8;
        for (const offset of [0, 1]) {
          const h = (row + offset) / 7;
          point(
            x + s * (0.067 + span * t * (1 - h)),
            foot + h * (3.94 - foot) + 0.13 * t * (1 - h),
            z + sin(PI * t) * 0.35 * (1 - h),
            t,
            h,
            color,
          );
        }
        const k = points.length / 3;
        if (j) indices.push(k - 4, k - 3, k - 2, k - 2, k - 3, k - 1);
      }
    }
    beam(wood, [x, foot, z], [x + s * (span + 0.074), foot + 0.13, z], 0.055);
    beam(ink, [x, 4.04, z], [x + s * 1.91, 0.66, z], 0.02);
    for (let k = 0; k < 15; k++) {
      const a = (PI * k) / 15,
        d = (PI * (k + 1)) / 15;
      const rail = (t) => [x + 1.96 * cos(t), 0.6 + 0.15 * cos(t) ** 4, z + s * 0.674 * sin(t)];
      beam(wood, rail(a), rail(d), 0.09);
      if (k % 3 === 0)
        part('ball', ivory, x + 1.9 * cos(a), 0.42, z + s * 0.69 * sin(a), 0.139, 0.139, 0.094);
    }
  }
  const canvas = surface(group, lib, 'linen', points, indices, colors, uv);
  canvas.name = 'Sailcloth';
  canvas.castShadow = true;
  part('ball', blue, x, 0.26, z, 4.11, 1.16, 1.443, 'wood');
  part('ball', ivory, x, 0.52, z, 3.97, 0.352, 1.384);
  box(oak, x, 2.504, z, 0.089, 3.965, 0.096, 'wood');
  box(0xe55337, x - 0.423, 4.254, z, 0.883, 0.365, 0.046, 'linen');
  part('ball', 0xffcf66, x, 4.535, z, 0.17, 0.17, 0.17);
}
export function falls(b, group, lib, z, r, solids) {
  for (const s of [-1, 1]) {
    const X = s * 6.9;
    b.box(0x5e5950, X, 3.26, z, 4.1, 9.8, 4.69, 'rock');
    solids.push({ x: X, z, hx: 3.07, hz: 4.63, min: -2, max: 11, kind: 'waterfall' });
    // Cover the core with offset rock strata and ledges of moss.
    for (let layer = 0; layer < 6; layer++) {
      const y = layer * 1.19 + 1.62,
        spread = (5 - layer) * 0.355;
      for (const side of [-1, 1])
        for (let i = -1; i <= 1; i++) {
          const x = X + s * (1.44 * i + r() * 0.73 + 0.33),
            Z = z + side * (2 + spread * 0.45);
          const d = 2.24 + r() * 1.21;
          b.part('canopy', layer % 2 ? 0x817363 : 0x695f55, x, y, Z, d, 2.29, d, 'rock', r() * 6);
          if (r() > 0.48 || layer === 5) {
            b.part('canopy', 0x72a843, x, y + 0.847, Z, d * 0.93, 0.64, d * 0.89, 'leaf', r() * 6);
            b.part('tuft', 0x627f2d, x, y + 1.02, Z, 1.52, 0.829, 1.51, 'leaf');
          }
        }
    }
    for (let k = 0; k < 2; k++) {
      const x = X + s * (k * 1.8 - 0.76);
      b.part('trunk', oak, x, 9.29, z, 0.31, 2.5, 0.31, 'bark');
      for (let j = 0; j < 3; j++)
        b.part(
          'canopy',
          j === 1 ? 0x96bd4c : 0x497d3c,
          x + j * 0.57 - 1,
          10.58 + r(),
          z + r(),
          2.64,
          2.16,
          2.57,
          'leaf',
          r() * 6,
        );
    }
    const vertices = [],
      uv = [],
      colors = [],
      idx = [],
      tint = new T.Color();
    const columns = 26,
      steps = 22;
    for (let i = 0; i <= columns; i++) {
      const a = i / columns,
        fall = 2.36 + 0.12 * r() + 0.075 * sin(14 * a),
        uneven = r() * 0.064;
      for (let j = 0; j <= steps; j++) {
        const t = j / steps;
        const x = s * (6.82 - fall * Math.sin(1.49 * t) - 0.93 * t * t);
        const y = 8.48 - 8.61 * t * t + uneven;
        const Z = z + (a - 0.5) * (3.73 + 0.51 * t);
        vertices.push(x, y, Z);
        uv.push(a, 1 - t * t);
        tint.set(i % 4 === 0 ? 0xe6ffff : 0x85cddb).lerp(new T.Color(0xffffff), t ** 6);
        colors.push(tint.r, tint.g, tint.b);
        const n = vertices.length / 3 - 1;
        if (i && j) idx.push(n - steps - 2, n - 1, n - steps - 1, n - steps - 1, n - 1, n);
      }
      for (let k = 0; k < 3; k++) {
        const x = s * (3.71 - r() * 0.88),
          Z = z + (a - 0.5) * 4.39;
        b.part(
          'ball',
          k === 0 ? 0xb0e2f0 : 0xe5fcff,
          x,
          0.09 + r() * 0.27,
          Z,
          0.65,
          0.32 + r() * 0.63,
          0.59,
        );
        b.part('ball', 0xe5fffc, x, 0.59 + r() * 0.89, Z, 0.086, 0.137, 0.093, 'light');
      }
    }
    const mesh = surface(group, lib, 'cascade', vertices, idx, colors, uv);
    mesh.name = 'Cascade';
  }
}
export function lighthouseBase(w, b, x, z, r) {
  const { box, part, beam } = b;
  for (let k = 0; k < 18; k++) {
    const a = (k * PI) / 9,
      t = a + PI / 9;
    const X = x + 1.712 * cos(a),
      Z = z + 1.712 * sin(a);
    part('pole', ink, X, 10.56, Z, 0.047, 0.924, 0.047);
    for (const y of [10.57, 11.018])
      beam(ink, [X, y, Z], [x + 1.712 * cos(t), y, z + 1.712 * sin(t)], 0.052);
    const radius = 4.9 + r() * 1.41,
      px = x + radius * cos(a),
      pz = z + radius * sin(a);
    const size = 0.89 + r() * 1.45;
    part(
      'stone',
      k % 2 ? 0x866d5e : 0x63555d,
      px,
      w.height(px, pz),
      pz,
      size * 1.54,
      size,
      size,
      'rock',
      a,
      0.24,
    );
    if (k % 3)
      part(
        'tuft',
        0x7d9a42,
        x + 3.05 * cos(a),
        w.height(x + 3.05 * cos(a), z + 3.05 * sin(a)),
        z + 3.05 * sin(a),
        1.34,
        0.81,
        1.27,
        'leaf',
        a,
      );
  }
  box(ink, x, 3.513, z + 1.92, 1.04, 1.96, 0.142);
  box(wood, x, 3.48, z + 2.031, 0.891, 1.77, 0.125, 'wood');
  part('ball', 0xfdc162, x - 0.31, 3.52, z + 2.14, 0.113, 0.113, 0.116);
  for (let j = 0; j < 4; j++)
    box(0xafa398, x, 2.61 - j * 0.207, z + 2.36 + j * 0.29, 1.46, 0.242, 0.312, 'rock');
  for (let j = 1; j < 5; j++) {
    const y = 3.42 + 1.44 * j;
    const d = (3.8 - 0.28 * j) / 2;
    box(ivory, x, y - 0.345, z + d, 0.52, 0.083, 0.21);
    box(0xf8be72, x, y, z + d + 0.069, 0.19, 0.462, 0.032, 'light');
    box(ink, x, y, z + d + 0.105, 0.249, 0.058, 0.04);
  }
  for (let i = 0; i < 6; i++) {
    const X = x + 3 + i * 2.09,
      Y = 10.7 + 2.3 * sin(i * 4.85),
      Z = z - 6.75 - i * 1.57;
    for (const s of [-1, 1]) {
      const h = Y + 0.39 * sin(i + 0.46);
      beam(ink, [X, Y, Z], [X + 0.4 * s, h, Z - 0.068], 0.068);
      beam(ink, [X + 0.4 * s, h, Z - 0.068], [X + 0.92 * s, h + 0.16 * sin(i - 0.5), Z - 0.145], 0.04);
    }
  }
}
