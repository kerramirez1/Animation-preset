import { installAerialSet } from '../world/aerial.mjs';
const block = (kind, at, size, color) => ({ kind, at, size, color });
export const environment = { world: 'farmland', lighting: 'morning' };
export function stage({ world, scene, items, time }) {
  installAerialSet(world, 'levels', {
    openings: [
      {
        id: 'lowerDeck',
        kind: 'section',
        openThroughHold: true,
        at: [0, 4.5, 2],
        size: [6, 5.6],
        span: [8, 6.6],
        color: 0xe0c8a9,
      },
    ],
    parts: [
      block('wall', [0, 4.5, -1.1], [8, 7.4, 0.2], 0xfff4d9),
      block('ground', [0, 0.75, 1.5], [8, 1.5, 5], 0xd6c4a8),
      block('wall', [0, 1.7, -1.5], [10, 3.4, 0.6], 0xcab790),
      block('roof', [0, 8.06, 0.5], [8, 0.5, 3], 0x739148),
      ...[-2.4, -1.4, 1.4, 2.4].map((x) => block('wall', [x, 3.1, -0.9], [0.12, 2.6, 0.16], 0xc0a57a)),
      block('ground', [0, 1.6, 0.5], [6.2, 0.2, 3], 0xe4bb8b),
      block('floor', [0, 4.5, 0.5], [6.2, 0.32, 3], 0xe1c293),
      ...[2.23, 5.25].flatMap((y, i) => {
        const x = i ? 0.8 : -1;
        return [
          block('trim', [x, y + 0.42, 1], [i ? 1.05 : 1.83, 0.1, 0.1], 0x71574b),
          ...[-1, 1].map((s) => block('trim', [x + s * 0.34, y, 1], [0.09, 0.98, 0.1], 0x895838)),
        ];
      }),
      ...Array.from({ length: 9 }, (_, i) =>
        block('trim', [2.17, 1.83 + i * 0.31, 0.5], [0.64, 0.09, 0.26], 0x735133),
      ),
      block('trim', [2.17, 3.2, 0.5], [0.13, 3, 0.14], 0x303f50),
      // A brass scope angled towards the open sky. The lower meter shares its conduit.
      ...[-1, 1].flatMap((s) => [
        block('trim', [s * 1.5, 4.52, -0.74], [0.12, 5.85, 0.12], 0x194256),
        block('trim', [s * 1.47, 4.52, -0.65], [0.03, 5.85, 0.05], 0xc79447),
      ]),
      ...Array.from({ length: 6 }, (_, i) =>
        block(
          'trim',
          [-1.07 + i * 0.13, 5.94 + i * 0.1, 0.7],
          [0.24, 0.3, 0.33],
          i === 0 || i === 5 ? 0xe49d35 : 0x1d4660,
        ),
      ),
      block('trim', [-0.755, 5.45, 0.7], [0.13, 1.63, 0.2], 0x2c485d),
      block('trim', [-0.755, 4.76, 0.7], [0.94, 0.19, 0.38], 0x1e3d46),
      block('trim', [-0.25, 6.54, 0.7], [0.23, 0.33, 0.46], 0x195472),
      block('trim', [0.31, 3.31, -0.78], [1.77, 1.22, 0.17], 0x1f4554),
      block('trim', [0.31, 3.31, -0.67], [1.59, 1.03, 0.11], 0x2a6672),
      ...Array.from({ length: 13 }, (_, i) =>
        block(
          'trim',
          [-0.34 + i * 0.11, 3.37 + 0.29 * Math.sin(i * 0.69), -0.59],
          [0.074, 0.074, 0.05],
          0xfcda86,
        ),
      ),
      ...Array.from({ length: 7 }, (_, i) =>
        block('trim', [-0.32 + i * 0.19, 2.93, -0.6], [0.08, 0.04, 0.05], 0x8ecacc),
      ),
      block('trim', [0.7, 2.06, 0.51], [1.45, 0.72, 0.95], 0x236276),
      block('trim', [0.7, 2.46, 0.51], [1.54, 0.09, 1.03], 0xefa948),
      ...Array.from({ length: 5 }, (_, i) =>
        block('trim', [0.2 + i * 0.22, 2.11, 1], [0.09, 0.23, 0.04], 0xa7e6df),
      ),
      block('box', [-1, 2.2, 0.4], [1.8, 1, 1], 0xe9c38a),
      block('box', [0.8, 5.16, 0.4], [1, 1, 1], 0x84aeb7),
      ...[-3, 3].map((x) => block('wall', [x, 4.5, 0.5], [0.2, 6, 3], 0xb7824b)),
    ],
  });
}
