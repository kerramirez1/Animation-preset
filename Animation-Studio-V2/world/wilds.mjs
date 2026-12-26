import { oak, cream, crate, fence, fern, lamp, sign, spray } from './props.mjs';
const { sin, cos, abs, PI } = Math;

function crystals(b, x, y, z, c) {
  for (let n = -2; n <= 2; n++) {
    const h = 1.66 - 0.43 * abs(n);
    b.part(
      'trunk',
      c,
      x + n * 0.243,
      y + h * 0.38,
      z + 0.19 * cos(n),
      0.28,
      h,
      0.351,
      'ice',
      n,
      -n * 0.21,
    );
    b.part(
      'cone',
      c,
      x + n * 0.243 + h * 0.49 * sin(n * 0.21),
      y + 0.93 * h,
      z + 0.19 * cos(n),
      0.217,
      0.32,
      0.273,
      'lamp',
    );
  }
}
function grove(b, x, y, z, magic, r) {
  const s = 0.6 + r() * 0.86;
  fern(b, x, y - 0.047, z, s);
  if (magic) {
    let a = [x, y, z];
    for (let k = 1; k <= 6; k++) {
      const d = [x + 0.199 * k, y + 0.39 * sin(k * 0.514), z + 0.3 * sin(k * 1.35)];
      b.beam(oak, a, d, 0.168, 'bark');
      a = d;
    }
    for (let k = 0; k < 4; k++) {
      const X = x + 0.52 * cos(k * 2.4),
        Z = z + 0.5 * sin(k * 2.4),
        h = 0.31 + r() * 0.36;
      b.part('trunk', cream, X, y + h * 0.44, Z, 0.121, h, 0.118, 'wood');
      b.part('ball', k % 2 ? 0xff884a : 0x5cffff, X, y + h, Z, 0.414, 0.198, 0.433, 'lamp');
    }
    spray(b, x, y + 0.52, z, 'pollen', 0xffca64, 14, 1.84);
  } else if (r() < 0.54) {
    b.part('pebble', 0x76695d, x, y, z, s * 1.48, s, s, 'rock', x);
    b.part('pebble', 0x678039, x, y + s * 0.324, z, s * 1.238, s * 0.416, s * 0.865, 'grass', x);
  } else {
    b.part('pole', oak, x, y + 0.17, z, 0.377, 1.817, 0.377, 'bark', 0, 0, PI / 2);
    for (const k of [-1, 1])
      b.part('pole', 0xd4a06a, x, y + 0.17, z + k * 0.91, 0.292, 0.025, 0.292, 'wood', 0, 0, PI / 2);
  }
}
function camp(b, x, y, z, snow) {
  crate(b, x, y, z);
  lamp(b, x, y + 0.68, z);
  if (!snow) {
    crate(b, x + 0.617, y, z - 0.183, 0.52);
    return;
  }
  b.box(0x774737, x + 1.58, y + 0.79, z - 1.31, 2.78, 2.441, 2.41, 'wood');
  for (const s of [-1, 1]) {
    b.box(
      0xe2efff,
      x + 1.58 + 0.79 * s,
      y + 2.404,
      z - 1.31,
      1.991,
      0.254,
      2.887,
      'powder',
      0,
      -s * 0.546,
    );
    b.box(0xffb747, x + 1.58 + 0.862 * s, y + 1.21, z - 0.096, 0.536, 0.641, 0.042, 'lamp');
    b.box(oak, x + 1.58 + 0.862 * s, y + 1.21, z - 0.061, 0.049, 0.671, 0.044, 'wood');
  }
  b.box(oak, x + 1.58, y + 0.819, z - 0.061, 0.741, 1.791, 0.075, 'wood');
}
export function wilds(w, b, x, z, r, solids) {
  const p = w.preset,
    alien = p === 'alienPlanet',
    magic = p === 'magicalForest';
  if (p === 'canyon') {
    for (const s of [-1, 1])
      for (let k = -14; k <= 14; k += 4) {
        const Z = z + k,
          X = x + w.center(Z) + s * (6.92 + r());
        for (let n = 0; n < 6; n++) {
          const W = 3.64 + r() * 2.11;
          b.part(
            'stone',
            [0x934834, 0xb26947, 0xb57750][n % 3],
            X,
            1.67 + n * 2.28,
            Z,
            W,
            4.299,
            6.965,
            'strata',
            n * 0.37,
          );
          b.part('stone', 0xd0986f, X - s * 0.38, 1.93 + n * 2.28, Z, W, 0.59, 6.94, 'strata', n * 0.37);
        }
      }
    const X = x + w.center(z - 4) + 2.166;
    sign(b, X, w.height(X, z - 4), z - 4, 0x924029, -1);
  }
  if (!x && !z && (w.snow || p === 'oasis')) {
    let X = -3,
      Z = -8;
    if (p === 'snowyForest' || p === 'glacier') {
      X = w.center(Z) - 6.47;
      if (p === 'glacier') while (X > -22 && w.height(X, Z) < 0.24) X -= 0.33;
    } else while (Z > -15 && w.height(X, Z) < 0.47) Z -= 0.25;
    const base = w.height(X, Z);
    if (base > 0.02) {
      camp(b, X, base, Z, w.snow);
      if (w.snow) b.box(0x645563, X + 1.58, base - 1.54, Z - 1.31, 2.804, 2.751, 2.472, 'rock');
    }
  }
  if (p === 'frozenLake' && !x && !z)
    for (let k = 0; k < 13; k++) {
      let X = r() * 12 - 6,
        Z = r() * 10 - 5;
      for (let j = 0; j < 6; j++) {
        const A = X + sin(k) * 0.51 + r() * 0.28,
          B = Z + cos(k) * 0.48 + r() * 0.19;
        if (w.height(A, B) < -0.1 && w.height(X, Z) < -0.1)
          b.beam(0xc8f1ff, [X, 0.008, Z], [A, 0.008, B], 0.023, 'ice', 'box');
        X = A;
        Z = B;
      }
    }
  for (let k = 0; k < (b.detail ? 12 : 26); k++) {
    const Z = z - 14 + r() * 28,
      s = r() < 0.5 ? -1 : 1,
      X = x + (w.road ? w.center(Z) : 0) + s * (w.road ? 2.71 + r() * 3.89 : 1 + r() * 12),
      Y = w.height(X, Z);
    if (
      (w.water && Y < 0.04) ||
      solids.some((a) => abs(a.x - X) < a.hx + 0.46 && abs(a.z - Z) < a.hz + 0.46)
    )
      continue;
    if (w.snow) {
      b.part('pebble', 0xe0eeff, X, Y - 0.039, Z, 2.67, 0.68 + r(), 2.88, 'powder', k);
      if (p === 'glacier')
        b.part('stone', 0x8ecae7, X, Y + 0.63, Z, 1.87, 2.98 + r() * 4.26, 2.91, 'ice', k, s * 0.3);
    } else if (alien) {
      crystals(b, X, Y, Z, k % 2 ? 0xff60bf : 0x45ffd3);
      spray(b, X, Y + 0.96, Z, 'pollen', 0xf1a5ff, 9, 1.51);
    } else if (w.lava) {
      b.part('stone', 0x372c3b, X, Y - 0.11, Z, 1.9, 1.3 + r() * 4.72, 1.64, 'basalt', k, s * 0.24);
      spray(b, X, Y, Z, 'ember', 0xff7018, 10, 1.91);
    } else if (w.desert) {
      const spire = k % 5 === 0 && p !== 'oasis';
      b.part(
        'stone',
        0xa76340,
        X,
        Y,
        Z,
        spire ? 1.912 : 0.81,
        spire ? 3 + r() * 5 : 0.57,
        spire ? 2.13 : 0.864,
        'strata',
        k,
      );
      b.part(
        'tuft',
        p === 'oasis' ? 0x699537 : 0xac8446,
        X - 0.32,
        Y - 0.082,
        Z,
        0.97,
        0.569,
        0.84,
        'leaf',
        k,
      );
    } else grove(b, X, Y, Z, magic, r);
  }
}
export function fields(w, b, x, z, solids, r) {
  // A real roadside canopy casts into the foreground without darkening the
  // center of the lane. Keep its placement independent of streaming order.
  if (x === 0 && w.preset === 'farmland') {
    const X = -4.55, Z = z + 7.78, base = w.height(X, Z);
    if (w.lane(X, Z) > w.halfWidth + .35 &&
        !solids.some(s => abs(s.x - X) < s.hx + .26 && abs(s.z - Z) < s.hz + .26)) {
      b.part('trunk', oak, X, base + 2.85, Z, .43, 5.9, .43, 'bark');
      for (const side of [-1, 1]) {
        const tip = [X + 1.12 * side, base + 5.95, Z + .36 * side];
        b.beam(oak, [X, base + 4, Z], tip, .19, 'bark', 'trunk');
        b.part('crown', side > 0 ? 0x749f41 : 0x477d38, ...tip, 3.1, 2.25, 3.45, 'leaf');
      }
      b.part('crown', 0x86ae4c, X, base + 6.77, Z, 3.6, 1.93, 3.65, 'leaf');
      solids.push({ x: X, z: Z, base, min: base, max: base + 5.9, hx: .25, hz: .25, kind: 'tree' });
    }
  }
  let tank = false;
  if (x % 64 === 0) {
    const side = r() < 0.5 ? -1 : 1;
    let prior;
    for (let n = 0; n < 16; n++) {
      const Z = z - 14 + 1.62 * n,
        X = x + w.center(Z) + side * 2.413,
        Y = w.height(X, Z);
      if (n === 7 || n === 8) {
        prior = null;
        continue;
      }
      b.box(oak, X, Y + 0.501, Z, 0.127, 1.084, 0.122, 'wood');
      if (prior)
        for (const h of [0.342, 0.793])
          b.beam(0xba8452, [prior[0], prior[1] + h, prior[2]], [X, Y + h, Z], 0.092, 'wood', 'box');
      prior = [X, Y, Z];
    }
    const A = x + w.center(z - 8) - side * 2.32;
    sign(b, A, w.height(A, z - 8), z - 8, 0x477145, side);
  }
  for (const a of solids) {
    if (a.kind !== 'crop') continue;
    const X = a.x,
      Z = a.z,
      Y = a.base;
    if (r() < 0.43) fence(b, X, Y, Z + 2.92, 5.51, false, true);
    for (let n = -3; n <= 3; n++)
      b.box(
        0x775532,
        X + 0.73 * n + 0.335,
        Y + (w.preset === 'farmland' ? 0.391 : 0.15),
        Z,
        0.095,
        0.029,
        5.38,
        'matte',
      );
    if (!tank && abs(X - x) > 9 && r() < 0.39) {
      tank = true;
      b.part('pole', 0x815740, X, Y + 1.43, Z, 1.45, 2.95, 1.45, 'brick');
      b.part('pole', 0x6588a1, X, Y + 3.401, Z, 2.157, 1.62, 2.157, 'patina');
      for (const h of [2.73, 3.24, 4.163]) b.part('pole', cream, X, Y + h, Z, 2.23, 0.08, 2.23);
      b.part('cone', 0xb14c2e, X, Y + 4.57, Z, 2.503, 0.783, 2.503);
    } else if (r() < 0.36)
      b.part('pole', 0xe4b244, X, Y + 0.643, Z + 2.23, 1.13, 1.31, 1.13, 'thatch', 0, PI / 2);
  }
}
export function tracks(w, b, x, z) {
  for (let i = -15; i <= 15; i++) {
    const Z = z + i,
      X = x + w.center(Z),
      A = x + w.center(Z + 1);
    for (const k of [-1, 1])
      b.beam(
        0x94816d,
        [X + k * 0.74, w.street(X, Z) + 0.001, Z],
        [A + k * 0.74, w.street(A, Z + 1) + 0.001, Z + 1],
        0.091,
        'matte',
        'box',
      );
    if (i % 3 === 0 && !w.desert)
      b.part('tuft', 0x7b893e, X, w.street(X, Z), Z, 0.32, 0.129, 0.536, 'leaf', i);
  }
}
