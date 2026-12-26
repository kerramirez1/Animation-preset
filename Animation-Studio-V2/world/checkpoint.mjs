import { TRACK_GAP, random } from './land.mjs';

const { PI, cos, sin } = Math;
const white = 0xfffdf7,
  blue = 0x184bd9,
  glass = 0x314975,
  tire = 0x1a1c26,
  orange = 0xf69809;
const red = 0xe61b25,
  steel = 0x9e9392,
  frame = 0x303444;
const sides = [-1, 1];

// Author both vehicles in local coordinates, facing -Z. Bake the pose into
// ordinary instance batches so there is no scene node or draw call per bolt.
export function vehicle(b, ox, oy, oz, yaw = 0) {
  const c = cos(yaw),
    s = sin(yaw);
  function part(shape, color, x, y, z, w, h, d, paint = 'plain', turn = 0, roll = 0, tilt = 0) {
    b.part(
      shape,
      color,
      ox + x * c + z * s,
      oy + y,
      oz + z * c - x * s,
      w,
      h,
      d,
      paint,
      turn + yaw,
      roll,
      tilt,
    );
  }
  const box = (...args) => part('box', ...args);
  function wheel(x, z, d, width, hub, side) {
    const y = d * 0.5;
    const axle = (color, offset, span, len) =>
      part('drum', color, x + side * offset, y, z, span, len, span, 'plain', 0, PI / 2);
    axle(tire, 0, d, width);
    axle(0x090e1a, width * 0.5, d * 0.72, 0.018);
    axle(hub, width * 0.52, d * 0.56, 0.05);
    axle(0x393644, width * 0.56, d * 0.33, 0.051);
    axle(hub, width * 0.61, d * 0.219, 0.055);
    if (b.detail !== 0) return;
    // A recessed sidewall and a narrow rim lip leave the axle face readable.
    for (const span of [0.605, 0.841])
      part(
        'ring',
        span < 0.7 ? hub : 0x303344,
        x + side * (width * 0.5 + 0.008),
        y,
        z,
        d * span,
        d * span,
        0.077,
        'plain',
        PI / 2,
      );
    for (let k = 0; k < 8; k++) {
      const a = (k * PI) / 4;
      part(
        'drum',
        0x202230,
        x + side * (width * 0.52 + 0.027),
        y + d * 0.186 * cos(a),
        z + d * 0.186 * sin(a),
        0.049 * d,
        0.012,
        0.049 * d,
        'matte',
        0,
        PI / 2,
      );
    }
    for (let k = 0; k < 24; k++) {
      const a = (k * PI) / 12;
      if (d > 1)
        box(
          0x242530,
          x,
          y + 0.498 * d * cos(a),
          z + 0.498 * d * sin(a),
          width * 1.02,
          0.037,
          0.095,
          'plain',
          0,
          0,
          a,
        );
      if (k % 4 === 0)
        part(
          'pole',
          0xdcd3b3,
          x + side * (width * 0.56 + 0.014),
          y + 0.2 * d * cos(a),
          z + 0.2 * d * sin(a),
          0.043,
          0.04,
          0.043,
          'plain',
          0,
          PI / 2,
        );
    }
  }
  return { part, box, wheel };
}

