import {
  iron,
  oak,
  cream,
  brass,
  crate,
  barrel,
  fence,
  cable,
  fern,
  puddle,
  sign,
  tire,
  awning,
  lamp,
} from './props.mjs';

const { PI, abs, sin } = Math;
function hatchback(b, x, y, z, c) {
  b.shadow(x, y, z, 2.49, 4.74);
  b.box(iron, x, y + 0.295, z, 1.29, 0.21, 3.12);
  b.box(c, x, y + 0.547, z, 1.42, 0.445, 3.26);
  b.box(0x364c61, x, y + 0.99, z - 0.163, 1.245, 0.527, 1.72, 'windscreen');
  for (const s of [-1, 1]) {
    b.box(
      0x42677c,
      x,
      y + 0.981,
      z - 0.16 + s * 0.91,
      1.213,
      0.659,
      0.142,
      'windscreen',
      0,
      0,
      -s * 0.62,
    );
    b.box(c, x + 0.622 * s, y + 1.003, z - 0.14, 0.064, 0.549, 0.086);
    b.box(c, x + 0.714 * s, y + 0.854, z + 0.488, 0.193, 0.114, 0.144);
    b.box(iron, x, y + 0.329, z + 1.63 * s, 1.3, 0.087, 0.084);
    b.box(cream, x, y + 0.451, z + 1.638 * s, 0.423, 0.12, 0.019);
    for (const end of [-1, 1]) {
      tire(b, x + 0.653 * s, y + 0.305, z + end * 1.035, 0.61);
      b.box(
        end === 1 ? 0xffedd4 : 0xe83829,
        x + 0.483 * s,
        y + 0.634,
        z + end * 1.63,
        0.334,
        0.148,
        0.04,
        'lamp',
      );
      b.box(
        c,
        x + 0.586 * s,
        y + 1.011,
        z - 0.16 + end * 0.92,
        0.073,
        0.618,
        0.071,
        'plain',
        0,
        0,
        -end * 0.62,
      );
      b.box(iron, x + 0.713 * s, y + 0.67, z - 0.23 + end * 0.44, 0.034, 0.054, 0.134);
    }
  }
  b.box(c, x, y + 1.27, z - 0.16, 1.29, 0.127, 1.568);
}
function signal(b, x, y, z, s) {
  b.part('pole', iron, x + s * 3.13, y + 4.514, z, 0.097, 1.83, 0.097);
  b.box(iron, x + s * 2.116, y + 5.31, z, 2.17, 0.104, 0.131);
  b.box(0xe39b34, x + s * 1.1, y + 4.85, z, 0.484, 1.08, 0.236);
  for (const face of [-1, 1]) {
    b.box(iron, x + s * 1.1, y + 4.85, z + 0.128 * face, 0.374, 0.995, 0.069);
    for (const k of [-1, 0, 1]) {
      const on = k === face * s;
      b.part(
        'ball',
        on ? (k === 1 ? 0xff381f : 0x42ffd1) : 0x292e39,
        x + s * 1.1,
        y + 4.85 + k * 0.319,
        z + face * 0.164,
        0.23,
        0.23,
        0.1,
        on ? 'lamp' : 'plain',
      );
      b.box(iron, x + s * 1.1, y + 4.987 + k * 0.319, z + face * 0.222, 0.294, 0.035, 0.168);
    }
  }
}
function city(w, b, x, y, z, r, plots) {
  const ruin = w.preset === 'ruinedCity',
    future = w.preset === 'futuristicCity';
  const s = r() < 0.5 ? 1 : -1;
  // A second row of curb details faces the incoming traffic at each junction.
  const corner = x - s * 3.09;
  barrel(b, corner, y + 0.13, z - 10.41, ruin ? 0x925339 : 0x267778, 0.83);
  sign(b, corner, y + 0.13, z - 11.32, future ? 0x5264aa : 0x235e66, s);
  for (const side of [-1, 1]) {
    signal(b, x, y, z + side * 12, side);
    const X = x + side * 1.77,
      Z = z + side * (3.45 + 3.53 * r());
    hatchback(
      b,
      X,
      y + 0.048,
      Z,
      ruin
        ? 0x755148
        : future
          ? 0x70dcec
          : [0xc94631, 0x386eb6, 0xe8ab3a, 0xf9e8cf][Math.floor(4 * r())],
    );
    if (b.detail) continue;
    const H = x + side * 3.02,
      D = z - side * (6 + r());
    b.part('pole', 0xc33221, H, y + 0.48, D, 0.25, 0.66, 0.25);
    b.part('ball', 0xed4425, H, y + 0.82, D, 0.34, 0.24, 0.34);
    b.part('pole', brass, H, y + 0.613, D, 0.181, 0.456, 0.181, 'patina', 0, PI / 2);
    for (const h of [0.204, 0.738]) b.part('pole', iron, H, y + h, D, 0.319, 0.059, 0.319);
    for (let n = 0; n < 3; n++) {
      const C = x + side * (2.21 - 0.16 * n),
        K = z - side * (1.18 + 0.79 * n);
      b.box(iron, C, y + 0.079, K, 0.385, 0.069, 0.38);
      b.part('cone', 0xff5617, C, y + 0.37, K, 0.331, 0.59, 0.331);
      b.part('trunk', cream, C, y + 0.352, K, 0.205, 0.113, 0.205);
    }
    if (ruin)
      for (let n = 0; n < 19; n++) {
        const A = x + side * (1.23 + r() * 1.25),
          B = z - side * (4 + r() * 5.4),
          h = 0.12 + r() * 0.51;
        b.part(
          'stone',
          n % 2 ? 0x686469 : 0x9c9189,
          A,
          y + 0.06,
          B,
          h,
          h * 0.82,
          h * 1.4,
          'concrete',
          n,
        );
        if (n % 3 === 0)
          b.beam(
            0x714235,
            [A, y + 0.09, B],
            [A - 0.24, y + 0.27 + r() * 0.77, B + 0.17],
            0.046,
            'patina',
          );
        b.box(0x383337, A, y + 0.057, B, 0.035, 0.012, 0.6, 'matte', n);
        b.part('tuft', 0x65813a, A, y + 0.047, B, 0.44, 0.42, 0.37, 'leaf', n);
      }
  }
  if (future) {
    const a = plots.find((p) => p.x < x && plots.some((q) => q.x > x && q.z === p.z));
    if (a) {
      b.box(0x417b92, x, y + 9.4, a.z, 10.24, 1.73, 1.632, 'windscreen');
      for (const end of [-1, 1]) {
        b.box(iron, x, y + 9.4 + end * 0.896, a.z, 10.35, 0.209, 1.86);
        b.box(0x43efff, x, y + 9.4 + end * 0.863, a.z, 10.35, 0.064, 1.894, 'lamp');
      }
      for (let n = -3; n <= 3; n++)
        b.box(iron, x + n * 1.109, y + 9.4, a.z, 0.106, 1.86, 1.72, 'plain', 0, n % 2 ? 0.42 : -0.42);
    }
  }
  if (!ruin) sign(b, x + s * 3.024, y + 0.13, z + 9.81, 0x20755e, -s);
}
function billowFlags(b, x, y, z, old) {
  for (const side of [-1, 1])
    b.part('pole', oak, x + side * 4.11, y + 2.532, z, 0.107, 5.064, 0.107, 'wood');
  cable(b, [x - 4.11, y + 5, z], [x + 4.11, y + 5, z], 0.754);
  for (let k = -6; k <= 6; k++) {
    const h = 4.246 + 0.754 * ((k * 0.598) / 4.11) ** 2;
    b.part(
      'cone',
      [0xc03924, 0xffbe48, 0x348a91][(k + 6) % 3],
      x + k * 0.598,
      y + h - 0.221,
      z,
      0.434,
      0.464,
      0.047,
      'linen',
      0,
      PI + 0.025 * k,
    );
  }
  if (old) for (const side of [-1, 1]) lamp(b, x + side * 4.11, y + 5.05, z);
}
function stall(b, x, y, z, side) {
  b.box(oak, x, y + 0.451, z, 0.81, 0.896, 2.19, 'wood');
  b.box(0xbe874b, x, y + 0.916, z, 0.934, 0.122, 2.286, 'wood');
  for (const end of [-1, 1])
    b.box(oak, x + 0.292 * side, y + 1.29, z + end * 1.059, 0.099, 2.58, 0.092, 'wood');
  awning(b, x + 0.386 * side, y + 2.436, z, 2.556, -side, 0xd04a32);
  for (let i = 0; i < 15; i++)
    b.part(
      'ball',
      [0xe5532c, 0x7ba32e, 0xf4b428][Math.floor(i / 5)],
      x + 0.191 * sin(i * 2.4),
      y + 1.056,
      z + (i - 7) * 0.133,
      0.22,
      0.205,
      0.21,
    );
  lamp(b, x, y + 1.87, z + 1.043, 0xffb44c, 0.77);
}
function workyard(b, x, y, z, s) {
  tire(b, x, y + 0.194, z - 0.433, 0.388);
  b.box(0x498676, x, y + 0.465, z, 0.59, 0.355, 0.89, 'patina', 0, 0, -0.135);
  for (const k of [-1, 1])
    b.beam(iron, [x + 0.196 * k, y + 0.219, z - 0.423], [x + 0.27 * k, y + 0.634, z + 0.946], 0.056);
  b.beam(oak, [x + s * 0.37, y, z + 0.45], [x + s * 0.59, y + 1.39, z + 0.28], 0.067, 'wood');
  b.box(iron, x + s * 0.397, y + 0.18, z + 0.43, 0.268, 0.348, 0.07, 'patina', 0, -s * 0.16);
}
function utilities(b, x, y, z, s, slum) {
  for (let n = -1; n <= 0; n++) {
    const Z = z + 8 + n * 16,
      X = x + s * (slum ? 2.91 : 2.27);
    b.part('pole', oak, X, y + 3.23, Z, 0.164, 6.46, 0.164, 'bark');
    b.box(oak, X, y + 6.09, Z, 1.42, 0.132, 0.124, 'wood');
    for (let k = -1; k <= 1; k++) {
      const A = X + 0.543 * k;
      b.part('pole', iron, A, y + 6.216, Z, 0.1, 0.22, 0.1);
      cable(b, [A, y + 6.303, Z], [A, y + 6.303, Z + 16], 0.51 + 0.14 * k);
      if (slum)
        cable(b, [A, y + 6.19, Z], [x - s * 4, y + 4.113 + k * 0.25, Z + 4 * k], 1.11 - 0.25 * k);
    }
  }
}
function historic(b, x, y, z, s) {
  // A gate on the verge keeps the full camera path open.
  const X = x + s * 2.732;
  for (const side of [-1, 1]) {
    b.box(0xa79583, X + 0.92 * side, y + 1.597, z, 0.49, 3.19, 0.67, 'brick');
    b.box(0xc6ab89, X + 0.92 * side, y + 3.32, z, 0.68, 0.35, 0.78, 'brick');
    for (const end of [-1, 1])
      b.box(0xc6ab89, X + side * 0.92 + 0.209 * end, y + 3.627, z, 0.239, 0.32, 0.71, 'brick');
    b.box(
      side < 0 ? 0xb83d33 : 0x266183,
      X + side * 0.94,
      y + 2.38,
      z + 0.377,
      0.43,
      1.41,
      0.072,
      'linen',
    );
    lamp(b, X + side * 0.92, y + 1.31, z + 0.57);
  }
  b.part('arch', 0xd2b492, X, y + 2.12, z, 1.98, 1.98, 4.2, 'brick');
  for (let n = -4; n <= 4; n++) {
    const h = 2.144 + Math.sqrt(0.65 - (n * 0.151) ** 2);
    b.box(oak, X + n * 0.151, y + h / 2, z, 0.145, h, 0.204, 'wood');
  }
  for (const h of [0.452, 1.684]) b.box(iron, X, y + h, z + 0.125, 1.373, 0.094, 0.064);
  for (const k of [-1, 1]) {
    tire(b, X + k * 0.487, y + 0.384, z + 1.55, 0.768);
    b.box(oak, X + 0.44 * k, y + 0.741, z + 1.55, 0.097, 0.51, 1.37, 'wood');
  }
  b.box(oak, X, y + 0.477, z + 1.55, 0.918, 0.178, 1.372, 'wood');
  b.part('pole', 0xd8a140, X, y + 0.909, z + 1.55, 0.747, 0.91, 0.747, 'thatch', 0, 0, PI / 2);
}
export function streets(w, b, x, z, solids, r) {
  const p = w.preset,
    y = w.bed(z),
    s = r() < 0.5 ? -1 : 1;
  const plots = solids.filter((a) => a.kind === 'building' && abs(a.x - x) < 7);
  if (['city', 'downtown', 'futuristicCity', 'ruinedCity'].includes(p))
    return city(w, b, x, y, z, r, plots);
  if (p === 'residentialArea') {
    const X = x - s * 4.14;
    fence(b, X, y, z - 11.98, 2.517, true);
    fence(b, X - s * 1.56, y, z - 13.21, 3.03, true, true);
    for (let k = 0; k < 5; k++) {
      const pos = X - s * (0.53 + k * 0.58);
      b.part(
        'ball',
        k % 2 ? 0x467236 : 0x618a42,
        pos,
        y + 0.501,
        z - 12.62,
        0.942,
        1.156,
        0.974,
        'leaf',
        k,
      );
      b.part('ball', 0xd95455, pos + s * 0.322, y + 0.947, z - 12.456, 0.173, 0.171, 0.194);
    }
    workyard(b, x + s * 5.188, y + 0.07, z - 3.19, s);
    return;
  }
  const slum = p === 'slums',
    old = ['medievalTown', 'ancientCivilization', 'enchantedKingdom'].includes(p);
  // Utility spans meet the same side of the next tile even if its shops swap sides.
  if (!old) utilities(b, x, y, z, Math.sin(w.seed + x) < 0 ? -1 : 1, slum);
  if (slum) {
    const X = x + s * 3.377;
    crate(b, X, y + 0.13, z - 10.71);
    barrel(b, X - s * 0.295, y + 0.13, z - 11.517, 0x286889);
    puddle(b, x + s * 1.781, y + 0.052, z - 10.94, 1.294);
    for (const k of [-1, 1]) {
      const X = x + k * 3.18;
      crate(b, X, y + 0.13, z - 3.6);
      crate(b, X, y + 0.81, z - 3.6, 0.496);
      barrel(b, X, y + 0.13, z - 4.297, k > 0 ? 0xb64432 : 0x297eb4);
      puddle(b, x + 1.89 * k, y + 0.053, z - 3.77, 1.39);
      for (const side of [-1, 1])
        for (const end of [-1, 1])
          b.box(
            oak,
            X + side * 0.755,
            y + 1.447,
            z - 3.76 + end * 1.334,
            0.079,
            2.782 + 0.182 * side * k,
            0.083,
            'wood',
          );
      b.box(0x936961, X, y + 2.863, z - 3.76, 1.691, 0.079, 2.9, 'wornSteel', 0, k * 0.13);
      for (let n = -5; n <= 5; n++)
        b.box(iron, X, y + 2.928, z - 3.76 + n * 0.248, 1.696, 0.065, 0.051, 'patina', 0, k * 0.13);
    }
  } else {
    stall(b, x + w.center(z - 3) - s * 2.85, y, z - 3, -s);
    if (w.grid) {
      stall(b, x + s * 3.32, y, z - 11.387, s);
      crate(b, x + s * 2.573, y, z - 10.373, 0.514);
      billowFlags(b, x, y, z - 11.74, old);
    }
    fence(b, x + s * 2.49, y, z + 4, 3.48);
    if (old) {
      historic(b, x + w.center(z - 6), y, z - 6, s);
      for (let k = -31; k <= 31; k++) {
        const Z = z + 0.5 * k,
          C = x + w.center(Z);
        for (let n = -2; n <= 2; n++)
          b.box(
            r() < 0.45 ? 0x978b81 : 0xb8aa9a,
            C + n * 0.57 + 0.124 * (k % 2),
            w.street(C, Z) + 0.006,
            Z,
            0.546,
            0.033,
            0.476,
            'rock',
            0.042 * sin(k + n),
          );
        if (k % 4 === 0)
          b.part('tuft', 0x627738, C + 1.398, y + 0.051, Z, 0.227, 0.18, 0.261, 'leaf', k);
      }
      return;
    }
    b.box(oak, x + s * 2.98, y + 0.458, z - 2, 0.522, 0.111, 1.714, 'wood');
    for (const k of [-1, 1])
      b.box(oak, x + s * 2.98, y + 0.23, z - 2 + k * 0.59, 0.393, 0.459, 0.132, 'wood');
    for (let k = 0; k < 3; k++) {
      b.part('trunk', 0xc66842, x + s * 2.76, y + 0.198, z + 0.47 * k, 0.397, 0.397, 0.397);
      fern(b, x + s * 2.76, y + 0.38, z + 0.47 * k, 0.79);
    }
  }
  const X = x - s * (slum ? 3.25 : 2.73),
    Y = y + (slum ? 3.93 : 2.89);
  for (const k of [-1, 1]) b.box(oak, X, (Y + y) * 0.5, z + 4 + 2 * k, 0.071, Y - y, 0.077, 'wood');
  cable(b, [X, Y, z + 2], [X, Y, z + 6], 0.223);
  for (let k = -2; k <= 2; k++) {
    const h = Y - 0.223 * (1 - (k * 0.37) ** 2);
    const c = [0xd74631, cream, 0x3d91ad, 0x50548b, 0xf1b332][k + 2];
    b.box(c, X, h - 0.374, z + 4 + 0.74 * k, 0.047, 0.775, 0.48, 'linen', 0, 0.105 * k);
    b.box(c, X, h - 0.131, z + 4 + 0.74 * k, 0.055, 0.246, 0.684, 'linen', 0, 0.105 * k);
  }
}
