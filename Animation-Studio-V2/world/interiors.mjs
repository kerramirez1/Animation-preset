import * as T from 'three';
import { pathStart, pathEnd } from './gardens.mjs';
import { HOME } from './buildings.mjs';
import { runner, wallDecor, cafeShelf, workCorner, readingCorner, mug } from './furnishings.mjs';
import { ink } from './kit.mjs';

const wood = 0x72422a,
  oak = 0xba8051,
  cream = 0xffedce,
  gold = 0xe5ac54,
  clay = 0xc65d39;
const plans = {
  simpleHouse: {
    wall: 0xf3dfbc,
    finish: 'plaster',
    trim: 0x296e67,
    cover: 0x317a79,
    floor: 0xca905e,
    roof: 0x9a3e29,
  },
  bahayKubo: {
    wall: 0xe6b26c,
    finish: 'sawali',
    trim: 0x694126,
    cover: 0xb55237,
    floor: 0xcd9052,
    roof: 0xc48c49,
  },
  mountainCabin: {
    wall: 0xb87848,
    finish: 'wood',
    trim: 0x583728,
    cover: 0x32675a,
    floor: 0xa16c47,
    roof: 0x374758,
  },
  studioApartment: {
    wall: 0xfff3df,
    finish: 'plaster',
    trim: 0x344756,
    cover: 0xcc7449,
    floor: 0xd7d7cb,
    roof: 0x42586d,
  },
};
const rise = 0.2,
  run = 0.32,
  porch = -1.55;
export function floorLevel(id) {
  return HOME.base + 0.035 + (id === 'bahayKubo' ? 3 * rise : 0);
}
export function houseGround(id, x, z) {
  if (Math.abs(x) < 5 && z >= 0 && z <= 10.5) return floorLevel(id);
  if (Math.abs(x) < 2.1 && z < 0 && z >= porch) return floorLevel(id);
  if (id === 'bahayKubo' && Math.abs(x) < 1.25 && z < porch && z >= porch - 3 * run)
    return floorLevel(id) - rise * Math.ceil((porch - z) / run);
  if (z < 0 && z > pathEnd && Math.abs(x) < 1.09 && z <= (id === 'bahayKubo' ? pathStart : porch))
    return HOME.base + 0.0555;
  return null;
}

export function pot(b, x, y, z, s = 1) {
  const { part, beam } = b;
  b.shadow(x, y, z, 0.94 * s, 0.8 * s);
  part('trunk', clay, x, y + 0.24 * s, z, 0.51 * s, 0.48 * s, 0.51 * s, 'plaster', 0, Math.PI);
  part('pole', 0xe59762, x, y + 0.46 * s, z, 0.57 * s, 0.08 * s, 0.57 * s);
  part('pole', 0x412920, x, y + 0.51 * s, z, 0.46 * s, 0.018 * s, 0.46 * s);
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4,
      l = s * (0.22 + 0.055 * (k % 4)),
      h = s * (0.66 + 0.071 * k);
    const X = x + Math.cos(a) * l,
      Z = z + Math.sin(a) * l;
    beam(0x548235, [x, y + 0.5 * s, z], [X, y + h, Z], 0.023 * s);
    part(
      'ball',
      [0x286441, 0x448339, 0x8fb946][k % 3],
      X,
      y + h,
      Z,
      0.53 * s,
      0.075 * s,
      0.21 * s,
      'leaf',
      -a,
      0.12 + k * 0.084,
    );
  }
}

