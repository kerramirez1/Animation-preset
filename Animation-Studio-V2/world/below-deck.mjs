import { deckHeight } from './locations.mjs';
import { smooth } from './land.mjs';
import { iron, brass, cream, crate, barrel, spray } from './props.mjs';
import { bulkheadDoor, gauge, lifeRing, needle, porthole, valve } from './ship-fittings.mjs';

const steel = 0x527883, pale = 0x9bb9b9, trim = 0x203846, red = 0xc94529;
const { sin, cos, PI } = Math;

function machinery({ b, moving }, x) {
  b.box(trim, x, 0.17, -2.66, 1.87, 0.34, 2.32, 'wornSteel');
  b.box(steel, x, 0.96, -2.66, 1.64, 1.34, 1.91, 'patina');
  for (const s of [-1, 1]) {
    const X = x + s * 0.43;
    b.part('pole', pale, X, 1.91, -2.76, 0.64, 0.74, 0.64, 'wornSteel');
    for (const y of [1.63, 2.19])
      b.part('pole', trim, X, y, -2.76, 0.71, 0.11, 0.71, 'patina');
    b.beam(brass, [X, 2.28, -2.76], [X, 2.78, -2.76], 0.16, 'patina');
    b.beam(brass, [X, 2.78, -2.76], [X, 2.78, -4.05], 0.16, 'patina');
    b.part('ball', brass, X, 2.78, -2.76, 0.18, 0.18, 0.18);
    gauge(b, X, 1.86, -2.4);
    moving('Pressure needle', X, 1.86, -2.304, needle,
      (g, t) => (g.rotation.z = -0.48 + 0.18 * sin(5 * t + X)));
  }
  moving('Flywheel', x, 0.94, -1.58, m => {
    m.part('ring', red, 0, 0, 0, 1.19, 1.19, 1.39, 'patina');
    for (let i = 0; i < 4; i++)
      m.box(red, 0, 0, 0, 1.02, 0.075, 0.11, 'patina', 0, i * PI / 4);
    m.part('pole', brass, 0, 0, 0, 0.28, 0.43, 0.28, 'patina', 0, 0, PI / 2);
  }, (g, t) => (g.rotation.z = 2.6 * t));
}

function leak({ b, moving }) {
  // Short jets follow the same clock as the deck, even when seeking backwards.
  b.part('ring', iron, -1.63, 1.59, -3.85, 0.46, 0.46, 1.7, 'patina');
  b.part('disk', trim, -1.63, 1.59, -3.83, 0.42, 1, 0.42, 'plain', 0, 0, PI / 2);
  moving('Inrush', -1.63, 1.59, -3.79, m => {
    spray(m, 0, -1.57, 1.45, 'spray', 0xa1def2, 46, 0.41, 0.46);
    for (let i = -2; i <= 2; i++) {
      const point = v => [
        i * (0.05 + v * 0.085) + 0.024 * v * sin(15 * v + i),
        -1.75 * v * v + 0.037 * sin(i * 2.4),
        v * (1.54 + i * 0.16),
      ];
      for (let k = 0; k < 10; k++)
        m.beam(i % 2 ? 0x86e3e2 : 0x35aac9, point(k / 10), point((k + 1) / 10), 0.113 - k * 0.006, 'cascade');
    }
  }, (g, t, u) => {
    g.visible = u > 0.06;
    g.scale.z = (0.87 + 0.06 * sin(10 * t)) * smooth(0.06, 0.27, u);
    g.scale.x = 0.9 + 0.15 * sin(7 * t);
  });
}

