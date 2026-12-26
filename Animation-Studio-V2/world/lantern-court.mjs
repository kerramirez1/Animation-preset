// A walkable, instanced stage. The recesses and projecting eaves create
// parallax as the camera arcs between the stone lanterns.
const { sin, cos, PI } = Math;
const ink = 0x23182c,
  red = 0x9d2e33,
  bronze = 0xed9844,
  slate = 0x483558;
const sides = [-1, 1];
function pavilion(b, x, y, z, width) {
  const bay = width / 6;
  b.box(ink, x, y + 1.81, z - 1.3, width, 3.62, 2.6, 'wood');
  for (let i = -3; i <= 3; i++) {
    const X = x + i * bay;
    b.part('pole', red, X, y + 1.94, z + 0.44, 0.23, 3.88, 0.23, 'wood');
    for (const h of [0.23, 3.26, 3.62]) {
      b.part('pole', bronze, X, y + h, z + 0.44, 0.278, 0.092, 0.278, 'patina');
      b.box(ink, X, y + h + 0.09, z + 0.44, 0.32, 0.091, 0.31, 'wood');
    }
    if (i === 3) continue;
    const a = X + bay / 2;
    b.box(i % 2 ? 0xab695a : 0x895451, a, y + 1.8, z + 0.02, bay * 0.85, 2.37, 0.04, 'light');
    for (let j = -2; j < 3; j++) {
      b.box(ink, a + bay * j * 0.145, y + 1.8, z + 0.069, 0.034, 2.41, 0.058, 'wood');
      b.box(ink, a, y + 1.8 + j * 0.45, z + 0.089, bay * 0.88, 0.045, 0.065, 'wood');
    }
    for (const s of sides)
      b.beam(
        red,
        [a + s * bay * 0.47, y + 2.92, z + 0.44],
        [a + s * bay * 0.24, y + 3.56, z + 0.44],
        0.12,
        'wood',
        'box',
      );
  }
  for (const h of [0.39, 3.36, 3.73]) b.box(red, x, y + h, z + 0.52, width + 0.36, 0.21, 0.38, 'wood');
  b.box(bronze, x, y + 3.57, z + 0.72, width + 0.43, 0.056, 0.14, 'patina');
  // Curved roof profile with tubular ridges and a fine gilt line along each eave.
  const n = Math.ceil(width * 3.6),
    span = width * 0.5 + 0.94;
  for (let tier = 0; tier < 2; tier++) {
    const d = span * (tier ? 0.69 : 1),
      h = y + 3.82 + tier * 1.36;
    if (tier) b.box(red, x, h - 0.37, z - 1, d * 1.63, 1.1, 2.1, 'wood');
    const pt = (u, v) => [
      x + u * d * (1 - 0.23 * v),
      h + 1.14 * v * v + 0.49 * u ** 6 * (1 - v),
      z + 1.28 - 2.54 * v,
    ];
    for (let i = -n; i < n; i++) {
      const u = i / n;
      for (let k = 0; k < 4; k++) {
        const a = pt(u, k / 4),
          c = pt(u, (k + 1) / 4);
        b.beam(i % 3 === 0 ? 0x503757 : slate, a, c, 0.19, 'tile');
      }
      const a = pt(u, 0),
        c = pt(u + 1 / n, 0);
      b.beam(ink, a, c, 0.238, 'wood', 'box');
      b.beam(bronze, [a[0], a[1] - 0.089, a[2] + 0.12], [c[0], c[1] - 0.089, c[2] + 0.12], 0.033, 'patina');
    }
    b.box(ink, x, h + 1.17, z - 1.25, d * 1.75, 0.22, 0.27, 'tile');
    for (const s of sides)
      b.part('ball', bronze, x + s * d * 0.86, h + 1.32, z - 1.25, 0.25, 0.46, 0.25, 'patina');
  }
  b.box(ink, x, y + 3.52, z + 0.87, 1.73, 0.72, 0.22, 'wood');
  for (const s of sides) b.box(bronze, x, y + 3.52 + s * 0.317, z + 0.992, 1.67, 0.042, 0.043, 'patina');
  for (let i = -1; i <= 1; i++)
    b.box(bronze, x + i * 0.45, y + 3.52, z + 1.01, 0.236, 0.236, 0.056, 'patina', 0, 0.785);
}
function lantern(b, x, y, z, scale) {
  const s = scale;
  b.part('ball', 0xff6829, x, y, z, 0.51 * s, 0.67 * s, 0.51 * s, 'light');
  for (let k = -3; k <= 3; k++) {
    const d = s * 0.51 * Math.sqrt(1 - (k / 3.7) ** 2);
    b.part('pole', k % 3 ? 0xdb5323 : ink, x, y + k * 0.091 * s, z, d + 0.01, 0.016 * s, d + 0.01, 'wood');
  }
  b.part('pole', bronze, x, y - 0.405 * s, z, 0.038 * s, 0.213 * s, 0.038 * s, 'patina');
  b.part('pole', red, x, y - 0.56 * s, z, 0.067 * s, 0.24 * s, 0.067 * s, 'linen');
}