function art(b, x, y, z, w) {
  // Relief landscape in an oak frame, facing the front of the room.
  const { part, box } = b;
  box(wood, x, y, z, w, 0.58 * w, 0.086, 'wood');
  box(cream, x, y, z - 0.053, w * 0.94, 0.53 * w, 0.026);
  box(0xf2ba82, x, y, z - 0.073, w * 0.86, 0.44 * w, 0.018);
  part('ball', 0xffebac, x + 0.19 * w, y + 0.066 * w, z - 0.09, 0.18 * w, 0.18 * w, 0.012, 'light');
  for (let k = -1; k <= 1; k++)
    part(
      'cone',
      k === 0 ? 0x39696a : 0x739486,
      x + k * 0.19 * w,
      y - 0.059 * w,
      z - 0.1,
      0.43 * w,
      (0.29 - 0.06 * k) * w,
      0.037,
      'plain',
      0,
      0,
    );
  box(0x204d57, x, y - 0.18 * w, z - 0.123, 0.86 * w, 0.082 * w, 0.012);
}
function pendant(b, group, x, y, z, scale) {
  const { part, beam } = b;
  part('pole', ink, x, y + 3.03, z, 0.038, 0.59, 0.038);
  part('cone', 0xe1a655, x, y + 2.74, z, 0.83 * scale, 0.45, 0.83 * scale, 'sawali');
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    beam(
      wood,
      [x, y + 2.975, z],
      [x + 0.41 * scale * Math.cos(a), y + 2.52, z + 0.41 * scale * Math.sin(a)],
      0.017,
    );
  }
  part('ball', 0xffe2a2, x, y + 2.5, z, 0.24, 0.24, 0.24, 'lamp');
  const lamp = new T.PointLight(0xffcf9a, 6.8, 7, 2);
  lamp.name = 'Pendant';
  lamp.position.set(x, y + 2.36, z);
  group.add(lamp);
}

