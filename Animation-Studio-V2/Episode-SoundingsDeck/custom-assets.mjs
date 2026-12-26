import { ink, cream, teal, gold, steel } from '../production/object-kit.mjs';
const station = {
  id: 'tideStation',
  placement: 'floor',
  anchors: ['attachment', 'sensor'],
  draw({ anchor, cyl, box, ball }) {
    cyl(ink, 0, 0.031, 0, 0.52, 0.062);
    for (const x of [-0.13, 0.13]) for (const z of [-0.13, 0.13]) cyl(steel, x, 0.074, z, 0.048, 0.034);
    cyl(teal, 0, 0.185, 0, 0.33, 0.25);
    cyl(gold, 0, 0.33, 0, 0.37, 0.04);
    cyl(cream, 0, 0.53, 0, 0.135, 0.36);
    ball(0xea6132, 0, 0.75, 0, 0.33, 0.22, 0.33);
    box(ink, 0, 0.58, 0.075, 0.086, 0.12, 0.03);
    anchor('attachment', 0, 0, 0);
    anchor('sensor', 0, 0.75, 0);
  },
};
const shore = {
  id: 'tidalSpit',
  placement: 'floor',
  draw({ ball, cone, cyl, anchor }) {
    ball(0xd4ad73, 0, -0.19, 0, 15, 1.98, 5.8, 'rock');
    ball(0x79ae60, 0, 0.16, 0, 12, 1.48, 4.65, 'rock');
    for (const x of [-5, -4.1, -2.55, 0.62, 2, 2.8, 4.6]) {
      const y = 0.16 + 0.74 * Math.sqrt(1 - (x / 6) ** 2);
      const h = 1.13 + 0.34 * Math.sin(2 * x);
      cyl(0x855235, x, y + 0.38, 0, 0.14, 0.82, 'wood');
      cone(teal, x, y + 0.73, 0, 0.94, h);
      cone(0x4b965e, x, y + 1.1, 0, 0.72, h * 0.86);
    }
    for (let i = -6; i <= 6; i++)
      ball(i % 2 ? steel : 0x60737e, i, 0.13, 2.3 * Math.sqrt(1 - (i / 7.5) ** 2), 1, 0.67, 0.85, 'rock');
    anchor('ridge', 0, 0.9, 0);
  },
};
export const assets = { props: [station, shore] };
