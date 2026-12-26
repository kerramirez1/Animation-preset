import {
  group,
  cream,
  steel,
  gold,
  ink,
  wood,
  ruby,
  teal,
  PI,
  sides,
  sin,
  cos,
  ivory,
  clay,
  blue,
  oak,
  dark,
} from './object-kit.mjs';
import { clock } from './object-art.mjs';
function table(w, h, d, c = wood) {
  return ({ box, anchor }) => {
    box(c, 0, h - 0.045, 0, w, 0.09, d, 'wood');
    box(gold, 0, h - 0.103, 0, w * 0.95, 0.027, d * 0.94, 'patina');
    for (const s of sides)
      for (const t of sides)
        box(ink, s * w * 0.41, (h - 0.09) / 2, t * d * 0.38, 0.08, h - 0.09, 0.08, 'wood');
    anchor('surface', 0, h, 0);
  };
}
function cabinet(w, h, d, c) {
  return ({ box, joint, anchor }) => {
    box(dark, 0, h / 2, -d * 0.47, w, h, 0.06, 'wood');
    for (const s of sides) {
      box(c, (s * (w - 0.07)) / 2, h / 2, 0, 0.07, h, d, 'wood');
      const g = joint(
        'door' + s,
        (s * (w - 0.06)) / 2,
        0.04,
        d / 2,
        (m) => {
          m.box(c, -s * w * 0.23, h * 0.46, 0, w * 0.46, h * 0.92, 0.05, 'wood');
          m.box(oak, -s * w * 0.23, h * 0.46, 0.031, w * 0.38, h * 0.83, 0.018, 'wood');
          m.ball(gold, -s * w * 0.397, h * 0.46, 0.077, 0.083);
        },
        (g, t, u) => (g.rotation.y = s * u * PI * 0.55),
      );
      anchor(s < 0 ? 'doorHandle' : 'handle', -s * w * 0.397, h * 0.46, 0.077, g);
    }
    for (const y of [0.04, h * 0.49, h - 0.04]) box(c, 0, y, 0, w, 0.08, d, 'wood');
    anchor('surface', 0, h, 0);
    anchor('inside', 0, 0.08, 0);
  };
}
function lamp(h, base) {
  return ({ cyl, ball, b, anchor }) => {
    cyl(ink, 0, 0.035, 0, base, 0.07, 'patina');
    cyl(gold, 0, h * 0.45, 0, 0.045, h * 0.87, 'patina');
    ball(gold, 0, h - 0.32, 0, 0.14);
    b.part('trunk', cream, 0, h - 0.16, 0, base * 1.3, 0.32, base * 1.3, 'linen');
    cyl(gold, 0, h - 0.31, 0, base * 1.3, 0.033);
    cyl(0xffcb7f, 0, h - 0.327, 0, base, 0.021, 'lamp');
    anchor('bulb', 0, h - 0.3, 0);
  };
}
function fireplace({ box, variant }) {
  box(ink, 0, 0.61, 0, 1.7, 1.22, 0.48, 'slate');
  box(wood, 0, 1.25, 0, 1.87, 0.14, 0.65, 'wood');
  box(gold, 0, 0.6, 0.25, 1.51, 0.88, 0.04, 'patina');
  box(dark, 0, 0.6, 0.28, 1.43, 0.81, 0.04);
  variant('off', (m) => m.box(steel, 0, 0.25, 0.31, 1.2, 0.035, 0.025));
  variant('lit', (m) => {
    for (let i = -4; i <= 4; i++)
      m.cone(
        i % 2 ? clay : gold,
        i * 0.145,
        0.465,
        0.312,
        0.22,
        0.39 + 0.18 * cos(3 * i),
        0.08,
        'lamp',
        0.15 * sin(i),
      );
  });
}
function rug(c, w, d) {
  return ({ box }) => {
    box(c, 0, 0.012, 0, w, 0.024, d, 'linen');
    box(cream, 0, 0.027, 0, w - 0.14, 0.009, d - 0.14, 'linen');
    box(c, 0, 0.034, 0, w - 0.21, 0.008, d - 0.21, 'linen');
    for (let i = -2; i <= 2; i++)
      box(gold, i * w * 0.159, 0.04, 0, w * 0.084, 0.008, w * 0.084, 'linen', PI / 4);
  };
}
export const home = [
  ...group('Living room', 'home', {
    carpet: ['rug alpombra karpet', 'floor', rug(ruby, 3.3, 2.15)],
    chandelier: [
      'ilaw kisame ilaw kristal',
      'ceiling',
      ({ cyl, rod, ball }) => {
        cyl(gold, 0, 0.64, 0, 0.057, 0.91, 'patina');
        ball(gold, 0, 0.18, 0, 0.24);
        for (let i = 0; i < 6; i++) {
          const x = 0.48 * sin((i * PI) / 3),
            z = 0.48 * cos((i * PI) / 3);
          rod(gold, [0, 0.2, 0], [x, 0.32, z], 0.047, 'patina');
          cyl(gold, x, 0.32, z, 0.19, 0.04);
          ball(cream, x, 0.45, z, 0.146, 0.22, 0.146, 'lamp');
          ball(blue, x, 0.178, z, 0.084, 0.22, 0.084, 'glass');
        }
      },
    ],
    floorLamp: ['lampara ilaw sahig', 'floor', lamp(1.88, 0.43)],
    pillow: [
      'unan cushion',
      'surface',
      ({ ball, box }) => {
        ball(cream, 0, 0.132, 0, 0.78, 0.264, 0.52, 'linen');
        for (const s of sides) box(teal, s * 0.24, 0.125, 0, 0.041, 0.162, 0.407, 'linen');
      },
    ],
    coffeeTable: ['mesa sala kape', 'floor', table(1.53, 0.56, 0.78)],
    electricFireplace: ['heater tsiminea apoy', 'floor', fireplace, ['off', 'lit']],
    sideTable: ['patungan mesa gilid', 'floor', table(0.62, 0.79, 0.58, oak)],
    ottoman: [
      'upuan paa footstool',
      'floor',
      ({ cyl, ball, anchor }) => {
        cyl(wood, 0, 0.085, 0, 0.67, 0.17, 'wood');
        cyl(teal, 0, 0.324, 0, 0.79, 0.38, 'linen');
        cyl(gold, 0, 0.451, 0, 0.8, 0.027);
        ball(teal, 0, 0.515, 0, 0.81, 0.2, 0.81, 'linen');
        anchor('seat', 0, 0.615, 0);
      },
    ],
    tableLamp: ['lampara ilaw mesa', 'surface', lamp(0.73, 0.32)],
    wallShelf: [
      'patungan dingding shelf',
      'wall',
      ({ box, anchor }) => {
        box(oak, 0, 0.33, 0, 1.5, 0.084, 0.39, 'wood');
        for (const s of sides) box(ink, s * 0.53, 0.15, -0.15, 0.09, 0.3, 0.07);
        anchor('surface', 0, 0.372, 0);
      },
    ],
  }),
  ...group('Bedroom', 'home', {
    wardrobe: ['aparador damit cabinet', 'floor', cabinet(1.67, 2.34, 0.72, wood)],
    bedsideTable: ['nightstand mesa tabi kama', 'floor', cabinet(0.78, 0.68, 0.53, oak)],
    alarmClock: [
      'orasan alarma gising',
      'surface',
      (m) => {
        clock(0.29)(m);
        for (const s of sides) {
          m.ball(ruby, s * 0.11, 0.281, 0, 0.126, 0.083, 0.104);
          m.rod(ink, [s * 0.07, 0.067, 0], [s * 0.109, -0.028, 0], 0.023);
        }
      },
    ],
    mattress: [
      'kutson higaan foam',
      'floor',
      ({ box, anchor }) => {
        box(teal, 0, 0.16, 0, 1.65, 0.32, 2.52, 'linen');
        box(ivory, 0, 0.314, 0, 1.68, 0.129, 2.54, 'linen');
        for (const s of sides) box(cream, 0, 0.16, s * 1.265, 1.61, 0.045, 0.024);
        anchor('surface', 0, 0.379, 0);
      },
    ],
    vanityMirror: [
      'salamin makeup tokador',
      'surface',
      ({ ball, ring, cyl }) => {
        cyl(gold, 0, 0.036, 0, 0.39, 0.072);
        cyl(wood, 0, 0.21, 0, 0.043, 0.37);
        ball(0xb4dfed, 0, 0.586, 0, 0.61, 0.72, 0.064, 'glass');
        ring(gold, 0, 0.586, 0, 0.68, 0.81, 0.49);
      },
    ],
    dresser: [
      'drawer cabinet tokador',
      'floor',
      ({ box, joint, anchor }) => {
        box(wood, 0, 0.57, 0, 1.4, 1.14, 0.6, 'wood');
        box(oak, 0, 1.17, 0, 1.46, 0.084, 0.69, 'wood');
        for (let i = 0; i < 3; i++)
          joint(
            'drawer' + i,
            0,
            0.22 + 0.344 * i,
            0.32,
            (m) => {
              m.box(oak, 0, 0, 0, 1.31, 0.312, 0.066, 'wood');
              for (const s of sides) m.ball(gold, s * 0.32, 0, 0.06, 0.078);
            },
            (g, t, u) => (g.position.z = 0.32 + (i === 2 ? u * 0.25 : 0)),
          );
        anchor('surface', 0, 1.212, 0);
      },
    ],
    bolster: [
      'hotdog pillow unan mahaba',
      'surface',
      ({ rod }) => {
        rod(cream, [-0.54, 0.154, 0], [0.54, 0.154, 0], 0.308, 'linen');
        for (const s of sides) rod(teal, [s * 0.46, 0.154, 0], [s * 0.51, 0.154, 0], 0.314, 'linen');
      },
    ],
    coatRack: [
      'sabitan damit',
      'floor',
      ({ rod, cyl, ball }) => {
        cyl(wood, 0, 0.061, 0, 0.62, 0.122, 'wood');
        cyl(wood, 0, 1.06, 0, 0.079, 2.01, 'wood');
        for (const s of sides)
          for (const y of [1.24, 1.76]) {
            rod(gold, [0, y, 0], [s * 0.3, y + 0.22, 0], 0.051);
            ball(oak, s * 0.31, y + 0.23, 0, 0.092);
          }
      },
    ],
    nightLight: [
      'ilaw gabi buwan',
      'surface',
      ({ ball, cyl }) => {
        cyl(teal, 0, 0.055, 0, 0.33, 0.11);
        ball(gold, 0, 0.252, 0, 0.32, 0.32, 0.32, 'lamp');
        for (const s of sides) ball(ink, s * 0.06, 0.26, 0.15, 0.027);
      },
    ],
    foldedClothes: [
      'damit nakatupi stack',
      'surface',
      ({ box }) => {
        for (let i = 0; i < 4; i++) {
          box([blue, gold, cream, ruby][i], 0, 0.055 + i * 0.11, 0, 0.6, 0.11, 0.4, 'linen', 0.06 * i);
          box(ink, 0, 0.06 + i * 0.11, 0.21, 0.111, 0.031, 0.023);
        }
      },
    ],
  }),
  ...group('Bathroom', 'home', {
    toilet: [
      'inidoro kubeta banyo',
      'floor',
      ({ ball, box, cyl, ring, anchor }) => {
        cyl(cream, 0, 0.196, 0, 0.47, 0.392, 'tile');
        ball(ivory, 0, 0.436, 0.09, 0.65, 0.471, 0.83);
        box(ivory, 0, 0.67, -0.328, 0.654, 0.84, 0.273, 'tile');
        box(steel, 0.206, 0.949, -0.179, 0.123, 0.053, 0.05);
        ring(cream, 0, 0.655, 0.109, 0.699, 0.84, 0.36, true);
        cyl(blue, 0, 0.667, 0.126, 0.396, 0.013);
        anchor('seat', 0, 0.69, 0.13);
      },
    ],
    bathtub: [
      'tub paliguan liguan',
      'floor',
      ({ ball, box, anchor }) => {
        ball(ivory, 0, 0.47, 0, 2.47, 0.94, 1.12, 'tile');
        ball(blue, 0, 0.815, 0, 1.99, 0.26, 0.87, 'glass');
        for (const s of sides) box(gold, s * 0.81, 0.117, 0, 0.16, 0.234, 0.6);
        anchor('inside', 0, 0.57, 0);
      },
    ],
    shower: [
      'dutsa paligo tubig',
      'wall',
      ({ cyl, rod, ball }) => {
        cyl(steel, 0, 0.67, 0, 0.063, 1.34, 'patina');
        rod(steel, [0, 1.32, 0], [0, 1.32, 0.49], 0.069);
        cyl(ink, 0, 1.28, 0.49, 0.39, 0.08, 'patina');
        for (const s of sides) ball(s < 0 ? ruby : blue, s * 0.1, 0.139, 0.077, 0.108);
      },
    ],
    bathroomMirror: [
      'salamin banyo',
      'wall',
      ({ box, rod }) => {
        box(teal, 0, 0.64, 0, 1.07, 1.28, 0.067);
        box(0xaedce9, 0, 0.64, 0.042, 0.985, 1.18, 0.03, 'glass');
        rod(ivory, [-0.38, 0.62, 0.061], [0.086, 1.17, 0.061], 0.023);
      },
    ],
    shampooRack: [
      'sabit patungan bote banyo',
      'wall',
      ({ box, anchor }) => {
        for (const s of sides) box(steel, s * 0.342, 0.38, -0.11, 0.035, 0.76, 0.04);
        for (const y of [0.036, 0.49]) {
          box(teal, 0, y, 0, 0.73, 0.07, 0.29);
          box(steel, 0, y + 0.086, 0.14, 0.73, 0.041, 0.028);
        }
        anchor('surface', 0, 0.525, 0);
      },
    ],
    bathMat: ['basahan tapakan', 'floor', rug(teal, 1.22, 0.72)],
    toiletPaper: [
      'tisyu tissue roll',
      'surface',
      ({ cyl, box }) => {
        cyl(cream, 0, 0.126, 0, 0.235, 0.252, 'linen');
        cyl(wood, 0, 0.256, 0, 0.078, 0.012);
        box(ivory, 0.105, 0.136, 0.088, 0.12, 0.214, 0.012, 'linen');
      },
    ],
    plunger: [
      'pangbara pambomba',
      'floor',
      ({ cyl, cone }) => {
        cone(ruby, 0, 0.091, 0, 0.308, 0.182);
        cyl(wood, 0, 0.51, 0, 0.046, 0.82, 'wood');
      },
    ],
    washBasin: [
      'palanggana lababo',
      'surface',
      ({ b, cyl, ring, anchor }) => {
        b.part('trunk', blue, 0, 0.137, 0, 0.75, 0.274, 0.75, 'plain', 0, PI);
        cyl(teal, 0, 0.278, 0, 0.622, 0.013);
        ring(cream, 0, 0.28, 0, 0.748, 0.748, 0.22, true);
        anchor('inside', 0, 0.28, 0);
      },
    ],
    toothbrushHolder: [
      'lalagyan sipilyo',
      'surface',
      ({ cyl, box }) => {
        cyl(teal, 0, 0.11, 0, 0.149, 0.22);
        for (const s of sides) {
          box(s < 0 ? blue : ruby, 0.042 * s, 0.29, 0, 0.022, 0.23, 0.024);
          box(cream, 0.042 * s, 0.39, 0.02, 0.031, 0.062, 0.022);
        }
      },
    ],
  }),
];
export { table, cabinet };