function shell(b, kit) {
  const { box, part, beam } = b;
  const { Y, style, kubo, studio, cabin, solid, block } = kit;
  const { wall, trim, finish } = style;
  const top = 3.32;
  const timber = kubo ? 0x8f542b : trim;
  box(style.floor, 0, Y - 0.095, 5.25, 10.22, 0.19, 10.58, studio ? 'tile' : 'wood');
  box(oak, 0, Y - 0.075, porch / 2, 4.2, 0.15, -porch, 'wood');
  if (kubo) {
    for (let i = 0; i < 3; i++)
      box(oak, 0, Y - rise * (i + 1) - 0.064, porch - run * (i + 0.5), 2.5, 0.128, run, 'wood');
    for (const s of [-1, 1])
      for (const z of [-1.38, 0.1, 5.85, 10.36])
        for (const x of [1.88, 4.86])
          if (z > 0 || x < 2) part('pole', wood, s * x, Y - 0.37, z, 0.23, 0.87, 0.23, 'bark');
  }
  for (const s of [-1, 1]) {
    // Window openings are built from separate sill, lintel and jamb pieces.
    for (const z of [2.9, 8.15]) {
      const half = z < 5 ? 2.9 : 2.35,
        X = 5 * s;
      block(X, 1.66, z, 0.18, 3.32, half * 2, 'window');
      box(wall, X, Y + 0.5, z, 0.18, 1, half * 2, finish);
      box(wall, X, Y + 2.99, z, 0.18, 0.66, half * 2, finish);
      for (const t of [-1, 1]) {
        box(wall, X, Y + 1.83, z + (t * (half + 1.28)) / 2, 0.18, 1.66, half - 1.28, finish);
        box(timber, X, Y + 1.83, z + t * 1.28, 0.25, 1.79, 0.12, 'wood');
        box(timber, X, Y + 1.83 + t * 0.84, z, 0.26, 0.115, 2.76, 'wood');
        if (!kubo)
          for (let fold = 0; fold < 5; fold++) {
            const Z = z + t * (1.08 + 0.073 * fold);
            part(
              'pole',
              fold % 2 ? 0xe5caa2 : cream,
              X - s * (0.26 + 0.029 * (fold % 2)),
              Y + 1.78,
              Z,
              0.124,
              2.25,
              0.117,
              'linen',
            );
          }
      }
      if (!kubo) {
        box(trim, X, Y + 1.83, z, 0.128, 1.68, 0.071);
        box(trim, X, Y + 1.88, z, 0.128, 0.062, 2.55);
        beam(wood, [X - s * 0.27, Y + 2.94, z - 1.59], [X - s * 0.27, Y + 2.94, z + 1.59], 0.054);
      } else
        for (let k = -4; k <= 4; k++)
          part('pole', oak, X, Y + 1.19, z + k * 0.25, 0.065, 0.44, 0.065, 'wood');
      box(oak, X - s * 0.05, Y + 0.98, z, 0.43, 0.072, 2.95, 'wood');
    }
    // Front windows and open entry.
    const X = s * 3;
    solid(wall, X, 0.49, 0, 4, 0.98, 0.17, finish);
    solid(wall, X, 2.98, 0, 4, 0.68, 0.17, finish);
    for (const t of [-1, 1]) {
      solid(wall, X + t * 1.59, 1.81, 0, 0.82, 1.66, 0.17, finish);
      box(timber, X + t * 1.18, Y + 1.81, 0, 0.13, 1.73, 0.23, 'wood');
      box(timber, X, Y + 1.81 + t * 0.83, 0, 2.56, 0.13, 0.26, 'wood');
    }
    block(X, 1.81, 0, 2.36, 1.65, 0.15, 'window');
    for (const dx of [-0.56, 0, 0.56]) box(timber, X + dx, Y + 1.81, 0, 0.048, 1.66, 0.14);
    box(timber, X, Y + 1.87, 0, 2.35, 0.062, 0.155);
    box(timber, s * 1.01, Y + 1.32, 0, 0.16, 2.66, 0.26, 'wood');
    solid(timber, s * 1.91, 1.63, -1.35, 0.14, 3.38, 0.14);
    for (const z of [0, 5.8, 10.5]) {
      box(timber, s * 4.91, Y + 1.66, z, 0.24, top, 0.26, 'wood');
      if (s === 1) box(timber, 0, Y + 3.22, z, 10.1, 0.23, 0.27, 'wood');
    }
    box(timber, s * 4.88, Y + 0.095, 5.25, 0.122, 0.19, 10.5, 'wood');
    if (studio) {
      for (let k = 0; k < 14; k++) solid(oak, s * (1.31 + k * 0.27), 1.66, 5.8, 0.118, top, 0.19);
    } else {
      solid(wall, s * 3.08, 1.66, 5.8, 3.84, top, 0.17, finish);
      box(timber, s * 1.17, Y + 1.4, 5.8, 0.14, 2.8, 0.29, 'wood');
    }
  }
  solid(wall, 0, 1.66, 10.5, 10, top, 0.17, finish);
  solid(timber, 0, 2.98, 0, 2, 0.68, 0.27);
  solid(timber, 0, 3.04, 5.8, 2.43, 0.56, 0.26);
  solid(trim, -1.02, 1.315, -0.95, 0.117, 2.63, 1.87);
  for (let i = 0; i < 3; i++) box(timber, -0.953, Y + 0.49 + i * 0.8, -0.95, 0.081, 0.078, 1.73, 'wood');
  part('ball', gold, -0.89, Y + 1.2, -1.69, 0.13, 0.13, 0.13);
  box(cream, 0, Y + 3.4, 5.25, 10.34, 0.17, 10.92, studio ? 'plaster' : 'wood');
  box(style.roof, 0, Y + 3.39, -0.93, 4.54, 0.18, 2.12, 'slate');
  if (studio) {
    for (const h of [3.55, 6.85]) box(trim, 0, Y + h, 5.22, 10.94, 0.24, 11.68, 'plaster');
    box(wall, 0, Y + 5.21, 5.21, 10.1, 3.22, 10.47, 'plaster');
    for (const s of [-1, 1]) {
      box(ink, s * 2.4, Y + 5.194, -0.08, 3.39, 2.52, 0.173);
      for (let k = -1; k <= 1; k++) {
        box(0x588292, s * 2.4 + k * 1.091, Y + 5.194, -0.191, 1.034, 2.34, 0.085);
      }
      box(trim, s * 2.4, Y + 3.785, -0.656, 3.98, 0.162, 1.49);
      box(ink, s * 2.4, Y + 4.63, -1.348, 3.96, 0.085, 0.085);
      for (let k = -8; k <= 8; k++) box(ink, s * 2.4 + k * 0.24, Y + 4.204, -1.348, 0.04, 0.843, 0.04);
      pot(b, s * 3.66, Y + 3.89, -0.77, 0.936);
    }
  } else {
    const slope = cabin ? 0.61 : kubo ? 0.48 : 0.28;
    const rise = 5.48 * Math.tan(slope);
    for (const s of [-1, 1]) {
      box(
        style.roof,
        s * 2.74,
        Y + 3.5 + rise / 2,
        5.25,
        5.6 / Math.cos(slope),
        0.19,
        11.65,
        kubo ? 'thatch' : 'slate',
        0,
        -s * slope,
      );
      for (const z of [-0.52, 11.02])
        beam(timber, [0, Y + 3.5 + rise, z], [s * 5.52, Y + 3.5, z], 0.19, 'wood', 'box');
    }
    for (const z of [-0.04, 10.55]) {
      for (let k = 0; k < 24; k++)
        box(
          wall,
          0,
          Y + 3.45 + (rise * (k + 0.5)) / 24,
          z,
          10.65 * (1 - k / 24),
          rise / 24 + 0.004,
          0.15,
          finish,
        );
      box(timber, 0, Y + 3.49 + rise / 2, z - 0.11, 0.17, rise, 0.19, 'wood');
    }
  }
  if (!studio) {
    for (const s of [-1, 1]) {
      const run = s * 2.74,
        slope = cabin ? 0.61 : kubo ? 0.48 : 0.28;
      for (let k = 1; k < (kubo ? 92 : 17); k++) {
        const x = (s * 5.48 * k) / (kubo ? 92 : 17),
          h = Y + 3.48 + (5.48 - Math.abs(x)) * Math.tan(slope);
        if (kubo)
          part(
            'trunk',
            k % 3 ? oak : 0xe3b96e,
            x,
            h - 0.116,
            -0.56,
            0.091,
            0.43 + 0.115 * Math.sin(k * 3),
            0.097,
            'thatch',
            0,
            0.04 * s,
          );
        else box(wood, x, h - 0.084, -0.54, 0.074, 0.21, 0.271, 'wood', 0, -s * slope);
      }
      box(timber, run, Y + 3.485, -0.198, 5.51, 0.165, 0.165, 'wood');
    }
  }
  for (const s of [-1, 1]) {
    pot(b, s * 1.59, Y, -0.47, 0.71);
    block(s * 1.59, 0.38, -0.47, 0.39, 0.76, 0.39, 'planter');
    if (kubo) {
      for (let k = 0; k < 8; k++) {
        const x = s * (1.91 + 0.33 * k);
        part('pole', 0xb78045, x, Y + 0.463, -0.143, 0.093, 0.916, 0.093, 'bark');
      }
      for (const y of [0.19, 0.79]) box(wood, s * 3, Y + y, -0.171, 2.62, 0.073, 0.121, 'wood');
    }
  }
}

