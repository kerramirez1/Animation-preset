import { iron, oak, cream, brass, lamp, barrel, crate, fern, cable, spray } from './props.mjs';
import { districtOf } from './districts.mjs';
const teal = 0x146877,
  white = 0xeff4f2,
  red = 0xb43438,
  blue = 0x296098,
  gold = 0xffaf29,
  slate = 0x253a51;
const sides = [-1, 1],
  { sin, cos, PI } = Math;
export function seat(b, x, z, c) {
  b.shadow(x, 0, z, 1.21, 1.24);
  b.part('cushion', c, x, 0.55, z, 0.89, 0.2, 0.86, 'linen');
  b.part('cushion', c, x, 1.04, z - 0.38, 0.9, 1.14, 0.21, 'linen', 0, 0, -0.11);
  b.part('pillow', cream, x, 1.41, z - 0.22, 0.52, 0.23, 0.11, 'linen');
  for (const s of sides) b.box(iron, x + s * 0.334, 0.26, z, 0.077, 0.52, 0.57, 'patina');
}
export function counter(b, x, z, width, color) {
  b.shadow(x, 0, z, width * 1.38, 1.77);
  b.box(color, x, 0.52, z, width, 1, 0.79, 'wood');
  b.box(cream, x, 1.04, z, width + 0.12, 0.106, 0.96, 'tile');
  for (const y of [0.11, 0.84]) b.box(brass, x, y, z + 0.409, width, 0.049, 0.04, 'patina');
  for (let i = 0; i < width * 3; i++)
    b.box(oak, x - width / 2 + 0.11 + i * 0.32, 0.48, z + 0.42, 0.038, 0.53, 0.035, 'wood');
}
export function stock(b, x, z, n, produce = false) {
  const colors = [red, teal, gold, blue, 0x7ca739, 0xf77c3a];
  for (let j = 0; j < n; j++) {
    const X = x + 0.245 * (j - (n - 1) / 2),
      c = colors[(j * 7 + Math.round(Math.abs(z) * 6)) % 6];
    if (produce) {
      for (let k = 0; k < 3; k++)
        b.part(
          'ball',
          c,
          X,
          1.19 + (k === 2 ? 0.146 : 0),
          z + 0.18 * (k % 2),
          0.245,
          0.23,
          0.24,
          'matte',
        );
    } else {
      b.part('pole', c, X, 1.29, z, 0.19, 0.39, 0.19);
      b.part('pole', cream, X, 1.28, z, 0.198, 0.14, 0.198, 'linen');
      b.part('pole', iron, X, 1.496, z, 0.142, 0.042, 0.142, 'patina');
    }
  }
}
export function screen(b, x, y, z, w = 1.56) {
  b.box(iron, x, y, z, w, w * 0.66, 0.112, 'wornSteel');
  b.box(0x133651, x, y, z + 0.069, w * 0.92, w * 0.56, 0.032, 'lamp');
  for (let j = 0; j < 22; j++) {
    const p = j % 8,
      h = p === 4 ? 0.18 : p === 5 ? -0.07 : 0.01 * sin(j * 3);
    b.box(
      0x5bffb8,
      x + (j - 10.5) * w * 0.04,
      y + w * h * 0.54,
      z + 0.091,
      0.038 * w,
      (0.017 + Math.abs(h)) * w,
      0.013,
      'lamp',
    );
  }
}
export function medical({ b, id, moving, light }) {
  const surgery = id === 'operatingRoom',
    urgent = id === 'emergencyRoom',
    ward = id === 'hospital';
  const c = urgent ? red : teal;
  for (const y of [2.6, 3.14]) b.box(c, -0.4, y, -5.27, 4.46, 0.102, 0.042);
  for (const s of sides)
    b.box(c, -0.4, 2.88, -5.16, s < 0 ? 0.38 : 1.33, s > 0 ? 0.38 : 1.36, 0.13, 'lamp');
  if (id === 'clinic') {
    counter(b, -0.48, -2.86, 3.29, teal);
    screen(b, 0.26, 1.64, -3, 0.97);
    stock(b, -1.35, -2.8, 3);
  } else
    for (const x of ward ? [-1.53, 1.53] : [0]) {
      const z = -2.38;
      b.shadow(x, 0, z, 2.15, 3.64);
      b.box(iron, x, 0.66, z, 1.37, 0.17, 2.58, 'patina');
      b.part('cushion', white, x, 0.8, z, 1.33, 0.22, 2.51, 'linen');
      b.part('cushion', surgery ? teal : 0x69aec8, x, 0.93, z + 0.38, 1.37, 0.16, 1.76, 'linen');
      b.part('pillow', white, x, 1, z - 0.86, 1.06, 0.28, 0.58, 'linen');
      for (const sign of sides) {
        b.box(iron, x + sign * 0.68, 1.09, z, 0.05, 0.07, 1.68, 'patina');
        for (const j of sides) {
          b.box(iron, x + sign * 0.58, 0.64, z + j * 0.85, 0.066, 0.93, 0.066, 'patina');
          b.part(
            'ring',
            slate,
            x + sign * 0.58,
            0.14,
            z + j * 0.85,
            0.28,
            0.28,
            0.49,
            'wornSteel',
            PI / 2,
          );
        }
      }
    }
  b.box(iron, -1.66, 1.02, -3.81, 0.09, 2.1, 0.086, 'patina');
  screen(b, -1.66, 2, -3.76, 1.25);
  b.beam(iron, [1.53, 0, -2], [1.53, 2.83, -2], 0.05);
  b.box(iron, 1.53, 2.81, -2, 0.67, 0.042, 0.046);
  b.part('cushion', 0xafdde7, 1.29, 2.46, -2, 0.29, 0.56, 0.124, 'glass');
  cable(b, [1.28, 2.15, -2], [0.53, 0.98, -1.97], 0.4, 0.018, white);
  if (surgery || urgent) {
    b.box(white, 0, 4.12, -1.88, 0.19, 1.22, 0.18);
    moving(
      'Surgical lamp',
      0,
      3.64,
      -1.88,
      (m) => {
        m.part('pole', iron, 0, 0, 0, 1.39, 0.16, 1.39, 'patina');
        for (let i = 0; i < 7; i++)
          m.part(
            'ball',
            white,
            0.47 * cos(i * 0.898),
            -0.093,
            0.47 * sin(i * 0.898),
            0.29,
            0.13,
            0.29,
            'lamp',
          );
      },
      (g, t, u, c) => (g.rotation.x = -0.49 + 0.36 * c),
    );
    light(0, 3.29, -1.91, 0xddf6ff, 9);
  }
  if (urgent)
    for (const s of sides) b.part('pole', red, s * 1.71, 3.73, -4.99, 0.29, 0.32, 0.29, 'lamp');
}
function transit({ b, id }) {
  const plane = id === 'airplaneInterior';
  b.box(plane ? blue : 0x697880, 0, 0.018, 0, 1.42, 0.024, 10.6, 'linen');
  for (const s of sides) {
    for (let j = 0; j < 5; j++) {
      const z = -4.1 + 1.94 * j;
      b.box(cream, 3.21 * s, 2.21, z, 0.19, 4.39, 1.95, 'plaster');
      b.part('cushion', iron, s * 3.076, 2.14, z, 0.14, 1.25, plane ? 0.85 : 1.72);
      b.part('cushion', 0x67b1de, s * 3, 2.14, z, 0.13, 1.08, plane ? 0.66 : 1.57, 'glass');
      b.box(white, s * 2.22, 3.51, z, 1.94, 0.46, 1.93, 'patina');
      b.box(cream, s * 1.31, 3.23, z, 0.13, 0.05, 1.81, 'lamp');
      for (const i of [0, 1]) seat(b, s * (1.39 + i * 0.97), z, plane ? blue : 0x238775);
      if (!plane) {
        b.beam(brass, [s * 0.88, 0, z - 0.62], [s * 0.88, 3.51, z - 0.62], 0.046);
        b.part('ring', gold, s * 0.88, 2.65, z - 0.49, 0.24, 0.31, 0.37);
      }
    }
  }
  if (!plane)
    for (const x of [-0.6, 0.6]) {
      b.box(iron, x, 1.46, -5.21, 1.16, 2.92, 0.089, 'patina');
      b.box(0x629abc, x, 1.92, -5.13, 0.71, 1.22, 0.092, 'glass');
    }
}
function secure({ b, id, moving, light }) {
  const cave = id === 'buriedTunnel' || id === 'undergroundChamber';
  for (const s of sides)
    for (let j = 0; j < 4; j++) {
      const z = -4.39 + 2.26 * j;
      b.box(oak, 2.71 * s, 1.78, z, 0.35, 3.6, 0.37, cave ? 'wood' : 'wornSteel');
      if (s === 1) b.box(iron, 0, 3.67, z, 5.83, 0.29, 0.36, 'wornSteel');
      if (cave) {
        for (let k = 0; k < 7; k++)
          b.part('pebble', 0x806652, 3.27 * s, k * 0.61, z, 1.48, 1.49, 2.85, 'strata', j, k * 0.19);
      } else if (id === 'prison') {
        for (let k = 0; k < 8; k++)
          b.box(iron, 2.55 * s, 1.74, z - 0.94 + k * 0.28, 0.067, 3.47, 0.067, 'patina');
      } else screen(b, 2.36 * s, 2.41, z, 1.18);
      lamp(b, s * 2.43, 1.47, z + 0.18, 0xffb552, 0.85);
    }
  if (id === 'undergroundChamber') {
    b.box(0x8a6853, 0, 0.46, -2.94, 1.67, 0.92, 1.76, 'strata');
    b.part('stone', 0x52fff1, 0, 1.52, -2.94, 0.96, 1.35, 0.99, 'lamp');
    spray(b, 0, 1.4, -2.94, 'pollen', 0x8affee, 36, 1.24);
    light(0, 1.91, -2.94, 0x37eac8, 9);
  } else {
    b.box(iron, 0, 1.7, -5, 3.12, 3.4, 0.35, 'wornSteel');
    moving(
      'Blast door',
      0,
      0,
      -4.77,
      (m) => {
        for (let j = -5; j <= 5; j++)
          m.box(j % 2 ? iron : slate, j * 0.25, 1.6, 0, 0.23, 3.2, 0.14, 'wornSteel');
        m.part('ring', red, 0, 1.65, 0.11, 0.95, 0.95, 0.92, 'patina');
      },
      (g, t, u, c) => (g.position.y = 2.67 * c),
    );
    if (id === 'buriedTunnel')
      for (const s of sides) b.box(iron, s * 0.68, 0.043, 0, 0.12, 0.075, 10.59, 'patina');
  }
}
// Dress the foreground and the end wall independently of the room shell.
function details({ id, b, light }, group) {
  const medical = group === 'Medical',
    retail = group === 'Commercial';
  const color = medical ? (id === 'emergencyRoom' ? red : teal) : retail ? red : blue;
  if (medical || retail || group === 'Education' || id === 'policeStation') {
    for (const s of sides) {
      for (const x of [1.02, 1.09]) b.box(color, x * s, 0.009, 0, 0.024, 0.012, 10.66);
      for (let i = 0; i < 4; i++)
        b.box(color, s * (1.42 + i * 0.15), 0.012, 2.13, 0.071, 0.012, 0.64, 'plain', -0.44);
      b.box(color, s * 3.93, 1.22, -5.22, 3.92, 0.18, 0.08);
    }
  }
  if (id === 'hospital' || id === 'emergencyRoom') {
    const urgent = id === 'emergencyRoom';
    for (const s of sides) {
      const x = s * (urgent ? 1.82 : 2.54);
      for (let i = 0; i < 14; i++)
        b.part(
          'cushion',
          urgent ? 0xffebd4 : 0x99cbd1,
          x + 0.07 * cos(PI * i),
          2,
          -3.91 + i * 0.25,
          0.14,
          2.97,
          0.31,
          'linen',
        );
      b.box(steel, x, 3.62, -2.28, 0.047, 0.069, 3.64, 'patina');
      if (urgent) {
        b.box(red, s * 1.68, 0.62, -0.94, 0.94, 1.21, 0.79, 'patina');
        for (let j = 0; j < 4; j++) b.box(white, s * 1.68, 0.27 + j * 0.24, -0.53, 0.58, 0.067, 0.053);
        light(s * 1.63, 3, -2.4, 0xff6457, 3.5, 4);
      }
    }
  }
  if (id === 'restaurant') {
    b.box(oak, 0, 2.15, -5.12, 3.32, 2.22, 0.12, 'wood');
    b.box(0x223938, 0, 2.15, -5.02, 3.14, 2.05, 0.12);
    for (let i = 0; i < 7; i++)
      for (const s of sides)
        b.box(cream, s * 0.75, 1.4 + 0.22 * i, -4.94, 0.71 + 0.42 * sin(i), 0.034, 0.025);
    for (const x of [-1.4, 0, 1.4]) {
      b.box(iron, x, 4, -3, 0.037, 1.74, 0.047);
      b.part('trunk', brass, x, 3.16, -3, 0.87, 0.47, 0.87, 'patina');
      b.part('ball', gold, x, 2.94, -3, 0.41, 0.25, 0.41, 'lamp');
    }
  } else if (id === 'mall') {
    for (const s of sides) {
      for (const y of [0.29, 3.22]) b.box(brass, s * 1.64, y, -0.48, 0.33, 0.11, 8.22, 'patina');
      b.box(0x7bbdda, s * 1.64, 0.81, -1, 0.12, 0.97, 6.64, 'glass');
      fern(b, s * 1.41, 0, -2, 1.71);
    }
    for (let j = 0; j < 5; j++)
      b.part(
        'ring',
        j % 2 ? gold : cream,
        0,
        3.85 - j * 0.19,
        -2.36,
        2.7 - 0.36 * j,
        2.7 - 0.36 * j,
        0.51,
        'lamp',
        0,
        0,
        PI / 2,
      );
  } else if (id === 'convenienceStore') {
    for (const y of [2.93, 3.22, 3.51])
      b.box(y < 3 ? red : y > 3.4 ? teal : cream, 0, y, -4.73, 5.11, 0.24, 0.31, 'lamp');
  } else if (id === 'grocery') {
    for (let j = 0; j < 12; j++)
      b.part(
        'ball',
        j % 2 ? 0x85ac37 : 0xf99a21,
        1.61 + 0.16 * (j % 4),
        0.66 + 0.14 * Math.floor(j / 4),
        -0.19,
        0.24,
        0.21,
        0.23,
      );
    crate(b, 1.84, 0, -0.26, 0.78);
  } else if (id === 'apartment' || id === 'schoolHallway' || id === 'clinic') {
    const x = id === 'apartment' ? 0 : -0.34;
    b.box(oak, x, 2.28, -5.18, 2.64, 1.54, 0.14, 'wood');
    b.box(0x66b7ca, x, 2.28, -5.09, 2.44, 1.36, 0.055);
    b.part('ball', gold, x + 0.62, 2.56, -5.04, 0.49, 0.49, 0.036);
    for (let i = -2; i <= 2; i++)
      b.part(
        'ball',
        i % 2 ? teal : blue,
        x + i * 0.46,
        1.91,
        -5.04 + 0.02 * i,
        0.76,
        0.62 + 0.36 * cos(i),
        0.05,
      );
    if (id === 'schoolHallway')
      for (const side of sides)
        for (let j = 0; j < 5; j++) b.box(white, side * 1.66, 2, -4.7 + j * 1.64, 0.042, 0.29, 0.42);
  } else if (id === 'prison') {
    for (let i = -6; i <= 6; i++) b.box(iron, 0.24 * i, 1.73, -3.67, 0.08, 3.42, 0.087, 'patina');
    for (const y of [0.42, 1.97, 3.23]) b.box(iron, 0, y, -3.66, 3.11, 0.11, 0.14, 'wornSteel');
  } else if (id === 'secretBunker') {
    for (const s of sides) {
      counter(b, s * 1.58, -2.73, 1.24, teal);
      screen(b, 1.52 * s, 1.63, -2.79, 1.18);
      for (const y of [2.62, 2.87, 3.12])
        b.box(s > 0 ? red : blue, s * 1.79, y, -1, 0.118, 0.12, 7.46, 'wornSteel');
    }
  } else if (id === 'buriedTunnel') {
    for (let i = 0; i < 13; i++) b.box(oak, 0, 0.016, -4.4 + i * 0.72, 1.99, 0.046, 0.21, 'wood');
    for (const s of sides)
      for (let i = 0; i < 12; i++)
        b.part(
          'pebble',
          0x9c8265,
          s * (1.18 + 0.73 * sin(i) ** 2),
          0.21,
          -4.15 + i * 0.6,
          0.68,
          0.72,
          0.98,
          'rock',
          i,
        );
  } else if (id === 'undergroundChamber') {
    for (const s of sides)
      for (let j = 0; j < 7; j++)
        b.part(
          'stone',
          j % 2 ? 0x3a7fa2 : teal,
          s * (1.36 + 0.44 * sin(j)),
          0.26,
          -3.7 + j * 0.73,
          0.51,
          0.84 + 0.56 * cos(j),
          0.44,
          'glass',
          j,
          0.33 * s,
        );
  }
}
export function venue(ctx) {
  const { id, b, moving, light } = ctx,
    group = districtOf(id);
  details(ctx, group);
  if (group === 'Medical') return medical(ctx);
  if (id === 'airplaneInterior' || id === 'subway') return transit(ctx);
  if (group === 'Below ground' || id === 'prison') return secure(ctx);
  if (id === 'classroom' || id === 'schoolHallway') {
    if (id === 'classroom') {
      b.box(oak, -0.56, 2.38, -5.24, 4.31, 2.06, 0.13, 'wood');
      b.box(0x18554a, -0.56, 2.38, -5.148, 4.1, 1.86, 0.06);
      for (let i = 0; i < 8; i++)
        b.box(
          cream,
          -2 + i * 0.44,
          2.47 + 0.21 * sin(i),
          -5.08,
          0.36,
          0.024,
          0.017,
          'matte',
          0,
          0.56 * cos(i),
        );
      b.part('ring', cream, 0.67, 1.98, -5.07, 0.47, 0.47, 0.18);
      for (const x of [-1.61, 1.61])
        for (let k = 0; k < 3; k++) {
          const z = -2.95 + k * 1.99;
          seat(b, x, z + 0.74, teal);
          b.box(oak, x, 1.02, z, 1.38, 0.1, 0.76, 'wood');
          for (const s of sides) b.box(iron, x + s * 0.56, 0.51, z, 0.063, 1, 0.49, 'patina');
        }
    } else
      for (const s of sides)
        for (let i = 0; i < 12; i++) {
          const z = -4.82 + i * 0.81,
            x = s * 2.04;
          b.box(i % 3 ? teal : blue, x, 1.37, z, 0.61, 2.74, 0.78, 'patina');
          b.box(steel, x - s * 0.329, 1.17, z, 0.053, 0.28, 0.069);
          for (let j = 0; j < 4; j++)
            b.box(iron, x - s * 0.313, 2.41 - j * 0.084, z, 0.033, 0.032, 0.47);
        }
  } else if (group === 'Commercial') {
    if (id === 'restaurant') {
      for (const s of sides)
        for (let i = 0; i < 2; i++) {
          const x = s * 1.81,
            z = i * 3.46 - 2.92;
          b.part('pole', oak, x, 0.99, z, 1.49, 0.095, 1.49, 'wood');
          b.part('pole', iron, x, 0.51, z, 0.16, 1.01, 0.16);
          for (const j of sides) {
            seat(b, x + j * 0.54, z - 0.81, red);
            b.part('pole', cream, x + j * 0.41, 1.06, z, 0.41, 0.032, 0.41);
          }
          lamp(b, x, 1.05, z, 0xff8b32);
          light(x, 1.69, z, 0xffb357, 2, 3, true);
        }
    } else {
      const mall = id === 'mall';
      for (const s of sides) {
        const x = 2.23 * s;
        for (let k = 0; k < 3; k++) {
          const z = -3.71 + k * 2.63;
          if (mall) {
            b.box(0x5789b0, 3 * s, 1.93, z, 0.21, 3.86, 2.58, 'glass');
            b.box(k % 2 ? teal : red, 2.83 * s, 3.29, z, 0.19, 0.67, 2.58, 'lamp');
            fern(b, x, 0, z, 1.13);
          } else {
            counter(b, x, z, 2.33, teal);
            stock(b, x, z + 0.21, 9, id === 'grocery');
            for (let j = 0; j < 3; j++) {
              b.box(steel, x, 1.66 + j * 0.54, z - 0.22, 2.33, 0.063, 0.44, 'patina');
              for (let i = 0; i < 8; i++)
                b.box(
                  [gold, red, cream, blue][(j + i) % 4],
                  x - 0.92 + 0.261 * i,
                  1.891 + j * 0.54,
                  z - 0.22,
                  0.223,
                  0.39,
                  0.26,
                  'linen',
                );
            }
          }
        }
      }
      counter(b, -0.46, -4.54, 2.59, mall ? red : blue);
      screen(b, -0.41, 1.58, -4.55, 1.16);
    }
  } else if (id === 'bathroom') {
    b.box(white, 0, 0.49, -3.21, 3.29, 0.96, 1.61, 'tile');
    b.part('cushion', 0x60bcd0, 0, 0.975, -3.21, 2.99, 0.09, 1.36, 'water');
    b.part('ring', brass, 0, 2.29, -5.12, 2.09, 2.09, 0.87, 'patina');
    b.part('disk', 0x97bac3, 0, 2.29, -5.14, 1.97, 1, 1.97, 'glass', 0, 0, PI / 2);
    b.part('arch', steel, 1.31, 1.17, -3.43, 0.56, 0.68, 0.59, 'patina', PI / 2);
    spray(b, 1.31, 0.87, -3.16, 'spray', 0xdffeff, 22, 0.34);
  } else if (id === 'apartment') {
    b.part('cushion', teal, 0, 0.56, -3.31, 3.34, 0.79, 1.04, 'linen');
    b.part('cushion', teal, 0, 1.03, -3.84, 3.31, 1.32, 0.36, 'linen');
    for (const s of sides) {
      b.part(
        'pillow',
        s > 0 ? gold : cream,
        s * 0.98,
        1.21,
        -3.51,
        0.72,
        0.63,
        0.34,
        'linen',
        0,
        s * 0.24,
      );
      fern(b, 2.35 * s, 0, -3.43, 1.43);
    }
    b.box(0xba5342, 0, 0.019, -1.54, 4, 0.024, 2.18, 'linen');
    b.part('pole', oak, 0, 0.45, -1.65, 1.43, 0.088, 1.43, 'wood');
    b.box(iron, 0, 0.24, -1.65, 0.43, 0.45, 0.43);
  } else if (id === 'policeStation') {
    counter(b, 0, -3.47, 3.64, blue);
    screen(b, 0.62, 1.54, -3.46, 1.11);
    b.part('ring', brass, 0, 2.67, -5.09, 1.48, 1.48, 1, 'patina');
    b.box(gold, 0, 2.69, -5.02, 0.77, 0.77, 0.12, 'patina', 0, 0.785);
    for (const s of sides) seat(b, s * 2.61, -1.48, blue);
  } else {
    const factory = id === 'factory';
    for (const s of sides) {
      const x = s * 2.23;
      counter(b, x, -3, 2.31, factory ? gold : red);
      for (let i = 0; i < 4; i++) barrel(b, x + s * 0.26, 0, -1.76 + i * 1.41, i % 2 ? teal : brass);
      for (let j = 0; j < 7; j++)
        b.box(iron, x - 0.85 + j * 0.29, 2.24, -4.82, 0.114, 1.32, 0.096, 'wornSteel');
    }
    if (factory) {
      b.box(iron, 0, 0.69, -2.6, 1.62, 1.31, 4.22, 'wornSteel');
      moving(
        'Conveyor',
        0,
        1.36,
        -3.91,
        (m) => crate(m, 0, 0, 0, 0.83),
        (g, t, u) => (g.position.z = -3.91 + u * 2.92),
      );
    } else {
      for (const s of sides) b.box(gold, s * 0.93, 0.56, -2.76, 0.21, 1.12, 3.13, 'patina');
      for (let j = 0; j < 5; j++)
        b.part('ring', 0x202533, -1.46, 0.19 + j * 0.35, -1.8, 0.87, 0.87, 2.63, 'matte', 0, 0, PI / 2);
    }
  }
}
const steel = 0xb5c4ce;
