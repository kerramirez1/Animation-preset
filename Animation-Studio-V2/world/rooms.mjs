import { iron, oak, cream, brass, lamp, crate, barrel, fern, spray } from './props.mjs';
import { storyRooms, furnishRoom } from './story-rooms.mjs';
import { venue } from './venues.mjs';
import { seaLevel } from './weather.mjs';
const sides = [-1, 1],
  red = 0x982339,
  walnut = 0x663824,
  teal = 0x245767;
const { sin, cos, PI } = Math;

function clock({ b, moving }, x, y, z) {
  b.part('disk', cream, x, y, z, 0.84, 1, 0.84, 'plain', 0, 0, PI / 2);
  b.part('ring', brass, x, y, z, 0.91, 0.91, 0.73, 'patina');
  for (let i = 0; i < 12; i++) {
    const a = (PI * i) / 6;
    b.box(iron, x + 0.314 * sin(a), y + 0.314 * cos(a), z + 0.03, 0.023, 0.083, 0.025, 'plain', 0, -a);
  }
  for (const [len, period, start] of [
    [0.19, 43200, 1],
    [0.26, 3600, -0.98],
    [0.32, 60, 0.45],
  ]) {
    moving(
      'Clock hand',
      x,
      y,
      z + 0.05 + len * 0.06,
      (m) => m.box(period === 60 ? red : iron, 0, len / 2, 0, 0.025, len, 0.016),
      (g, t) => (g.rotation.z = start - (2 * PI * t) / period),
    );
  }
}
function desk({ b, moving }, x, z, electronic) {
  b.shadow(x, 0, z, 3.21, 1.66);
  b.box(oak, x, 0.87, z, 2.37, 0.11, 1.07, 'wood');
  for (const s of sides) b.box(iron, x + s, 0.41, z, 0.13, 0.82, 0.92, 'wornSteel');
  moving(
    'Desk drawer',
    x + 0.63,
    0.68,
    z,
    (m) => {
      m.box(walnut, 0, 0, 0, 0.6, 0.22, 0.91, 'wood');
      m.box(brass, 0, 0, 0.49, 0.24, 0.048, 0.07);
    },
    (g, t, u, c) => (g.position.z = z + 0.44 * c),
  );
  for (let i = 0; i < 6; i++)
    b.box(
      [teal, cream, red][i % 3],
      x - 0.86,
      0.953 + 0.063 * i,
      z,
      0.45,
      0.061,
      0.48,
      'linen',
      i * 0.06,
    );
  if (electronic) {
    b.box(iron, x, 1.22, z - 0.27, 0.1, 0.59, 0.09);
    b.box(iron, x, 1.53, z - 0.24, 1.19, 0.74, 0.082);
    b.box(0x17668a, x, 1.53, z - 0.19, 1.11, 0.65, 0.024, 'lamp');
    for (let i = 0; i < 7; i++)
      b.box(
        i === 0 ? cream : 0x6de4ef,
        x - 0.22 + 0.03 * i,
        1.76 - 0.073 * i,
        z - 0.17,
        0.41 + 0.06 * i,
        0.026,
        0.012,
        'lamp',
      );
    b.box(iron, x, 0.962, z + 0.25, 0.85, 0.063, 0.25);
    for (let j = 0; j < 11; j++)
      for (let k = 0; k < 3; k++)
        b.box(0x839499, x - 0.36 + 0.071 * j, 1, z + 0.18 + k * 0.069, 0.052, 0.021, 0.052);
    b.part('pole', red, x + 0.81, 1.044, z + 0.13, 0.21, 0.23, 0.21);
    b.part('ring', red, x + 0.94, 1.058, z + 0.13, 0.137, 0.137, 0.16);
  } else {
    b.box(cream, x, 0.94, z, 0.81, 0.026, 0.64, 'linen', 0.26);
    lamp(b, x + 0.79, 0.93, z, 0xffbb4c, 1.32);
  }
}
function chair({ moving, b }, x, z, rock) {
  b.shadow(x, 0, z, 1.51, 1.61);
  moving(
    rock ? 'Rocker' : 'Seat',
    x,
    0,
    z,
    (m) => {
      for (const s of sides) {
        for (const j of sides) m.box(oak, 0.38 * s, 0.39, 0.35 * j, 0.077, 0.69, 0.08, 'wood');
        if (rock)
          for (let k = -4; k < 5; k++)
            m.box(
              walnut,
              0.38 * s,
              0.057 + k * k * 0.012,
              k * 0.19,
              0.11,
              0.094,
              0.215,
              'wood',
              0,
              0,
              -k * 0.12,
            );
        m.box(oak, 0.38 * s, 1.056, -0.38, 0.083, 1.18, 0.083, 'wood');
        m.box(oak, 0.38 * s, 1, 0.035, 0.12, 0.091, 0.96, 'wood');
      }
      m.part('cushion', rock ? red : teal, 0, 0.71, 0, 0.94, 0.19, 0.92, 'linen');
      m.part('cushion', rock ? red : teal, 0, 1.25, -0.398, 0.88, 0.84, 0.16, 'linen');
    },
    (g, t) => {
      g.rotation.y = rock ? 0.48 : -0.33;
      g.rotation.x = rock ? 0.124 * sin(2.14 * t) : 0;
      g.position.y = rock ? 0.03 * sin(2.14 * t) ** 2 : 0;
    },
  );
}
function hearth({ b, light, moving }, x, z) {
  b.box(0x963d2b, x, 2.34, z, 2.51, 4.7, 0.94, 'brick');
  b.box(0x261e24, x, 0.73, z + 0.51, 1.81, 1.48, 0.11, 'rock');
  b.part('arch', cream, x, 0.97, z + 0.66, 2.23, 1.64, 1.66, 'rock');
  b.box(walnut, x, 2, z + 0.32, 2.88, 0.2, 1.38, 'wood');
  for (const s of sides) {
    b.box(cream, x + s, 0.51, z + 0.56, 0.24, 1, 0.34, 'rock');
    lamp(b, x + s, 2.1, z + 0.79);
    b.beam(
      oak,
      [x - 0.76, 0.17, z + 0.84 + s * 0.18],
      [x + 0.76, 0.18, z + 0.83 - s * 0.18],
      0.18,
      'bark',
    );
  }
  moving(
    'Hearth',
    x,
    0.18,
    z + 0.78,
    (m) => {
      for (let i = -3; i <= 3; i++)
        m.part(
          'cone',
          i % 2 ? 0xffb220 : 0xff4e12,
          i * 0.17,
          0.32,
          0.13 * cos(i),
          0.38,
          0.55 + 0.47 * cos(i * 0.5),
          0.36,
          'lamp',
          0,
          0.24 * sin(i),
        );
    },
    (g, t) => (g.scale.y = 0.9 + 0.11 * sin(11 * t) + 0.1 * cos(7 * t)),
  );
  spray(b, x, 0.27, z + 0.91, 'ember', 0xff8b20, 17, 1.14);
  light(x, 0.98, z + 1.31, 0xff782a, 13, 6, true);
}
function throne({ b, light }, jail) {
  for (const s of sides) {
    for (const z of [-3.73, -0.48, 2.66]) {
      b.part('pole', cream, s * 3.51, 2.46, z, 0.69, 5, 0.69, 'rock');
      for (const y of [0.2, 3.93, 4.64])
        b.part('pole', brass, s * 3.51, y, z, 0.94, 0.22, 0.94, 'patina');
      b.box(red, s * 3.49, 3.13, z + 0.41, 0.88, 2.34, 0.055, 'linen');
      b.box(brass, s * 3.49, 3.02, z + 0.46, 0.46, 0.46, 0.041, 'patina', 0, 0.785);
    }
    for (let n = 0; n < 4; n++) {
      b.part('pole', brass, s * 1.9, 0.085, -3.5 + n * 1.64, 0.48, 0.17, 0.48, 'patina');
      lamp(b, s * 1.9, 0.17, -3.5 + n * 1.64, 0xffb755, 1.53);
    }
    light(s * 1.93, 0.92, -2, 0xff8a39, 7, 7, true);
  }
  if (jail) {
    for (const s of sides)
      for (let i = 0; i < 13; i++)
        b.box(iron, s * (1.33 + 0.31 * i), 2, -1.86, 0.087, 4, 0.1, 'wornSteel');
    for (const x of [-2, 2])
      for (let i = 0; i < 11; i++)
        b.part('ring', iron, x, 4.69 - 0.22 * i, -1.09, 0.18, 0.33, 0.41, 'wornSteel', i % 2 ? 1.2 : 0);
    barrel(b, 2.44, 0, -1.3);
    crate(b, -2.55, 0, -0.86);
    return;
  }
  b.box(red, 0, 0.015, 0, 3, 0.024, 11, 'linen');
  for (const s of sides) b.box(brass, s * 1.39, 0.034, 0, 0.064, 0.012, 11);
  for (let j = 0; j < 3; j++)
    b.box(cream, 0, 0.1 + 0.2 * j, -3.26, 4.6 - 0.71 * j, 0.21, 3.81 - 0.77 * j, 'rock');
  b.box(brass, 0, 1.19, -3.22, 1.72, 1.21, 1.26, 'patina');
  b.part('cushion', red, 0, 1.81, -3.1, 1.7, 0.27, 1.3, 'linen');
  b.box(brass, 0, 2.61, -3.83, 1.8, 2.31, 0.23, 'patina');
  b.part('cushion', red, 0, 2.61, -3.64, 1.52, 2.05, 0.19, 'linen');
  for (let j = -2; j <= 2; j++)
    b.part('cone', brass, j * 0.364, 3.95, -3.8, 0.41, 1.24 - 0.29 * Math.abs(j), 0.39, 'patina');
  for (const s of sides) {
    b.box(brass, s * 0.88, 2, -3.15, 0.17, 0.88, 1.44, 'patina');
    b.part('ball', brass, s * 0.88, 2.44, -2.54, 0.34, 0.34, 0.34);
  }
}
export function room(ctx) {
  const { b, id, moving, w, light, r } = ctx;
  const sealed = ['cockpit','shipBridge','submarineInterior','controlRoom','passengerCabin',
    'cargoHold','boilerRoom','floodedBasement'].includes(id);
  const office =
      storyRooms.includes(id) || ['Medical', 'Commercial'].includes(w.districtName) ||
      [
        'classroom',
        'schoolHallway',
        'apartment',
        'policeStation',
        'airplaneInterior',
        'bathroom',
        'office',
        'workplace',
      ].includes(id),
    royal = id === 'throneRoom' || id === 'dungeon';
  const shop = w.underground || ['garage', 'factory', 'warehouse', 'workshop', 'basement'].includes(id),
    train = id === 'trainInterior';
  const timber = w.sea || id === 'attic' || train;
  const warmWalls = ['bedroom','bakery','karinderya','dirtyKitchen'].includes(id);
  const wall = sealed ? 0x416277 : warmWalls ? 0xffd6a3 :
    office ? 0xd5e1e6 : royal ? 0x998778 : shop ? 0x977261 : 0xb77946;
  const finish = office ? 'plaster' : timber ? 'wood' : 'brick';
  const warm = b.mood === 'candlelight' || royal || w.sea;
  b.box(
    shop ? 0x848388 : office ? 0xb5c1bf : 0xad7249,
    0,
    -0.12,
    0,
    12,
    0.24,
    11,
    shop ? 'concrete' : office ? 'tile' : 'wood',
  );
  b.box(wall, 0, 4.95, 0, 12, 0.17, 11, finish);
  for (const s of sides) {
    b.box(wall, s * 6, 2.4, 0, 0.19, 5, 11, finish);
    for (const y of [0.13, 1.07, 4.65]) b.box(walnut, s * 5.87, y, 0, 0.14, 0.16, 11, 'wood');
    for (let k = 0; k < 5; k++) {
      const z = -4.74 + k * 2.26;
      b.box(office ? iron : walnut, s * 5.79, 2.46, z, 0.24, 4.9, 0.15, 'wood');
      if (s === 1) b.box(office ? iron : walnut, 0, 4.71, z, 11.64, 0.25, 0.16, 'wood');
    }
  }
  if (sealed) {
    b.box(wall,0,2.45,-5.42,12,4.9,.19,'wornSteel');
    for (const s of sides) for (const y of [.35,3.93])
      b.beam(brass,[s*5.71,y,-5.1],[s*5.71,y,4.97],.126);
  } else {
  // Clear openings in the rear wall, a shallow vestibule and a hinged sash.
  for (const [x, width] of [
    [-5.51, 0.98],
    [-0.74, 5.12],
    [4.71, 2.58],
  ])
    b.box(wall, x, 2.45, -5.42, width, 4.9, 0.19, finish);
  for (const [x, width, y, h] of [
    [-4.16, 1.72, 0.61, 1.22],
    [-4.16, 1.72, 4.17, 1.46],
    [2.62, 1.6, 3.89, 2.02],
  ])
    b.box(wall, x, y, -5.42, width, h, 0.19, finish);
  b.box(oak, 2.62, -0.12, -7.11, 3.91, 0.24, 3.49, 'wood');
  b.box(wall, 2.62, 1.75, -8.82, 3.94, 3.54, 0.15, finish);
  for (const s of sides) {
    b.box(walnut, 2.62 + 0.85 * s, 1.45, -5.26, 0.15, 2.91, 0.23, 'wood');
    b.box(wall, 2.62 + 1.91 * s, 1.78, -7.18, 0.18, 3.61, 3.32, finish);
  }
  b.box(walnut, 2.59, 1.71, -8.55, 0.82, 0.15, 0.5, 'wood');
  lamp(b, 2.59, 1.78, -8.53, 0xffbf63, 1.41);
  b.box(walnut, 2.62, 2.94, -5.26, 1.95, 0.16, 0.26, 'wood');
  moving(
    'Door',
    1.82,
    0,
    -5.27,
    (m) => {
      m.box(office ? teal : oak, 0.8, 1.44, 0, 1.59, 2.86, 0.119, 'wood');
      for (const y of [0.75, 2.08])
        m.box(office ? 0x6399ad : walnut, 0.8, y, 0.067, 1.32, 1.08, 0.063, office ? 'glass' : 'wood');
      m.part('ball', brass, 1.41, 1.21, 0.16, 0.15, 0.15, 0.15);
    },
    (g, t, u, c) => (g.rotation.y = -1.38 * c),
  );
  moving(
    'Sash',
    -5.02,
    1.22,
    -5.28,
    (m) => {
      for (let i = 0; i <= 2; i++) m.box(cream, i * 0.86, 1.11, 0, 0.083, 2.26, 0.12, 'wood');
      for (const y of [0, 1.11, 2.22]) m.box(cream, 0.86, y, 0, 1.81, 0.097, 0.12, 'wood');
    },
    (g, t, u, c) => (g.rotation.y = -0.79 * c),
  );
  if (!['night','candlelight'].includes(b.mood))
    b.part('ray', 0xffe8ab, -3.24, 1.95, -4, 1.84, 4.71, 1, 'shaft', 0, -0.42);
  if (!royal && !w.sea && id !== 'attic' && !storyRooms.includes(id)) clock(ctx, 0, 3.71, -5.16);
  }
  if (timber && !train) {
    b.box(red, 0, 0.012, 0.32, 3.95, 0.019, 3.27, 'linen');
    for (const s of sides) {
      b.box(cream, 1.83 * s, 0.024, 0.32, 0.05, 0.009, 3.18, 'linen');
      b.box(cream, 0, 0.024, 0.32 + 1.51 * s, 3.74, 0.009, 0.05, 'linen');
    }
    for (let i = -6; i <= 6; i++)
      b.box(brass, i * 0.28, 0.031, 0.32, 0.137, 0.01, 0.137, 'linen', 0.785);
  }
  if (shop)
    for (const s of sides) {
      b.box(0xffc048, s * 1.66, 0.006, 0.6, 0.071, 0.01, 8);
      for (let i = 0; i < 12; i++)
        b.box(0xffc048, s * 1.89, 0.007, -3.1 + i * 0.66, 0.43, 0.012, 0.11, 'plain', s * 0.76);
    }
  const unlit = b.mood === 'night' || b.mood === 'candlelight';
  if (b.mood === 'candlelight') {
    // Reflected firelight is warmer and dimmer than the overhead day fixture.
    if (id === 'shipKitchen') light(0, 3.4, -2.25, 0xffedca, 28, 8);
    else light(0, 3.5, -1, 0xffd7b9, w.sea ? 18 : 5, 8);
  } else if (unlit) {
    // Soft spill from the window. Leave the main pool to the local practical.
    light(-3.9, 2.8, -4.6, 0x778cff, 3, 5);
  } else light(0, 3.79, -1, warm ? 0xffc583 : 0xdbf4ff, warm ? 14 : 26, 10, warm);
  for (const s of sides) {
    b.box(iron, s * 1.87, 4.32, -1, 0.055, 0.97, 0.055);
    b.box(unlit ? 0x67677e : office ? 0xe2fdff : 0xffbc54, s * 1.87, 3.84, -1,
      office ? 2.31 : 0.32, 0.15, 0.4, unlit ? 'matte' : 'lamp');
  }
  if (storyRooms.includes(id)) furnishRoom(ctx);
  else if (w.districtName) venue(ctx);
  else if (royal) throne(ctx, id === 'dungeon');
  else if (office) {
    desk(ctx, 0, -3.56, true);
    chair(ctx, 1.09, -2.09, false);
    for (const s of sides) {
      const x = s < 0 ? -2.26 : 0.78;
      b.box(teal, x, 2, -5.16, 1.66, 1.21, 0.045);
      for (let j = 0; j < 8; j++)
        b.box(
          j % 3 ? cream : 0xff9143,
          x - 0.59 + (j % 4) * 0.4,
          1.75 + 0.52 * Math.floor(j / 4),
          -5.11,
          0.31,
          0.4,
          0.02,
          'linen',
          0,
          0.19 * r(),
        );
      fern(b, s * 3.53, 0.02, -1.34, 1.29);
      if (id === 'workplace')
        for (let j = 0; j < 2; j++) {
          const side = s * 2.43;
          desk(ctx, side, -1.52 + j * 2.81, true);
          chair(ctx, side, -0.49 + j * 2.81, false);
          b.box(teal, side, 0.78, -2.16 + j * 2.81, 2.54, 1.55, 0.09, 'linen');
          b.box(cream, side, 1.58, -2.16 + j * 2.81, 2.59, 0.06, 0.13);
        }
    }
  } else if (shop) {
    for (const s of sides) {
      for (let j = 0; j < 4; j++) {
        const z = -3.6 + 1.66 * j;
        b.box(iron, s * 4.63, 2, z, 0.099, 4.1, 0.1, 'wornSteel');
        for (let k = 0; k < 3; k++) {
          b.box(0xc56f22, s * 4.68, 0.13 + 1.31 * k, z, 1.44, 0.16, 1.65);
          crate(b, s * 4.67, 0.21 + k * 1.31, z, 1.06);
        }
      }
      barrel(b, s * 2.36, 0, -1.72, s > 0 ? teal : red, 1.13);
    }
    if (id === 'warehouse') {
      for (let j = 0; j < 6; j++)
        crate(b, -1.71 + (j % 3) * 1.18, Math.floor(j / 3) * 1.13, -3.16, 1.13);
    } else {
      desk(ctx, 0, -3.97, false);
      b.box(iron, 0, 2.07, -5.24, 3, 1.51, 0.09, 'wornSteel');
      for (let j = -3; j <= 3; j++) {
        b.box(oak, j * 0.39, 2, -5.14, 0.12, 0.8, 0.07, 'wood', 0, 0.16);
        b.box(brass, j * 0.39 - 0.07, 2.38, -5.12, 0.34, 0.14, 0.13, 'wornSteel');
      }
      if (id === 'basement') {
        hearth(ctx, -2.69, -3.42);
        for (const x of [0.36, 0.81, 1.26]) {
          b.beam(iron, [x, 0.1, -3.08], [x, 4.66, -3.08], 0.26, 'patina');
          b.part('ring', red, x, 1.68, -2.88, 0.48, 0.48, 0.53);
        }
      }
    }
  } else if (train) {
    b.box(red, 0, 0.014, 0, 1.42, 0.02, 11, 'linen');
    for (const s of sides)
      for (let j = 0; j < 5; j++) {
        const z = -4.26 + 2.05 * j,
          x = 1.97 * s;
        b.box(walnut, x, 0.46, z, 2, 0.91, 1.04, 'wood');
        b.part('cushion', teal, x, 0.94, z, 2, 0.27, 1.05, 'linen');
        b.part('cushion', teal, x, 1.47, z - 0.51, 2, 1.19, 0.29, 'linen');
        b.box(cream, x, 1.88, z - 0.35, 0.73, 0.34, 0.05, 'linen');
        b.box(oak, s * 3.24, 2.32, z, 0.12, 4.65, 2.05, 'wood');
        b.box(0x82beda, s * 3.16, 2.35, z, 0.1, 1.48, 1.81, 'glass');
        lamp(b, s * 2.88, 2.94, z - 0.91);
      }
  } else if (id === 'shipKitchen') {
    hearth(ctx, 0, -4.67);
    desk(ctx, -2.62, -2, false);
    for (let j = 0; j < 6; j++) {
      const x = -1.15 + j * 0.43;
      b.beam(iron, [x, 3.08, -3.78], [x, 4.72, -3.78], 0.028);
      b.part('pole', brass, x, 2.88, -3.78, 0.4, 0.32, 0.4, 'patina');
    }
    for (const s of sides) barrel(b, 2.84, 0, s * 1.07, oak, 1.34);
  } else {
    hearth(ctx, 0, -4.66);
    chair(ctx, -1.36, -1.76, true);
    desk(ctx, 2.56, -2.13, false);
    for (let j = 0; j < 6; j++) crate(b, -4 + (j % 3), 0.88 * Math.floor(j / 3), -2.93, 0.88);
    if (id === 'attic')
      for (const s of sides)
        for (const z of [-4, -1, 2])
          b.beam(walnut, [s * 5.73, 1.7, z], [s * 1.94, 4.71, z], 0.26, 'wood', 'box');
  }
  if (w.sea) {
    b.part('ring', brass, -1.91, 2.68, -5.17, 1.53, 1.53, 1.32, 'patina');
    b.part('disk', 0x478fa8, -1.91, 2.68, -5.2, 1.45, 1, 1.45, 'glass', 0, 0, PI / 2);
    moving(
      'Cabin sway',
      0,
      0,
      0,
      () => {},
      (_, t) => {
        ctx.root.position.y = 2.41 + seaLevel(0, 0, t, w.amplitude);
        ctx.root.rotation.z = 0.038 * sin(t * 1.51);
      },
    );
  }
}