function lounge(b, kit) {
  const { box, part } = b;
  const { Y, style, cabin, kubo, block } = kit;
  const x = 2.96,
    cover = style.cover;
  block(x, 0.53, 4.9, 3.04, 1.06, 1.2, 'sofa');
  box(wood, x, Y + 0.25, 4.91, 2.92, 0.29, 1.08, 'wood');
  box(kubo ? oak : cover, x, Y + 0.79, 5.31, 2.96, 1.04, 0.24, kubo ? 'sawali' : 'linen');
  for (let i = -1; i <= 1; i++) {
    part('cushion', cover, x + i * 0.855, Y + 0.51, 4.83, 0.84, 0.26, 0.93, 'linen');
    if (!kubo)
      part('cushion', cover, x + i * 0.855, Y + 0.923, 5.13, 0.84, 0.63, 0.22, 'linen', 0, 0, -0.13);
  }
  for (const s of [-1, 1]) {
    part(
      kubo ? 'box' : 'cushion',
      kubo ? wood : cover,
      x + s * 1.407,
      Y + 0.591,
      4.88,
      0.19,
      0.72,
      1.11,
      kubo ? 'wood' : 'linen',
    );
    for (const t of [-1, 1])
      box(wood, x + s * 1.28, Y + 0.138, 4.9 + t * 0.37, 0.11, 0.276, 0.11, 'wood');
    part(
      'pillow',
      s === 1 ? gold : cream,
      x + s * 0.94,
      Y + 0.89,
      4.825,
      0.71,
      0.69,
      0.31,
      'linen',
      s * -0.21,
      s * 0.24,
      -0.19,
    );
  }
  if (!cabin && !kubo && !kit.studio) art(b, x, Y + 2.17, 5.63, 1.99);
  if (cabin) {
    for (const s of [-1, 1]) {
      box(oak, x + s * 0.58, Y + 2.17, 5.51, 0.93, 0.087, 0.45, 'wood');
      pot(b, x + s * 0.58, Y + 2.22, 5.53, 0.53);
    }
  }
  box(kubo ? gold : 0xad5036, x, Y + 0.017, 3.22, 3.59, 0.034, 2.68, kubo ? 'sawali' : 'linen');
  for (const s of [-1, 1]) {
    box(cream, x, Y + 0.04, 3.22 + s * 1.21, 3.41, 0.01, 0.05);
    box(cream, x + s * 1.68, Y + 0.04, 3.22, 0.05, 0.01, 2.4);
    for (let k = -5; k <= 5; k++)
      box(gold, x + k * 0.29, Y + 0.04, 3.22 + s * 1.04, 0.131, 0.01, 0.131, 'plain', 0.785);
  }
  b.shadow(x, Y + 0.039, 3.24, 2.65, 1.57);
  b.shadow(x, Y, 4.86, 4.92, 2.42);
  block(x, 0.285, 3.24, 1.89, 0.57, 0.94, 'coffee table');
  for (const s of [-1, 1])
    for (const t of [-1, 1]) box(wood, x + s * 0.75, Y + 0.29, 3.24 + t * 0.34, 0.09, 0.5, 0.1, 'wood');
  box(oak, x, Y + 0.574, 3.24, 1.88, 0.108, 0.94, 'wood');
  for (let i = 0; i < 3; i++)
    box(
      [ink, cream, clay][i],
      x + 0.45,
      Y + 0.66 + i * 0.06,
      3.16,
      0.48,
      0.058,
      0.34,
      'linen',
      i * 0.13,
    );
  pot(b, x - 0.46, Y + 0.63, 3.22, 0.44);
  mug(b, x + 0.136, Y + 0.63, 3.45, cream);
  if (cabin) {
    block(3.28, 1.43, 0.54, 2.42, 2.86, 0.92, 'fireplace');
    box(0x976851, 3.28, Y + 1.65, 0.35, 2.35, 3.3, 0.55, 'brick');
    box(ink, 3.28, Y + 0.67, 0.654, 1.62, 1.34, 0.083);
    box(wood, 3.28, Y + 1.54, 0.72, 2.6, 0.18, 0.69, 'wood');
    for (let k = 0; k < 8; k++)
      part(
        'cone',
        k % 2 ? 0xff8531 : 0xffd777,
        2.74 + k * 0.15,
        Y + 0.34,
        0.86,
        0.23,
        0.47 + 0.24 * Math.sin(4 * k),
        0.23,
        'lamp',
        0,
        0.14,
      );
  } else pot(b, 4.16, Y, 0.84, 1.24);
}

