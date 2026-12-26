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

import { sign } from './object-city.mjs';
function bloom(c, n, r) {
  return ({ ball, rod, anchor }) => {
    rod(leaf, [0, 0, 0], [0, 0.504, 0], 0.021);
    for (const s of sides)
      ball(leaf, s * 0.059, 0.249 + s * 0.044, 0, 0.155, 0.06, 0.044, 'plain', s * 0.58);
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * PI) / n;
      ball(c, cos(a) * r * 0.65, 0.516 + sin(a) * r * 0.65, 0, r * 0.94, r * 0.51, 0.061, 'plain', a);
    }
    ball(c === gold ? wood : gold, 0, 0.516, 0.035, r * 0.921, r * 0.921, 0.083);
    anchor('grip', 0, 0.132, 0);
  };
}
function rocks(count, c, scale) {
  return ({ ball }) => {
    for (let i = 0; i < count; i++) {
      const a = 2.4 * i,
        d = 0.156 * scale * Math.sqrt(i),
        w = scale * (0.274 + 0.058 * cos(i * 6.8));
      ball(
        i % 3 ? c : steel,
        cos(a) * d,
        w * 0.32,
        sin(a) * d,
        w,
        w * 0.64,
        w * 0.74,
        'rock',
        0.175 * i,
      );
    }
  };
}
export const outdoors = [
  ...group('Nature', 'outdoors', {
    flowerArrangement: [
      'bulaklak bouquet palumpon floral vase',
      'surface',
      ({ cyl, ball, rod }) => {
        cyl(teal, 0, 0.137, 0, 0.232, 0.274, 'tile');
        cyl(gold, 0, 0.246, 0, 0.242, 0.026);
        for (let i = -2; i <= 2; i++) {
          const x = 0.105 * i,
            y = 0.541 - 0.047 * Math.abs(i),
            z = (i % 2) * 0.076;
          rod(leaf, [0, 0.251, 0], [x, y, z], 0.016);
          for (let j = 0; j < 5; j++) {
            const a = j * PI * 0.4;
            ball(i % 2 ? cream : ruby, x + 0.056 * cos(a), y + 0.056 * sin(a), z, 0.091, 0.078, 0.104);
          }
          ball(gold, x, y, z + 0.046, 0.069);
        }
      },
    ],
    flower: ['daisy bulaklak wildflower', 'hand', bloom(ivory, 8, 0.114)],
    rose: [
      'rosas bulaklak red rose',
      'hand',
      (m) => {
        bloom(ruby, 6, 0.099)(m);
        m.ball(0x8e2546, 0, 0.516, 0.073, 0.119, 0.111, 0.054);
        m.ball(clay, 0, 0.523, 0.098, 0.063, 0.071, 0.029);
      },
    ],
    sunflower: ['mirasol bulaklak araw yellow', 'hand', bloom(gold, 14, 0.189)],
    branch: [
      'sanga puno twig',
      'hand',
      ({ rod, ball }) => {
        rod(wood, [-0.463, 0.05, 0], [0.436, 0.27, 0], 0.06, 'wood');
        for (let i = 0; i < 3; i++) {
          const x = 0.25 * i - 0.268;
          rod(wood, [x, 0.166 + x * 0.24, 0], [x + 0.144, 0.47, 0], 0.035, 'wood');
          ball(leaf, x + 0.164, 0.488, 0, 0.24, 0.082, 0.113, 'plain', 0.81);
        }
      },
    ],
    stone: [
      'bato rock boulder',
      'floor',
      ({ ball }) => {
        ball(0x78727a, 0, 0.211, 0, 0.71, 0.437, 0.55, 'rock', 0.18);
        ball(steel, 0.165, 0.189, 0.106, 0.468, 0.342, 0.412, 'rock');
      },
    ],
    mushroom: [
      'kabute fungus',
      'floor',
      ({ ball, cyl }) => {
        cyl(cream, 0, 0.126, 0, 0.102, 0.251);
        ball(ruby, 0, 0.241, 0, 0.366, 0.187, 0.366);
        for (let i = 0; i < 7; i++)
          ball(ivory, 0.111 * cos(i * 0.898), 0.311, 0.111 * sin(i * 0.898), 0.041, 0.024, 0.041);
      },
    ],
    fallenLog: [
      'troso natumbang puno kahoy log',
      'floor',
      ({ b, rod }) => {
        b.part('pole', wood, 0, 0.264, 0, 0.534, 1.882, 0.534, 'wood', 0, PI / 2);
        for (const s of sides)
          for (let i = 0; i < 3; i++)
            b.part(
              'pole',
              i % 2 ? wood : oak,
              s * (0.943 + i * 0.004),
              0.264,
              0,
              0.458 - 0.136 * i,
              0.012,
              0.458 - 0.136 * i,
              'wood',
              0,
              PI / 2,
            );
        rod(wood, [0.236, 0.331, 0], [0.51, 0.69, 0.033], 0.16, 'wood');
      },
    ],
    pottedFern: [
      'pako paso halaman fern plant',
      'floor',
      ({ cyl, ball, rod }) => {
        cyl(clay, 0, 0.247, 0, 0.47, 0.493, 'tile');
        cyl(oak, 0, 0.449, 0, 0.521, 0.11);
        cyl(wood, 0, 0.508, 0, 0.45, 0.017);
        for (let i = -3; i <= 3; i++) {
          const x = i * 0.129,
            y = 1.216 - 0.039 * i * i,
            z = 0.117 * cos(i * 2);
          rod(leaf, [0, 0.49, 0], [x, y, z], 0.015);
          for (let j = 1; j <= 5; j++)
            for (const s of sides)
              ball(
                i % 2 ? leaf : teal,
                (x * j) / 5 + s * 0.056,
                0.49 + ((y - 0.49) * j) / 5,
                (z * j) / 5,
                0.159,
                0.052,
                0.066,
                'plain',
                s * 0.43,
              );
        }
      },
    ],
    pebbles: ['maliliit bato graba gravel', 'floor', rocks(12, oak, 0.435)],
  }),
  ...group('Disaster', 'outdoors', {
    brokenChair: [
      'sirang upuan sira wreck',
      'floor',
      ({ box, rod }) => {
        box(oak, 0, 0.416, 0, 0.66, 0.082, 0.63, 'wood', 0, 0.144);
        for (const s of sides) {
          rod(wood, [0.258 * s, 0, -0.24], [0.258 * s, 0.75 + 0.225 * s, -0.24], 0.075, 'wood');
          rod(
            wood,
            [0.258 * s, s === 1 ? 0 : 0.17, 0.24],
            [0.258 * s, 0.416 + 0.036 * s, 0.24],
            0.075,
            'wood',
          );
        }
        box(wood, 0, 0.779, -0.24, 0.721, 0.183, 0.074, 'wood', 0, 0.739);
        box(oak, -0.31, 0.044, 0.36, 0.309, 0.076, 0.071, 'wood', 0.39);
      },
    ],
    brokenTable: [
      'sirang mesa sira wreck',
      'floor',
      ({ box, rod }) => {
        box(wood, 0, 0.418, 0, 1.528, 0.105, 0.87, 'wood', 0, -0.486);
        for (const s of sides) {
          rod(oak, [-0.611, 0, 0.34 * s], [-0.611, 0.751, 0.34 * s], 0.102, 'wood');
          box(wood, 0.366, 0.057, s * 0.332, 0.62, 0.114, 0.096, 'wood', 0.35 * s);
        }
      },
    ],
    debris: [
      'kalat wasak guho wreckage',
      'floor',
      (m) => {
        rocks(8, clay, 1)(m);
        for (let i = -1; i <= 1; i++)
          m.box(
            wood,
            0.051 * i,
            0.226 + 0.051 * i,
            0.11 * i,
            1.022,
            0.066,
            0.142,
            'wood',
            i * 0.743,
            0.21 * i,
          );
      },
    ],
    shatteredWindow: [
      'basag bintana salamin broken glass',
      'wall',
      ({ box, rod }) => {
        for (const s of sides) {
          box(wood, s * 0.616, 0.521, 0, 0.079, 1.042, 0.101, 'wood');
          box(wood, 0, 0.521 + s * 0.481, 0, 1.19, 0.08, 0.101, 'wood');
          box(steel, s * 0.316, 0.52, 0, 0.54, 0.882, 0.025, 'glass');
        }
        box(wood, 0, 0.521, 0, 0.064, 0.987, 0.083, 'wood');
        for (let i = 0; i < 7; i++)
          rod(
            ivory,
            [0.275, 0.485, 0.025],
            [0.291 + 0.268 * cos(i * 0.898), 0.488 + 0.39 * sin(i * 0.898), 0.025],
            0.027,
          );
      },
    ],
    damagedPipe: [
      'sirang tubo tagas leak',
      'floor',
      ({ rod, cyl, anchor }) => {
        cyl(steel, 0, 0.39, 0, 0.224, 0.78, 'wornSteel');
        cyl(ink, 0, 0.053, 0, 0.36, 0.106);
        rod(steel, [0, 0.719, 0], [0.439, 0.59, 0], 0.208, 'wornSteel');
        rod(ink, [0.399, 0.604, 0], [0.471, 0.582, 0], 0.256);
        for (let i = 0; i < 3; i++)
          rod(blue, [0.459, 0.559, 0], [0.699, 0.282, i * 0.068 - 0.068], 0.024);
        anchor('leak', 0.471, 0.582, 0);
      },
    ],
    rubble: ['guho bato gumuho semento ruins', 'floor', rocks(17, 0x777483, 1.56)],
    crackedWall: [
      'bitak pader sira damaged',
      'wall',
      ({ box, rod }) => {
        box(oak, 0, 0.742, 0, 1.79, 1.484, 0.148, 'plaster');
        let p = [0.246, 1.48, 0.077];
        for (let i = 1; i <= 8; i++) {
          const q = [0.25 - 0.063 * i + 0.123 * sin(i * 3.8), 1.48 - i * 0.182, 0.077];
          rod(dark, p, q, 0.031);
          if (i % 2) rod(wood, q, [q[0] + 0.252, q[1] + 0.113, 0.077], 0.021);
          p = q;
        }
      },
    ],
    fallenBeam: [
      'poste biga bagsak kahoy timber',
      'floor',
      ({ box }) => {
        box(wood, 0, 0.194, 0, 2.278, 0.311, 0.29, 'wood', 0, 0.034);
        for (const s of sides)
          box(ink, s * 0.907, 0.194 + 0.031 * s, 0, 0.111, 0.323, 0.309, 'wornSteel', 0, 0.034);
      },
    ],
    bentSign: ['karatula baluktot sirang sign', 'floor', sign(-0.52)],
    brokenDoor: [
      'wasak pinto sirang pintuan',
      'wall',
      ({ box, ball }) => {
        for (let i = 0; i < 6; i++) {
          const h = 1.93 - 0.47 * (i % 3);
          box(
            i % 2 ? oak : wood,
            0.168 * i - 0.42,
            h * 0.5,
            0,
            0.16,
            h,
            0.091,
            'wood',
            0,
            0.016 * sin(i),
          );
        }
        for (const s of sides)
          box(wood, 0, 0.57 + s * 0.359, 0.061, 1.042, 0.108, 0.054, 'wood', 0, s * 0.157);
        ball(gold, 0.397, 0.792, 0.092, 0.128);
      },
    ],
  }),
];
