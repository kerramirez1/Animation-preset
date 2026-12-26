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

const damage = ['intact', 'cracked', 'broken'];
function picture(w, h, rim, style) {
  return ({ box, ball, rod, anchor, variant }) => {
    const edge = Math.min(w, h) * 0.085;
    const x = w / 2 - edge / 2,
      y = h / 2;
    box(wood, 0, y, 0, w - edge, h - edge, 0.039, 'wood');
    box(cream, 0, y, 0.023, w - edge * 1.8, h - edge * 1.8, 0.018, 'linen');
    const a = w - edge * 2.7,
      b = h - edge * 2.7;
    box(style === 'sun' ? 0xf8a057 : 0xa7dbe2, 0, y, 0.036, a, b, 0.01, 'linen');
    if (style === 'family') {
      for (let i = -1; i <= 1; i++) {
        const u = i * a * 0.29,
          v = y + (i ? 0.06 : -0.12) * b;
        ball([teal, ruby, blue][i + 1], u, v - b * 0.2, 0.046, a * 0.25, b * 0.28, 0.009);
        ball(dark, u, v + 0.055 * b, 0.051, a * 0.225, b * 0.27, 0.007);
        ball(cream, u, v, 0.056, a * 0.205, b * 0.23, 0.007);
        for (const s of sides) ball(ink, u + s * a * 0.04, v, 0.061, a * 0.022, b * 0.031, 0.005);
      }
    } else if (style === 'abstract') {
      ball(clay, 0, y + b * 0.14, 0.044, a * 0.63, b * 0.48, 0.009);
      for (let i = 0; i < 4; i++)
        box(i % 2 ? ink : teal, 0, y - b * (0.17 + i * 0.067), 0.05, a * 0.78, 0.035 * b, 0.012);
    } else {
      ball(ivory, a * 0.25, y + 0.23 * b, 0.044, 0.25 * b, 0.25 * b, 0.008, 'light');
      for (let i = -1; i <= 1; i++) {
        const v = y - b * (i === 0 ? 0.3 : 0.39);
        ball(
          [blue, teal, leaf][i + 1],
          a * i * 0.23,
          v + 0.07 * b,
          0.048 + i * 0.004,
          a * 0.54,
          i ? 0.35 * b : 0.58 * b,
          0.009,
          'matte',
        );
      }
      box(0x245568, 0, y - b * 0.411, 0.057, a, 0.17 * b, 0.009);
      for (let j = 0; j < 3; j++)
        box(
          cream,
          a * 0.24,
          y - b * (0.367 + j * 0.041),
          0.063,
          a * (0.18 - j * 0.036),
          b * 0.015,
          0.004,
        );
    }
    Object.assign(anchor('image', 0, y, 0.069).userData, { width: a, height: b });
    anchor('grip', 0, y, 0.02);
    for (const s of sides) anchor(s < 0 ? 'leftGrip' : 'rightGrip', s * x, y, 0.02);
    const border = ({ box }, broken = false) => {
      for (const s of sides) {
        box(rim, x * s, y, 0.007, edge, broken ? h - 0.01 : h, 0.103, 'wood', 0, broken ? s * 0.065 : 0);
        box(
          rim,
          0,
          y + s * (y - edge / 2 - (broken ? w * 0.04 : 0)),
          0.007,
          w - 2 * edge,
          edge,
          0.103,
          'wood',
          0,
          broken ? s * 0.08 : 0,
        );
        box(gold, s * (x - edge * 0.48), y, 0.059, 0.013, h - 2 * edge, 0.016, 'patina');
      }
    };
    function cracks(m) {
      for (const [u, v] of [
        [-0.45, 0.29],
        [0.49, 0.17],
        [0.07, -0.5],
        [-0.36, -0.46],
      ]) {
        const p = [u * a * 0.38, y + v * b * 0.66, 0.076];
        m.rod(ivory, [0, y, 0.076], p, 0.009);
        m.rod(ink, p, [a * u, y + b * v, 0.076], 0.008);
      }
    }
    variant('intact', border);
    variant('cracked', (m) => {
      border(m);
      cracks(m);
    });
    variant('broken', (m) => {
      border(m, true);
      cracks(m);
      for (let i = -2; i <= 2; i++)
        m.box(
          i % 2 ? wood : gold,
          i * a * 0.17,
          edge * 0.25,
          0.076,
          edge * 0.72,
          edge * 0.33,
          0.05,
          'wood',
          0,
          0.35 * i,
        );
    });
  };
}
export const art = [
  ...group('Wall art', 'art', {
    painting: [
      'painting landscape larawan pinta tanawin bundok sunset',
      'wall',
      picture(1.4, 0.91, wood, 'sun'),
      damage,
    ],
    familyPortrait: [
      'family photo larawan pamilya litrato',
      'wall',
      picture(0.94, 1.04, dark, 'family'),
      damage,
    ],
    pictureFrame: [
      'photo frame kuwadro litrato larawan',
      'wall',
      picture(0.72, 0.54, oak, 'sea'),
      damage,
    ],
    abstractPainting: [
      'painting modern print sining abstract',
      'wall',
      picture(0.74, 1.12, ink, 'abstract'),
      damage,
    ],
    poster: ['paskil print poster', 'wall', picture(0.68, 0.98, ruby, 'sun'), damage],
    sculpture: [
      'bust statue rebulto iskultura',
      'surface',
      ({ box, ball, cyl }) => {
        box(dark, 0, 0.062, 0, 0.49, 0.124, 0.38, 'slate');
        cyl(gold, 0, 0.15, 0, 0.27, 0.06, 'patina');
        ball(cream, 0, 0.28, 0, 0.57, 0.24, 0.33);
        cyl(cream, 0, 0.42, 0, 0.19, 0.22);
        ball(ivory, 0, 0.62, 0, 0.34, 0.45, 0.35);
        ball(cream, 0, 0.73, -0.038, 0.39, 0.31, 0.36);
        ball(cream, 0, 0.59, 0.176, 0.052, 0.096, 0.062);
        for (const s of sides) ball(oak, s * 0.072, 0.643, 0.164, 0.052, 0.016, 0.015);
      },
    ],
    vase: [
      'plorera flower vase ceramic',
      'surface',
      ({ ball, cyl, ring, anchor }) => {
        cyl(ink, 0, 0.024, 0, 0.21, 0.048);
        ball(teal, 0, 0.22, 0, 0.36, 0.43, 0.36, 'tile');
        cyl(teal, 0, 0.43, 0, 0.16, 0.25, 'tile');
        for (const y of [0.37, 0.5, 0.55])
          ring(gold, 0, y, 0, y === 0.37 ? 0.265 : 0.185, y === 0.37 ? 0.265 : 0.185, 0.12, true);
        cyl(ink, 0, 0.557, 0, 0.121, 0.008);
        anchor('opening', 0, 0.57, 0);
      },
    ],
    wallClock: ['orasan oras clock', 'wall', clock(0.64)],
    mirror: [
      'salamin looking glass',
      'wall',
      ({ ball, ring, rod }) => {
        ball(oak, 0, 0.68, 0, 0.96, 1.36, 0.09, 'wood');
        ball(0xafdceb, 0, 0.68, 0.046, 0.86, 1.23, 0.04, 'glass');
        ring(gold, 0, 0.68, 0.049, 0.96, 1.36, 0.31);
        for (const s of [0, 0.12]) rod(ivory, [-0.24 + s, 0.63, 0.069], [0.02 + s, 1.08, 0.069], 0.018);
      },
    ],
    wallBasket: [
      'basket bilao bayong woven basket',
      'wall',
      ({ cyl, ring, rod }) => {
        cyl(oak, 0, 0.39, 0, 0.78, 0.06, 'sawali', true);
        for (const d of [0.78, 0.6, 0.38, 0.22])
          ring(d > 0.6 ? wood : cream, 0, 0.39, 0.038, d, d, 0.14);
        for (let i = 0; i < 18; i++)
          rod(
            i % 2 ? wood : gold,
            [0, 0.39, 0.052],
            [0.36 * sin((i * PI) / 9), 0.39 + 0.36 * cos((i * PI) / 9), 0.052],
            0.012,
          );
      },
    ],
  }),
  ...group('Art supplies', 'art', {
    canvas: [
      'painting canvas kambas blank',
      'surface',
      ({ box, anchor }) => {
        box(oak, 0, 0.46, 0, 0.71, 0.92, 0.06, 'wood');
        box(ivory, 0, 0.46, 0.034, 0.69, 0.9, 0.018, 'linen');
        Object.assign(anchor('image', 0, 0.46, 0.045).userData, { width: 0.68, height: 0.89 });
      },
    ],
    easel: [
      'painting stand patungan ng kambas',
      'floor',
      ({ rod, box, anchor }) => {
        for (const s of sides) rod(wood, [s * 0.52, 0, 0.22], [s * 0.04, 1.91, 0], 0.072, 'wood');
        rod(oak, [0, 0, -0.52], [0, 1.8, 0], 0.086, 'wood');
        box(wood, 0, 1.37, 0.07, 0.082, 1.53, 0.09, 'wood');
        box(gold, 0, 1.94, 0.14, 0.28, 0.089, 0.09, 'patina');
        box(oak, 0, 0.79, 0.245, 1.12, 0.082, 0.28, 'wood');
        anchor('surface', 0, 0.831, 0.27);
      },
    ],
    paintbrush: ['brush painting brotsa pinsel', 'hand', brush(teal)],
    paintRoller: [
      'roller pintor pintura',
      'hand',
      ({ cyl, rod, anchor }) => {
        cyl(ruby, 0, 0.096, 0, 0.05, 0.192);
        rod(steel, [0, 0.19, 0], [0.14, 0.31, 0], 0.014);
        rod(steel, [0.14, 0.31, 0], [0.14, 0.4, 0], 0.014);
        rod(teal, [0.14, 0.4, 0], [-0.13, 0.4, 0], 0.08, 'linen');
        anchor('grip', 0, 0.096, 0);
      },
    ],
    paintBucket: [
      'paint can timba pintura',
      'surface',
      ({ cyl, ring, rod, anchor }) => {
        cyl(steel, 0, 0.16, 0, 0.31, 0.32, 'patina');
        cyl(blue, 0, 0.165, 0, 0.317, 0.198);
        cyl(teal, 0, 0.324, 0, 0.28, 0.01);
        ring(ink, 0, 0.29, 0, 0.34, 0.34, 0.12);
        rod(ink, [-0.065, 0.437, 0], [0.065, 0.437, 0], 0.026);
        anchor('grip', 0, 0.439, 0);
        anchor('opening', 0, 0.33, 0);
      },
    ],
    palette: [
      'paint mixing palette pintura kulay',
      'hand',
      ({ ball, ring }) => {
        ball(oak, 0, 0.173, 0, 0.44, 0.344, 0.037, 'wood');
        ring(wood, 0.098, 0.154, 0.021, 0.067, 0.082, 0.1);
        for (let i = 0; i < 6; i++)
          ball(
            [ruby, gold, teal, blue, leaf, ivory][i],
            0.144 * cos(i),
            0.174 + 0.114 * sin(i),
            0.024,
            0.052,
            0.044,
            0.014,
          );
      },
    ],
    sketchbook: [
      'drawing notebook guhit pad',
      'surface',
      ({ box, ring, rod }) => {
        box(teal, 0, 0.024, 0, 0.36, 0.048, 0.46, 'linen');
        box(cream, 0, 0.054, 0, 0.33, 0.021, 0.44);
        for (let i = -3; i <= 3; i++) ring(ink, -0.155, 0.05, i * 0.055, 0.06, 0.06, 0.095);
        for (const s of sides) rod(blue, [0, 0.066, -0.16], [s * 0.11, 0.066, 0.08], 0.006);
      },
    ],
    paintTube: [
      'tube acrylic pintura',
      'hand',
      ({ cyl, box }) => {
        cyl(ink, 0, 0.017, 0, 0.042, 0.034);
        cyl(cream, 0, 0.102, 0, 0.068, 0.14);
        cyl(clay, 0, 0.1, 0, 0.071, 0.073);
        box(steel, 0, 0.18, 0, 0.086, 0.02, 0.032);
      },
    ],
    coloredPencils: [
      'lapis de kulay pencil cup',
      'surface',
      ({ cyl, cone }) => {
        cyl(wood, 0, 0.064, 0, 0.124, 0.128, 'wood');
        for (let i = 0; i < 6; i++) {
          const x = 0.039 * cos(i),
            z = 0.039 * sin(i),
            y = 0.183 + i * 0.011;
          cyl([blue, ruby, teal, gold, ink, leaf][i], x, y / 2, z, 0.021, y);
          cone(cream, x, y + 0.02, z, 0.021, 0.04);
        }
      },
    ],
    artistBeret: [
      'beret sumbrero pintor',
      'surface',
      ({ ball, cyl }) => {
        cyl(ink, 0, 0.04, 0, 0.31, 0.08);
        ball(ruby, 0, 0.094, 0, 0.44, 0.124, 0.4, 'linen', 0.12);
        cyl(ink, -0.02, 0.157, 0, 0.024, 0.043);
      },
    ],
  }),
];

