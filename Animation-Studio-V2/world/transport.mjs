import * as T from 'three';
import { iron, oak, brass, cream, barrel, lamp, crate, spray, puddle } from './props.mjs';
import { plant } from './flora.mjs';
import { seaLevel, wet } from './weather.mjs';
const sides = [-1, 1],
  red = 0xb6322d,
  dark = 0x192538,
  teal = 0x22685f;
const { sin, cos, PI } = Math;

export function bridge({ b, id, moving, light, mount }) {
  const station = id === 'trainStation',
    suspension = id === 'suspensionBridge';
  const offset = station ? -3.16 : 0;
  b.box(iron, offset, -0.44, 0, 4.62, 0.58, 48, 'wornSteel');
  for (let j = -32; j <= 32; j++) b.box(oak, offset, -0.108, j * 0.74, 3.19, 0.17, 0.32, 'wood');
  for (const s of sides) {
    b.box(iron, offset + s * 0.88, 0.012, 0, 0.163, 0.164, 47, 'patina');
    if (station) continue;
    const x = s * 2.13;
    b.box(red, x, -0.81, 0, 0.26, 1.36, 38, 'wornSteel');
    b.box(red, x, 1, 0, 0.086, 0.086, 37, 'wornSteel');
    for (let j = -9; j <= 9; j++) {
      const z = j * 2;
      b.box(iron, x, 0.48, z, 0.074, 1.1, 0.08);
      b.beam(cream, [x, -0.24, z], [x, -1.39, z + 1.88], 0.107);
      if (suspension && Math.abs(j) <= 6) {
        const h = 1.88 + 7.65 * (j / 6) ** 2;
        b.beam(iron, [x, 0, z], [x, h, z], 0.075);
        if (j < 6) b.beam(cream, [x, h, z], [x, 1.88 + 7.65 * ((j + 1) / 6) ** 2, z + 2], 0.185);
      }
    }
    for (const end of sides) {
      const z = end * 12;
      b.box(0xaa6651, x, -7.08, z, 1.43, 14, 2, 'brick');
      if (suspension) {
        b.box(red, x, 4.81, z, 0.79, 9.8, 0.95, 'wornSteel');
        b.box(red, 0, 8.43, z, 4.5, 0.57, 0.85, 'wornSteel');
        b.beam(cream, [x, 9.55, z], [x, 0.23, end * 21], 0.166);
      } else
        for (let j = 0; j < 6; j++) {
          const Z = j * 2 * end,
            Y = -8.91 + 7 * (1 - (j / 6) ** 2),
            H = -8.91 + 7 * (1 - ((j + 1) / 6) ** 2);
          b.beam(red, [x, Y, Z], [x, H, Z + 2 * end], 0.42, 'wornSteel', 'box');
          b.beam(iron, [x, Y, Z], [x, -0.47, Z], 0.19);
        }
    }
  }
  if (station) {
    b.box(0xb6aa99, 2.46, 0.23, -1, 7, 0.62, 29, 'concrete');
    mount.position.y = 0.54;
    b.box(0xffc731, -0.79, 0.548, -1, 0.21, 0.016, 29);
    for (let i = -3; i <= 3; i++) {
      const z = i * 4;
      b.box(teal, 3.03, 2.65, z, 0.21, 4.42, 0.24, 'patina');
      for (const s of sides) b.beam(teal, [3.03, 3.15, z], [3.03 + s * 2.42, 4.68, z], 0.17);
      b.box(cream, 1.83, 4.41, z, 1.66, 0.094, 0.19, 'lamp');
      lamp(b, 2.73, 2.67, z);
    }
    b.part('pitched', red, 2, 4.68, -1, 8.83, 1.52, 29, 'slate');
    b.box(0xd99855, 2, 2.34, -9, 9, 4, 2, 'brick');
    for (let j = -1; j < 3; j++) b.box(0x86bfdb, j * 1.76, 2.34, -7.94, 1.21, 2, 0.17, 'glass');
    for (let i = 0; i < 3; i++) crate(b, 2.58, 0.54, -3 + i, 0.87);
  }
  const travel = (u) => (station ? 9 * (1 - (1 - u) ** 3) - 7 : 28 * u - 14);
  const train = moving(
    'Locomotive',
    offset,
    0,
    0,
    (m) => {
      m.box(red, 0, 1.24, 0, 2.51, 0.44, 7.64, 'wornSteel');
      m.part('pole', dark, 0, 2.35, 1.05, 2.05, 5.36, 2.05, 'patina', 0, 0, PI / 2);
      for (let j = -1; j < 5; j++)
        m.part('pole', brass, 0, 2.35, j * 0.93 - 0.15, 2.14, 0.097, 2.14, 'patina', 0, 0, PI / 2);
      m.part('pole', dark, 0, 3.79, 2.56, 0.68, 1.37, 0.68, 'wornSteel');
      m.part('pole', brass, 0, 4.42, 2.56, 0.91, 0.21, 0.91, 'patina');
      m.box(teal, 0, 2.56, -2.56, 2.59, 2.75, 2.31, 'wood');
      m.box(iron, 0, 4, -2.56, 2.94, 0.26, 2.79, 'patina');
      m.part('ball', 0xffed98, 0, 2.53, 3.79, 0.64, 0.64, 0.34, 'lamp');
      for (const s of sides) m.box(0x6cb6d2, s * 1.31, 3.05, -2.46, 0.09, 1.05, 1.32, 'glass');
      spray(m, 0, 4.37, 2.56, 'smoke', 0xa7adc0, 24, 0.33);
      for (let j = 0; j < 3; j++) {
        const z = -8.28 - j * 8.6;
        m.box(j % 2 ? teal : red, 0, 2.18, z, 2.72, 2.86, 8.33, 'wood');
        m.part('cushion', iron, 0, 3.69, z, 2.99, 0.57, 8.47, 'wornSteel');
        for (const s of sides)
          for (let k = -3; k <= 3; k++) {
            m.box(cream, s * 1.38, 2.64, z + k * 1.12, 0.075, 1.29, 0.91);
            m.box(0x62a7cf, s * 1.43, 2.64, z + k * 1.12, 0.045, 1.09, 0.76, 'glass');
          }
        for (const k of [-3, -2, 2, 3])
          m.part('pole', dark, 0, 0.57, z + k, 0.93, 2.2, 0.93, 'wornSteel', 0, PI / 2);
      }
    },
    (g, t, u) => (g.position.z = travel(u)),
  );
  light(0, 2.49, 4.12, 0xffcd77, 16, 8, false, train);
  for (const s of sides) {
    for (let j = -2; j <= 2; j++)
      moving(
        'Drive wheel',
        s * 1.09,
        0.675,
        j * 1.37,
        (m) => {
          m.part('ring', iron, 0, 0, 0, 1.16, 1.16, 1.72, 'wornSteel', PI / 2);
          for (let i = 0; i < 6; i++) m.box(red, 0, 0, 0, 0.09, 1, 0.085, 'patina', 0, 0, (i * PI) / 6);
          m.part('pole', brass, 0, 0, 0, 0.3, 0.26, 0.3, 'patina', 0, PI / 2);
        },
        (g, t, u) => (g.rotation.x = travel(u) / 0.58),
        train,
      );
    moving(
      'Coupling rod',
      s * 1.27,
      0,
      0,
      (m) => m.box(cream, 0, 0, 0, 0.13, 0.13, 5.89, 'patina'),
      (g, t, u) => {
        const a = travel(u) / 0.58;
        g.position.y = 0.675 + 0.32 * cos(a);
        g.position.z = 0.32 * sin(a);
      },
      train,
    );
  }
  if (!station) mount.position.x = 1.7;
}
export function ship({ w, moving, mount, light }) {
  const vessel = moving(
    'Hull',
    0,
    0,
    0,
    (m) => {
      for (let k = 0; k < 16; k++) {
        const z = k - 7.5,
          wd = 5.71 - 3.05 * (Math.abs(z) / 7.5) ** 3;
        m.box(oak, 0, -0.99, z, wd, 1.87, 1.025, 'wood');
        m.box(0xcf9352, 0, -0.08, z, wd, 0.15, 0.991, 'wood');
        for (const s of sides) {
          const x = (s * wd) / 2;
          m.box(brass, x, -0.51, z, 0.11, 0.093, 1.03, 'patina');
          m.box(oak, x, 0.55, z, 0.11, 1.14, 0.11, 'wood');
          if (k % 3 === 1) lamp(m, x, 1.11, z);
          if (k < 15)
            m.beam(
              oak,
              [x, 1.06, z],
              [(s * (5.71 - 3.05 * (Math.abs(z + 1) / 7.5) ** 3)) / 2, 1.06, z + 1],
              0.124,
              'wood',
            );
          if (k % 2) m.part('ring', brass, x, -0.92, z, 0.51, 0.51, 0.83, 'patina', PI / 2);
        }
      }
      for (const z of [-4.4, 5.8]) {
        m.part('trunk', oak, 0, 5, z, 0.44, 10, 0.44, 'wood');
        for (const y of [4.18, 8.84]) m.beam(oak, [-3.72, y, z], [3.72, y, z], 0.15, 'wood');
        for (const s of sides) {
          for (const j of sides)
            m.beam(cream, [0, 9.81, z], [s * 2.35, 0.91, z + 2.11 * j], 0.038, 'linen');
          for (let i = 0; i < 12; i++)
            m.box(cream, s * (0.52 + i * 0.089), 7.8 - i * 0.39, z, 0.71, 0.038, 0.056, 'linen');
          for (const k of [0.19, 0.86])
            m.beam(cream, [k * s, 8.6, z], [(k + 1.24) * s, 2.7, z], 0.04, 'linen');
        }
      }
      for (const s of sides) {
        barrel(m, s * 1.84, 0, -3.08, oak, 1.31);
        crate(m, s * 2, 0, 1.54, 0.89);
        spray(m, s * 2.81, -1.41, -2, 'spray', 0xdcf8ff, 32, 1.38);
      }
      m.box(oak, 0, 0.73, -2.51, 0.36, 1.47, 0.38, 'wood');
    },
    (g, t, u) => {
      const sinking = w.location === 'sinkingShip' ? u * u : 0;
      const h = (x, z) => seaLevel(x, z, t, w.amplitude);
      g.position.y = 1.29 + h(0, 0) - sinking * 4.3;
      g.rotation.z = Math.atan2(h(2, 0) - h(-2, 0), 4) + sinking * 0.91;
      g.rotation.x = Math.atan2(h(0, -3) - h(0, 3), 6);
    },
  );
  vessel.add(mount);
  for (const z of [-4.4, 5.8]) {
    moving(
      'Canvas',
      0,
      8.74,
      z,
      (m) => {
        for (let j = 0; j < 12; j++) {
          const a = (j - 5.5) / 11;
          m.box(
            j % 3 === 0 ? 0xe6c896 : cream,
            0,
            -0.201 - j * 0.38,
            -0.72 * cos(PI * a),
            6.84,
            0.44,
            0.06,
            'linen',
            0,
            0,
            0.47 * sin(PI * a),
          );
        }
      },
      (g, t) => (g.scale.z = 1 + 0.22 * sin(1.76 * t + z)),
      vessel,
    );
  }
  moving(
    'Helm',
    0,
    1.38,
    -2.23,
    (m) => {
      m.part('ring', oak, 0, 0, 0, 1.37, 1.37, 0.92, 'wood');
      for (let j = 0; j < 5; j++) m.box(oak, 0, 0, 0, 0.076, 1.68, 0.087, 'wood', 0, (j * PI) / 5);
      m.part('ball', brass, 0, 0, 0, 0.25, 0.25, 0.26, 'patina');
    },
    (g, t, u, c) => (g.rotation.z = c * 2.45 + 0.115 * sin(1.62 * t)),
    vessel,
  );
  light(2.69, 1.72, -3.4, 0xffba55, 6, 6, true, vessel);
}
export function cab({ w, id, b, moving, root, r }) {
  const police = id === 'policeInterior',
    truck = id === 'truckCabin',
    dash = truck ? 0x704637 : 0x202836;
  b.box(0x47454b, 0, -0.058, -14, 7.24, 0.115, 50, 'asphalt');
  for (const s of sides) {
    b.box(cream, 3.24 * s, 0.006, -14, 0.11, 0.01, 50);
    b.box(dash, s * 1.32, 1.21, 0, 0.135, 2.42, 2.71, 'matte');
    b.box(dash, s * 1.18, 1.44, -1.44, 0.118, 1.51, 0.13, 'matte', 0, 0, 0.31);
    for (let i = 0; i < 12; i++) {
      const z = -3 - i * 2.92;
      plant(b, 'forest', s * (5.29 + r() * 4.31), 0, z, 3 + r() * 4, r);
      if (i % 3 === 0) {
        b.box(iron, s * 3.85, 2.21, z, 0.12, 4.51, 0.11, 'patina');
        b.box(cream, s * 3.85, 4.46, z, 0.96, 0.16, 0.42, 'lamp');
      }
      if (wet(w)) puddle(b, s * 1.58, 0.011, z, 1.2);
    }
    const head = new T.SpotLight(0xffe5b0, 115, 29, 0.44, 0.64, 1.18);
    head.position.set(0.84 * s, 0.85, -2.22);
    head.target.position.set(1.36 * s, 0, -12);
    root.add(head, head.target);
  }
  for (let z = -37; z < -2; z += 4) b.box(0xffcc53, 0, 0.009, z, 0.099, 0.01, 2);
  b.box(dash, 0, 2.09, 0, 2.78, 0.23, 3.08, 'linen');
  b.box(dash, 0, 0.68, -1.25, 2.61, 0.74, 0.8, 'matte');
  b.box(dash, 0, 0.17, 0, 2.56, 0.14, 2.54, 'matte');
  b.box(iron, 0, 1.88, -1.27, 0.56, 0.19, 0.09);
  b.box(0x79a7c4, 0, 1.88, -1.218, 0.52, 0.147, 0.03, 'glass');
  b.box(iron, 0, 1.98, -1.29, 0.063, 0.23, 0.06);
  for (const x of [-0.71, -0.38]) {
    b.part('disk', dark, x, 1.04, -0.83, 0.34, 1, 0.34, 'matte', 0, 0, PI / 2);
    for (let i = 0; i <= 12; i++) {
      const a = -1.99 + i / 3;
      b.box(
        0xa3ffda,
        x + 0.14 * sin(a),
        1.04 + 0.14 * cos(a),
        -0.813,
        0.011,
        0.031,
        0.014,
        'lamp',
        0,
        -a,
      );
    }
    moving(
      'Needle',
      x,
      1.04,
      -0.79,
      (m) => m.box(red, 0, 0.056, 0, 0.018, 0.12, 0.021, 'lamp'),
      (g, t, u, c) => (g.rotation.z = 0.62 - c * 1.63 + 0.05 * sin(5 * t)),
    );
  }
  moving(
    'Wheel',
    -0.54,
    1.01,
    -0.51,
    (m) => {
      m.part('ring', dark, 0, 0, 0, 0.71, 0.71, 0.75, 'matte');
      for (let k = 0; k < 3; k++) {
        const a = (2 * k * PI) / 3;
        m.box(iron, 0.15 * sin(a), -0.15 * cos(a), 0, 0.069, 0.31, 0.062, 'wornSteel', 0, a);
      }
      m.part('cushion', dash, 0, 0, 0.04, 0.25, 0.16, 0.092, 'matte');
    },
    (g, t) => {
      g.rotation.x = -0.27;
      g.rotation.z = 0.13 * sin(1.67 * t);
    },
  );
  for (const x of [-0.39, 0.68])
    moving(
      'Wiper',
      x,
      1.04,
      -1.65,
      (m) => {
        m.box(iron, 0, 0.42, 0, 0.027, 0.78, 0.028);
        m.box(dark, 0, 0.67, 0, 0.042, 0.59, 0.041);
      },
      (g, t) => {
        g.rotation.order = 'XYZ';
        g.rotation.x = 0.28;
        g.rotation.z = wet(w) ? 0.4 + 1.1 * cos(t * 4.6) : 1.54;
      },
    );
  b.box(iron, 0.32, 1.08, -0.81, 0.63, 0.41, 0.085);
  b.box(police ? 0x164983 : 0x008989, 0.32, 1.08, -0.76, 0.56, 0.34, 0.024, 'lamp');
  for (let i = 0; i < 6; i++)
    b.box(
      i === 1 && police ? red : cream,
      0.28,
      1.2 - 0.049 * i,
      -0.74,
      0.28 + 0.18 * r(),
      0.013,
      0.009,
      'lamp',
    );
  if (truck) {
    for (let j = 0; j < 7; j++) {
      b.box(iron, -0.88 + j * 0.118, 1.823, -1.24, 0.095, 0.073, 0.071, 'wornSteel');
      b.box(j % 2 ? 0xffab2e : 0x81eb77, -0.88 + j * 0.118, 1.82, -1.193, 0.058, 0.031, 0.025, 'lamp');
    }
    for (let j = 0; j < 21; j++)
      b.part(
        'ring',
        dark,
        0.66 + 0.043 * sin(j * 0.44),
        1.94 - j * 0.03,
        -1.12,
        0.091,
        0.091,
        0.19,
        'matte',
        0,
        0,
        1.26,
      );
    b.box(dark, 0.69, 1.31, -1.12, 0.15, 0.21, 0.085, 'matte');
  }
  if (truck || police) {
    b.box(iron, 0.87, 1.13, -0.99, 0.26, 0.42, 0.32);
    for (let j = 0; j < 4; j++) b.box(dark, 0.87, 1.24 - j * 0.038, -0.817, 0.21, 0.022, 0.038);
    b.beam(iron, [0.9, 1.27, -1], [0.9, 1.64, -1], 0.018);
  }
  if (police)
    for (const s of sides)
      b.box(s > 0 ? 0x267aff : 0xff2144, s * 0.22, 1.326, -1.23, 0.41, 0.087, 0.16, 'lamp');
}
