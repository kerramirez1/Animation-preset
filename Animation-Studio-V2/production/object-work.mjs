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
  leaf,
  ivory,
  clay,
  blue,
  oak,
  dark,
} from './object-kit.mjs';
import { table } from './object-home.mjs';
function page(w, h, c, lines = 5) {
  return ({ box, anchor }) => {
    box(c, 0, h / 2, 0, w, h, 0.014, 'linen');
    box(ink, -w * 0.126, h * 0.841, 0.009, w * 0.57, h * 0.043, 0.006);
    for (let i = 0; i < lines; i++)
      box(
        steel,
        0,
        h * (0.71 - (i * 0.59) / lines),
        0.009,
        w * (0.71 + 0.09 * sin(i)),
        h * 0.018,
        0.006,
      );
    anchor('grip', -w * 0.44, h * 0.29, 0);
  };
}
function book(c, w = 0.32, d = 0.42, album = false) {
  return ({ box, joint, anchor }) => {
    box(c, 0, 0.013, 0, w, 0.026, d, 'linen');
    box(cream, 0, 0.05, 0, w * 0.964, 0.064, d * 0.95);
    joint(
      'cover',
      -w / 2,
      0.106,
      0,
      (m) => {
        m.box(c, w / 2, 0, 0, w, 0.024, d, 'linen');
        if (album) {
          m.box(cream, w * 0.5, 0.016, 0, w * 0.67, 0.009, d * 0.72);
          m.box(blue, w * 0.5, 0.024, 0, w * 0.59, 0.009, d * 0.64);
          m.ball(gold, w * 0.58, 0.031, -d * 0.092, 0.09, 0.012, 0.09);
        } else m.box(gold, w * 0.5, 0.014, -d * 0.22, w * 0.57, 0.007, d * 0.13);
      },
      (g, t, u) => (g.rotation.z = u * 2.85),
    );
    box(ink, -w / 2, 0.06, 0, 0.032, 0.12, d, 'wood');
    anchor('surface', 0, album ? 0.143 : 0.124, 0);
  };
}
function board(c, w, h, frame) {
  return ({ box, rod }) => {
    box(frame, 0, h / 2, 0, w, h, 0.09, 'wood');
    box(c, 0, h / 2, 0.054, w - 0.12, h - 0.12, 0.028);
    const mark = c === ivory ? blue : cream;
    for (let i = -2; i <= 2; i++)
      rod(
        mark,
        [i * w * 0.14, h * 0.39, 0.074],
        [i * w * 0.14, h * (0.61 + 0.14 * sin(i)), 0.074],
        0.023,
      );
    box(frame, 0, 0.03, 0.118, w, 0.06, 0.155, 'wood');
  };
}
function knife(m, x, y, z, s) {
  m.box(steel, x, y + 0.189 * s, z, 0.097 * s, 0.244 * s, 0.02 * s, 'patina');
  m.box(ink, x + 0.02 * s, y + 0.355 * s, z, 0.068 * s, 0.165 * s, 0.049 * s, 'wood');
  m.ball(gold, x + 0.02 * s, y + 0.36 * s, z + 0.023 * s, 0.022 * s);
}
function scissors({ joint, anchor }) {
  for (const s of sides)
    joint(
      'blade' + s,
      0,
      0.16,
      0,
      (m) => {
        m.box(steel, 0, 0.082, s * 0.006, 0.027, 0.205, 0.009, 'patina');
        m.rod(ink, [0, 0, 0], [0, -0.083, 0], 0.02);
        m.ring(ruby, 0, -0.11, s * 0.008, 0.08, 0.101, 0.13);
      },
      (g, t, u) => (g.rotation.z = s * (0.126 + u * 0.35)),
    );
  anchor('grip', 0, 0.054, 0);
  anchor('pivot', 0, 0.16, 0);
}
function sheetStack(c) {
  return ({ box }) => {
    for (let i = 0; i < 6; i++)
      box(i === 5 ? c : ivory, 0, 0.007 + i * 0.014, 0, 0.348, 0.013, 0.45, 'linen', sin(i) * 0.11);
    box(ink, 0, 0.088, -0.109, 0.23, 0.006, 0.024);
  };
}
export const work = [
  ...group('Kitchen', 'work', {
    knifeSet: [
      'kutsilyo kusina blades cutting block',
      'surface',
      (m) => {
        m.box(oak, 0, 0.147, 0, 0.418, 0.294, 0.178, 'wood');
        for (let i = -1; i <= 1; i++) knife(m, i * 0.121, 0.172, 0, 1 - i * 0.12);
      },
    ],
    choppingBlock: [
      'sangkalan tadtaran kahoy',
      'surface',
      ({ cyl, ring, anchor }) => {
        cyl(oak, 0, 0.095, 0, 0.81, 0.19, 'wood');
        for (let i = 0; i < 3; i++)
          ring(wood, 0, 0.192, 0, 0.25 + 0.18 * i, 0.25 + 0.18 * i, 0.041, true);
        anchor('surface', 0, 0.195, 0);
      },
    ],
    rollingPin: [
      'masa pangmasa rodilyo',
      'hand',
      ({ rod, anchor }) => {
        rod(wood, [-0.44, 0.074, 0], [0.44, 0.074, 0], 0.053, 'wood');
        rod(oak, [-0.28, 0.074, 0], [0.28, 0.074, 0], 0.148, 'wood');
        for (const s of sides) anchor(s < 0 ? 'leftGrip' : 'rightGrip', s * 0.364, 0.074, 0);
      },
    ],
    spiceRack: [
      'pampalasa rekado garapon',
      'surface',
      ({ box, cyl }) => {
        for (const y of [0.029, 0.371]) {
          box(wood, 0, y, 0, 0.98, 0.058, 0.24, 'wood');
          for (let i = -2; i <= 2; i++) {
            cyl([clay, leaf, gold, cream, teal][2 + i], i * 0.185, y + 0.146, 0, 0.14, 0.228);
            cyl(ink, i * 0.185, y + 0.266, 0, 0.15, 0.04);
          }
        }
        for (const s of sides) box(oak, 0.5 * s, 0.335, 0, 0.052, 0.67, 0.24, 'wood');
      },
    ],
    whisk: [
      'pambati itlog batidor',
      'hand',
      ({ cyl, ring, anchor }) => {
        cyl(ink, 0, 0.103, 0, 0.045, 0.206);
        for (let i = 0; i < 3; i++) ring(steel, 0, 0.32, 0, 0.146 - i * 0.052, 0.263, 0.067);
        anchor('grip', 0, 0.103, 0);
      },
    ],
    tongs: [
      'sipit pang barbecue',
      'hand',
      ({ rod, ball, anchor }) => {
        for (const s of sides) {
          rod(steel, [0, 0.02, 0], [s * 0.079, 0.378, 0], 0.027);
          ball(ink, s * 0.08, 0.391, 0, 0.048, 0.084, 0.06);
        }
        anchor('grip', 0, 0.08, 0);
      },
    ],
    strainer: [
      'salaan salaan pansala',
      'hand',
      ({ ball, ring, rod, anchor }) => {
        ball(steel, 0, 0.081, 0, 0.345, 0.162, 0.345, 'patina');
        ring(ink, 0, 0.124, 0, 0.334, 0.334, 0.092, true);
        rod(wood, [0.145, 0.118, 0], [0.488, 0.118, 0], 0.038);
        anchor('grip', 0.39, 0.118, 0);
      },
    ],
    mortarPestle: [
      'lusong pambayo almires',
      'surface',
      ({ ball, rod, ring }) => {
        ball(steel, 0, 0.116, 0, 0.39, 0.232, 0.39, 'slate');
        ring(ink, 0, 0.2, 0, 0.34, 0.34, 0.22, true);
        rod(wood, [0, 0.19, 0], [0.259, 0.54, 0], 0.087, 'wood');
      },
    ],
    measuringCup: [
      'panukat tasa sukat',
      'surface',
      ({ cyl, ring, box, anchor }) => {
        cyl(0x97cede, 0, 0.144, 0, 0.258, 0.288, 'glass');
        ring(teal, 0.149, 0.144, 0, 0.157, 0.216, 0.149);
        for (let i = 0; i < 5; i++)
          box(ink, 0, 0.054 + 0.043 * i, 0.13, i % 2 ? 0.061 : 0.108, 0.009, 0.009);
        anchor('grip', 0.212, 0.143, 0);
      },
    ],
    kitchenUtensils: [
      'utensil holder sandok kutsara kubyertos',
      'surface',
      ({ cyl, rod, ball }) => {
        cyl(cream, 0, 0.126, 0, 0.235, 0.252, 'tile');
        for (let i = -1; i <= 1; i++) {
          rod(oak, [i * 0.062, 0.207, 0], [i * 0.137, 0.54, 0], 0.03, 'wood');
          ball(i ? wood : ink, i * 0.137, 0.546, 0, 0.105, 0.16, 0.037);
        }
      },
    ],
  }),
  ...group('Office', 'work', {
    printer: [
      'imprenta print papel dokumento',
      'surface',
      ({ box, joint, anchor }) => {
        box(ink, 0, 0.172, 0, 0.77, 0.344, 0.48);
        box(steel, 0, 0.368, 0, 0.8, 0.075, 0.51);
        box(dark, 0, 0.19, 0.251, 0.58, 0.085, 0.036);
        box(teal, 0.223, 0.295, 0.254, 0.162, 0.066, 0.03, 'lamp');
        joint(
          'paper',
          0,
          0.187,
          0.25,
          (m) => m.box(cream, 0, 0, 0, 0.42, 0.009, 0.42),
          (g, t, u) => (g.position.z = 0.04 + 0.421 * u),
        );
        anchor('output', 0, 0.19, 0.284);
      },
    ],
    folder: ['file folder papeles', 'surface', book(gold, 0.41, 0.51)],
    documents: ['papers dokumento papeles', 'surface', sheetStack(cream)],
    stapler: [
      'pang staple opisina',
      'hand',
      ({ box, joint }) => {
        box(ink, 0, 0.019, 0, 0.284, 0.038, 0.073);
        box(steel, 0, 0.048, 0, 0.239, 0.023, 0.055);
        joint(
          'lever',
          -0.12,
          0.071,
          0,
          (m) => m.box(ruby, 0.122, 0, 0, 0.269, 0.057, 0.084),
          (g, t, u) => (g.rotation.z = 0.25 * (1 - u)),
        );
      },
    ],
    scissors: ['gunting cut', 'hand', scissors],
    whiteboard: ['pisara puti meeting board', 'wall', board(ivory, 2.37, 1.49, steel)],
    clipboard: [
      'papel tala clip',
      'hand',
      (m) => {
        m.box(wood, 0, 0.24, -0.024, 0.39, 0.48, 0.03, 'wood');
        page(0.334, 0.45, ivory)(m);
        m.box(steel, 0, 0.454, 0.016, 0.19, 0.071, 0.029, 'patina');
      },
    ],
    deskCalendar: [
      'kalendaryo petsa',
      'surface',
      ({ box, ring }) => {
        box(teal, 0, 0.139, 0, 0.425, 0.278, 0.14);
        box(ivory, 0, 0.14, 0.073, 0.387, 0.212, 0.012);
        for (let i = 0; i < 28; i++)
          box(
            i % 7 ? ink : ruby,
            ((i % 7) - 3) * 0.05,
            0.19 - 0.041 * Math.floor(i / 7),
            0.083,
            0.023,
            0.022,
            0.006,
          );
        for (const s of sides) ring(steel, s * 0.124, 0.275, 0.049, 0.065, 0.085, 0.124);
      },
    ],
    ballpen: [
      'pen bolpen panulat',
      'hand',
      ({ cyl, cone, anchor }) => {
        cyl(blue, 0, 0.143, 0, 0.026, 0.23);
        cone(steel, 0, 0.016, 0, 0.024, 0.04, 0.024, 'patina', PI);
        cyl(ink, 0, 0.235, 0, 0.031, 0.077);
        anchor('tip', 0, -0.004, 0);
      },
    ],
    fileTray: [
      'tray papel papeles lalagyan',
      'surface',
      ({ box, anchor }) => {
        for (const y of [0.027, 0.168]) box(steel, 0, y, 0, 0.52, 0.037, 0.61);
        for (const s of sides) box(ink, s * 0.254, 0.12, 0, 0.028, 0.24, 0.61);
        anchor('surface', 0, 0.187, 0);
      },
    ],
  }),
  ...group('School', 'work', {
    blackboard: ['pisara chalkboard eskwela', 'wall', board(0x184538, 2.98, 1.66, oak)],
    chalk: [
      'tisa pangsulat',
      'hand',
      ({ cyl, anchor }) => {
        cyl(ivory, 0, 0.084, 0, 0.033, 0.168, 'plaster');
        anchor('tip', 0, 0.168, 0);
      },
    ],
    schoolDesk: [
      'mesa estudyante paaralan',
      'floor',
      (m) => {
        table(1.13, 0.975, 0.72, oak)(m);
        m.box(wood, 0, 0.688, -0.14, 1.04, 0.226, 0.328, 'wood');
      },
    ],
    globe: [
      'mundo daigdig mapa earth',
      'surface',
      ({ cyl, ring, ball }) => {
        cyl(wood, 0, 0.044, 0, 0.434, 0.088, 'wood');
        cyl(gold, 0, 0.161, 0, 0.045, 0.205);
        ring(gold, 0, 0.527, 0, 0.746, 0.746, 0.15);
        ball(blue, 0, 0.527, 0, 0.6);
        for (let i = 0; i < 9; i++) {
          const a = i * 0.69;
          ball(
            leaf,
            0.266 * cos(a),
            0.527 + 0.145 * sin(a * 2),
            0.235 * sin(a),
            0.12,
            0.171,
            0.097,
            'matte',
            a,
          );
        }
      },
    ],
    notebook: ['kwaderno sulatan', 'surface', book(blue)],
    crayons: [
      'krayola pangkulay kulay',
      'surface',
      ({ box, cyl, cone }) => {
        box(gold, 0, 0.102, 0, 0.41, 0.204, 0.09);
        box(ruby, 0, 0.083, 0.048, 0.312, 0.064, 0.02);
        for (let i = 0; i < 7; i++) {
          const c = [ruby, clay, gold, leaf, blue, teal, dark][i],
            x = (i - 3) * 0.055;
          cyl(c, x, 0.237, 0, 0.047, 0.089);
          cone(c, x, 0.305, 0, 0.047, 0.048);
        }
      },
    ],
    ruler: [
      'panukat sukat',
      'hand',
      ({ box }) => {
        box(gold, 0, 0.036, 0, 0.556, 0.072, 0.014);
        for (let i = -15; i <= 15; i++)
          box(ink, i * 0.017, 0.054, 0.008, 0.003, i % 5 ? 0.017 : 0.032, 0.004);
      },
    ],
    eraser: [
      'pambura goma',
      'hand',
      ({ box }) => {
        box(cream, 0, 0.032, 0, 0.18, 0.064, 0.076);
        box(ruby, -0.01, 0.032, 0, 0.102, 0.068, 0.082, 'linen');
      },
    ],
    pencilCase: [
      'lalagyan lapis',
      'surface',
      ({ box, ball }) => {
        box(teal, 0, 0.067, 0, 0.46, 0.134, 0.176, 'linen');
        box(gold, 0, 0.086, 0.09, 0.44, 0.015, 0.017);
        ball(ink, 0.149, 0.072, 0.105, 0.04);
      },
    ],
    diploma: [
      'katibayan graduation sertipiko',
      'hand',
      (m) => {
        page(0.59, 0.413, cream)(m);
        m.ball(gold, 0.178, 0.081, 0.018, 0.1, 0.1, 0.017);
        m.ball(ruby, 0.178, 0.081, 0.03, 0.072, 0.072, 0.009);
      },
    ],
  }),
];
export { page, book, board };