export function truck(b, x, y, z, seed, includeWheels = true) {
  const { part, box, wheel } = vehicle(b, x, y, z);
  const paint = 'wornSteel';
  if (includeWheels) b.shadow(x, y, z, 4.15, 10.81);
  box(tire, 0, 0.86, 0, 1.78, 0.49, 8.12);
  box(0x403e45, 0, 1.16, 1.29, 2.32, 0.24, 5.65);
  box(orange, 0, 1.39, -2.07, 2.35, 0.94, 1.55, paint);
  box(0xffb317, 0, 1.53, -3.33, 1.72, 0.86, 1.38, paint);
  part('cushion', 0xffb72b, 0, 1.91, -3.37, 1.78, 0.24, 1.43, paint);
  box(frame, 0, 1.46, -4.044, 1.26, 0.75, 0.047);
  for (let k = -4; k <= 4; k++) box(steel, k * 0.126, 1.46, -4.08, 0.039, 0.73, 0.05);
  box(steel, 0, 0.87, -4.05, 2.47, 0.25, 0.27, paint);
  box(0xe6a233, 0, 0.852, -4.197, 0.573, 0.168, 0.033);
  box(0x424957, 0, 1.971, -4.047, 0.796, 0.044, 0.064);
  box(0xddaa44, 0, 1.453, -4.119, 0.217, 0.143, 0.048);
  box(0x171f34, 0, 2.42, -2.07, 2.21, 1.19, 1.4);
  box(0x345472, 0, 2.43, -2.07, 2.28, 1.07, 1.44, 'windscreen');
  box(0x282936, 0, 1.939, -2.81, 2.15, 0.051, 0.037);
  box(orange, 0, 2.43, -2.83, 0.065, 1.22, 0.067);
  for (let n = -2; n <= 2; n++) box(0xffc951, n * 0.47, 3.124, -2.937, 0.083, 0.059, 0.104, 'light');
  box(orange, 0, 3.04, -2.08, 2.51, 0.17, 1.75, paint);
  part('cushion', 0xffc23b, 0, 3.12, -2.08, 2.4, 0.15, 1.67);
  for (const side of sides) {
    if (includeWheels)
      for (const pos of [-3.24, 1.63, 3.11]) wheel(side * 1.04, pos, 1.24, 0.43, 0xd77b10, side);
    for (const pos of [-2.78, -1.38]) box(orange, side * 1.14, 2.42, pos, 0.12, 1.27, 0.146, paint);
    box(orange, side * 1.085, 1.396, -3.34, 0.53, 0.16, 1.59, paint);
    if (!b.detail) {
      // Door reveals, window seals and the two mirror supports are fixed to the sprung cab.
      const doorX = side * 1.184;
      for (const end of sides) {
        box(0x693f21, doorX, 1.389, -2.052 + end * 0.626, 0.022, 0.827, 0.023);
        box(tire, side * 1.155, 2.43, -2.069 + end * 0.603, 0.045, 1.058, 0.052);
        box(0x664422, doorX, 1.395 + end * 0.406, -2.052, 0.023, 0.022, 1.251);
        box(tire, side * 1.154, 2.43 + end * 0.504, -2.069, 0.046, 0.054, 1.216);
        box(0x675c49, side * 1.293, 2.45 + end * 0.176, -2.58, 0.281, 0.028, 0.042);
        for (const h of [1.14, 1.675])
          part(
            'drum',
            0xe9c074,
            side * 1.201,
            h,
            -2.052 + end * 0.586,
            0.037,
            0.038,
            0.037,
            'plain',
            0,
            PI / 2,
          );
      }
      box(0x293140, side * 1.161, 2.423, -2.426, 0.039, 1, 0.048);
      box(0x96bbcd, side * 1.478, 2.45, -2.586, 0.009, 0.37, 0.174, 'windscreen');
      box(0xef9e12, side * 1.194, 1.86, -2.064, 0.081, 0.066, 1.296);
      box(0xa49f93, side * 1.266, 0.876, -2.036, 0.09, 0.031, 0.978, 'wornSteel');
      for (let n = -3; n <= 3; n++)
        box(0x60616a, side * 1.263, 0.895, -2.036 + 0.12 * n, 0.097, 0.012, 0.034);
      part('fender', 0xbd6815, side * 1.292, 0.62, -3.24, 1.476, 1.476, 1.03, 'plain', PI / 2);
      for (const z of [1.63, 3.11])
        part('fender', frame, side * 1.273, 0.62, z, 1.45, 1.45, 1.04, 'plain', PI / 2);
      for (let n = 0; n < 5; n++)
        part('drum', 0x4b4444, side * 0.95, 2.828 + 0.075 * n, -1.06, 0.225, 0.025, 0.225, 'patina');
    }
    box(frame, side * 0.981, 1.235, -4.061, 0.482, 0.346, 0.107);
    part('drum', 0xfff2bd, side * 0.966, 1.242, -4.125, 0.24, 0.053, 0.24, 'light', 0, 0, PI / 2);
    box(0xff8b0a, side * 1.147, 1.246, -4.134, 0.072, 0.201, 0.049, 'light');
    box(0x141d25, side * 0.532, 2.041, -2.815, 0.82, 0.023, 0.026, 'plain', 0, 0.17 * side);
    box(0xffc655, side * 1.2, 1.41, -2.029, 0.027, 0.027, 0.83);
    for (const s of sides)
      box(
        0x7a471d,
        side * 1.202,
        1.425,
        -2.03 + 0.231 * s,
        0.036,
        0.061,
        0.34,
        'plain',
        0,
        0,
        -s * 0.22,
      );
    part('pole', 0x995536, side * 1.228, 1.473, -2.029, 0.204, 0.035, 0.204, 'plain', 0, PI / 2);
    part('pole', 0xffd048, side * 1.252, 1.473, -2.029, 0.122, 0.029, 0.122, 'plain', 0, PI / 2);
    box(orange, side * 1.06, 1.18, -3.968, 0.45, 0.41, 0.141);
    box(0xffc127, side * 1.196, 1.215, -2.04, 0.025, 0.043, 1.37);
    box(frame, side * 1.199, 1.66, -1.7, 0.067, 0.074, 0.26);
    box(orange, side * 1.23, 2.45, -2.58, 0.36, 0.076, 0.064);
    box(frame, side * 1.426, 2.45, -2.58, 0.096, 0.45, 0.23);
    for (let n = 0; n < 4; n++) box(tire, side * 0.867, 1.51 + 0.096 * n, -3.38, 0.022, 0.045, 0.6);
    box(frame, side * 1.065, 0.82, -2.03, 0.48, 0.11, 1.07);
    part('drum', steel, side * 1.064, 0.64, -0.79, 0.672, 1.12, 0.672, paint, 0, 0, PI / 2);
    for (const Z of [-1.19, -0.39])
      part('drum', frame, side * 1.064, 0.64, Z, 0.689, 0.067, 0.689, 'plain', 0, 0, PI / 2);
    part('drum', 0x675757, side * 0.95, 2.33, -1.06, 0.21, 2.36, 0.21, paint);
    part('drum', steel, side * 0.95, 3.556, -0.992, 0.207, 0.278, 0.207, paint, 0, 0, 0.634);
    part('drum', tire, side * 0.95, 3.674, -0.907, 0.177, 0.02, 0.177, 'plain', 0, 0, 0.634);
    for (const h of [1.49, 2.18, 2.69]) box(steel, side * 1.26, h, 1.64, 0.1, 0.113, 5.35, paint);
    box(0x847976, side * 1.195, 2.08, 1.64, 0.135, 1.21, 5.27, paint);
    box(tire, side * 1.206, 1.344, 1.64, 0.148, 0.135, 5.34);
    for (let k = 0; k < 22; k++) {
      const Z = -0.87 + k * 0.239;
      box(0xffb716, side * 1.287, 1.345, Z, 0.025, 0.154, 0.122, 'plain', 0, 0, -0.52);
      if (!b.detail)
        part('pole', 0xdad4c9, side * 1.318, 2.69, Z, 0.04, 0.031, 0.04, 'plain', 0, PI / 2);
    }
    for (let k = 0; k < 6; k++) {
      const Z = -0.94 + k * 1.03;
      box(0xa39893, side * 1.27, 2.065, Z, 0.128, 1.18, 0.107, paint);
      box(0xc4b7a7, side * 1.29, 1.52, Z, 0.15, 0.18, 0.144, paint);
    }
    box(red, side * 0.83, 1.069, 4.286, 0.32, 0.17, 0.11, 'light');
    box(tire, side * 1.05, 0.61, 3.86, 0.51, 0.95, 0.09);
  }
  // Reinforced tailgate, hinge pins and a continuous reflective strip.
  for (const X of [-1.18, -0.59, 0, 0.59, 1.18]) {
    box(steel, X, 2.082, 4.334, 0.116, 1.249, 0.11, paint);
    for (const Y of [1.625, 2.561])
      part('pole', 0xd6cbb2, X, Y, 4.391, 0.057, 0.039, 0.057, 'plain', 0, 0, PI / 2);
  }
  for (const Y of [1.482, 2.656]) box(0xb8a79f, 0, Y, 4.333, 2.524, 0.113, 0.124, paint);
  box(tire, 0, 1.344, 4.337, 2.55, 0.153, 0.124);
  for (let n = -5; n <= 5; n++)
    box(0xffb817, 0.227 * n, 1.345, 4.412, 0.107, 0.165, 0.026, 'plain', 0, -0.52);
  for (const side of sides) {
    box(frame, side * 0.868, 1.028, 4.196, 0.636, 0.279, 0.166);
    box(0xffad16, side * 1.076, 1.069, 4.292, 0.119, 0.168, 0.072, 'light');
    part('drum', 0xac9883, side * 0.882, 1.518, 4.435, 0.127, 0.346, 0.127, paint, 0, PI / 2);
  }
  box(0xcca354, 0, 1.02, 4.18, 0.564, 0.169, 0.104);
  for (const Z of [-0.96, 4.25]) box(steel, 0, 2.05, Z, 2.56, 1.36, 0.121, paint);
  box(0xaca7aa, 0, 2.49, 1.65, 2.28, 0.35, 5.13, 'rock');
  // Angular aggregate in a crowned pile, with the same outline at every LOD.
  const r = random(317, 1, seed);
  for (let k = 0; k < [2180, 850, 190][b.detail]; k++) {
    const a = (r() - 0.5) * 2.19,
      t = (r() - 0.5) * 5.01;
    const d = 0.059 + r() * 0.109 + 0.046 * b.detail;
    const h = 2.673 + 0.31 * (1 - (a / 1.13) ** 2) * (1 - (t / 2.56) ** 2);
    part(
      'stone',
      [0xe6dcd4, 0xaaa6ac, 0xfff7e9, 0x9393a1, 0xd3c9c7][k % 5],
      a,
      h,
      1.65 + t,
      d,
      d * 0.92,
      d * 1.22,
      'rock',
      k,
      r(),
    );
  }
}

