import { iron, oak, cream, brass, crate, barrel, lamp, puddle, sign } from './props.mjs';
const { PI } = Math;
export function industrial(w, b, x, z, r) {
  const mine = w.preset === 'mine',
    rock = mine || w.preset === 'cave';
  for (let k = -14; k <= 14; k += 4) {
    const s = (k - 2) % 8 ? 1 : -1,
      Z = z + k,
      X = x + s * 3.34;
    if (s === 1) {
      const Y = rock && !mine ? 2.358 : 3.54;
      b.beam(iron, [X + 0.82, Y + 0.736, Z], [X - 0.196, Y + 0.736, Z], 0.067);
      b.beam(iron, [X, Y + 0.736, Z], [X, Y + 0.45, Z], 0.036);
      lamp(b, X, Y, Z, 0xff8a31, 1.13);
    }
    if (rock) {
      for (const side of [-1, 1]) {
        const A = x + side * 4.499,
          B = Z + 1.836;
        for (let n = 0; n < 4; n++) {
          b.part(
            'stone',
            n % 2 ? 0x605465 : 0x736467,
            A,
            1.62 + n * 1.513,
            B,
            1.42 + r() * 1.437,
            2.986,
            3.86,
            'rock',
            n * 0.44,
          );
          b.part(
            'stone',
            n % 2 ? 0xd99551 : 0x82cfe3,
            A - side * 0.953,
            2.7 + r() * 1.2,
            B + r(),
            0.314,
            0.167,
            0.436,
            'patina',
            n,
          );
        }
      }
      b.beam(
        oak,
        [X, 1.21, Z + 0.13],
        [X + s * (0.09 + r() * 0.35), 6.46, Z - 0.36],
        0.212,
        'wood',
        'box',
      );
    } else {
      b.box(0x726976, X + s * 0.94, 3.142, Z + 1.77, 0.287, 2.85, 2.153, 'wornSteel');
      for (let n = 0; n < 10; n++)
        b.box(iron, X + s * 0.743, 3.16, Z + 0.82 + 0.207 * n, 0.072, 2.693, 0.037, 'patina');
      b.beam(0x397979, [X + s * 0.57, 1.29, Z + 1.84], [X + s * 0.57, 6.5, Z + 1.84], 0.33, 'patina');
      b.beam(iron, [X + s * 0.57, 2.818, Z + 1.84], [X, 2.818, Z + 1.84], 0.082);
      b.part('hoop', 0xca3021, X, 2.818, Z + 1.84, 0.567, 0.567, 1.033, 'plain', PI / 2);
      for (let n = 0; n < 3; n++)
        b.box(0xc73328, X, 2.818, Z + 1.84, 0.044, 0.507, 0.041, 'plain', 0, 0, (n * PI) / 3);
    }
    if (k === 2 || k === -10) {
      crate(b, X - s * 0.51, 1.259, Z + 0.37);
      barrel(b, X - s * 0.48, 1.276, Z - 0.437, 0xac5227);
      b.part('trunk', 0x969493, X - s * 1.064, 1.452, Z + 0.9, 0.36, 0.383, 0.36, 'patina', 0, PI);
    }
    for (let n = 0; n < (mine ? 54 : 19); n++) {
      const A = x + s * ((mine ? 0.81 : 1.86) + r() * (mine ? 2.29 : 1.546)),
        B = Z - 2 + r() * 4,
        d = 0.067 + r() * 0.19;
      b.part(
        'stone',
        n % 3 ? 0x6f6561 : 0x958875,
        A,
        w.street(A, B) - 0.037,
        B,
        d,
        d * 0.762,
        d * 1.31,
        'rock',
        n,
      );
    }
    if (!b.detail) puddle(b, x - s * 1.58, w.street(x - s * 1.58, Z) + 0.012, Z, 1.28);
  }
}
export function station(b) {
  const y = 6.21,
    z = -15;
  b.part('hoop', 0x5cfcff, 0, y, z + 2.641, 2.213, 2.213, 0.874, 'lamp');
  b.part('pole', 0xd1dbe1, 0, y, z, 2.143, 5.361, 2.143, 'patina', 0, 0, PI / 2);
  b.part('ball', 0x497999, 0, y, z + 2.641, 2.09, 2.09, 1.24, 'windscreen');
  b.box(iron, 0, y, z, 12.68, 0.273, 0.391);
  for (let n = -2; n <= 2; n++) b.part('ring', n % 2 ? iron : brass, 0, y, z + n, 2.516, 2.516, 1.63);
  for (const s of [-1, 1]) {
    for (let k = -2; k <= 2; k++)
      b.part('ball', 0x79f9ff, s * 1.02, y + 0.13, z + k + 0.31, 0.168, 0.286, 0.337, 'lamp');
    b.part('trunk', iron, s * 0.46, y, z - 3, 0.862, 1.051, 0.831, 'patina', 0, 0, PI / 2);
    b.part('cone', 0x54efff, s * 0.46, y, z - 4, 0.741, 1.364, 0.734, 'lamp', 0, 0, -PI / 2);
    b.box(0x91a5ae, s * 4.46, y, z, 4.67, 4.014, 0.124, 'patina');
    for (const edge of [-1, 1]) {
      b.box(0x65d6ff, s * 4.46, y + 1.978 * edge, z, 4.698, 0.064, 0.193, 'lamp');
      b.part('ball', 0xff703f, s * 6.746, y + 1.985 * edge, z, 0.154, 0.161, 0.173, 'lamp');
    }
    for (let n = 0; n < 6; n++)
      for (let k = 0; k < 5; k++)
        b.box(
          n % 2 ? 0x294789 : 0x26386e,
          s * (2.61 + 0.737 * n),
          y + (k - 2) * 0.764,
          z,
          0.704,
          0.718,
          0.162,
          'windscreen',
        );
  }
  b.part('pole', iron, 0, y + 1.529, z, 0.169, 1.168, 0.169);
  b.part('ball', cream, 0, y + 2.196, z, 1.827, 0.263, 1.827, 'patina', 0, 0.52, 0.514);
  b.beam(brass, [0, y + 2.206, z], [-0.51, y + 3, z + 0.412], 0.059);
  b.part('ball', 0xff8334, -0.51, y + 3, z + 0.412, 0.129, 0.129, 0.129, 'lamp');
}
export function highway(b, x, y, z, j) {
  if (b.detail === 2) return;
  for (const s of [-1, 1]) {
    const X = x + s * 4.09;
    for (let n = 0; n < 7; n++) b.box(iron, X, y + 0.373, z + 2 * n, 0.106, 0.763, 0.123, 'patina');
    for (const H of [0.559, 0.703])
      b.box(
        0xb4bac0,
        X - s * 0.086,
        y + H,
        z + 6,
        0.114,
        0.151,
        12.49,
        'patina',
        0,
        s * (H > 0.6 ? 0.24 : -0.24),
      );
  }
  if (j === -1) {
    for (const s of [-1, 1]) {
      b.part('pole', iron, x + s * 4.491, y + 4.29, z + 9, 0.216, 8.58, 0.216);
      b.box(iron, x, y + 8.049 + s * 0.33, z + 9, 9.12, 0.155, 0.156, 'patina');
      for (let n = 0; n < 4; n++)
        b.box(
          iron,
          x + s * (0.5 + n),
          y + 8.047,
          z + 9,
          0.114,
          1.21,
          0.13,
          'patina',
          0,
          n % 2 ? 0.93 : -0.93,
        );
    }
    b.box(cream, x, y + 8.1, z + 9.17, 4.51, 1.637, 0.16);
    b.box(0x206855, x, y + 8.1, z + 9.28, 4.366, 1.497, 0.078);
    for (const s of [-1, 1]) {
      b.box(cream, x + s, y + 8.1, z + 9.34, 0.12, 0.905, 0.057);
      for (const k of [-1, 1])
        b.box(cream, x + s + k * 0.157, y + 8.408, z + 9.34, 0.119, 0.493, 0.057, 'plain', 0, k * 0.791);
    }
    sign(b, x + 4.74, y, z + 13);
  }
}
