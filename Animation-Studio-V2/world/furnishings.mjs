import { ink } from './kit.mjs';

const { sin, cos, PI } = Math;
const wood = 0x75432b,
  oak = 0xc18850,
  cream = 0xffe8c3,
  gold = 0xe8ae4d,
  clay = 0xbf563f,
  jade = 0x27655b;

// Woven bands in a continuous diamond pattern. Use thin, inset strips so the
// motif remains readable at grazing angles without competing coplanar faces.
export function runner(b, x, y, z, w, d, accent) {
  const { box } = b;
  const n = Math.max(3, Math.floor(w / 0.27)),
    pitch = w / n;
  for (const s of [-1, 1]) {
    box(cream, x, y + 0.003, z + s * d * 0.39, w, 0.005, 0.014);
    box(accent, x, y + 0.004, z + s * d * 0.32, w, 0.005, 0.026);
    for (let j = 0; j < n * 3; j++)
      box(
        cream,
        x - w / 2 + ((j + 0.5) * pitch) / 3,
        y - 0.01,
        z + s * (d * 0.5 + 0.027),
        pitch * 0.175,
        0.012,
        0.079,
        'linen',
      );
  }
  for (let k = 0; k < n; k++) {
    const X = x - w / 2 + (k + 0.5) * pitch;
    box(cream, X, y + 0.004, z, pitch * 0.62, 0.009, pitch * 0.62, 'plain', PI / 4);
    box(k % 2 ? accent : clay, X, y + 0.011, z, pitch * 0.41, 0.008, pitch * 0.41, 'plain', PI / 4);
    box(gold, X, y + 0.017, z, pitch * 0.18, 0.007, pitch * 0.18, 'plain', PI / 4);
  }
}

function basket(b, x, y, z, size, shade) {
  const { part } = b;
  part('pole', shade, x, y, z, size, 0.048, size, 'sawali', 0, 0, PI / 2);
  for (const [r, tint] of [
    [0.98, wood],
    [0.74, cream],
    [0.57, clay],
    [0.4, wood],
    [0.19, cream],
  ]) {
    part('ring', tint, x, y, z - 0.031, size * r, size * r, 0.13, 'sawali');
  }
  for (let i = 0; i < 14; i++) {
    const a = (i * PI) / 7;
    part(
      'ball',
      i % 2 ? cream : wood,
      x + 0.36 * size * cos(a),
      y + 0.36 * size * sin(a),
      z - 0.043,
      0.143 * size,
      0.046 * size,
      0.014,
      'plain',
      0,
      a,
    );
  }
}

export function mug(b, x, y, z, color) {
  b.part('pole', color, x, y + 0.103, z, 0.168, 0.206, 0.168, 'plaster');
  b.part('pole', cream, x, y + 0.207, z, 0.155, 0.007, 0.155);
  b.part('pole', 0x4a2b26, x, y + 0.213, z, 0.138, 0.008, 0.138);
  b.part('ring', color, x - 0.084, y + 0.116, z, 0.154, 0.14, 0.22);
  b.shadow(x, y, z, 0.36, 0.298);
}