function kitchen(b, kit) {
  const { Y, style, kubo, block } = kit;
  const { box, part, beam } = b;
  const trim = style.trim;
  block(-3.09, 0.52, 5.24, 3.58, 1.04, 0.9, 'counter');
  box(trim, -3.09, Y + 0.48, 5.24, 3.58, 0.96, 0.88, 'wood');
  box(cream, -3.09, Y + 1, 5.24, 3.67, 0.115, 1, 'tile');
  for (let n = 0; n < 5; n++) {
    const x = -4.51 + n * 0.71;
    box(kubo ? oak : trim, x, Y + 0.51, 4.775, 0.664, 0.795, 0.057, kubo ? 'sawali' : 'wood');
    box(gold, x, Y + 0.81, 4.714, 0.213, 0.039, 0.06);
  }
  if (!kubo) box(0x99c5b2, -3.08, Y + 1.51, 5.677, 3.58, 0.89, 0.07, 'tile');
  box(ink, -4.06, Y + 1.065, 5.25, 0.98, 0.03, 0.55);
  box(0x88a4ae, -4.06, Y + 1.087, 5.25, 0.875, 0.027, 0.45);
  beam(ink, [-4.06, Y + 1.06, 5.55], [-4.06, Y + 1.49, 5.55], 0.045);
  beam(ink, [-4.06, Y + 1.49, 5.55], [-4.06, Y + 1.49, 5.23], 0.045);
  box(ink, -2.28, Y + 1.09, 5.24, 1.06, 0.078, 0.73);
  for (const s of [-1, 1]) {
    part('pole', 0x858585, -2.28 + s * 0.267, Y + 1.15, 5.23, 0.394, 0.043, 0.394);
  }
  cafeShelf(b, kit);
  part('pole', clay, -2.56, Y + 1.31, 5.23, 0.456, 0.3, 0.456);
  part('ball', ink, -2.56, Y + 1.47, 5.23, 0.468, 0.09, 0.468);
  part('ball', wood, -2.56, Y + 1.54, 5.23, 0.13, 0.119, 0.13);
  const x = -2.96,
    z = 2.63;
  b.shadow(x, Y, z, 4.83, 2.4);
  b.shadow(-3.09, Y, 5.16, 5.16, 1.95);
  block(x, 0.48, z, 3.05, 1.11, 1.32, 'dining set');
  box(oak, x, Y + 0.849, z, 2.05, 0.105, 1.24, 'wood');
  box(kubo ? clay : trim, x, Y + 0.907, z, 0.57, 0.012, 1.24, 'linen');
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      box(wood, x + s * 0.846, Y + 0.41, z + t * 0.47, 0.104, 0.82, 0.104, 'wood');
      for (const side of [-1, 1])
        box(wood, x + s * 1.19 + side * 0.235, Y + 0.24, z + t * 0.245, 0.067, 0.48, 0.067, 'wood');
    }
    box(oak, x + s * 1.19, Y + 0.486, z, 0.595, 0.088, 0.64, 'wood');
    box(oak, x + s * 1.47, Y + 0.799, z, 0.08, 0.686, 0.64, kubo ? 'sawali' : 'wood');
    part('pole', cream, x + 0.65 * s, Y + 0.927, z, 0.461, 0.038, 0.461);
    part('pole', trim, x + 0.65 * s, Y + 0.943, z, 0.363, 0.018, 0.363);
  }
  part('ball', wood, x, Y + 0.963, z, 0.626, 0.162, 0.626);
  for (let k = 0; k < 6; k++)
    part(
      'ball',
      k % 2 ? gold : 0xd24d26,
      x + 0.151 * Math.cos(k * 2.5),
      Y + 1.06 + 0.03 * k,
      z + 0.14 * Math.sin(k * 2.5),
      0.21,
      0.195,
      0.21,
    );
  if (kit.studio) workCorner(b, kit);
  else if (kit.cabin) readingCorner(b, kit);
  else pot(b, -4.13, Y, 0.72, 0.93);
}

