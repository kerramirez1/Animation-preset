import { ink } from './kit.mjs';

const { sin, cos, PI } = Math;
export function plant(b, id, x, y, z, size, r) {
  const { part, beam, detail } = b;
  // Use the rooted position for all variations, leaving placement RNG untouched.
  const variation = sin(4.72 * x + 1.81 * z),
    sway = cos(2.3 * z - 1.05 * x);
  const lean = 0.048 * variation * size,
    twist = 0.036 * sway * size;
  const snow =
    id === 'snowyForest' || id === 'frozenLake' || id === 'glacier' || (id === 'mountains' && y > 6);
  const magic = id === 'magicalForest' || id === 'enchantedKingdom';
  b.shadow(x, y, z, size * 0.65, size * 0.41);
  if (id === 'rockyDesert' || id === 'canyon') {
    part('pole', 0x538457, x, y + size * 0.32, z, 0.29, size * 0.64, 0.29);
    for (const s of [-1, 1]) {
      const h = y + size * (s === 1 ? 0.35 : 0.23);
      beam(0x528352, [x, h, z], [x + s * 0.4, h + 0.12, z], 0.17);
      beam(0x639659, [x + s * 0.4, h + 0.12, z], [x + s * 0.4, h + 0.54, z], 0.18);
    }
    return;
  }
  if (snow || id === 'mountains' || (id === 'forest' && r() < 0.42)) {
    part('trunk', 0x714d3c, x, y + size * 0.27, z, 0.38, size * 0.76, 0.38, 'bark');
    const tiers = detail === 2 ? 3 : 5;
    for (let j = 0; j < tiers; j++) {
      const t = j / (tiers - 1),
        d = size * (0.7 + 0.07 * variation - 0.41 * t) * (1 + 0.074 * sin(j * 1.7 + sway)),
        Y = y + size * (0.34 + 0.61 * t),
        a = j * 2.4 + x,
        X = x + lean * t,
        Z = z + twist * t;
      const shape = detail === 2 ? 'cone' : 'bough';
      const h = size * (0.5 - 0.19 * t);
      part(
        shape,
        [0x14473c, 0x23593e, 0x387456][(j + (sway > 0 ? 1 : 0)) % 3],
        X,
        Y,
        Z,
        d,
        h,
        d,
        'leaf',
        a,
        0.06 * variation,
      );
      if (snow)
        part(
          shape,
          0xebf7ff,
          X,
          Y + h * (0.091 + 0.026 * cos(a)),
          Z,
          d * (0.904 + 0.04 * sin(a)),
          h * 0.92,
          d * (0.869 + 0.054 * cos(a)),
          'powder',
          a,
          0.06 * variation,
        );
      if (snow && !detail && j < 3) {
        for (let n = 0; n < 4; n++) {
          const theta = a + n * 1.57;
          part(
            'crown',
            0xe8f5ff,
            X + 0.382 * d * cos(theta),
            Y - 0.162 * h,
            Z + 0.382 * d * sin(theta),
            d * 0.193,
            h * 0.123,
            d * 0.217,
            'powder',
            theta,
          );
        }
      }
    }
    return;
  }
  if (
    [
      'coconutPlantation',
      'philippineProvince',
      'coastalVillage',
      'oasis',
      'beach',
      'island',
      'jungle',
    ].includes(id)
  ) {
    const dx = size * (r() - 0.5) * 0.43,
      a = [x, y - 0.24, z],
      mid = [x + dx * 0.34, y + size * 0.45, z + twist * 0.3],
      top = [x + dx, y + size * 0.87, z + twist];
    beam(0x745039, a, mid, 0.32, 'bark', 'trunk');
    beam(0x93673d, mid, top, 0.246, 'bark', 'trunk');
    if (!detail)
      for (let j = 1; j <= 6; j++)
        part(
          'pole',
          0x543d2c,
          x + (dx * 0.34 * j) / 7,
          y - 0.24 + ((size * 0.45 + 0.24) * j) / 7,
          z + (twist * 0.3 * j) / 7,
          0.342,
          0.044,
          0.342,
        );
    const angle = r() * 6;
    const leaves = detail === 2 ? 7 : 11;
    for (let j = 0; j < leaves; j++) {
      const t = (j * 2 * PI) / leaves + angle + 0.077 * sin(j + variation),
        len = size * (0.375 + r() * 0.142 + 0.04 * variation);
      const shade = [0x216542, 0x64933e, 0x97ae48, 0x397f45][(j + (sway < 0 ? 2 : 0)) % 4];
      part(
        detail ? 'distantPalm' : 'palm',
        shade,
        ...top,
        len,
        len * 0.64,
        len * 0.34,
        'leaf',
        -t,
        ((j % 3) - 1) * 0.36 + 0.036 + 0.091 * sway,
        0.14 * sin(t),
      );
    }
    if (!detail)
      for (let s = -1; s <= 1; s++)
        part('ball', 0x875b25, top[0] + s * 0.18, top[1] - 0.18, top[2] + 0.15, 0.29, 0.34, 0.28);
    return;
  }
  if (id === 'alienPlanet') {
    beam(0x824474, [x, y - 0.22, z], [x, y + size * 0.68, z], 0.32, 'rock', 'trunk');
    part('ball', 0xf589da, x, y + size * 0.66, z, size * 0.76, size * 0.24, size * 0.76, 'leaf');
    part('ring', 0x81ffff, x, y + size * 0.66, z, size * 0.73, size * 0.73, 0.19, 'light', 0, 0, 1.56);
    return;
  }
  const summer = id === 'countryside' || id === 'farmland';
  const trunk = summer ? 0xf7f5de : magic ? 0x4a365e : 0x654336;
  beam(
    trunk,
    [x, y - size * 0.16, z],
    [x + lean, y + size * 0.62, z + twist],
    (0.115 + 0.009 * sway) * size,
    summer ? 'birch' : 'bark',
    'trunk',
  );
  const phase = r() * 6.28;
  if (!detail) {
    for (let n = 0; n < 4; n++) {
      const theta = phase + n * 1.57 + 0.35 * sin(n + x);
      beam(
        trunk,
        [x + cos(theta) * 0.137 * size, y - 0.031 * size, z + sin(theta) * 0.137 * size],
        [x + lean * 0.37, y + 0.115 * size, z + twist * 0.37],
        size * 0.052,
        summer ? 'birch' : 'bark',
        'trunk',
      );
    }
  }
  const greens = magic
    ? [0x4746a2, 0x7773ce, 0xd682e0, 0x48c9bd]
    : summer
      ? [0x407632, 0x609442, 0x74a643, variation > 0 ? 0x94b851 : 0x86ae4c]
      : [0x265d40, variation > 0 ? 0x408349 : 0x367854, 0x75a547, sway > 0 ? 0x96b54e : 0x84ae55];
  for (let k = 0; k < (detail === 2 ? 2 : 5); k++) {
    const a = phase + k * (1.49 + 0.08 * sway),
      offset = k === 0 ? 0 : (0.236 + 0.046 * variation + 0.036 * sin(a + twist)) * size;
    const X = x + lean + offset * cos(a),
      Y = y + size * (k === 0 ? 0.88 : 0.62 + 0.061 * (k % 3) + 0.057 * cos(a + variation)),
      Z = z + twist + offset * sin(a);
    if (!detail && k)
      beam(
        trunk,
        [x + 0.61 * lean, y + size * 0.32, z + 0.61 * twist],
        [X, Y, Z],
        0.053 * size,
        'bark',
        'trunk',
      );
    const d = size * (detail === 2 ? 0.91 : 0.64) * (1 + 0.096 * cos(a + variation));
    part(
      detail === 2
        ? 'crown'
        : !detail && (summer || k === 0 || k === 2)
          ? 'broadleaf'
          : k === 0 || k === 2 || !detail
            ? 'cluster'
            : 'canopy',
      greens[k === 0 ? 3 : k % 3],
      X,
      Y,
      Z,
      d,
      d * (summer ? 1.32 : 0.85 + 0.14 * sin(a)),
      d * (0.93 + 0.15 * cos(2 * a)),
      'foliage',
      a,
      0.18 * variation,
      0.13 * sway,
    );
    if (!detail || (detail === 1 && k % 2 === 0)) {
      for (const side of [-1, 1]) {
        const theta = a + side * 0.96;
        const length = d * (0.32 + 0.12 * sin(a + side));
        part(
          'crown',
          greens[(k + 1) % 4],
          X + cos(theta) * length,
          Y + d * (0.04 + 0.22 * sin(a + side)),
          Z + sin(theta) * length,
          d * (0.63 + 0.15 * sway),
          d * (0.46 + 0.09 * cos(theta)),
          d * 0.47,
          'leaf',
          theta,
          0.25 * sin(theta),
          0.19 * variation,
        );
      }
    }
    if (magic && detail === 0) {
      for (let n = 0; n < 4; n++) {
        const glow = 0.067 + 0.034 * sin(1.9 + n);
        part(
          'ball',
          n % 2 ? 0xffed87 : 0x99fff7,
          X + 0.54 * cos(a + n),
          Y - size * (0.28 + n * 0.062),
          Z + 0.45 * sin(n),
          glow,
          glow,
          glow,
          'light',
        );
      }
    }
  }
}
export function reef(b, x, y, z, r) {
  const tone = [0xfa6384, 0xff974e, 0xc972e6, 0xf3b43a][Math.floor(r() * 4)];
  b.shadow(x, y, z, 2, 1.74);
  b.part('stone', 0x347f87, x, y, z, 1.5, 0.85, 1, 'rock');
  for (let k = -2; k <= 2; k++) {
    const h = 0.47 + r(),
      a = [x + 0.14 * k, y + 0.22, z],
      d = [x + 0.37 * k, y + h, z + 0.13 * k];
    b.beam(tone, a, d, 0.127);
    b.beam(tone, d, [d[0], d[1] + 0.31, d[2]], 0.113);
    b.beam(tone, d, [d[0] + 0.21, d[1] + 0.18, d[2]], 0.094);
    if (!b.detail) b.part('ball', 0xffdcad, d[0], d[1] + 0.31, d[2], 0.131, 0.15, 0.13);
  }
  const fish = [0xffad30, 0xff742a, 0x67d0e3][Math.floor(r() * 3)];
  b.part('ball', fish, x + 0.62, y + 2.3, z, 0.58, 0.3, 0.14);
  if (!b.detail) {
    for (const k of [-1, 1]) {
      b.part('ball', 0xffefc2, x + 0.62 + k * 0.118, y + 2.3, z, 0.056, 0.285, 0.146);
      b.part(
        'cone',
        fish,
        x + 0.61,
        y + 2.3 + k * 0.174,
        z,
        0.22,
        0.177,
        0.085,
        'plain',
        0,
        k * 0.47 + (k < 0 ? PI : 0),
      );
    }
    for (let k = 0; k < 3; k++) {
      const h = 0.44 + 0.76 * r();
      b.part(
        'tuft',
        k % 2 ? 0x39978c : 0x75bb64,
        x - 0.49 + k * 0.527,
        y,
        z + 0.51,
        1.21,
        h,
        1.11,
        'leaf',
      );
    }
    for (let k = 0; k < 6; k++)
      b.part(
        'ring',
        0x89fafa,
        x + 0.9 + 0.09 * sin(k * 1.98),
        y + 2.53 + k * 0.162,
        z,
        0.081,
        0.081,
        0.043,
        'light',
      );
  }
  b.part('cone', 0xe05e34, x + 0.27, y + 2.3, z, 0.3, 0.24, 0.12, 'plain', 0, -1.57);
  b.part('ball', ink, x + 0.79, y + 2.34, z + 0.055, 0.057, 0.057, 0.057);
}
export function outcrop(b, x, y, z, s, color, r) {
  b.shadow(x, y, z, 1.98 * s, 1.55 * s);
  for (let i = 0; i < (b.detail === 2 ? 1 : 3); i++) {
    const d = s * (1 - i * 0.26);
    b.part(
      'stone',
      color,
      x + i * s * 0.21,
      y + 0.14 * d,
      z - i * s * 0.16,
      d * 1.37,
      d,
      d,
      'rock',
      r() * 6,
      r() * 0.4,
    );
  }
}
export function field(b, x, y, z, id) {
  const rice = id === 'riceFields';
  if (!rice) {
    b.box(0xffc539, x, y + 0.135, z, 5.6, 0.52, 5.6, 'wheat');
    if (b.detail < 2)
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          b.part(
            b.detail ? 'sparseGrain' : 'grain',
            0xffcc36,
            x + 1.86 * i,
            y,
            z + 1.86 * j,
            1.86,
            0.72,
            1.86,
          );
    return;
  }
  b.box(0x68b8ac, x, y + 0.01, z, 5.6, 0.29, 5.6, 'water');
  for (const side of [-1, 1]) {
    b.box(0x899337, x + 2.75 * side, y + 0.092, z, 0.12, 0.26, 5.6, 'grass');
    b.box(0x879a3c, x, y + 0.092, z + 2.75 * side, 5.6, 0.26, 0.12, 'grass');
  }
  for (let i = -3; i <= 3; i++) {
    b.box(i % 2 ? 0x8ba44c : 0xa6b250, x + i * 0.73, y + 0.195, z, 0.34, 0.185, 5.46, 'grass');
    if (!b.detail)
      for (let k = -4; k <= 4; k++)
        b.part(
          'tuft',
          0x90b145,
          x + i * 0.73,
          y + 0.212,
          z + k * 0.58,
          0.57,
          0.51,
          0.69,
          'leaf',
          0,
          0.19,
        );
  }
}
