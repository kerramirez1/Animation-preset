import { iron, brass, cream, oak, crate, barrel, lamp, fern } from './props.mjs';
import { gauge, valve, porthole, lifeRing } from './ship-fittings.mjs';
import { counter, stock, seat, screen, medical } from './venues.mjs';

const teal = 0x1b7581,
  red = 0xba413a,
  blue = 0x395e93,
  white = 0xeaf2ed;
const sides = [-1, 1],
  { PI, sin, cos } = Math;
const controls = ['cockpit', 'shipBridge', 'submarineInterior', 'controlRoom'];
export const storyRooms = [
  ...controls,
  'cargoHold',
  'passengerCabin',
  'boilerRoom',
  'floodedBasement',
  'bedroom',
  'laundryRoom',
  'dirtyKitchen',
  'diningRoom',
  'library',
  'schoolCanteen',
  'karinderya',
  'wetMarket',
  'bakery',
  'pharmacy',
  'icu',
  'waitingRoom',
  'laboratory',
];

function consoleRoom({ b, id, moving, light }) {
  const sub = id === 'submarineInterior',
    ship = id === 'shipBridge',
    plane = id === 'cockpit';
  b.box(iron, 0, 2.32, -4.87, 7.69, 4.57, 0.29, 'wornSteel');
  for (let i = -2; i <= 2; i++) {
    const x = i * 1.43;
    if (sub) porthole(b, x, 2.91, -4.63);
    else if (ship || plane) {
      b.box(0x8bdcf5, x, 2.95, -4.692, 1.346, 1.82, 0.069, 'lamp');
      b.box(ship ? 0x176595 : 0xd9f0fc, x, 2.39, -4.647, 1.346, 0.689, 0.047);
      b.box(white, x - 0.175, 3.193, -4.641, 0.091, 1.021, 0.017, 'plain', 0, -0.36);
    } else screen(b, x, 2.96, -4.641, 1.384);
    b.box(iron, x, 0.803, -3.56, 1.418, 1.607, 1.036, 'wornSteel');
    screen(b, x, 1.369, -3.028, 0.738);
    for (const s of sides) {
      gauge(b, x + s * 0.51, 1.741, -3.57);
      b.box(teal, x + s * 0.51, 1.394, -3.541, 0.388, 0.774, 0.28);
    }
    for (let j = 0; j < 6; j++)
      b.box([red, cream, teal, brass][j % 4], x - 0.491 + j * 0.196, 1.003, -3.014, 0.132, 0.071, 0.077);
  }
  b.box(iron, 0, 0.694, -2.442, 0.221, 1.388, 0.191);
  moving(
    'Control wheel',
    0,
    1.391,
    -2.32,
    (m) => {
      if (plane) {
        m.box(iron, 0, 0, 0, 0.84, 0.093, 0.098);
        for (const s of sides) m.box(iron, 0.385 * s, 0.079, 0, 0.119, 0.27, 0.134);
      } else {
        m.part('hoop', ship ? oak : brass, 0, 0, 0, 0.984, 0.984, 1.21);
        for (let j = 0; j < 4; j++)
          m.box(ship ? oak : brass, 0, 0, 0, 1.142, 0.055, 0.067, 'plain', 0, (j * PI) / 4);
        m.part('ball', brass, 0, 0, 0.018, 0.186, 0.186, 0.117);
      }
    },
    (g, t, u, c) => (g.rotation.z = (c - 0.5) * (plane ? 0.78 : 2.41)),
  );
  for (const s of sides) {
    seat(b, s * 1.957, -1.663, sub ? teal : blue);
    if (ship) lifeRing(b, s * 3.329, 2, -4.271);
    if (sub)
      for (let j = 0; j < 3; j++) {
        b.beam(
          j === 1 ? red : brass,
          [s * (3.57 + j * 0.28), 4.14, -4.7],
          [s * (3.57 + j * 0.28), 4.14, 4],
          0.182,
        );
      }
  }
  light(0, 2.7, -2.71, sub ? 0x6bdafe : 0xdffaff, 13, 7);
}

