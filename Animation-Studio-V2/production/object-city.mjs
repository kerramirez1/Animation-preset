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

function sign(angle = 0) {
  return ({ cyl, box, ball }) => {
    cyl(steel, 0, 0.93, 0, 0.088, 1.86, 'patina');
    box(ivory, 0, 1.78, 0.06, 0.61, 0.61, 0.067, 'plain', 0, angle);
    box(blue, 0, 1.78, 0.1, 0.55, 0.55, 0.03, 'plain', 0, angle);
    box(ivory, 0, 1.78, 0.12, 0.35, 0.072, 0.03, 'plain', 0, angle);
    for (const s of sides)
      box(
        ivory,
        0.106 * cos(angle) - s * 0.07 * sin(angle),
        1.78 + 0.106 * sin(angle) + s * 0.07 * cos(angle),
        0.12,
        0.17,
        0.065,
        0.03,
        'plain',
        0,
        angle - s * 0.78,
      );
    ball(ink, 0, 0.049, 0, 0.37, 0.1, 0.37);
  };
}
function scoop(w, c) {
  return ({ rod, box, ring, anchor }) => {
    box(c, 0, 0.19, 0, w, 0.38, 0.076, 'wornSteel');
    for (const s of sides) box(steel, s * w * 0.46, 0.19, 0.051, 0.034, 0.38, 0.092);
    rod(wood, [0, 0.29, 0], [0, 1.17, 0], 0.064, 'wood');
    ring(dark, 0, 1.24, 0, 0.24, 0.22, 0.25);
    anchor('grip', 0, 0.83, 0);
  };
}
export const city = [
  ...group('Street', 'city', {
    streetlight: [
      'poste ilaw kalsada lamp post',
      'floor',
      ({ cyl, rod, ball }) => {
        cyl(ink, 0, 0.28, 0, 0.34, 0.56, 'patina');
        cyl(steel, 0, 2, 0, 0.117, 4);
        rod(ink, [0, 3.94, 0], [0.82, 4.18, 0], 0.135);
        rod(ink, [0, 3.41, 0], [0.69, 4.14, 0], 0.057);
        ball(ink, 0.98, 4.16, 0, 0.82, 0.26, 0.45);
        ball(cream, 0.98, 4.07, 0, 0.68, 0.2, 0.39, 'lamp');
      },
    ],
    trafficLight: [
      'stoplight signal trapiko semaporo',
      'floor',
      ({ cyl, box, variant }) => {
        cyl(ink, 0, 1, 0, 0.13, 2);
        cyl(steel, 0, 0.07, 0, 0.46, 0.14);
        box(ink, 0, 2.47, 0, 0.49, 1.25, 0.38);
        ['red', 'amber', 'green'].forEach((key, i) => {
          const y = 2.85 - i * 0.38;
          cyl(dark, 0, y, 0.2, 0.32, 0.05, 'plain', true);
          box(ink, 0, y + 0.16, 0.28, 0.35, 0.045, 0.23);
          variant(key, (m) => m.cyl([ruby, gold, leaf][i], 0, y, 0.23, 0.27, 0.037, 'lamp', true));
        });
      },
      ['red', 'amber', 'green'],
    ],
    roadSign: ['arrow direksyon karatula kalsada', 'floor', sign()],
    bench: [
      'park upuan bangko',
      'floor',
      ({ box, anchor }) => {
        for (const s of sides) {
          for (const k of sides) box(ink, s * 0.72, 0.239, k * 0.218, 0.08, 0.478, 0.081);
          box(ink, s * 0.72, 0.67, -0.218, 0.08, 0.66, 0.08);
          box(wood, 0, 0.485, s * 0.14, 1.81, 0.085, 0.26, 'wood');
          box(oak, 0, 0.82 + s * 0.098, -0.163, 1.81, 0.164, 0.068, 'wood');
        }
        anchor('seat', 0, 0.528, 0.065);
      },
    ],
    mailbox: [
      'koreo sulatan post mail',
      'floor',
      ({ box, ball, joint, anchor }) => {
        box(wood, 0, 0.55, 0, 0.12, 1.1, 0.12, 'wood');
        box(teal, 0, 1.26, 0, 0.46, 0.32, 0.71);
        ball(teal, 0, 1.41, 0, 0.46, 0.27, 0.71);
        box(ink, 0, 1.26, 0.355, 0.39, 0.266, 0.01);
        joint(
          'lid',
          0,
          1.1,
          0.37,
          (m) => {
            m.box(blue, 0, 0.16, 0, 0.45, 0.32, 0.03);
            m.box(gold, 0, 0.245, 0.03, 0.12, 0.03, 0.044);
          },
          (g, t, u) => (g.rotation.x = u * 1.59),
        );
        box(ruby, 0.246, 1.48, 0, 0.032, 0.39, 0.041);
        box(ruby, 0.246, 1.628, 0.078, 0.032, 0.103, 0.161);
        anchor('slot', 0, 1.25, 0.4);
      },
    ],
    manhole: [
      'takip kanal sewer cover',
      'floor',
      ({ cyl, box, ring }) => {
        cyl(ink, 0, 0.027, 0, 0.85, 0.054, 'wornSteel');
        ring(steel, 0, 0.05, 0, 0.698, 0.698, 0.24, true);
        for (let i = -2; i <= 2; i++) box(steel, i * 0.11, 0.055, 0, 0.052, 0.019, 0.54 - 0.045 * i * i);
      },
    ],
    trafficCone: [
      'orange babala harang caution cone',
      'floor',
      ({ box, cone, cyl }) => {
        box(ink, 0, 0.048, 0, 0.55, 0.096, 0.55);
        cone(clay, 0, 0.43, 0, 0.46, 0.77);
        cyl(ivory, 0, 0.376, 0, 0.29, 0.115);
      },
    ],
    bollard: [
      'harang poste barrier',
      'floor',
      ({ cyl, ball }) => {
        cyl(ink, 0, 0.073, 0, 0.33, 0.146);
        cyl(gold, 0, 0.53, 0, 0.206, 1.02);
        ball(gold, 0, 1.01, 0, 0.21);
        for (const s of sides) cyl(ink, 0, 0.77 + s * 0.102, 0, 0.21, 0.083);
      },
    ],
    fireHydrant: [
      'bombero tubig sunog hydrant',
      'floor',
      ({ cyl, ball, box }) => {
        cyl(ruby, 0, 0.44, 0, 0.43, 0.8);
        ball(ruby, 0, 0.825, 0, 0.51, 0.41, 0.51);
        cyl(ink, 0, 0.54, 0.25, 0.26, 0.18, 'patina', true);
        for (const y of [0.07, 0.79, 1.04]) cyl(y > 1 ? gold : ruby, 0, y, 0, y > 1 ? 0.14 : 0.56, 0.12);
        for (const s of sides) {
          box(ruby, s * 0.22, 0.61, 0, 0.24, 0.19, 0.2);
          ball(gold, s * 0.345, 0.61, 0, 0.14, 0.24, 0.24);
        }
      },
    ],
    busStopSign: [
      'sakayan hintayan bus stop',
      'floor',
      ({ box, cyl, ball }) => {
        cyl(steel, 0, 1.08, 0, 0.08, 2.16);
        box(blue, 0, 1.85, 0.05, 0.55, 0.69, 0.08);
        box(cream, 0, 1.9, 0.099, 0.35, 0.34, 0.025);
        box(ink, 0, 1.94, 0.116, 0.304, 0.14, 0.021);
        for (const s of sides) {
          ball(gold, 0.11 * s, 1.79, 0.12, 0.065);
          box(ink, s * 0.116, 1.705, 0.1, 0.071, 0.079, 0.028);
        }
      },
    ],
  }),
  ...group('Historical', 'city', {
    scroll: [
      'pergamino sinauna kasulatan parchment',
      'hand',
      ({ box, rod, ball }) => {
        box(cream, 0, 0.37, 0, 0.51, 0.71, 0.022, 'linen');
        for (const s of sides) {
          const y = 0.37 + s * 0.342;
          rod(oak, [-0.31, y, 0], [0.31, y, 0], 0.089, 'wood');
          for (const k of sides) ball(gold, k * 0.325, y, 0, 0.086);
        }
        for (let i = 0; i < 7; i++)
          box(wood, 0, 0.586 - i * 0.07, 0.015, 0.32 + 0.057 * sin(i), 0.016, 0.013);
      },
    ],
    quill: [
      'pluma panulat balahibo feather pen',
      'hand',
      ({ rod, ball, anchor }) => {
        ball(cream, 0.073, 0.34, 0, 0.118, 0.37, 0.04, 'linen', -0.38);
        rod(oak, [-0.07, 0.02, 0], [0.12, 0.468, 0.014], 0.012);
        rod(ink, [-0.07, 0.02, 0], [-0.048, 0.068, 0], 0.017);
        anchor('tip', -0.07, 0.02, 0);
      },
    ],
    waxSeal: [
      'selyo kandila stamp',
      'hand',
      ({ cyl, ball }) => {
        cyl(ruby, 0, 0.014, 0, 0.137, 0.028);
        cyl(gold, 0, 0.056, 0, 0.12, 0.063, 'patina');
        ball(wood, 0, 0.142, 0, 0.089, 0.15, 0.089, 'wood');
      },
    ],
    armor: [
      'baluti knight armor armour breastplate',
      'surface',
      ({ ball, box, rod }) => {
        ball(steel, 0, 0.35, 0, 0.57, 0.74, 0.35, 'patina');
        box(wood, 0, 0.123, 0, 0.48, 0.098, 0.32, 'wood');
        for (const s of sides) {
          ball(ink, s * 0.293, 0.586, 0, 0.318, 0.24, 0.38);
          rod(gold, [0, 0.32, 0.18], [s * 0.216, 0.55, 0.12], 0.032);
        }
        ball(dark, 0, 0.679, 0, 0.23, 0.117, 0.26);
      },
    ],
    torch: [
      'sulo apoy fire',
      'hand',
      ({ cyl, cone, ball, anchor, variant }) => {
        cyl(wood, 0, 0.415, 0, 0.068, 0.83, 'wood');
        cyl(ink, 0, 0.828, 0, 0.196, 0.27);
        for (const s of sides) cyl(gold, 0, 0.822 + s * 0.084, 0, 0.207, 0.034);
        anchor('grip', 0, 0.36, 0);
        variant('unlit', () => {});
        variant('lit', (m) => {
          m.cone(clay, 0, 1.11, 0, 0.28, 0.46, 0.24, 'lamp', -0.13);
          m.ball(gold, 0, 1.03, 0.069, 0.193, 0.274, 0.172, 'lamp');
        });
      },
      ['unlit', 'lit'],
    ],
    cannon: [
      'kanyon artillery siege',
      'floor',
      ({ box, ring, cyl, rod, ball, anchor }) => {
        box(wood, 0, 0.46, 0, 1.47, 0.217, 0.61, 'wood');
        for (const s of sides) {
          ring(wood, 0, 0.44, 0.37 * s, 0.81, 0.81, 0.6);
          cyl(gold, 0, 0.44, 0.37 * s, 0.2, 0.17, 'patina', true);
          for (let i = 0; i < 4; i++)
            box(oak, 0, 0.44, 0.37 * s, 0.73, 0.046, 0.054, 'wood', 0, (PI * i) / 4);
        }
        ball(ink, -0.47, 0.794, 0, 0.49);
        rod(ink, [-0.47, 0.794, 0], [1.06, 1.14, 0], 0.41, 'patina');
        rod(dark, [0.91, 1.1, 0], [1.11, 1.15, 0], 0.48);
        anchor('muzzle', 1.11, 1.15, 0);
      },
    ],
    antiqueChair: [
      'upuan trono throne royal',
      'floor',
      ({ box, ball, anchor }) => {
        box(ruby, 0, 0.522, 0, 0.73, 0.16, 0.68, 'linen');
        box(ruby, 0, 0.995, -0.31, 0.64, 1.06, 0.17, 'linen');
        for (const s of sides) {
          for (const k of sides) box(wood, 0.321 * s, 0.252, k * 0.276, 0.086, 0.504, 0.086, 'wood');
          box(gold, 0.325 * s, 1.048, -0.31, 0.085, 1.127, 0.19);
          ball(gold, 0.325 * s, 1.64, -0.31, 0.141);
          box(oak, 0.32 * s, 0.785, 0, 0.09, 0.078, 0.68, 'wood');
        }
        ball(gold, 0, 1.522, -0.31, 0.65, 0.17, 0.19);
        anchor('seat', 0, 0.602, 0.063);
      },
    ],
    inkwell: [
      'tinta ink pot',
      'surface',
      ({ box, cyl }) => {
        box(teal, 0, 0.078, 0, 0.224, 0.156, 0.224, 'tile');
        cyl(gold, 0, 0.171, 0, 0.151, 0.057);
        cyl(ink, 0, 0.201, 0, 0.111, 0.011);
      },
    ],
    hourglass: [
      'orasan buhangin sand timer',
      'surface',
      ({ cyl, ball, cone }) => {
        for (const s of sides) {
          cyl(wood, 0, 0.304 + s * 0.279, 0, 0.37, 0.05, 'wood');
          cyl(gold, s * 0.157, 0.304, 0, 0.021, 0.532, 'patina');
        }
        cone(gold, 0, 0.111, 0, 0.223, 0.127);
        cone(cream, 0, 0.416, 0, 0.216, 0.188, 0.216, 'plain', PI);
        cyl(gold, 0, 0.25, 0, 0.01, 0.232);
      },
    ],
    antiqueChest: [
      'baul lumang kahon trunk',
      'floor',
      ({ box, joint, anchor }) => {
        box(wood, 0, 0.283, 0, 1, 0.566, 0.58, 'wood');
        for (const s of sides) box(ink, s * 0.346, 0.283, 0, 0.072, 0.566, 0.595);
        joint(
          'cover',
          0,
          0.566,
          -0.29,
          (m) => {
            m.box(oak, 0, 0.079, 0.29, 1.021, 0.158, 0.596, 'wood');
            m.box(gold, 0, 0.014, 0.613, 0.115, 0.157, 0.046);
          },
          (g, t, u) => (g.rotation.x = -1.68 * u),
        );
        anchor('latch', 0, 0.58, 0.323);
      },
    ],
  }),
  ...group('Construction', 'city', {
    cementBag: [
      'semento sako concrete sack',
      'floor',
      ({ ball, box }) => {
        ball(cream, 0, 0.16, 0, 0.73, 0.32, 0.51, 'linen');
        box(clay, 0, 0.16, 0, 0.25, 0.321, 0.477, 'linen');
        box(cream, 0, 0.324, 0, 0.167, 0.015, 0.107);
      },
    ],
    brickStack: [
      'ladrilyo tisa bricks',
      'floor',
      ({ box }) => {
        for (let y = 0; y < 4; y++)
          for (let i = -1; i <= 1; i++)
            box(
              (i + y) % 2 ? clay : oak,
              i * 0.27 + (y % 2) * 0.061,
              0.055 + 0.111 * y,
              0,
              0.265,
              0.11,
              0.178,
              'brick',
            );
      },
    ],
    woodPlanks: [
      'tabla kahoy lumber boards',
      'floor',
      ({ box }) => {
        for (let i = 0; i < 5; i++)
          box(i % 2 ? wood : oak, 0, 0.04 + i * 0.08, 0, 2, 0.08, 0.3, 'wood', i * 0.074);
      },
    ],
    spade: ['pala panghukay shovel', 'hand', scoop(0.34, steel)],
    snowShovel: ['malapad pala niyebe shovel', 'hand', scoop(0.74, ruby)],
    scaffolding: [
      'andamyo plantsa construction',
      'floor',
      ({ box, rod, anchor }) => {
        for (const s of sides) {
          for (const k of sides) box(steel, 1.14 * s, 1.61, 0.47 * k, 0.071, 3.22, 0.071);
          rod(gold, [-1.14, 0.16, 0.47 * s], [1.14, 2.26, 0.47 * s], 0.063);
          rod(gold, [1.14, 0.16, 0.47 * s], [-1.14, 2.26, 0.47 * s], 0.063);
          box(steel, 0, 3.18, 0.47 * s, 2.28, 0.086, 0.08);
        }
        box(oak, 0, 2.306, 0, 2.48, 0.11, 1.06, 'wood');
        anchor('surface', 0, 2.361, 0);
      },
    ],
    hardHat: [
      'helmet casco proteksyon construction',
      'hand',
      ({ ball, box }) => {
        ball(gold, 0, 0.092, 0, 0.407, 0.306, 0.41);
        ball(gold, 0, 0.054, 0.058, 0.454, 0.056, 0.519);
        box(clay, 0, 0.205, 0, 0.046, 0.085, 0.253);
      },
    ],
    wheelbarrow: [
      'kariton panghakot cart',
      'floor',
      ({ box, rod, ring, cyl, anchor }) => {
        ring(ink, -0.58, 0.235, 0, 0.46, 0.46, 0.72);
        cyl(steel, -0.58, 0.235, 0, 0.286, 0.12, 'plain', true);
        box(steel, 0, 0.46, 0, 0.95, 0.077, 0.57);
        for (const s of sides) {
          box(blue, 0, 0.63, 0.28 * s, 0.99, 0.308, 0.05);
          box(blue, 0.49 * s, 0.63, 0, 0.052, 0.318, 0.6, 'plain', 0, -s * 0.22);
          rod(wood, [-0.58, 0.235, 0.11 * s], [1, 0.731, 0.26 * s], 0.057, 'wood');
          box(ink, 0.336, 0.23, 0.175 * s, 0.055, 0.46, 0.055);
        }
        anchor('grip', 0.947, 0.719, 0.259);
      },
    ],
    saw: [
      'lagari handsaw',
      'hand',
      ({ box, ring, anchor }) => {
        box(steel, 0, 0.131, 0, 0.678, 0.151, 0.036, 'patina');
        for (let i = 0; i < 11; i++)
          box(steel, -0.303 + i * 0.059, 0.056, 0, 0.039, 0.039, 0.037, 'plain', 0, 0.79);
        ring(wood, 0.407, 0.146, 0, 0.237, 0.204, 0.51);
        anchor('grip', 0.501, 0.146, 0);
      },
    ],
    trowel: [
      'kutsara mason palitada',
      'hand',
      ({ box, rod, anchor }) => {
        box(steel, 0, 0.024, 0, 0.246, 0.037, 0.246, 'patina', 0.79);
        rod(ink, [0, 0.035, 0], [0, 0.113, 0], 0.026);
        rod(wood, [0, 0.113, 0], [0.264, 0.113, 0], 0.064, 'wood');
        anchor('grip', 0.164, 0.113, 0);
      },
    ],
  }),
];
export { sign };