// The ocean stays level in world space. The room, actors, fixed props and lights
// share the deck transform. All distances below are local to the deck.
export function belowDeck(ctx) {
  const { b, w, root, moving, light, id } = ctx;
  const sinking = id === 'sinkingShipInterior';
  moving('Deck motion', 0, 0, 0, () => {}, (_, t, u) => {
    root.position.y = deckHeight(w, u) + 0.025 * sin(1.62 * t);
    root.rotation.z = 0.025 * sin(t * 1.24) + (sinking ? 0.145 * smooth(0.16, 1, u) : 0);
    root.rotation.x = 0.016 * cos(1.6 * t);
  });

  // Ribbed hull and continuous passage beyond the working door.
  b.box(iron, 0, -0.085, -1.65, 8.42, 0.17, 14.5, 'wornSteel');
  b.box(pale, 0, 3.93, -1.65, 8.42, 0.16, 14.5, 'wornSteel');
  b.box(steel, 0, 1.93, 5.56, 8.4, 3.86, 0.16, 'wornSteel');
  b.box(steel, 0, 1.93, -8.82, 8.4, 3.86, 0.16, 'wornSteel');
  b.box(pale, 0, 3.32, -4, 1.68, 1.18, 0.21, 'wornSteel');
  b.box(trim, 0, 2.8, -3.85, 2, 0.15, 0.2);
  for (const s of [-1, 1]) {
    b.box(pale, s * 2.51, 1.93, -4, 3.34, 3.86, 0.2, 'wornSteel');
    b.box(steel, s * 4.15, 1.93, -1.65, 0.19, 3.86, 14.5, 'wornSteel');
    b.box(steel, s * 1.25, 1.92, -6.45, 0.16, 3.84, 4.8, 'wornSteel');
    b.box(trim, s * 0.92, 1.38, -3.86, 0.16, 2.76, 0.19);
    b.box(brass, s * 0.95, 0.011, -1.62, 0.074, 0.016, 14.37);
    // Recessed drain covers flank the marked walkway, clear of the door arc.
    for (let j = 0; j < 7; j++) {
      const z = j * 1.28 - 3.05, x = s * 1.23;
      b.box(trim, x, 0.008, z, 0.32, 0.015, 1.22, 'patina');
      for (let n = -5; n <= 5; n++)
        b.box(steel, x, 0.021, z + n * 0.106, 0.28, 0.018, 0.054, 'wornSteel');
    }
    for (const x of [1.14, 2.54]) {
      b.box(steel, s * x, 1.96, -3.87, 0.105, 3.17, 0.068, 'patina');
      for (let k = 0; k < 10; k++)
        b.part('ball', brass, s * x, 0.56 + k * 0.31, -3.822, 0.052, 0.052, 0.041, 'patina');
    }
    b.box(trim, s * 2.52, 0.23, -3.86, 3.31, 0.44, 0.1, 'patina');
    b.box(red, s * 2.52, 1.06, -3.87, 3.31, 0.13, 0.08);
    for (let j = 0; j < 12; j++)
      b.part('ball', iron, s * (1.1 + j * 0.26), 3.58, -3.88, 0.061, 0.061, 0.059);
    for (const z of [-3.64, -1.54, 0.56, 2.66, 4.76]) {
      b.box(trim, 3.95 * s, 1.92, z, 0.25, 3.85, 0.16, 'patina');
      b.beam(steel, [s * 3.92, 2.8, z], [s * 3.06, 3.75, z], 0.17, 'wornSteel', 'box');
      if (s > 0) b.box(steel, 0, 3.75, z, 8.11, 0.21, 0.17, 'wornSteel');
      b.box(iron, 0, 0.008, z, 8.1, 0.014, 0.031);
      for (const x of [1.37, 1.74])
        b.beam(trim, [x * s, 3.69, z], [x * s, 3.26, z], 0.037);
      b.box(trim, s * 1.55, 3.26, z, 0.79, 0.06, 0.096);
    }
    for (const x of [1.37, 1.74])
      b.beam(x < 1.5 ? red : brass, [s * x, 3.41, -4.03], [s * x, 3.41, 5.53], 0.21, 'patina');
    for (const x of [2.97, 3.43]) {
      b.part('pole', x > 3 ? red : steel, s * x, 1.91, -3.54, 0.19, 3.82, 0.19, 'patina');
      for (const y of [0.39, 1.17, 2.78, 3.55])
        b.part('pole', brass, s * x, y, -3.54, 0.26, 0.092, 0.26, 'patina');
    }
    valve(b, s * 2.97, 1.52, -3.33);
    porthole(b, s * 1.82, 2.63, -3.86);
    if (!sinking) machinery(ctx, s * 2.45);
  }

  for (const z of [-6.8, -2.56, 1.75, 4.08]) {
    b.box(trim, 0, 3.73, z, 1.29, 0.2, 0.46, 'patina');
    b.box(0xffe3ad, 0, 3.61, z, 1.12, 0.069, 0.32, 'lamp');
    light(0, 3.36, z, z < -4 ? 0x7be2ff : 0xffdfa3, sinking ? 9 : 17, 7);
  }
  // Ladder at the far end is revealed as the door swings into the passage.
  for (const s of [-1, 1]) b.box(brass, 0.38 * s, 1.88, -8.43, 0.07, 3.76, 0.08);
  for (let j = 0; j < 11; j++) b.box(pale, 0, 0.26 + j * 0.32, -8.42, 0.76, 0.065, 0.091);
  const door = moving('Watertight door', -0.83, 0, -3.98, bulkheadDoor,
    (g, t, u, c) => (g.rotation.y = 1.51 * smooth(0.25, 1, c)));
  moving('Locking wheel', 0.83, 1.04, 0.26, m => valve(m, 0, 0, 0),
    (g, t, u, c) => (g.rotation.z = -PI * smooth(0, 0.25, c)), door);
  if (sinking) {
    leak(ctx);
    lifeRing(b, 1.76, 1.58, -3.74);
    for (const s of [-1, 1]) {
      crate(b, s * 3.18, 0, -2.46, 1.04);
      barrel(b, s * 3.37, 0, -1.18, red, 1.07);
    }
    crate(b, 3.18, 1.05, -2.46, 0.85);
    const beacon = light(0, 3.02, -3.25, 0xff431b, 8, 5);
    b.box(iron, 0, 3.02, -3.86, 0.52, 0.15, 0.39);
    b.part('pole', 0xff472b, 0, 3.22, -3.73, 0.27, 0.28, 0.27, 'lamp');
    moving('Alarm', 0, 0, 0, () => {}, (_, t, u) => {
      beacon.intensity = smooth(0.06, 0.22, u) * (10 + 9 * sin(5 * t));
    });
  }
}