function patrol(b, x, y, z) {
  const yaw = 2.07,
    { part, box, wheel } = vehicle(b, x, y, z, yaw);
  part('shadow', 0x141422, 0, 0.009, 0, 3.46, 1, 6.38, 'shade');
  box(frame, 0, 0.31, 0, 1.71, 0.34, 3.93);
  part('cushion', white, 0, 0.734, 0, 1.937, 0.74, 4.19);
  box(white, 0, 0.69, 0, 1.91, 0.53, 4.08);
  box(blue, 0, 0.748, 0, 1.952, 0.19, 4.122);
  box(frame, 0, 0.47, -2.04, 1.79, 0.121, 0.15);
  for (let n = 0; n < 3; n++) box(0x8b9099, 0, 0.67 + n * 0.09, -2.122, 0.761, 0.018, 0.015);
  box(0x242537, 0, 0.77, -2.05, 0.82, 0.31, 0.131);
  box(0xfbc427, 0, 0.488, -2.131, 0.56, 0.14, 0.05);
  box(glass, 0, 1.26, 0.24, 1.668, 0.682, 2.25, 'windscreen');
  box(glass, 0, 1.307, -1.03, 1.656, 0.123, 1.065, 'windscreen', 0, 0, -0.681);
  part('cushion', white, 0, 1.658, 0.228, 1.78, 0.189, 2.29);
  box(0x1d2b49, 0, 1.76, -0.026, 1.322, 0.085, 0.26);
  for (const s of sides) {
    for (const Z of [-1.37, 1.32]) wheel(s * 0.921, Z, 0.746, 0.237, 0xbee0ec, s);
    if (!b.detail) {
      for (const Z of [-1.37, 1.32]) {
        part('fender', 0x344466, s * 1.039, 0.373, Z, 0.888, 0.888, 0.645, 'plain', PI / 2);
        part('shadow', 0x191b34, s * 0.931, 0.013, Z, 0.624, 1, 0.89, 'shade');
      }
      for (const Z of [-0.874, 0.117, 1.213]) box(0x4d5e74, s * 0.985, 0.746, Z, 0.015, 0.527, 0.018);
      box(0x213350, s * 0.919, 1.128, 0.226, 0.044, 0.049, 2.19);
      box(0x26334b, s * 0.869, 1.551, 0.23, 0.049, 0.051, 2.157);
      if (s === 1)
        for (const v of [-0.37, 0.38])
          box(frame, v, 0.978, -1.42, 0.654, 0.023, 0.036, 'plain', 0, 0.081);
      part('drum', 0xeeb33e, s * 0.993, 0.742, -0.425, 0.275, 0.026, 0.275, 'plain', 0, PI / 2);
      part('drum', blue, s * 1.01, 0.742, -0.425, 0.191, 0.022, 0.191, 'plain', 0, PI / 2);
      box(red, s * 0.733, 0.812, 2.056, 0.392, 0.13, 0.081, 'lamp');
      box(0x6e859a, s * 1.028, 1.135, -0.799, 0.218, 0.094, 0.016, 'windscreen');
    }
    box(white, s * 0.84, 1.302, -1.074, 0.083, 0.1, 1.11, 'plain', 0, 0, -0.68);
    for (const Z of [-0.823, 0.12, 1.29]) box(white, s * 0.833, 1.306, Z, 0.082, 0.689, 0.124);
    part('cushion', 0xf9f8f1, s * 0.805, 1.186, -0.963, 0.084, 0.438, 0.56, 'plain', 0, 0, -0.68);
    box(white, s * 0.858, 1.06, 0.23, 0.12, 0.132, 2.33);
    box(frame, s * 0.973, 0.56, 0, 0.032, 0.045, 1.98);
    box(white, s * 1.01, 1.129, -0.869, 0.292, 0.146, 0.126);
    for (const Z of [-0.07, 1.04]) box(frame, s * 0.974, 0.957, Z, 0.036, 0.049, 0.203);
    box(0xffb434, s * 0.918, 0.826, -2.066, 0.071, 0.189, 0.068, 'light');
    box(0xfff3bf, s * 0.66, 0.826, -2.07, 0.442, 0.202, 0.072, 'light');
    box(0x246aff, s * 0.358, 1.849, -0.026, 0.657, 0.138, 0.28, 'lamp');
  }
}