export function wallDecor(b, kit) {
  const { Y, studio, kubo, cabin, style } = kit;
  const { box, part } = b;
  if (kubo) {
    for (const [x, h, d, c] of [
      [3, 2.12, 0.96, gold],
      [2.19, 2.41, 0.62, oak],
      [3.81, 2.36, 0.67, clay],
      [2.32, 1.81, 0.42, cream],
      [3.71, 1.74, 0.39, oak],
    ])
      basket(b, x, Y + h, 5.64, d, c);
  } else if (studio) {
    for (const s of [-1, 0, 1]) {
      const x = 2.98 + s * 0.81;
      box(ink, x, Y + 2.17, 5.59, 0.735, 1.12, 0.087);
      box(cream, x, Y + 2.17, 5.54, 0.667, 1.05, 0.035);
      part('ball', s === 0 ? clay : gold, x, Y + 2.27 + s * 0.07, 5.512, 0.453, 0.46, 0.012);
      for (let k = 0; k < 4; k++)
        box(
          s === 0 ? ink : jade,
          x,
          Y + 1.804 + k * 0.057,
          5.5,
          0.53,
          0.036,
          0.01,
          'plain',
          0,
          s * 0.17,
        );
    }
  } else if (!cabin) {
    box(wood, 2.97, Y + 1.501, 5.546, 2.53, 0.078, 0.305, 'wood');
    for (const s of [-1, 1]) box(wood, 2.97 + 0.973 * s, Y + 1.423, 5.582, 0.079, 0.196, 0.164, 'wood');
  }
  // A different composition above the headboard in each bedroom.
  if (kubo) {
    for (const s of [-1, 0, 1])
      basket(b, 1.97 + s * 0.705, Y + 2.19, 10.22, s ? 0.52 : 0.85, s ? clay : gold);
  } else {
    const z = 10.29;
    for (const s of [-1, 1]) {
      const x = 1.97 + s * 0.5;
      box(wood, x, Y + 2.19, z, 0.9, 1.11, 0.093, 'wood');
      box(cream, x, Y + 2.19, z - 0.059, 0.82, 1.035, 0.023);
      part(
        'pole',
        s < 0 ? 0xe6b25b : 0xeabeb1,
        x,
        Y + 2.38,
        z - 0.081,
        0.467,
        0.018,
        0.467,
        'plain',
        0,
        0,
        PI / 2,
      );
      for (let k = 0; k < 7; k++) {
        const dir = k % 2 ? 1 : -1;
        part(
          'ball',
          k % 2 ? style.trim : style.cover,
          x + 0.113 * dir,
          Y + 1.914 + k * 0.081,
          z - 0.101,
          0.117,
          0.305,
          0.018,
          'plain',
          0,
          -dir * 0.935,
        );
      }
      box(wood, x, Y + 2.076, z - 0.119, 0.018, 0.657, 0.013);
    }
  }
}

export function workCorner(b, kit) {
  const { Y, solid, block } = kit;
  const { box, part } = b;
  const x = -2.95;
  solid(oak, x, 0.814, 0.59, 2.24, 0.102, 0.895);
  for (const s of [-1, 1]) {
    solid(ink, x + 0.95 * s, 0.394, 0.583, 0.075, 0.788, 0.783);
    box(ink, x + 0.36 * s, Y + 1.16, 0.423, 0.046, 0.66, 0.055);
  }
  box(ink, x, Y + 1.273, 0.424, 1.23, 0.725, 0.086);
  box(0x6bbbac, x, Y + 1.273, 0.481, 1.155, 0.645, 0.029, 'light');
  for (let k = 0; k < 6; k++)
    box(0x365874, x - 0.317, Y + 1.48 - 0.077 * k, 0.508, 0.35 - 0.025 * k, 0.03, 0.014);
  for (const s of [-1, 1])
    part(
      'cone',
      s === 1 ? 0xe69e64 : 0x4c7672,
      x + 0.27 + s * 0.085,
      Y + 1.267,
      0.518,
      0.29,
      0.38,
      0.054,
    );
  box(ink, x, Y + 0.891, 0.85, 0.825, 0.038, 0.277);
  for (let i = 0; i < 11; i++)
    box(0xb3bfca, x - 0.336 + 0.067 * i, Y + 0.912, 0.85, 0.056, 0.012, 0.223);
  mug(b, x + 0.784, Y + 0.865, 0.736, clay);
  block(x, 0.585, 1.26, 0.72, 1.17, 0.665, 'desk chair');
  part('cushion', ink, x, Y + 0.491, 1.29, 0.642, 0.134, 0.55, 'linen');
  part('cushion', ink, x, Y + 0.868, 1.578, 0.671, 0.774, 0.106, 'linen');
  part('pole', ink, x, Y + 0.238, 1.29, 0.097, 0.476, 0.097);
  for (let i = 0; i < 3; i++) box(ink, x, Y + 0.07, 1.29, 0.76, 0.068, 0.043, 'plain', (i * PI) / 3);
  b.shadow(x, Y, 1.205, 1.28, 1.33);
}
export function readingCorner(b, kit) {
  const { Y, block } = kit;
  const { box, part, beam } = b;
  const x = -3.08;
  block(x, 0.65, 0.813, 2.14, 1.3, 1.26, 'reading bench');
  box(wood, x, Y + 0.312, 0.655, 2.14, 0.625, 1.022, 'wood');
  part('cushion', jade, x, Y + 0.69, 0.739, 2.172, 0.232, 0.99, 'linen');
  part('pillow', gold, x + 0.642, Y + 1.009, 0.58, 0.697, 0.596, 0.273, 'linen', -0.15, 0.26, -0.23);
  for (let k = 0; k < 4; k++)
    box(
      [ink, clay, cream, jade][k],
      x - 0.593,
      Y + 0.853 + 0.072 * k,
      0.87,
      0.548,
      0.067,
      0.411,
      'linen',
      k * 0.136,
    );
  part('pole', ink, -1.716, Y + 0.046, 0.635, 0.503, 0.092, 0.503);
  beam(ink, [-1.716, Y, 0.635], [-1.716, Y + 1.91, 0.635], 0.044);
  part('trunk', 0xffd298, -1.716, Y + 1.902, 0.635, 0.66, 0.552, 0.66, 'light');
  for (const s of [-1, 1])
    part(
      'ring',
      wood,
      -1.716,
      Y + 1.902 + s * 0.258,
      0.635,
      s < 0 ? 0.665 : 0.498,
      s < 0 ? 0.665 : 0.498,
      0.114,
      'plain',
      0,
      0,
      PI / 2,
    );
  b.shadow(x, Y, 0.736, 3.34, 1.69);
}