function bedroom(b, kit) {
  const { box, part } = b;
  const { Y, style, kubo, solid, block } = kit;
  const x = 1.97;
  b.shadow(x, Y, 8.81, 4.51, 4.91);
  b.shadow(-3.19, Y, 9.44, 4.55, 2.42);
  block(x, 0.44, 8.81, 2.51, 0.88, 2.99, 'bed');
  box(wood, x, Y + 0.271, 8.83, 2.48, 0.4, 2.93, 'wood');
  box(oak, x, Y + 0.78, 10.21, 2.57, 1.43, 0.2, kubo ? 'sawali' : 'wood');
  part('cushion', cream, x, Y + 0.618, 8.8, 2.41, 0.37, 2.72, 'linen');
  part('cushion', style.cover, x, Y + 0.816, 8.39, 2.46, 0.106, 1.95, 'linen');
  box(gold, x, Y + 0.88, 7.75, 2.47, 0.051, 0.48, 'sawali');
  for (const s of [-1, 1]) {
    part('pillow', cream, x + s * 0.57, Y + 0.96, 9.73, 1.1, 0.36, 0.71, 'linen', 0, 0.01, 0.2);
  }
  solid(wood, 3.84, 0.38, 9.81, 0.806, 0.76, 0.83);
  part('pole', gold, 3.84, Y + 1.013, 9.81, 0.117, 0.55, 0.117);
  part('trunk', 0xffce84, 3.84, Y + 1.38, 9.81, 0.56, 0.532, 0.56, 'lamp');
  runner(b, x, Y + 0.907, 7.75, 2.44, 0.48, style.trim);
  for (const s of [-1, 1]) {
    box(cream, x + s * 0.59, Y + 1.002, 9.426, 0.796, 0.021, 0.023, 'linen');
    box(style.cover, x + s * 1.235, Y + 0.616, 8.39, 0.086, 0.516, 1.96, 'linen');
    box(gold, x + s * 1.27, Y + 0.642, 7.75, 0.055, 0.549, 0.482, 'sawali');
  }
  solid(wood, -3.19, 1.28, 9.76, 2.95, 2.56, 1.11);
  for (const s of [-1, 1]) {
    box(
      kubo ? oak : style.trim,
      -3.19 + s * 0.716,
      Y + 1.28,
      9.166,
      1.374,
      2.41,
      0.091,
      kubo ? 'sawali' : 'wood',
    );
    box(gold, -3.19 + s * 0.146, Y + 1.21, 9.09, 0.049, 0.32, 0.066);
  }
  pot(b, -1.1, Y, 9.82, 0.89);
  solid(oak, -3.04, 0.407, 6.47, 2.66, 0.814, 0.79);
  for (let k = 0; k < 8; k++)
    box(
      [clay, cream, ink, style.trim][k % 4],
      -4 + k * 0.154,
      Y + 1.04,
      6.41,
      0.14,
      0.44,
      0.315,
      'linen',
    );
  pot(b, -2.14, Y + 0.814, 6.47, 0.64);
}
export function furnishHouse(b, group, solids, id) {
  const Y = floorLevel(id);
  function block(x, h, z, w, height, d, kind) {
    solids.push({ x, z, hx: w / 2, hz: d / 2, min: Y + h - height / 2, max: Y + h + height / 2, kind });
  }
  function solid(color, x, h, z, w, height, d, finish = 'wood') {
    b.box(color, x, Y + h, z, w, height, d, finish);
    block(x, h, z, w, height, d, 'structure');
  }
  const kit = {
    Y,
    style: plans[id],
    kubo: id === 'bahayKubo',
    studio: id === 'studioApartment',
    cabin: id === 'mountainCabin',
    solid,
    block,
  };
  shell(b, kit);
  // Keep furniture contact volumes stable across all streaming rings.
  lounge(b, kit);
  kitchen(b, kit);
  bedroom(b, kit);
  wallDecor(b, kit);
  if (b.detail < 2) {
    if (b.mood !== 'night')
      for (const z of [2.9, 8.15])
        b.part('ray', 0xffedbf, -3.64, Y + 1.307, z, 2.24, 3.657, 1, 'shaft', Math.PI / 2, 0, -0.834);
    for (const s of [-1, 1]) {
      for (const h of [0.094, 3.186]) b.box(wood, s * 4.854, Y + h, 5.25, 0.135, 0.142, 10.434, 'wood');
      b.part('ball', gold, 3.595 + s * 0.071, Y + 1.029, 9.574, 0.093, 0.083, 0.087);
    }
    b.part('pole', ink, 3.595, Y + 0.911, 9.574, 0.257, 0.102, 0.257, 'plain', 0, 0, Math.PI / 2);
    b.part('pole', cream, 3.595, Y + 0.911, 9.521, 0.214, 0.013, 0.214, 'plain', 0, 0, Math.PI / 2);
    b.box(ink, 3.62, Y + 0.934, 9.509, 0.017, 0.092, 0.01, 'plain', 0, -0.69);
    b.box(wood, -2.47, Y + 1.901, 0.17, 1.56, 0.237, 0.089, 'wood');
    for (let k = -2; k <= 2; k++)
      b.part('ball', gold, -2.47 + k * 0.292, Y + 1.91, 0.243, 0.084, 0.097, 0.138);
  }
  if (b.detail === 2) return;
  const bedside = new T.PointLight(0xffb560, 1.45, 3.6);
  bedside.position.set(3.84, Y + 1.38, 9.81);
  group.add(bedside);
  if (kit.cabin) {
    const fire = new T.PointLight(0xff8a31, 5.4, 4.85, 2);
    fire.position.set(3.28, Y + 0.655, 1.16);
    group.add(fire);
  }
  pendant(b, group, -2.96, Y, 2.63, 1.12);
  pendant(b, group, 2.96, Y, 3.21, 1);
  pendant(b, group, 0, Y, 8.24, 0.86);
}
