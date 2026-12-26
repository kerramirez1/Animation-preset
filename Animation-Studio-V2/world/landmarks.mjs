import { plant, outcrop } from './flora.mjs';
import {
  iron,
  cream,
  oak,
  brass,
  crate,
  barrel,
  lamp,
  fern,
  fence,
  cable,
  tire,
  spray,
} from './props.mjs';
import { counter, stock } from './venues.mjs';
import { districtOf } from './districts.mjs';
const { sin, cos, PI } = Math;
const red = 0xb93931,
  blue = 0x264870,
  white = 0xfaf2da,
  teal = 0x176f69,
  gold = 0xf2a92f,
  steel = 0xa8bfcc,
  stone = 0xbba38a,
  sides = [-1, 1];

function shelter(b, x, z, c, w = 4.26) {
  for (const s of sides)
    for (const j of sides) b.box(oak, x + s * w * 0.44, 1.54, z + j * 1.24, 0.096, 3.12, 0.092, 'wood');
  for (let i = 0; i < 9; i++) {
    const X = x + ((i - 4) * w) / 9;
    b.box(i % 2 ? cream : c, X, 3.1, z, w / 9, 0.121, 3.58, 'linen', 0, 0, 0.135);
    b.part('cushion', i % 2 ? cream : c, X, 2.68, z + 1.74, w / 9, 0.49, 0.12, 'linen');
  }
}
function marketTrim(b, x, z) {
  // The lamps sit under the canvas. The back windows remain visible above it.
  for (const s of sides) {
    const X = x + s * 1.05;
    b.box(oak, X, 3.66, z - 1.25, 1.84, 0.83, 0.12, 'wood');
    b.box(0x42858a, X, 3.66, z - 1.17, 1.68, 0.64, 0.07, 'glass');
    for (let k = -2; k <= 2; k++)
      b.box(oak, X + k * 0.28, 3.66, z - 1.12, 0.04, 0.68, 0.055, 'wood');
    b.box(cream, X, 3.93, z - 1.1, 1.92, 0.064, 0.19, 'wood');
    b.beam(oak, [x + s * 1.86, 1.84, z + 1.24], [x + s * 1.18, 2.71, z + 1.24], 0.078, 'wood', 'box');
  }
  b.box(brass, x, 2.49, z + 1.81, 4.21, 0.037, 0.03, 'patina');
  for (let j = -3; j <= 3; j++) {
    const X = x + j * 0.46, y = 2.2 + 0.013 * j * j;
    b.box(iron, X, y + 0.26, z + 0.93, 0.026, 0.54, 0.026);
    b.part('pole', oak, X, y + 0.065, z + 0.93, 0.11, 0.08, 0.11, 'wood');
    b.part('ball', 0xffba5c, X, y, z + 0.93, 0.15, 0.18, 0.15, 'lamp');
  }
  // Slatted produce trays, with individual stems on the upper row.
  for (let i = -1; i <= 1; i++) {
    const X = x + i * 1.13;
    for (const y of [1.124, 1.19])
      b.box(oak, X, y, z + 0.46, 1.1, 0.049, 0.059, 'wood');
    for (const s of sides)
      b.box(brass, X + s * 0.49, 1.16, z + 0.497, 0.052, 0.15, 0.03, 'patina');
  }
  for (let k = -6; k <= 6; k++) {
    const X = x + k * 0.245;
    b.part('ball', 0x699236, X + 0.044, 1.452, z + 0.12, 0.145, 0.053, 0.071, 'leaf', 0, 0.47);
    b.part('pole', oak, X, 1.447, z + 0.12, 0.025, 0.094, 0.025, 'wood');
  }
}
function stall(b, x, z, color, produce) {
  shelter(b, x, z, color);
  counter(b, x, z, 3.6, color);
  stock(b, x, z + 0.12, 13, produce);
  if (produce) marketTrim(b, x, z);
  for (let j = 0; j < 14; j++) {
    const X = x - 1.53 + j * 0.235;
    b.box(
      [color, cream, red, gold][j % 4],
      X,
      2.14,
      z - 0.51,
      0.205,
      0.54,
      0.079,
      'linen',
      0,
      0.08 * sin(j),
    );
    b.box(white, X, 2.14, z - 0.46, 0.126, 0.089, 0.015);
  }
  crate(b, x - 1.6, 0, z + 0.93, 0.73);
  lamp(b, x + 1.46, 1.12, z + 0.17);
}
function transit({ b, id, moving, light }) {
  const jeep = id === 'jeepneyTerminal',
    airport = id === 'airport',
    fire = id === 'fireStation';
  for (const s of sides) {
    shelter(b, s * 5, -4, jeep ? teal : blue);
    b.box(cream, s * 5, 0.46, -3.62, 2.89, 0.16, 0.67, 'wood');
    for (const j of sides) b.box(iron, s * 5 + j, 0.21, -3.62, 0.076, 0.46, 0.59);
  }
  if (airport) {
    b.box(blue, 0, 3, -15, 28, 6.02, 6, 'concrete');
    for (let j = -8; j <= 8; j++) b.box(0x6ba4c0, j * 1.57, 3.28, -11.91, 1.43, 4.16, 0.16, 'glass');
    b.part('pole', cream, -5.21, 5.53, -12, 2.3, 11.31, 2.3, 'concrete');
    b.part('pole', blue, -5.21, 11.58, -12, 3.88, 2.09, 3.88, 'glass');
    b.part('pole', white, -5.21, 12.75, -12, 4.38, 0.33, 4.38, 'patina');
    b.part('ball', white, 0, 2.62, -5.84, 3.19, 3.04, 15);
    b.part('cushion', blue, 0, 3.17, 0.43, 2.36, 0.71, 1.67, 'glass');
    b.box(red, 0, 2.49, -6.18, 19, 0.24, 2.22, 'patina');
    for (const s of sides) {
      b.part('pole', blue, s * 3.72, 1.52, -5.82, 1.56, 3, 1.56, 'patina', 0, 0, PI / 2);
      b.part('disk', iron, s * 3.72, 1.52, -4.29, 1.32, 1, 1.32, 'wornSteel', 0, 0, PI / 2);
      tire(b, s * 0.45, 0.45, -0.3, 0.9);
    }
    return;
  }
  const c = jeep ? gold : fire ? red : teal;
  moving(
    'Arriving vehicle',
    -0.54,
    0,
    -6,
    (m) => {
      const h = jeep ? 2.43 : 3.19;
      m.part('cushion', c, 0, 0.99, 0, 2.78, 1.36, 6.42, 'patina');
      m.box(c, 0, h * 0.71, -0.46, 2.68, h * 0.53, 5.17);
      m.box(blue, 0, h - 0.18, -0.46, 2.9, 0.24, 5.32, 'patina');
      m.box(0x508297, 0, h * 0.69, 2.16, 2.36, h * 0.29, 0.073, 'glass');
      m.box(iron, 0, 0.91, 3.23, 1.45, 0.88, 0.132, 'wornSteel');
      m.box(steel, 0, 0.44, 3.31, 2.81, 0.14, 0.21, 'patina');
      for (let j = -5; j <= 5; j++) m.box(steel, j * 0.12, 0.91, 3.31, 0.047, 0.74, 0.058, 'patina');
      for (const s of sides) {
        m.part('ball', cream, s * 1.04, 0.99, 3.2, 0.51, 0.51, 0.22, 'lamp');
        for (let j = 0; j < 5; j++)
          m.box(0x5186ad, s * 1.35, h * 0.71, 1.61 - j, 0.046, 0.69, 0.84, 'glass');
        for (const j of sides) tire(m, s * 1.34, 0.48, j * 2, 0.96);
        for (const y of [1.21, 1.39]) m.box(steel, s * 1.39, y, 0, 0.043, 0.042, 6, 'patina');
        if (fire) {
          m.box(s > 0 ? red : blue, s * 0.43, h, 1.35, 0.83, 0.29, 0.34, 'lamp');
          m.box(cream, s * 1.39, 0.96, 0, 0.06, 0.31, 5.7);
        }
      }
      m.box(steel, 0, h * 0.69, 2.236, 0.067, h * 0.31, 0.054, 'patina');
      for (const s of sides) {
        m.beam(steel, [s * 1.3, h * 0.71, 1.98], [s * 1.65, h * 0.77, 2.24], 0.045);
        m.part('cushion', iron, s * 1.65, h * 0.74, 2.24, 0.19, 0.36, 0.13);
        m.box(cream, s * 1.37, 0.39, 0, 0.21, 0.096, 3.1, 'patina');
        if (jeep) {
          m.box(red, 1.37 * s, 1.17, 0, 0.06, 0.14, 5.5);
          m.box(steel, s * 1.08, 1.67, 1.93, 0.079, 0.42, 2.47, 'patina');
        }
      }
      if (!fire && !jeep) {
        m.box(teal, 0, 1.41, 2.67, 2.77, 2.16, 1.19);
        m.box(0x345470, 0, 2.04, 3.28, 2.52, 0.98, 0.057, 'glass');
        m.box(iron, 0, 2.69, 3.26, 2.48, 0.29, 0.13);
        for (let i = -6; i <= 6; i++) m.box(gold, i * 0.15, 2.69, 3.34, 0.086, 0.13, 0.04, 'lamp');
      }
      if (jeep)
        for (let j = -4; j <= 4; j++)
          m.box(j % 2 ? red : cream, j * 0.28, h - 0.13, 2.21, 0.18, 0.15, 0.12, 'lamp');
    },
    (g, t, u) => (g.position.z = -7 + 2.3 * (1 - (1 - u) ** 3)),
  );
  if (fire) {
    b.box(red, 0, 3.01, -11.73, 15.36, 6.16, 3, 'brick');
    for (const x of [-4.35, 0, 4.35])
      for (let j = 0; j < 11; j++) b.box(white, x, 0.25 + j * 0.39, -10.11, 3.86, 0.35, 0.2, 'patina');
    light(0, 3, -2, 0xff6135, 8);
  }
}
function hall({ b, id }) {
  const temple = id === 'ancientTemple',
    mansion = id === 'mansion';
  if (temple) {
    for (let i = 0; i < 6; i++)
      b.box(stone, 0, 0.17 + i * 0.32, -6.7, 14 - i * 1.21, 0.35, 9.6 - i * 0.96, 'strata');
    for (const s of sides) {
      for (let i = 0; i < 4; i++)
        b.box(stone, s * 2.28, 2.36 + i * 0.74, -5.39, 1.39, 0.737, 1.42, 'rock');
      b.box(0x435837, s * 2.18, 5.62, -5.39, 2.1, 0.59, 2.22, 'moss');
      lamp(b, s * 1.64, 1.17, -2.99, 0xff8132, 1.73);
    }
    b.box(stone, 0, 6.18, -5.38, 7.52, 0.79, 2.48, 'rock');
    b.part('stone', brass, 0, 6.29, -4.13, 1.16, 1.23, 0.27, 'patina');
    b.box(iron, 0, 3.63, -7.41, 3.46, 4.1, 0.22, 'rock');
    return;
  }
  b.box(mansion ? cream : 0xe2d7ba, 0, 3.19, -8.53, 13.7, 6.51, 5.63, 'plaster');
  b.part('hipped', mansion ? blue : red, 0, 6.44, -8.53, 14.4, 2.09, 6.59, 'slate');
  for (const y of [0.26, 3.31, 6.38]) b.box(white, 0, y, -8.36, 14.3, 0.24, 6.25, 'tile');
  for (const s of sides) {
    for (const y of [1.8, 4.89])
      for (const x of [2.63, 4.85]) {
        b.box(white, s * x, y, -5.63, 1.67, 2.22, 0.2);
        b.box(0x5e9caf, s * x, y, -5.49, 1.46, 2, 0.09, 'glass');
        b.box(white, s * x, y, -5.42, 0.059, 2, 0.066);
        b.box(white, s * x, y, -5.42, 1.53, 0.045, 0.06);
      }
    for (const x of [1.95, 5.76]) {
      b.part('pole', white, x * s, 2.97, -4.79, 0.44, 5.73, 0.44, 'plaster');
      for (const y of [0.48, 5.72]) b.part('pole', stone, x * s, y, -4.79, 0.72, 0.29, 0.72, 'rock');
    }
    lamp(b, 1.36 * s, 1.57, -5.23);
    b.box(oak, s * 0.51, 1.57, -5.55, 0.98, 2.86, 0.23, 'wood');
    b.part('ball', brass, s * 0.18, 1.59, -5.36, 0.14, 0.14, 0.14);
    if (!mansion) {
      b.box(steel, 3.68 * s, 2.93, -2.48, 0.071, 5.94, 0.073, 'patina');
      for (const j of sides)
        b.box(j > 0 ? blue : red, 3.68 * s + 0.53, 5.32 + j * 0.18, -2.49, 1.06, 0.36, 0.05, 'linen');
    }
  }
  b.box(blue, 0, 5.86, -4.73, 12.26, 0.51, 2.03, 'slate');
  b.part('ring', brass, 0, 4.23, -5.38, 1.54, 1.54, 1, 'patina');
  for (let i = 0; i < 4; i++)
    b.box(stone, 0, 0.055 + i * 0.106, -3.46 - i * 0.46, 5.11 - i * 0.38, 0.119, 0.53, 'tile');
  if (mansion) {
    b.part('pole', stone, 0, 0.26, -1.27, 3.49, 0.53, 3.49, 'tile');
    b.part('pole', blue, 0, 0.54, -1.27, 3.16, 0.069, 3.16, 'water');
    spray(b, 0, 0.82, -1.27, 'spray', white, 61, 0.61);
  }
}
function machinery({ b, id, moving }) {
  if (id === 'powerPlant') {
    for (const s of sides) {
      const x = 3 * s;
      b.part('trunk', stone, x, 4, -8, 5.44, 8, 5.44, 'concrete');
      b.part('pole', white, x, 7.96, -8, 4.19, 0.44, 4.16, 'rock');
      spray(b, x, 8.24, -8, 'smoke', white, 63, 1.73);
      for (let j = 0; j < 4; j++)
        b.part('pole', j % 2 ? red : white, s * 6.48, j * 3 + 1.5, -12, 1.2, 3, 1.2, 'brick');
      barrel(b, x, 0, -3.21, blue, 1.74);
    }
  } else {
    for (let i = 0; i < 10; i++) {
      for (const s of sides) b.box(gold, -2.5 + s * 0.53, i + 0.5, -5, 0.11, 1, 0.12, 'wornSteel');
      b.beam(
        gold,
        [-2.5 + (i % 2 ? 0.53 : -0.53), i, -5],
        [-2.5 + (i % 2 ? -0.53 : 0.53), i + 1, -5],
        0.1,
      );
    }
    b.box(gold, 1, 9.87, -5, 12.4, 0.64, 1, 'wornSteel');
    b.box(blue, -2.51, 8.82, -5, 1.82, 1.75, 1.62, 'glass');
    moving(
      'Crane hook',
      2,
      0,
      -5,
      (m) => {
        m.beam(iron, [0, 1, 0], [0, 11, 0], 0.042);
        crate(m, 0, 0, 0, 1.49);
      },
      (g, t, u, c) => (g.position.y = 0.05 + 3.56 * c),
    );
    for (let i = 0; i < 8; i++) b.box(0xcd7951, 0, 0.22 + i * 0.29, -8, 7.46, 0.25, 0.47, 'brick');
  }
  fence(b, -4.84, 0, -1, 5);
}
function wild({ b, id, r, moving }) {
  const swamp = id === 'deepSwamp',
    cliff = id === 'cliffside',
    jungle = id === 'denseRainforest';
  for (const s of sides)
    for (let j = 0; j < 15; j++) {
      const z = 6 - 1.56 * j,
        x = s * ((swamp ? 4.75 : 2.69) + 4 * r());
      if (cliff && s === 1) continue;
      if (cliff || id === 'landslide') outcrop(b, x, -0.26, z, 2 + r() * 4.1, 0x785b48, r);
      else {
        plant(b, jungle ? 'jungle' : 'forest', x, -0.08, z, 4 + r() * 5, r);
        if (swamp || jungle)
          for (let k = 0; k < 4; k++)
            cable(b, [x, 4.86, z], [x + 0.88 * k, 0.34 + r() * 2, z + 0.43], 0.61, 0.058, 0x436534);
        fern(b, x * 0.69, 0.01, z, 1 + r());
      }
    }
  if (swamp) {
    b.box(0x426756, 0, -0.052, -5, 30, 0.091, 32, 'water');
    for (let i = 0; i < 117; i++)
      b.part('disk', 0x78993c, (r() - 0.5) * 13, 0.022, 5 - r() * 16, 0.46, 1, 0.41, 'leaf');
    for (let j = 0; j < 30; j++) b.box(oak, 0.14 * sin(j), 0.1, 6 - j * 0.58, 2.07, 0.22, 0.55, 'wood');
    spray(b, 0, 0.67, -3, 'pollen', 0xd3f57b, 62, 4.26);
  }
  if (cliff) fence(b, 1.37, 0, -3, 23);
  if (id === 'landslide')
    for (let j = 0; j < 21; j++) {
      const x = r() * 8 - 4,
        h = 1 + r() * 4,
        z = -5 - r() * 4;
      moving(
        'Rolling stone',
        x,
        0,
        z,
        (m) => m.part('pebble', 0x865338, 0, 0, 0, 1.48, 1.37, 1.38, 'strata'),
        (g, t, u) => {
          const v = Math.min(1, Math.max(0, (u - j * 0.017) * 1.84));
          g.position.set(x, 0.59 + h * (1 - v * v), z + v * 5);
          g.rotation.x = v * 6;
        },
      );
    }
}
export function landmark(ctx) {
  const { b, id, r, moving } = ctx,
    group = districtOf(id);
  const rural = ['Wilderness', 'Heritage', 'Disaster scenes'].includes(group);
  if (!rural) {
    const frontage = ctx.w.connectedStop;
    b.box(0x92928b, 0, -0.059, frontage ? -10 : -4, 35, 0.118, frontage ? 22 : 34, 'concrete');
  }
  for (let j = 0; j < 24; j++) {
    const x = 34 * r() - 17,
      z = -15 - r() * 7;
    if (id === 'cliffside' && x > 1.6) continue;
    plant(b, group === 'Philippines' ? 'philippineProvince' : 'forest', x, -0.08, z, 4 + r() * 6, r);
  }
  if (group === 'Wilderness' || id === 'landslide') wild(ctx);
  else if (id === 'ancientTemple' || id === 'mansion' || id === 'barangayHall') hall(ctx);
  else if (['airport', 'jeepneyTerminal', 'fireStation', 'busTerminal'].includes(id)) transit(ctx);
  else if (id === 'powerPlant' || id === 'constructionSite') machinery(ctx);
  else if (id === 'sariSariStore' || id === 'palengke') {
    for (const j of [-2, -1, 0, 1, 2]) {
      const x = j * 4.54,
        z = id === 'palengke' ? -5.1 + Math.abs(j) * 1.15 : -4.84;
      b.box(j % 2 ? 0x69a8ac : 0xca8a48, x, 2.01, z - 2.93, 4.48, 4.1, 3.28, 'plaster');
      b.part('pitched', j % 2 ? red : blue, x, 4.09, z - 2.93, 4.69, 1.16, 3.82, 'slate');
      stall(b, x, z, j % 2 ? teal : red, id === 'palengke');
      if (id === 'palengke' && Math.abs(j) <= 1)
        ctx.light(x, 2.16, z + 0.89, 0xffb860, 5.4, 4.2);
    }
    if (id === 'palengke') {
      for (const s of sides)
        for (let k = 0; k < 3; k++) {
          const x = s * (1.64 + 0.34 * k),
            z = -2.22 + 0.23 * k;
          crate(b, x, 0, z, 0.67);
          for (let i = 0; i < 9; i++)
            b.part(
              'ball',
              [gold, red, 0x75a737][k],
              x - 0.19 + (i % 3) * 0.19,
              0.69 + 0.047 * cos(i),
              z - 0.19 + 0.19 * Math.floor(i / 3),
              0.22,
              0.2,
              0.22,
              'matte',
            );
        }
    } else {
      for (let i = 0; i < 14; i++)
        b.box(iron, -1.46 + i * 0.22, 1.79, -4.36, 0.027, 1.49, 0.033, 'patina');
      for (const y of [1.24, 2.41]) b.box(iron, 0, y, -4.35, 3.51, 0.043, 0.035, 'patina');
      b.box(red, 1.78, 1.04, -3.51, 0.91, 2.1, 0.87);
      b.box(0x98cadd, 1.78, 1.04, -3.05, 0.77, 1.84, 0.076, 'glass');
      for (let i = 0; i < 4; i++) b.box(cream, 1.78, 0.28 + i * 0.42, -3, 0.78, 0.034, 0.063);
    }
    for (const s of sides) {
      b.box(oak, s * 6, 3, -2, 0.16, 6.17, 0.16, 'wood');
      fern(b, s * 2.66, 0, -2, 1.67);
    }
    cable(b, [-6, 6, -2], [6, 6, -2], 0.87);
    for (let i = 0; i < 21; i++)
      b.box(
        i % 2 ? gold : teal,
        i * 0.54 - 5.4,
        4.91 + 0.71 * ((i - 10) / 10) ** 2,
        -2,
        0.31,
        0.37,
        0.043,
        'linen',
        0,
        0.785,
      );
  } else if (id === 'playground') {
    for (const s of sides)
      for (const j of sides) b.beam(red, [s * 2.76, 0, -4 + j * 1.43], [s * 2.76, 3.72, -4], 0.15);
    b.beam(blue, [-3, 3.73, -4], [3, 3.73, -4], 0.19);
    for (const x of [-1.21, 1.21])
      moving(
        'Swing',
        x,
        3.71,
        -4,
        (m) => {
          for (const s of sides) m.beam(iron, [s * 0.56, 0, 0], [s * 0.56, -2.91, 0], 0.038);
          m.box(gold, 0, -2.91, 0, 1.36, 0.12, 0.67);
        },
        (g, t) => (g.rotation.x = 0.57 * cos(1.84 * t + x)),
      );
    fence(b, 0, 0, -8, 20, true, true);
  } else if (id === 'piratePort') {
    b.box(0x268396, 0, -0.048, -8, 34, 0.079, 33, 'water');
    for (let j = 0; j < 32; j++) b.box(oak, 0, 0.03, 9 - j * 0.69, 5.43, 0.15, 0.67, 'wood');
    for (const s of sides)
      for (let j = 0; j < 6; j++) {
        const z = 5 - j * 3;
        b.part('trunk', oak, s * 2.4, 0.55, z, 0.37, 1.76, 0.37, 'bark');
        lamp(b, s * 2.4, 1.44, z);
        barrel(b, s * 1.92, 0.11, z - 0.87, oak, 1.03);
      }
    for (const s of sides) {
      b.part('cushion', oak, s * 5.11, 0.26, -6, 4.03, 2.3, 11, 'wood');
      b.box(oak, s * 5, 4, -6, 0.18, 8, 0.17, 'wood');
      b.box(cream, s * 5, 5.07, -6, 4.73, 4.81, 0.19, 'linen', s * 0.43);
    }
  } else if (id === 'battlefield') {
    for (let j = 0; j < 19; j++) {
      const x = 16 * r() - 8,
        z = -3 - r() * 10;
      b.box(oak, x, 1.92, z, 0.11, 4.2, 0.12, 'wood', 0, 0.14 * sin(j));
      b.box(x > 0 ? red : blue, x + 0.62, 3.46, z, 1.36, 0.79, 0.068, 'linen');
      outcrop(b, x, 0, z, 0.74, 0x605148, r);
    }
    spray(b, 0, 0.22, -4, 'smoke', 0x756569, 46, 2.5);
  } else {
    const storm = id === 'tornado';
    for (const s of sides)
      for (let i = 0; i < 4; i++) {
        const x = s * (4.89 + 3.51 * i);
        moving(
          'Damaged facade',
          x,
          0,
          -8 + i,
          (m) => {
            m.box(stone, 0, 2, 0, 3.33, 4.11, 4.12, 'brick');
            m.part('pitched', red, 0, 4, 0, 3.78, 1.17, 4.46, 'slate');
            for (const j of sides) m.box(blue, j * 0.84, 2.68, 2.07, 1.23, 1.31, 0.16, 'glass');
          },
          (g, t, u, c) => (g.rotation.z = s * (0.05 + c * 0.32) + 0.021 * sin(12 * t)),
        );
      }
    if (storm)
      for (let k = 0; k < 20; k++) {
        const d = 1 + 0.26 * k;
        moving(
          'Vortex',
          0,
          k * 0.51,
          -6,
          (m) => {
            for (let j = 0; j < 8; j++)
              m.part(
                'canopy',
                0x596478,
                d * 0.35 * sin(j * 0.785),
                0,
                d * 0.35 * cos(j * 0.785),
                d * 0.72,
                1.52,
                d * 0.72,
                'matte',
              );
          },
          (g, t) => {
            g.rotation.y = t * (3 - k * 0.076);
            g.position.x = sin(t + k * 0.13);
          },
        );
      }
    else
      for (let j = 0; j < 28; j++)
        b.part('stone', 0x61483d, sin(j) * 1.54, 0, j * 0.61 - 11, 0.7, 0.35, 0.83, 'strata');
    spray(b, 0, 0.12, -4, 'smoke', stone, 48, 3.4);
  }
  if (rural)
    for (let i = 0; i < 864; i++) {
      const x = (r() > 0.5 ? 1 : -1) * (1.74 + r() * 11),
        z = 8 - r() * 22;
      if ((id === 'cliffside' && x > 0) || id === 'deepSwamp' || id === 'piratePort') continue;
      b.part(
        'tuft',
        i % 2 ? 0x657b3d : 0x859647,
        x,
        -0.067,
        z,
        0.47,
        0.17 + 0.27 * r(),
        0.47,
        'grass',
        i,
      );
    }
}