export function cafeShelf(b, kit) {
  const { Y, kubo, studio, style } = kit;
  const { box, beam, part } = b;
  if (studio) {
    for (let i = 0; i < 4; i++) {
      const x = -4.414 + 0.887 * i;
      box(style.trim, x, Y + 2.48, 5.412, 0.864, 1.01, 0.54, 'plaster');
      box(gold, x, Y + 2.119, 5.123, 0.36, 0.035, 0.045);
    }
    box(0xffdc93, -3.09, Y + 1.956, 5.27, 3.489, 0.041, 0.092, 'light');
    return;
  }
  box(wood, -3.1, Y + 2.19, 5.485, 3.44, 0.09, 0.45, 'wood');
  for (let k = 0; k < 4; k++) {
    const x = -4.49 + k * 0.39,
      h = [0.36, 0.448, 0.279, 0.396][k];
    part(
      'pole',
      [cream, clay, 0x4f836b, gold][k],
      x,
      Y + 2.24 + h / 2,
      5.42,
      0.265,
      h,
      0.265,
      'plaster',
    );
    part('pole', wood, x, Y + 2.24 + h, 5.42, 0.283, 0.051, 0.283);
  }
  for (let k = 0; k < 7; k++)
    part('pole', k % 2 ? cream : style.trim, -2.52, Y + 2.255 + k * 0.037, 5.42, 0.443, 0.039, 0.443);
  mug(b, -1.817, Y + 2.238, 5.397, clay);
  beam(wood, [-3.235, Y + 1.98, 5.38], [-1.55, Y + 1.98, 5.38], 0.046);
  for (let i = 0; i < 4; i++) {
    const x = -3.067 + i * 0.41;
    beam(ink, [x, Y + 1.984, 5.38], [x, Y + 1.747, 5.38], 0.027);
    if (kubo || i < 2) part('ball', oak, x, Y + 1.68, 5.38, 0.093, 0.19, 0.045);
    else {
      part('pole', ink, x, Y + 1.696, 5.38, 0.274, 0.059, 0.274, 'plain', 0, 0, PI / 2);
      part('pole', 0x6f6963, x, Y + 1.696, 5.34, 0.214, 0.022, 0.214, 'plain', 0, 0, PI / 2);
    }
  }
}
