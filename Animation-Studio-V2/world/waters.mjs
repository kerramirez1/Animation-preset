import { oak, cream, barrel, cable, fence, lamp, spray } from './props.mjs';
const { PI, sin, cos, abs } = Math;

function skiff(b, x, z) {
  for (let n = -4; n <= 4; n++) {
    const f = 1 - 0.042 * n * n,
      Z = z + n * 0.386;
    b.box(oak, x, 0.074, Z, 1.306 * f, 0.244, 0.408, 'wood');
    for (const s of [-1, 1]) {
      const X = x + s * 0.624 * f;
      b.box(0x206379, X, 0.214 + 0.008 * n * n, Z, 0.132, 0.428, 0.461, 'wood', -s * n * 0.21);
      b.box(cream, X, 0.437 + 0.008 * n * n, Z, 0.151, 0.062, 0.464, 'wood', -s * n * 0.21);
    }
    if (n % 3 === 0) b.box(0xc08b57, x, 0.31, Z, f * 1.191, 0.08, 0.31, 'wood');
  }
  b.beam(oak, [x - 0.525, 0.49, z + 0.89], [x + 0.78, 0.531, z - 0.93], 0.069, 'wood');
  b.box(oak, x + 0.69, 0.53, z - 0.795, 0.194, 0.066, 0.552, 'wood', -0.626);
  lamp(b, x, 0.35, z + 1.17, 0xffb348, 0.68);
}
function dock(b, x, z) {
  for (let n = 0; n <= 18; n++)
    b.box(n % 3 ? 0xb08256 : 0x966142, x + 0.34 * n, 0.484, z, 0.326, 0.152, 1.831, 'wood');
  for (const s of [-1, 1]) {
    b.box(oak, x + 3, 0.32, z + 0.66 * s, 6.42, 0.216, 0.16, 'wood');
    for (let n = 0; n <= 3; n++) {
      const X = x + 2 * n,
        Z = z + 0.834 * s;
      b.part('pole', oak, X, -0.72, Z, 0.182, 3.41, 0.182, 'bark');
      for (let k = 0; k < 3; k++)
        b.part('pole', cream, X, 0.791 + 0.047 * k, Z, 0.216, 0.038, 0.216, 'thatch');
      if (n === 3 || n === 0) lamp(b, X, 0.985, Z);
    }
  }
  for (let k = 0; k < 4; k++)
    b.part('hoop', 0xd6a357, x + 4.26, 0.594 + 0.044 * k, z, 0.704, 0.704, 0.74, 'thatch', 0, 0, PI / 2);
  barrel(b, x + 2.44, 0.562, z - 0.431);
  skiff(b, x + 7.35, z);
  cable(b, [x + 6, 0.8, z - 0.83], [x + 7.35, 0.45, z - 1.57], 0.22, 0.043, cream);
}
function shoal(w, b, x, z, r) {
  for (let k = 0; k < 4; k++) {
    const X = x - 7 + k * 4.3,
      Z = z - 9 + r() * 8;
    b.part('ray', 0x8bfffc, X, -3, Z, 1.18 + r() * 1.44, 9, 1, 'shaft', -0.36, 0.29);
    for (let n = 0; n < 6; n++) {
      const A = X + r() * 3,
        B = Z + r() * 3,
        Y = w.height(A, B);
      b.part(
        'tuft',
        n % 2 ? 0x287f5a : 0x34a895,
        A,
        Y - 0.096,
        B,
        0.826,
        1.24 + 1.4 * r(),
        0.75,
        'leaf',
        n,
      );
      b.part('ball', 0xffd3ae, A + 0.19, Y + 0.066, B, 0.254, 0.104, 0.216, 'matte', n);
      if (n > 2) continue;
      for (let j = -1; j <= 1; j++) {
        const color = k % 2 ? 0xff8156 : 0xe66c98;
        const end = [A + j * 0.241, Y + 0.646 - 0.09 * abs(j), B];
        b.beam(color, [A, Y - 0.05, B], end, 0.115);
        for (const dir of [-1, 1])
          b.beam(color, end, [end[0] + 0.129 * dir, end[1] + 0.264, B + dir * 0.14], 0.067);
      }
    }
  }
  for (let n = 0; n < 18; n++) {
    const X = x - 4.2 + 8 * r(),
      Y = -4.29 + 1.62 * r(),
      Z = z - 6.47 - 4 * r(),
      c = n % 3 ? 0xffb32a : 0x42dddd;
    b.part('ball', c, X, Y, Z, 0.512, 0.206, 0.125, 'school');
    // Same xz seed keeps the tail synchronised with the body.
    b.part('tail', c, X, Y, Z, 0.292, 0.254, 0.067, 'school', 0, PI / 2);
  }
}
export function waters(w, b, x, z, r) {
  if (w.sub) return shoal(w, b, x, z, r);
  if (w.preset === 'floodedTown') {
    fence(b, x + 2.77, -0.562, z - 6, 6);
    skiff(b, x + 1.832, z - 6);
    cable(b, [x + 2.77, 0.54, z - 4.5], [x + 1.83, 0.4, z - 4.52], 0.216, 0.037, cream);
    for (let n = 0; n < 13; n++)
      b.box(oak, x - 2 + r() * 3, 0.027, z - 10 + r() * 14, 0.172, 0.123, 0.39 + r(), 'wood', n);
    return;
  }
  if (w.river) {
    for (let n = 0; n < 190; n++) {
      const X = x + r() * 30 - 15,
        Z = z + r() * 30 - 15,
        Y = w.height(X, Z);
      if (Y < -0.108 || Y > 0.81 || w.lane(X, Z) < 2.21) continue;
      b.part('tuft', 0x759444, X, Y - 0.134, Z, 0.956, 0.91 + r(), 0.883, 'leaf', n);
      if (n % 2 === 0) {
        b.part('pebble', 0x635b57, X, Y, Z, 1.32, 0.99, 1.083, 'rock', n);
        b.part('pebble', 0x698342, X, Y + 0.332, Z, 1.147, 0.419, 0.99, 'grass', n);
        spray(b, X, 0.024, Z, 'spray', 0xcfffff, 5, 0.62);
      }
    }
    if (w.preset === 'waterfalls' && !x && w.channel(0, z - 11) < 1)
      for (const s of [-1, 1]) spray(b, s * 3.51, 0.36, z - 11, 'spray', 0xffffff, 57, 1.8);
    return;
  }
  if (w.coast || w.preset === 'island') {
    if (!x && !z) {
      const Z = -10;
      let X = 0;
      while (X < 24 && w.height(X, Z) > 0.49) X += 0.125;
      dock(b, X - 0.18, Z);
    }
    for (let n = 0; n < 150; n++) {
      const X = x + r() * 30 - 15,
        Z = z + r() * 30 - 15,
        Y = w.height(X, Z);
      if (Y < 0.12 || Y > 0.856 || w.lane(X, Z) < 1.93 || (!z && abs(Z + 10) < 1.5)) continue;
      b.part('tuft', 0x899f46, X, Y - 0.08, Z, 0.96, 0.61, 0.92, 'leaf', n);
      b.part('pebble', 0xc09672, X + 0.23, Y, Z, 0.26, 0.183, 0.31, 'rock', n);
      if (n % 6 === 0) b.part('trunk', 0xb28461, X, Y + 0.08, Z, 0.157, 1.63, 0.2, 'bark', n, PI / 2);
    }
  }
  if (z <= -32 || x >= 32)
    for (let n = 0; n < 4; n++) {
      const X = x - 11 + r() * 22,
        Z = z - 8 + r() * 16,
        H = 3 + r() * 10;
      if (w.height(X, Z) > -2) continue;
      b.part('stone', 0x665f68, X, H * 0.29, Z, 4.3, H, 5.1, 'strata', n);
      b.part('stone', 0x675d58, X + 1.76, H * 0.142, Z + 1, 3.1, H * 0.63, 4.21, 'strata', n);
    }
}