function utility({ b, id, moving, light }) {
  for (const s of sides)
    for (let i = 0; i < 3; i++) {
      const x = s * (2.05 + i * 0.97);
      if (id === 'cargoHold') {
        for (let j = 0; j < 2 + (i % 2); j++) crate(b, x, j * 0.938, -3.21, 0.936);
        barrel(b, x, 0, -1.63, teal, 0.873);
        continue;
      }
      b.part('pole', i === 1 ? teal : iron, x, 1.569, -3.7, 0.899, 3.138, 0.899, 'wornSteel');
      for (const y of [0.234, 2.844]) b.part('pole', brass, x, y, -3.7, 0.984, 0.108, 0.984, 'patina');
      b.beam(i === 1 ? red : brass, [x, 2.68, -3.53], [x, 2.68, -2.72], 0.151);
      b.beam(i === 1 ? red : brass, [x, 2.68, -2.72], [x, 0.021, -2.72], 0.151);
      gauge(b, x, 2.178, -2.59);
      valve(b, x, 1.334, -2.526);
    }
  if (id === 'cargoHold') {
    for (const y of [1.35, 2.95]) for (const x of [-1.34, 0, 1.34]) porthole(b, x, y, -5.242);
  }
  if (id === 'floodedBasement') {
    moving(
      'Rising water',
      0,
      0.021,
      0,
      (m) => m.box(0x328ca1, 0, 0, 0, 11.83, 0.034, 10.75),
      (g, t, u) => (g.position.y = 0.031 + u * 0.746 + 0.009 * sin(t * 3)),
    );
    light(-1.5, 2, -2, 0x62b6ff, 18, 8);
  }
}

function sleeping({ b, id }) {
  const cabin = id === 'passengerCabin';
  for (const s of cabin ? sides : [-1]) {
    const x = s * 2.14,
      w = cabin ? 1.59 : 2.81;
    for (const y of cabin ? [0.53, 2.19] : [0.63]) {
      b.box(oak, x, y, -3.318, w, 0.257, 3.114, 'wood');
      b.part('cushion', white, x, y + 0.214, -3.318, w, 0.253, 3.079, 'linen');
      b.part('pillow', cream, x, y + 0.416, -4.251, w * 0.746, 0.226, 0.773, 'linen');
      b.part('cushion', cabin ? blue : teal, x, y + 0.36, -2.712, w + 0.052, 0.235, 1.95, 'linen');
    }
    for (const side of sides)
      for (const z of [-4.812, -1.84])
        b.box(
          oak,
          x + side * (w / 2 - 0.038),
          cabin ? 1.388 : 0.376,
          z,
          0.102,
          cabin ? 2.776 : 0.752,
          0.11,
          'wood',
        );
  }
  if (cabin) {
    for (const x of [-1.42, 0, 1.42]) porthole(b, x, 3.58, -5.242);
  } else {
    counter(b, 1.171, -3.967, 1.38, teal);
    lamp(b, 1.171, 1.096, -3.967, 0xffaa66, 1.236);
    fern(b, 3.94, 0, -2.29, 1.67);
  }
}

function shelves(b, x, z, books) {
  for (const s of sides) b.box(oak, x + s * 1.376, 1.579, z, 0.117, 3.16, 0.629, 'wood');
  for (let j = 0; j < 5; j++) {
    const y = 0.28 + j * 0.594;
    b.box(oak, x, y, z, 2.682, 0.082, 0.617, 'wood');
    for (let i = 0; i < 12; i++) {
      const X = x + (i - 5.5) * 0.213,
        h = 0.317 + 0.047 * ((i + j) % 4);
      const c = [teal, red, brass, blue, cream][(i + j) % 5];
      if (books) {
        b.box(c, X, y + 0.041 + h / 2, z, 0.19, h, 0.381, 'linen');
        b.box(cream, X, y + 0.141, z + 0.191, 0.16, 0.021, 0.012);
      } else {
        b.part('pole', c, X, y + 0.041 + h / 2, z, 0.16, h, 0.16);
        b.part('pole', white, X, y + h + 0.057, z, 0.115, 0.033, 0.115);
        b.part('pole', cream, X, y + 0.211, z, 0.161, 0.129, 0.161);
      }
    }
  }
}

