import { tools, cream, ink, steel, gold, teal, ruby, ivory, sides } from '../production/object-kit.mjs';

const sea = 0x185369,
  foam = 0x85d3c5,
  orange = 0xe46d39;
function dial({ cyl, box }, x, y, z, s) {
  cyl(ink, x, y, z, s, 0.14, 'plain', true);
  cyl(ivory, x, y, z + 0.075, s * 0.82, 0.022, 'plain', true);
  for (let i = -3; i <= 3; i++)
    box(
      i === 3 ? ruby : sea,
      x + s * 0.32 * Math.sin(i * 0.63),
      y + s * 0.32 * Math.cos(i * 0.63),
      z + 0.09,
      0.024,
      s * 0.1,
      0.02,
      'plain',
      0,
      -i * 0.63,
    );
  box(ruby, x + s * 0.08, y + s * 0.09, z + 0.107, 0.035, s * 0.37, 0.018, 'plain', 0, -0.72);
  cyl(ink, x, y, z + 0.115, s * 0.115, 0.03, 'plain', true);
}
const room = {
  id: 'tidalLab',
  size: [14, 6, 26],
  entry: [0, 0, 9],
  draw({ b, box, anchor }) {
    const kit = tools(b),
      { cyl, rod, ball } = kit;
    // The rear service corridor remains usable. The clear opening measures 2.2 x 3.42.
    anchor('threshold', 0, 0, -4);
    for (const s of sides) {
      box(0x9ac8c5, s * 4.1, 3, -4, 5.8, 6, 0.24);
      box(sea, s * 1.15, 1.71, -4, 0.1, 3.42, 0.34);
      box(sea, s * 4.1, 0.59, -3.85, 5.8, 1.18, 0.06);
      box(gold, s * 4.1, 1.18, -3.835, 5.8, 0.045, 0.08);
      box(sea, s * 6.95, 0.32, 0, 0.1, 0.64, 26);
      for (let z = -12; z < 13; z += 4) {
        box(steel, s * 6.83, 3, z, 0.24, 6, 0.28, 'wornSteel');
        box(sea, s * 6.67, 4.96, z, 0.14, 0.52, 0.38);
      }
      for (let i = 0; i < 3; i++) {
        const x = s * (1.74 + i * 1.95);
        box(steel, x, 3.58, -3.847, 0.1, 4.84, 0.066);
        for (const y of [1.35, 3.7, 5.35]) cyl(ink, x, y, -3.797, 0.053, 0.04, 'plain', true);
      }
      for (let z = -11; z <= 11; z += 4) {
        box(ink, s * 2, 5.93, z, 2.6, 0.14, 0.47);
        box(ivory, s * 2, 5.85, z, 2.45, 0.045, 0.38, 'lamp');
      }
      for (let z = -12; z <= 12; z += 2) box(cream, s * 2.55, 0.003, z, 0.05, 0.006, 1.63);
    }
    box(0x9ac8c5, 0, 4.71, -4, 2.4, 2.58, 0.24);
    box(sea, 0, 3.5, -4, 2.4, 0.16, 0.34);
    for (let i = -6; i <= 6; i++) box(0x709599, i, 0.001, 0, 0.014, 0.002, 26);
    for (let i = -12; i <= 12; i++) box(0x709599, 0, 0.001, i, 14, 0.002, 0.014);
    // A connected supply line, bend, flanges and front-facing pressure gauge.
    const route = [
      [-5.9, 0, -3.53],
      [-5.9, 4.62, -3.53],
      [3.85, 4.62, -3.53],
      [3.85, 2.3, -3.53],
    ];
    route.slice(1).forEach((p, i) => {
      rod(orange, route[i], p, 0.16, 'wornSteel');
      ball(orange, ...p, 0.23);
    });
    for (const x of [-5.9, 3.85]) {
      for (const y of [2.86, 4.25]) {
        cyl(sea, x, y, -3.53, 0.26, 0.08);
        box(ink, x, y, -3.69, 0.14, 0.08, 0.38);
      }
    }
    box(sea, 3.85, 1.18, -3.32, 2.1, 2.36, 1.04);
    box(foam, 3.85, 1.75, -2.77, 1.94, 1.02, 0.065);
    dial(kit, 3.53, 1.74, -2.685, 0.82);
    for (let j = 0; j < 3; j++)
      cyl([gold, teal, ruby][j], 4.42, 1.46 + 0.27 * j, -2.69, 0.18, 0.12, 'plain', true);
    // Circular viewing ports with deep liners and a painted tide mark.
    for (const x of [-3, 2.25]) {
      for (const [c, w, z] of [
        [sea, 1.57, -3.84],
        [steel, 1.4, -3.78],
        [0x317c93, 1.23, -3.73],
      ])
        cyl(c, x, 2.54, z, w, 0.08, 'plain', true);
      for (let i = 0; i < 8; i++)
        cyl(
          ivory,
          x + 0.66 * Math.sin((i * Math.PI) / 4),
          2.54 + 0.66 * Math.cos((i * Math.PI) / 4),
          -3.718,
          0.048,
          0.065,
          'plain',
          true,
        );
      box(foam, x, 2.55, -3.68, 1.18, 0.06, 0.033);
    }
  },
};
const gate = {
  id: 'pressureGate',
  placement: 'floor',
  anchors: ['wheel'],
  draw({ joint, anchor }) {
    const panel = joint(
      'panel',
      0,
      0,
      0,
      ({ box, cyl, ring }) => {
        box(sea, 1.05, 1.67, 0, 2.1, 3.34, 0.14);
        for (const s of sides) {
          box(teal, 1.05, 1.67, s * 0.078, 1.86, 3.1, 0.036);
          for (const x of [0.21, 1.89])
            for (const y of [0.24, 3.1]) cyl(steel, x, y, s * 0.1, 0.082, 0.04, 'plain', true);
          cyl(ink, 1.05, 2.42, s * 0.11, 0.84, 0.06, 'plain', true);
          cyl(foam, 1.05, 2.42, s * 0.147, 0.66, 0.027, 'plain', true);
          cyl(steel, 1.05, 1.3, s * 0.16, 0.2, 0.16, 'plain', true);
          ring(gold, 1.05, 1.3, s * 0.24, 0.79, 0.79, 0.38);
          for (let j = 0; j < 3; j++)
            box(gold, 1.05, 1.3, s * 0.24, 0.058, 0.77, 0.048, 'plain', 0, (j * Math.PI) / 3);
        }
        for (const y of [0.5, 2.84]) cyl(steel, 0, y, 0, 0.095, 0.36);
      },
      (g, t, u) => (g.rotation.y = -u * 1.51),
    );
    anchor('wheel', 1.05, 1.3, 0.25, panel);
  },
};
const bench = {
  id: 'wetBench',
  placement: 'floor',
  anchors: ['surface'],
  draw({ box, cyl, anchor }) {
    box(sea, 0, 0.84, 0, 3, 0.1, 0.78);
    box(cream, 0, 0.905, 0, 3, 0.03, 0.78);
    for (const x of [-1.34, 1.34])
      for (const z of [-0.28, 0.28]) {
        cyl(ink, x, 0.414, z, 0.108, 0.78);
        cyl(steel, x, 0.03, z, 0.156, 0.06);
      }
    box(teal, 0, 0.24, 0, 2.66, 0.068, 0.56);
    for (const x of [-1.41, 1.41]) box(gold, x, 0.84, 0.39, 0.12, 0.072, 0.014);
    anchor('surface', 0, 0.92, 0);
  },
};
const caseKit = {
  id: 'tideCase',
  placement: 'surface',
  anchors: ['handle', 'seal'],
  draw({ box, cyl, joint, anchor }) {
    box(sea, 0, 0.042, 0, 1.02, 0.084, 0.56);
    for (const s of sides) {
      box(teal, 0, 0.16, s * 0.25, 0.91, 0.16, 0.06);
      box(sea, s * 0.48, 0.16, 0, 0.06, 0.16, 0.56);
      box(gold, s * 0.17, 0.126, 0.309, 0.045, 0.05, 0.084);
      box(orange, s * 0.29, 0.116, 0, 0.23, 0.07, 0.38);
      for (const z of [-0.24, 0.24]) cyl(steel, 0.47 * s, 0.128, z, 0.098, 0.246);
    }
    for (const x of [-0.33, 0.33]) box(steel, x, 0.237, -0.287, 0.18, 0.086, 0.046, 'wornSteel');
    box(ink, 0, 0.126, 0.36, 0.38, 0.06, 0.05);
    anchor('handle', 0, 0.126, 0.36);
    const lid = joint(
      'lid',
      0,
      0.25,
      -0.28,
      ({ box }) => {
        box(sea, 0, 0.04, 0.28, 1.02, 0.08, 0.56);
        box(teal, 0, 0.088, 0.28, 0.86, 0.025, 0.46);
        box(foam, 0, -0.007, 0.28, 0.84, 0.018, 0.43);
        for (const s of sides) box(gold, s * 0.34, 0.103, 0.28, 0.076, 0.02, 0.46);
        // Two broad wave marks read from above as well as inside the open lid.
        for (const side of [-1, 1]) {
          for (const z of [0.216, 0.344]) {
            const y = side > 0 ? 0.11 : -0.023;
            for (const s of sides)
              box(side > 0 ? ivory : sea, s * 0.102, y, z, 0.218, 0.018, 0.045, 'plain', s * 0.29);
          }
        }
      },
      (g, t, u) => (g.rotation.x = -1.45 * Math.max(0, (u - 0.19) / 0.81)),
    );
    anchor('seal', 0, 0.11, 0.28, lid);
    joint(
      'latch',
      0,
      0.18,
      0.292,
      ({ box }) => box(gold, 0, 0.06, 0, 0.116, 0.12, 0.027),
      (g, t, u) => (g.rotation.x = 1.68 * Math.min(1, u / 0.19)),
    );
  },
};
const probe = {
  id: 'salinityProbe',
  placement: 'hand',
  anchors: ['tip', 'grip'],
  draw({ box, cyl, anchor }) {
    cyl(ink, 0, 0.16, 0, 0.105, 0.32);
    cyl(orange, 0, 0.19, 0, 0.119, 0.16);
    cyl(cream, 0, 0.339, 0, 0.147, 0.112);
    cyl(teal, 0, 0.409, 0, 0.14, 0.028);
    box(sea, 0, 0.344, 0.071, 0.08, 0.065, 0.02);
    box(foam, 0, 0.35, 0.083, 0.046, 0.023, 0.006);
    anchor('screen', 0, 0.35, 0.086);
    anchor('grip', 0, 0.18, 0);
    anchor('tip', 0, 0, 0);
  },
};
export const assets = { worlds: [room], props: [gate, bench, caseKit, probe] };
