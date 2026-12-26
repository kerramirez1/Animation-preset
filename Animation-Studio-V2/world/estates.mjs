import { plant } from './flora.mjs';
import { iron, oak, cream, brass, lamp, fence, fern, puddle, spray, barrel, crate } from './props.mjs';
import { wet } from './weather.mjs';
const { cos, sin, PI } = Math;
const sides = [-1, 1],
  stone = 0xbbac96,
  slate = 0x294365,
  red = 0xb6283b;

function roadside({ b, moving, r, w }) {
  b.box(0x484751, -2, -0.052, -4, 6.5, 0.1, 64, 'asphalt');
  for (const x of [-5.02, 1.02]) b.box(cream, x, 0.003, -4, 0.093, 0.008, 64);
  for (let z = -34; z < 28; z += 4) {
    b.box(0xffc83f, -2, 0.004, z, 0.105, 0.009, 2);
    if (wet(w)) puddle(b, -1 + r() * 1.6, 0.008, z, 1.36);
  }
  fence(b, 5, -0.05, -6, 32);
  // Each major limb forks at two different heights before the outer sprays.
  const x = 2.64,
    z = -3;
  b.shadow(x, 0, z, 5, 3.6);
  b.beam(0x69412a, [x, -0.34, z], [x - 0.38, 3.35, z], 1.01, 'bark', 'trunk');
  for (let k = 0; k < 12; k++) {
    const a = k * 2.4,
      dx = cos(a),
      dz = sin(a);
    b.beam(
      0x5a3523,
      [x + dx * 0.27, 0.61, z + dz * 0.27],
      [x + dx * 1.49, -0.11, z + dz * 1.49],
      0.31,
      'bark',
      'trunk',
    );
    b.beam(
      k % 2 ? 0x75442c : 0x573322,
      [x + dx * 0.46, 0, z + dz * 0.46],
      [x - 0.37 + dx * 0.335, 3.2, z + dz * 0.335],
      0.095,
      'bark',
    );
    const y = 1.91 + k * 0.129,
      R = 1.13 + r() * 0.73;
    const fork = [x - 0.38 + dx * R, y + 1.18, z + dz * R];
    b.beam(oak, [x - 0.29, y, z], fork, 0.348, 'bark', 'trunk');
    for (const sign of sides) {
      const tip = [
        fork[0] + dx + sign * dz * 0.88,
        fork[1] + 0.6 + r() * 1.39,
        fork[2] + dz - sign * dx * 0.88,
      ];
      b.beam(0x70513e, fork, tip, 0.19, 'bark', 'trunk');
      moving(
        'Oak spray',
        ...tip,
        (m) => {
          for (let i = 0; i < 5; i++) {
            const h = r(),
              s = 1.04 + r() * 1.3;
            m.part(
              i === 0 ? 'broadleaf' : i < 3 ? 'cluster' : 'canopy',
              [0x386333, 0x527d31, 0x80a733, 0x9ebc4a][Math.floor(h * 4)],
              r() * 1.9 - 0.94,
              h * 1.16,
              r() * 1.7 - 0.85,
              s,
              s * 0.69,
              s * 0.95,
              'leaf',
              a + i,
            );
          }
        },
        (g, t) =>
          (g.rotation.z = sin(t * 1.51 + a) * (['wind', 'storm'].includes(w.weather) ? 0.109 : 0.032)),
      );
    }
  }
  for (let j = 0; j < 167; j++) {
    const a = j * 2.4,
      d = 1.2 + 3.6 * r(),
      X = x + cos(a) * d;
    b.part(
      'litter',
      j % 2 ? 0xb9863c : 0x857332,
      X,
      X < 1.24 ? 0.018 : -0.049,
      z + sin(a) * d,
      0.16,
      0.13,
      0.096,
      'leaf',
      j,
    );
  }
  spray(b, x, 1, z, 'pollen', 0xfde895, 34, 4);
}
function keep({ b, id, moving }) {
  const royal = id === 'royalCourtyard',
    fort = id === 'fortress',
    wall = fort ? 0x806f63 : stone;
  b.box(wall, 0, -0.09, -4, 21, 0.18, 32, 'tile');
  b.box(red, 0, 0.012, -4, 2.81, 0.018, 20, 'linen');
  for (const s of sides) {
    b.box(brass, 1.29 * s, 0.023, -4, 0.05, 0.008, 20);
    b.box(wall, 6.7 * s, 2.54, -9, 9, 5.1, 2.88, 'brick');
    for (let j = 0; j < 10; j++) b.box(wall, (2.74 + j * 0.89) * s, 5.52, -9, 0.56, 0.85, 2.84, 'brick');
    for (let j = 0; j < 3; j++) {
      const x = s * [3.96, 8.46, 2.05][j],
        z = [-7, -3, -15][j],
        h = [8.8, 6.59, 11.85][j] - (fort ? 1.36 : 0);
      b.part('pole', wall, x, h / 2, z, 3.81, h, 3.81, 'brick');
      for (const Y of [0.26, h * 0.56, h - 0.26, h]) b.part('pole', cream, x, Y, z, 4, 0.19, 4, 'rock');
      if (!fort) {
        b.part('cone', slate, x, h + 2, z, 4.36, 4, 4.36, 'slate');
        b.part('ball', brass, x, h + 4, z, 0.38, 0.38, 0.38);
        b.beam(iron, [x, h + 4, z], [x, h + 5.68, z], 0.065);
        moving(
          'Pennant',
          x,
          h + 5.28,
          z,
          (m) => m.box(red, 0.71, 0, 0, 1.42, 0.63, 0.047, 'linen'),
          (g, t) => (g.rotation.y = 0.35 * sin(2.5 * t + x)),
        );
      } else
        for (let k = 0; k < 12; k++)
          b.box(
            wall,
            x + 1.66 * sin((k * PI) / 6),
            h + 0.35,
            z + 1.66 * cos((k * PI) / 6),
            0.58,
            0.8,
            0.57,
            'brick',
            (k * PI) / 6,
          );
      for (const Y of [h * 0.38, h * 0.79]) {
        b.box(iron, x, Y, z + 1.91, 0.39, 1.25, 0.06);
        b.part('arch', cream, x, Y + 0.62, z + 1.94, 0.65, 0.68, 1);
        b.box(0xffb950, x, Y, z + 1.95, 0.19, 1.04, 0.03, 'lamp');
      }
    }
    b.box(red, s * 2.93, 4.23, -5.13, 1.05, 3.62, 0.07, 'linen');
    b.box(brass, s * 2.93, 4.62, -5.08, 0.62, 0.62, 0.05, 'patina', 0, PI / 4);
    for (let j = 0; j < 5; j++) {
      const z = -3.9 + j * 2.96,
        x = s * (royal ? 4.12 : 3);
      b.box(wall, x, 0.54, z, 0.55, 1.08, 0.55, 'brick');
      lamp(b, x, 1.08, z, 0xffa442, 1.35);
      if (royal) {
        b.part('pole', cream, x, 0.5, z - 1, 0.85, 1, 0.85, 'rock');
        b.part('canopy', 0x427538, x, 1.51, z - 1, 1.4, 1.51, 1.4, 'leaf');
      }
    }
  }
  b.box(wall, 0, 6.82, -7.02, 5.6, 2.62, 1.56, 'brick');
  for (let j = -3; j <= 3; j++) b.box(cream, j * 0.76, 8.46, -6.99, 0.49, 0.81, 1.52, 'rock');
  b.box(slate, 0, 6.81, -6.15, 1.24, 1.24, 0.09, 'wood', 0, 0.785);
  b.part('ring', brass, 0, 6.81, -6.07, 0.92, 0.92, 0.81, 'patina');
  b.part('ball', red, 0, 6.81, -6, 0.46, 0.46, 0.21);
  b.part('arch', cream, 0, 3, -6.32, 5.35, 5, 4, 'rock');
  for (let i = -8; i <= 8; i++) {
    const a = i * 0.176;
    b.box(
      i === 0 ? cream : wall,
      sin(a) * 2.46,
      3 + cos(a) * 2.46,
      -6.09,
      0.42,
      0.63,
      0.63,
      'rock',
      0,
      -a,
    );
  }
  b.box(wall, 0, 3.26, -17, 14, 6.55, 3, 'brick');
  for (const x of [-4, -2, 0, 2, 4]) {
    b.box(slate, x, 2.81, -15.42, 1.2, 4.19, 0.2, 'wood');
    b.part('arch', cream, x, 4.85, -15.3, 1.52, 1.64, 1, 'rock');
    b.box(brass, x, 2.8, -15.28, 0.08, 4.22, 0.09, 'patina');
  }
  if (royal)
    for (const s of sides) {
      b.box(cream, s * 2.69, 0.14, 0.14, 1.29, 0.37, 7.66, 'rock');
      b.box(0x4287a3, s * 2.69, 0.35, 0.14, 1.12, 0.09, 7.56, 'water');
      for (const z of [-2, 0, 2]) {
        b.part('pole', cream, s * 2.69, 0.55, z, 0.39, 0.6, 0.39, 'rock');
        spray(b, s * 2.69, 0.84, z, 'spray', 0xd2fbff, 16, 0.17);
      }
    }
  b.part('hipped', slate, 0, 6.54, -17, 4, 3.4, 15, 'slate', PI / 2);
  moving(
    'Portcullis',
    0,
    0,
    -6.82,
    (m) => {
      for (let j = -5; j <= 5; j++) m.box(iron, 0.39 * j, 2.42, 0, 0.087, 4.75, 0.12, 'wornSteel');
      for (let i = 0; i < 5; i++) m.box(iron, 0, i + 0.55, 0, 4.1, 0.13, 0.16, 'wornSteel');
    },
    (g, t, u, c) => (g.position.y = 3.55 * c),
  );
}
function houses({ b, id, moving, light, r }) {
  const snow = id === 'snowyNeighborhood',
    trim = 0xf9eccb;
  for (let i = -2; i <= 2; i++) {
    const x = i * 10.6,
      z = -8.3 - 1.2 * Math.abs(i),
      paint = [0x59858d, 0xae4945, 0x396981, 0xde9446, 0x859553][i + 2];
    b.shadow(x, 0, z, 12, 9);
    b.box(paint, x, 2.88, z, 8.8, 5.86, 6, 'plaster');
    for (let n = 0; n < 27; n++) b.box(paint, x, 0.21 + n * 0.21, z + 3, 8.77, 0.029, 0.055, 'wood');
    for (const Y of [0.19, 3, 5.84]) b.box(trim, x, Y, z, 9, 0.16, 6.22, 'wood');
    b.part('mansard', snow ? 0xe5f4ff : slate, x, 5.92, z, 9.72, 2.13, 6.81, snow ? 'powder' : 'slate');
    b.box(0x994329, x + 2.85, 7.74, z, 1.12, 2.81, 0.93, 'brick');
    b.box(stone, x + 2.85, 9.16, z, 1.32, 0.25, 1.16, 'rock');
    if (snow) spray(b, x + 2.85, 9.31, z, 'smoke', 0xf8fcff, 21, 0.43);
    for (const s of sides) {
      for (const Y of [1.58, 4.39]) {
        const X = x + s * 2.47;
        b.box(trim, X, Y, z + 3.08, 1.69, 2.06, 0.16, 'wood');
        b.box(0x6194b1, X, Y, z + 3.18, 1.44, 1.81, 0.071, 'glass');
        for (const j of sides) b.box(iron, X + j * 1.03, Y, z + 3.12, 0.36, 1.94, 0.11, 'wood');
        b.box(trim, X, Y, z + 3.23, 1.43, 0.066, 0.081);
        b.box(trim, X, Y, z + 3.23, 0.072, 1.84, 0.08);
        b.box(trim, X, Y - 1, z + 3.22, 1.95, 0.13, 0.45);
      }
      b.box(trim, x + s * 1.51, 1.55, z + 4.56, 0.22, 3, 0.22, 'wood');
      lamp(b, x + s * 1.06, 1.7, z + 3.36);
    }
    b.part(
      'pitched',
      snow ? 0xeaf4fc : slate,
      x,
      2.89,
      z + 3.84,
      3.82,
      0.91,
      2.67,
      snow ? 'powder' : 'slate',
    );
    b.box(trim, x, 1.41, z + 3.16, 1.79, 2.7, 0.21);
    b.box(iron, x, 1.36, z + 3.29, 1.55, 2.47, 0.06);
    moving(
      'Front door',
      x - 0.75,
      0.18,
      z + 3.35,
      (m) => {
        m.box(red, 0.75, 1.2, 0, 1.5, 2.4, 0.09, 'wood');
        for (const y of [0.62, 1.68]) m.box(0x872534, 0.75, y, 0.058, 1.19, 0.85, 0.05, 'wood');
        m.part('ball', brass, 1.32, 1.1, 0.13, 0.13, 0.13, 0.13);
      },
      (g, t, u, c) => (g.rotation.y = i ? 0 : -1.12 * c),
    );
    b.box(stone, x, 0.06, z + 4, 3.6, 0.26, 2.15, 'concrete');
    b.box(stone, x, 0.008, z + 5.28, 3, 0.128, 0.55, 'concrete');
    b.box(0xa69f95, x, -0.034, z + 12.52, 2.41, 0.068, 14, 'tile');
    for (const s of sides) fence(b, x + s * 3.37, 0, z + 6, 4, true, true);
    if (!i) {
      light(-1, 2.18, z + 4, 0xffad59, 6);
      if (!snow) {
        b.part('pole', paint, -3.25, 3.42, z + 2.34, 3.17, 6.99, 3.17, 'plaster');
        b.part('cone', slate, -3.25, 8.26, z + 2.34, 3.88, 3.12, 3.88, 'slate');
        b.part('ball', brass, -3.25, 9.88, z + 2.34, 0.27, 0.33, 0.27);
        for (const y of [0.31, 3.08, 6.73])
          b.part('pole', trim, -3.25, y, z + 2.34, 3.51, 0.23, 3.51, 'wood');
        for (const y of [1.67, 4.97])
          for (const a of [-0.71, 0, 0.71]) {
            const X = -3.25 + 1.54 * sin(a),
              Z = z + 2.34 + 1.54 * cos(a);
            b.box(trim, X, y, Z, 0.91, 1.85, 0.17, 'wood', a);
            b.box(0x6aa1bd, X + 0.09 * sin(a), y, Z + 0.09 * cos(a), 0.71, 1.61, 0.055, 'glass', a);
          }
      }
    }
    if (snow)
      for (let n = 0; n < 21; n++)
        b.part('pillow', 0xe6efff, x + (r() - 0.5) * 8, 0.04, z + 5.9 + r(), 1.24, 0.45, 0.95, 'powder');
  }
}
function churchyard({ b, w, r, id, moving, light }) {
  const mine = id === 'excavationSite';
  if (w.cutaway) {
    let y = 0;
    for (const [h, color, type] of [
      [0.19, 0x658139, 'grass'],
      [0.49, 0x573929, 'trail'],
      [0.99, 0x8d5230, 'strata'],
      [1.65, 0xae7144, 'strata'],
      [1.84, 0x7b5242, 'rock'],
      [2.24, 0x463735, 'rock'],
    ]) {
      const cavity = y <= -1.66 && y > -5;
      if (cavity) {
        for (const s of sides) b.box(color, s * 10.15, y - h / 2, -12, 15.7, h, 24, type);
        b.box(0x372b26, 0, y - h / 2, -14, 4.6, h, 20, type);
      } else b.box(color, 0, y - h / 2, -12, 36, h, 24, type);
      for (let i = 0; i < 54; i++) {
        const x = r() * 18 - 9;
        if (cavity && Math.abs(x) < 2.3) continue;
        const d = 0.06 + r() * 0.26;
        b.part(
          'pebble',
          i % 2 ? stone : 0x412f28,
          x,
          y - h * r(),
          0,
          d,
          d * 0.61,
          d * 0.56,
          'rock',
          0,
          r(),
        );
      }
      y -= h;
    }
    for (const x of [-2.18, 2.18]) b.box(oak, x, -3.46, -0.25, 0.25, 3.56, 0.37, 'wood');
    b.box(oak, 0, -1.85, -0.24, 4.66, 0.27, 0.42, 'wood');
    for (let i = 0; i < 16; i++)
      b.box(0x614332, -2.18 + i * 0.29, -3.51, -3.88, 0.27, 3.61, 0.12, 'wood');
    b.box(oak, 1.52, -4.72, -0.73, 0.42, 0.89, 0.44, 'wood');
    lamp(b, 1.52, -4.27, -0.73, 0xff9b37, 1.34);
    light(1.42, -3.87, -0.3, 0xff994c, 8, 5, true);
    if (mine) {
      for (let i = 0; i < 4; i++)
        crate(b, -1.45 + (i % 2) * 0.87, -5.16 + Math.floor(i / 2) * 0.84, -1.59, 0.84);
      barrel(b, 0.77, -5.16, -1.54, red, 1.26);
      for (const x of [-0.32, 0.32]) b.box(oak, x, -2.04, -0.19, 0.09, 5.98, 0.1, 'wood');
      for (let j = 0; j < 14; j++) b.box(oak, 0, 0.65 - j * 0.42, -0.16, 0.76, 0.075, 0.12, 'wood');
      moving(
        'Ore hoist',
        1.13,
        0,
        -0.46,
        (m) => {
          m.beam(iron, [0, 0, 0], [0, 6, 0], 0.042);
          barrel(m, 0, -0.71, 0, brass, 0.75);
        },
        (g, t, u, c) => (g.position.y = -3.54 + c * 3.62),
      );
      return;
    }
    b.box(0x80371e, 0, -3.83, -0.79, 2.86, 0.87, 1.26, 'wood');
    for (const x of [-1.18, -0.67, 0.67, 1.18])
      b.box(brass, x, -3.83, -0.15, 0.093, 0.85, 0.07, 'patina');
    for (const x of [-1.17, 1.17]) b.box(oak, x, -4.71, -0.8, 0.24, 0.91, 0.94, 'wood');
    moving(
      'Coffin lid',
      0,
      -3.39,
      -1.42,
      (m) => {
        m.box(oak, 0, 0, 0.64, 3, 0.17, 1.35, 'wood');
        m.box(brass, 0, 0.09, 0.68, 1.24, 0.04, 0.17);
        m.box(brass, 0.29, 0.09, 0.68, 0.16, 0.04, 0.69);
      },
      (g, t, u, c) => (g.rotation.x = -c * 1.12),
    );
    light(-1, -3, -0.38, 0xffc887, 4);
  }
  fence(b, 0, 0, -11, 32, true, true);
  for (let j = 0; j < 4; j++)
    for (let k = -4; k <= 4; k++) {
      const x = k * 2.63 + r() * 0.28,
        z = -2 - j * 2.59;
      if (!k && !j) continue;
      b.box(stone, x, 0.56, z, 0.82, 1.19, 0.21, 'rock', 0, r() * 0.21 - 0.1);
      b.part('ball', stone, x, 1.14, z, 0.82, 0.57, 0.198, 'rock');
      b.box(iron, x, 0.81, z + 0.13, 0.075, 0.51, 0.04);
      b.box(iron, x, 0.89, z + 0.13, 0.35, 0.07, 0.05);
      b.box(0x918778, x, 0.083, z, 1.16, 0.18, 0.51, 'rock');
      fern(b, x + 0.51, 0, z + 0.31, 0.61);
    }
  const x = w.cutaway ? 0.85 : 0,
    z = w.cutaway ? 0.14 : -0.51;
  if (w.cutaway) b.box(oak, x + 0.42, 0.06, -0.14, 0.34, 0.17, 0.88, 'wood');
  b.box(oak, x + 0.42, 1.13, z, 0.16, 2.25, 0.17, 'wood');
  b.box(oak, x + 0.11, 2.2, z, 0.94, 0.14, 0.16, 'wood');
  const bell = moving(
    'Bell',
    x,
    2.09,
    z,
    (m) => {
      m.part('trunk', brass, 0, -0.27, 0, 0.48, 0.46, 0.48, 'patina');
      m.part('pole', brass, 0, -0.49, 0, 0.56, 0.066, 0.56, 'patina');
      m.beam(oak, [0, 0, 0], [-0.33, 0, 0], 0.066);
    },
    (g, t, u, c) => (g.rotation.z = 0.68 * sin(c * PI * 8) * sin(c * PI)),
  );
  moving(
    'Clapper',
    0,
    -0.16,
    0,
    (m) => {
      m.part('ball', iron, 0, -0.39, 0, 0.134, 0.14, 0.134);
      m.beam(iron, [0, 0, 0], [0, -0.39, 0], 0.041);
    },
    (g, t, u, c) => (g.rotation.z = -bell.rotation.z * 0.71),
    bell,
  );
  const anchor = w.cutaway ? -3.37 : 0.33;
  if (w.cutaway) {
    b.beam(brass, [x - 0.33, anchor, z], [x - 0.33, anchor, -0.18], 0.057, 'patina');
    b.part('ring', brass, x - 0.33, anchor, -0.16, 0.17, 0.17, 0.31);
  }
  moving(
    'Bell cord',
    x,
    anchor,
    z,
    (m) => m.beam(cream, [0, 0, 0], [0, 1, 0], 0.045, 'linen'),
    (g) => {
      const a = bell.rotation.z,
        dx = -0.33 * cos(a) + 0.33,
        dy = 2.09 - 0.33 * sin(a) - anchor;
      g.position.x = x - 0.33;
      g.scale.y = Math.hypot(dx, dy);
      g.rotation.z = -Math.atan2(dx, dy);
    },
  );
  b.beam(oak, [-1, 0, -0.43], [-1.64, 1.53, -0.43], 0.058, 'wood');
  b.box(iron, -1.02, 0.13, -0.43, 0.32, 0.43, 0.063, 'wornSteel', 0, 0.39);
  b.part('ring', oak, -1.67, 1.61, -0.43, 0.27, 0.25, 0.35, 'wood');
}
export function estate(ctx) {
  const { w, id, b, r } = ctx;
  const grand = ['castle', 'fortress', 'royalCourtyard'].includes(id);
  if (grand) keep(ctx);
  else if (id === 'highwayOak') roadside(ctx);
  else if (id === 'victorianHouse' || id === 'snowyNeighborhood') houses(ctx);
  else churchyard(ctx);
  for (let j = 0; j < 29; j++) {
    const x = r() * 34 - 17,
      z = -13 - r() * 9;
    if (id === 'highwayOak' && x > -5.94 && x < 1.7) continue;
    plant(b, w.snow ? 'snowyForest' : 'forest', x, w.cutaway ? 0 : -0.07, z, 4 + r() * 5, r);
  }
  if (grand) return;
  for (let j = 0; j < 1850; j++) {
    const x = r() * 24 - 12,
      z = (w.cutaway ? 0 : 8) - r() * (w.cutaway ? 12 : 21);
    if ((id === 'victorianHouse' || id === 'snowyNeighborhood') && z < -2.18) continue;
    if (id === 'highwayOak' ? x > -5.34 && x < 1.33 : !w.cutaway && Math.abs(x) < 1.25) continue;
    const h = 0.1 + 0.32 * r() + 0.09 * sin(x + z);
    b.part(
      'tuft',
      w.snow ? 0xbdd2df : j % 3 ? 0x637b3a : 0x95a349,
      x,
      w.cutaway ? 0 : -0.069,
      z,
      0.42,
      h,
      0.43,
      'grass',
      r() * 6.28,
    );
    if (j % 17 === 0) b.part('pebble', stone, x, w.cutaway ? 0 : -0.048, z, 0.14, 0.11, 0.24, 'rock');
  }
}