export function lanternCourt({ b, r, moving, light }) {
  b.box(ink, 0, -0.114, 0, 44, 0.18, 44, 'slate');
  const stones = [0xad8380, 0x896e84, 0xa77f83, 0x97717d, 0xb18783];
  for (let j = -14; j < 17; j++)
    for (let i = -8; i <= 8; i++) {
      const x = 1.43 * (i + 0.5 * (j % 2)),
        z = 0.747 * j;
      b.part('panel', stones[Math.floor(r() * stones.length)], x, -0.056, z, 1.424, 0.112, 0.74, 'slate');
      if (r() < 0.26)
        b.beam(ink, [x - 0.59, 0.002, z - 0.32], [x - 0.42 + r() * 0.33, 0.002, z - 0.056], 0.011, 'matte');
    }
  for (let j = 0; j < 3; j++) b.box(0x6c4853, 0, j * 0.15 + 0.06, -3.27 - j * 0.45, 18, 0.15, 0.48, 'slate');
  pavilion(b, 0, 0.45, -5.39, 11.4);
  for (const x of [-2.64, 2.64])
    b.part('ray', 0xffae83, x, 2.36, -3.81, 1.34, 4.38, 1, 'shaft', 0, -0.28);
  for (const s of sides) {
    pavilion(b, s * 10, 1.3, -9.5, 8);
    for (let i = 0; i < 3; i++) {
      const x = s * (1.44 + 1.86 * i),
        y = 3.18 + 0.17 * i;
      b.part('pole', ink, x, y + 0.57, -4.32, 0.022, 1.12, 0.022);
      lantern(b, x, y, -4.32, 1);
    }
    for (let j = 0; j < 9; j++) {
      const x = s * (6 + 6 * r()),
        z = -12 - r() * 9,
        h = 6 + 9 * r();
      b.box(0x4b3958, x, h * 0.5, z, 3.1, h, 2.84, 'brick');
      for (let a = 1; a < h - 1; a += 1.04)
        for (let k = -1; k <= 1; k++)
          b.box(0xc58366, x + k * 0.78, a, z + 1.43, 0.48, 0.56, 0.02, r() < 0.32 ? 'light' : 'glass');
    }
    for (let i = 0; i < 3; i++) {
      const x = s * (3.52 + 1.31 * i),
        z = -2.44 + i * 2.6;
      const fork = [x + s * 0.28, 2.13, z];
      b.beam(ink, [x, 0, z], fork, 0.32, 'bark', 'trunk');
      for (let j = 0; j < 9; j++) {
        const X = x + 2.12 * (r() - 0.5),
          Y = 3.14 + r() * 1.76,
          Z = z + 2 * r() - 1;
        b.beam(ink, fork, [X, Y, Z], 0.086, 'bark');
        b.part('crown', [0xba2547, 0xf46244, 0xe0383f, 0xff9060][j % 4], X, Y, Z, 1.72, 1.24, 1.64, 'leaf');
      }
      b.shadow(x, 0, z, 2, 1);
    }
    for (const z of [-1.86, 2.63]) {
      const x = s * 2.74;
      b.box(slate, x, 0.22, z, 0.436, 0.44, 0.44, 'slate');
      b.part('pole', ink, x, 0.57, z, 0.24, 0.31, 0.24, 'slate');
      lantern(b, x, 0.92, z, 0.81);
      b.part('cone', ink, x, 1.36, z, 0.76, 0.34, 0.76, 'tile');
      b.part('ball', bronze, x, 1.58, z, 0.126, 0.2, 0.126, 'patina');
      b.shadow(x, 0, z, 0.86, 0.73);
    }
  }
  // Petals at rest, loose chips and the inlaid gold sparring circle.
  for (let i = 0; i < 224; i++) {
    const x = 12 * r() - 6,
      z = 9 * r() - 3.8;
    if (i % 5)
      b.part('ball', i % 3 ? 0xef5063 : 0xffad50, x, 0.012, z, 0.063, 0.018, 0.118, 'matte', r() * PI);
    else b.part('panel', slate, x, 0.019, z, 0.12, 0.043, 0.085, 'slate', PI * r());
  }
  for (const radius of [2.06, 2.14]) {
    const p = (i) => [radius * cos((i * PI) / 56), 0.006, radius * sin((i * PI) / 56)];
    for (let i = 0; i < 112; i++) if (i % 28 < 26) b.beam(bronze, p(i), p(i + 1), 0.015, 'patina');
  }
  for (let i = 0; i < 34; i++) {
    const x = 8 * r() - 4,
      z = r() * 5 - 3.6,
      phase = r() * 7,
      speed = 0.55 + r() * 0.48;
    moving(
      'Falling blossom ' + i,
      x,
      0,
      z,
      (m) => {
        m.part('ball', i % 3 ? 0xff6770 : 0xffbd51, 0, 0, 0, 0.072, 0.022, 0.113, 'matte');
      },
      (g, t) => {
        g.position.set(
          x + 0.54 * sin(t * 1.4 + phase),
          6.9 - ((phase + t * speed) % 7),
          z + 0.46 * cos(t + phase),
        );
        g.rotation.set(t * 2 + phase, t + phase, 3 * t);
      },
    );
  }
  light(-2.75, 2.33, 0.93, 0x67caff, 9, 5);
  light(2.46, 2.85, 1.37, 0xff8746, 14, 5.6);
  light(0, 2.75, -3.56, 0xff4328, 19, 5, true);
  light(0, 3.7, 2.4, 0xffc18e, 12, 7);
}