function gate(b, x, y, z, solids) {
  const base = x + 3.24;
  b.shadow(base, y, z, 0.98, 1.11);
  b.box(0xe99719, base, y + 0.634, z, 0.4, 1.268, 0.48, 'wornSteel');
  b.box(frame, base, y + 1.196, z, 0.43, 0.237, 0.5);
  b.box(white, x, y + 1.11, z, 6.59, 0.171, 0.125);
  for (let n = -4; n <= 4; n++) b.box(red, x + 0.731 * n, y + 1.11, z, 0.362, 0.176, 0.14);
  for (const dx of [-3.26, 0.02]) {
    const X = x + dx,
      Y = y + (dx < 0 ? 1.72 : 1.14);
    if (dx < 0) b.part('pole', frame, X, y + 0.836, z, 0.067, 1.672, 0.067);
    b.part('drum', white, X, Y, z + 0.081, 0.62, 0.067, 0.62, 'plain', 0, 0, PI / 2);
    b.part('drum', red, X, Y, z + 0.12, 0.563, 0.043, 0.563, 'plain', 0, 0, PI / 2);
    b.box(white, X, Y, z + 0.148, 0.392, 0.094, 0.041);
  }
  solids.push({ x, z, hx: 3.46, hz: 0.246, min: y, max: y + 1.49, kind: 'boom' });
  for (const s of sides)
    for (const offset of [0.86, 2.63]) {
      const X = x + 3.08 * s,
        Z = z + offset;
      b.shadow(X, y, Z, 0.81, 0.77);
      b.box(frame, X, y + 0.034, Z, 0.435, 0.068, 0.435);
      b.part('cone', 0xff4712, X, y + 0.38, Z, 0.386, 0.79, 0.386);
      b.part('trunk', white, X, y + 0.4, Z, 0.193, 0.133, 0.193);
      solids.push({ kind: 'cone', x: X, z: Z, hx: 0.209, hz: 0.209, min: y, max: y + 0.79 });
    }
}