export function brush(color) {
  return ({ box, cyl, anchor }) => {
    cyl(wood, 0, 0.13, 0, 0.031, 0.26, 'wood');
    box(steel, 0, 0.276, 0, 0.074, 0.065, 0.026, 'patina');
    box(cream, 0, 0.339, 0, 0.068, 0.063, 0.024, 'linen');
    box(color, 0, 0.369, 0, 0.071, 0.025, 0.027);
    anchor('grip', 0, 0.13, 0);
    anchor('tip', 0, 0.382, 0);
  };
}
export function clock(d) {
  return ({ cyl, ball, joint }) => {
    cyl(wood, 0, d / 2, 0, d, 0.09, 'wood', true);
    cyl(cream, 0, d / 2, 0.05, d * 0.88, 0.02, 'plain', true);
    for (let i = 0; i < 12; i++)
      ball(ink, 0.37 * d * sin((i * PI) / 6), d * (0.5 + 0.37 * cos((i * PI) / 6)), 0.064, d * 0.04);
    for (const [length, period, c] of [
      [0.22, 43200, ink],
      [0.32, 3600, teal],
      [0.36, 60, ruby],
    ])
      joint(
        'hand' + period,
        0,
        d / 2,
        0.069 + length * 0.04,
        (m) => m.box(c, 0, (d * length) / 2, 0, d * 0.023, d * length, 0.008),
        (g, t) => (g.rotation.z = (-(t + 36536) * 2 * PI) / period),
      );
  };
}