export function furnishRoom(ctx) {
  const { b, id } = ctx;
  if (controls.includes(id)) return consoleRoom(ctx);
  if (['boilerRoom', 'cargoHold', 'floodedBasement'].includes(id)) return utility(ctx);
  if (['bedroom', 'passengerCabin'].includes(id)) return sleeping(ctx);
  if (id === 'icu') {
    medical({ ...ctx, id: 'hospital' });
    screen(b, 0, 2.07, -4.936, 1.486);
    return;
  }
  if (id === 'waitingRoom') {
    for (const s of sides) for (let j = 0; j < 3; j++) seat(b, s * (1.339 + j * 1.168), -2.37, teal);
    screen(b, -0.471, 2.849, -5.16, 1.99);
    fern(b, 4.248, 0, -0.347, 1.629);
    return;
  }
  if (['library', 'pharmacy', 'laboratory'].includes(id)) {
    for (const x of [-2.785, 0.164, 4.37]) shelves(b, x, -3.986, id === 'library');
    if (id !== 'library') counter(b, 0, -1.927, 4.886, teal);
    if (id === 'laboratory') stock(b, 0, -1.927, 9);
    else if (id === 'pharmacy')
      for (const s of sides)
        b.box(red, 0, 0.513, -1.466, s > 0 ? 0.632 : 0.204, s > 0 ? 0.204 : 0.632, 0.051);
    return;
  }
  if (id === 'laundryRoom') {
    b.beam(iron, [-4.74, 2.982, -3.16], [4.74, 2.982, -3.16], 0.039);
    for (let j = -3; j <= 3; j++) {
      const x = j * 1.16;
      b.box([cream, red, teal, blue][(j + 3) % 4], x, 2.275, -3.16, 0.937, 1.406, 0.058, 'linen');
      for (const s of sides) b.box(oak, x + 0.346 * s, 2.951, -3.115, 0.059, 0.176, 0.061);
    }
    return;
  }
  if (id === 'diningRoom') {
    for (const s of sides) {
      seat(b, s * 0.682, -3.53, red);
      fern(b, s * 3.644, 0, -3.462, 1.728);
    }
    counter(b, 0, -2.465, 3.6, oak);
    for (let j = -1; j <= 1; j++) b.part('pole', white, 0.929 * j, 1.127, -2.465, 0.579, 0.061, 0.579);
    return;
  }
  const bakery = id === 'bakery',
    market = id === 'wetMarket';
  counter(b, -0.638, -3.916, 5.02, id === 'schoolCanteen' ? blue : teal);
  for (let j = -3; j <= 3; j++) {
    const x = -0.638 + j * 0.667;
    if (bakery) {
      for (const z of [-4.022, -3.697]) b.part('ball', 0xe89b49, x, 1.249, z, 0.523, 0.311, 0.281);
    } else if (!market) {
      b.part('pole', iron, x, 1.247, -3.916, 0.529, 0.308, 0.529, 'patina');
      b.part('pole', cream, x, 1.421, -3.916, 0.546, 0.052, 0.546, 'patina');
      b.part('ball', iron, x, 1.49, -3.916, 0.143, 0.084, 0.118);
    }
    b.box(j % 2 ? cream : red, x, 3.423, -3.915, 0.668, 0.177, 1.666, 'linen');
    b.box(j % 2 ? cream : red, x, 3.201, -3.123, 0.668, 0.467, 0.099, 'linen');
  }
  if (market) stock(b, -0.638, -3.916, 17, true);
  if (id !== 'dirtyKitchen') {
    counter(b, 3.582, -1.792, 2.563, oak);
    stock(b, 3.582, -1.792, 8, market);
    if (!market) for (const s of sides) seat(b, -3.637 + s * 0.593, -1.81, red);
  }
}