export function checkpoint(b, x, y, solids, seed, parked) {
  const booth = x + 5.72,
    z = -7.46;
  b.shadow(booth, y - 0.048, z, 4.91, 5.63);
  b.box(0xaca29d, booth, y + 0.093, z, 3.21, 0.315, 3.88, 'rock');
  b.box(white, booth, y + 1.86, z, 2.714, 3.24, 3.04, 'plaster');
  b.part('gable', white, booth, y + 3.51, z, 3.18, 0.73, 3.044, 'plaster');
  b.box(blue, booth, y + 0.923, z, 2.743, 0.844, 3.085);
  for (const s of sides) {
    if (b.detail < 2) {
      const X = booth + s * 1.42;
      b.box(0x375187, X, y + 3.422, z, 0.133, 0.109, 3.51);
      b.box(white, X, y + 1.43, z, 0.234, 0.092, 2.94);
      b.box(white, booth, y + 1.437, z + s * 1.577, 2.61, 0.096, 0.185);
      for (const end of sides) {
        b.box(0x28468a, X, y + 1.843, z + end * 1.481, 0.085, 3.012, 0.111);
        b.box(0x263856, X, y + 2.917, z + end * 0.683, 0.125, 0.086, 1.342);
      }
      b.box(frame, booth, y + 3.146, z + s * 1.593, 0.78, 0.109, 0.15);
      b.box(0xffd785, booth, y + 3.073, z + s * 1.616, 0.647, 0.051, 0.118, 'lamp');
      b.box(frame, X, y + 1.075, z + 0.693, 0.198, 0.432, 0.279);
      b.box(0x62eda7, X + s * 0.103, y + 1.168, z + 0.693, 0.019, 0.119, 0.133, 'lamp');
    }
    const lit = b.mood === 'night';
    b.box(
      lit ? 0xffbe74 : glass,
      booth + s * 1.368,
      y + 2.187,
      z,
      0.063,
      1.42,
      2.78,
      lit ? 'lamp' : 'windscreen',
    );
    b.box(glass, booth, y + 2.187, z + s * 1.529, 2.43, 1.42, 0.074, 'windscreen');
    for (const k of [-1, 0, 1]) {
      b.box(white, booth + s * 1.406, y + 2.187, z + 1.352 * k, 0.058, 1.47, 0.063);
      b.box(white, booth + 1.203 * k, y + 2.187, z + s * 1.57, 0.063, 1.47, 0.06);
    }
    b.box(white, booth + s * 0.77, y + 3.686, z, 1.638, 0.115, 3.54, 'plain', 0, -s * 0.286);
    b.box(0x374361, booth + s * 0.77, y + 3.601, z, 1.635, 0.066, 3.55, 'plain', 0, -s * 0.286);
    for (let k = -10; k <= 10; k++)
      b.box(0xdddfe6, booth + k * 0.124, y + 0.91, z + s * 1.547, 0.023, 0.79, 0.029);
  }
  solids.push({ kind: 'booth', x: booth, z, hx: 1.61, hz: 1.94, min: y - 0.1, max: y + 3.97 });
  b.box(0x706775, booth, y + 0.031, 0.63, 3.674, 0.188, 8.76, 'rock');
  b.box(0xffb449, booth, y + 0.145, 0.63, 3.46, 0.047, 8.49, 'plaster');
  for (const s of sides) b.box(frame, booth + 1.765 * s, y + 0.161, 0.63, 0.114, 0.091, 8.51);
  solids.push({ kind: 'scale', x: booth, z: 0.63, hx: 1.84, hz: 4.38, min: y - 0.096, max: y + 0.2 });
  b.box(0x938b88, x + 6, y - 0.046, -12.41, 12, 0.055, 2.98, 'asphalt');
  gate(b, x, y, -6.12, solids);
  gate(b, x + TRACK_GAP, y, -10.78, solids);
  if (parked) truck(b, x + 1.84, y, 1.37, seed);
  patrol(b, x + TRACK_GAP + 0.17, y, -6.28);
  if (parked)
    solids.push({ kind: 'truck', x: x + 1.84, z: 1.37, hx: 1.338, hz: 4.35, min: y, max: y + 3.53 });
  solids.push({
    kind: 'patrol',
    x: x + TRACK_GAP + 0.17,
    z: -6.28,
    hx: 2.29,
    hz: 1.85,
    min: y,
    max: y + 1.93,
  });
}
