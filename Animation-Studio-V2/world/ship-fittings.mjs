// Local XY faces point toward +Z. Both scenery and interactive props use these parts.
import { brass, cream, iron } from './props.mjs';

const { PI, sin, cos } = Math;
const orange = 0xf25723, steel = 0x819ca6, red = 0xc9342d;

function circle(b, color, x, y, z, diameter, depth, kind = 'patina') {
  b.part('pole', color, x, y, z, diameter, depth, diameter, kind, 0, 0, PI / 2);
}

export function porthole(b, x, y, z) {
  circle(b, iron, x, y, z, 0.97, 0.08);
  b.part('disk', 0x5dcae3, x, y, z + 0.052, 0.82, 1, 0.82, 'glass', 0, 0, PI / 2);
  b.part('ring', brass, x, y, z + 0.08, 0.94, 0.94, 0.81, 'patina');
  for (let j = 0; j < 10; j++) {
    const a = j * PI / 5;
    circle(b, cream, x + 0.405 * cos(a), y + 0.405 * sin(a), z + 0.135, 0.041, 0.03);
  }
  b.box(0xc5efff, x - 0.14, y + 0.08, z + 0.065, 0.04, 0.29, 0.012, 'plain', 0, -0.48);
}

export function lifeRing(b, x, y, z) {
  b.part('ring', orange, x, y, z, 0.84, 0.84, 1.12, 'linen');
  b.part('hoop', cream, x, y, z, 1, 1, 0.38, 'thatch');
  for (let j = 0; j < 4; j++) {
    const a = PI / 4 + j * PI / 2;
    b.box(cream, x + 0.375 * cos(a), y + 0.375 * sin(a), z, 0.173, 0.118, 0.16, 'linen', 0, a);
  }
}

export function valve(b, x, y, z) {
  b.part('hoop', red, x, y, z, 0.6, 0.6, 0.76, 'patina');
  for (let k = 0; k < 3; k++)
    b.box(red, x, y, z, 0.55, 0.034, 0.044, 'patina', 0, k * PI / 3);
  circle(b, iron, x, y, z - 0.065, 0.12, 0.19);
  circle(b, brass, x, y, z + 0.045, 0.073, 0.054);
}

export function gauge(b, x, y, z) {
  circle(b, iron, x, y, z, 0.52, 0.13);
  b.part('disk', cream, x, y, z + 0.069, 0.47, 1, 0.47, 'plain', 0, 0, PI / 2);
  b.part('hoop', brass, x, y, z + 0.08, 0.51, 0.51, 0.55, 'patina');
  for (let i = -6; i <= 6; i++) {
    const a = (i * PI) / 9;
    b.box(i > 3 ? red : iron, x + 0.18 * sin(a), y + 0.18 * cos(a), z + 0.076,
      0.013, i % 3 ? 0.03 : 0.055, 0.009, 'plain', 0, -a);
  }
}

export function needle(b) {
  b.box(red, 0, 0.064, 0, 0.025, 0.194, 0.017);
  circle(b, iron, 0, 0, 0.01, 0.057, 0.027);
}

// Panel is hinged at the left edge. The wheel is driven separately.
export function bulkheadDoor(b) {
  b.box(iron, 0.83, 1.36, 0, 1.66, 2.72, 0.14, 'wornSteel');
  b.box(0x428989, 0.83, 1.36, 0.077, 1.51, 2.59, 0.06, 'patina');
  porthole(b, 0.83, 2.03, 0.108);
  for (const y of [0.24, 0.55, 1.47, 2.58])
    b.box(steel, 0.83, y, 0.13, 1.47, 0.055, 0.06, 'wornSteel');
  for (const y of [0.4, 1.35, 2.31]) {
    b.part('pole', brass, 0, y, 0.07, 0.13, 0.28, 0.13, 'patina');
    b.box(steel, 1.54, y, 0.14, 0.17, 0.087, 0.079);
  }
}

export function lifeJacket(b) {
  b.box(orange, 0, 0.34, -0.107, 0.56, 0.64, 0.09, 'linen');
  for (const s of [-1, 1]) {
    b.part('cushion', orange, s * 0.16, 0.35, 0.095, 0.29, 0.67, 0.172, 'linen');
    b.box(orange, s * 0.19, 0.63, 0, 0.18, 0.11, 0.28, 'linen');
    b.box(cream, s * 0.16, 0.51, 0.184, 0.14, 0.093, 0.013);
  }
  for (const y of [0.16, 0.32]) {
    b.box(iron, 0, y, 0.18, 0.61, 0.055, 0.028, 'linen');
    b.box(steel, 0, y, 0.207, 0.116, 0.076, 0.035);
  }
}
