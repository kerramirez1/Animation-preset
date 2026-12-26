import { Vector3 } from 'three';
import { smooth } from '../Camera-Presets/Camera-Kit.mjs';

export const characters = [
  { id: 'aya', at: [-1.04, 0, 0], portrait: 'jade' },
  { id: 'nico', at: [1.04, 0, 0], portrait: 'ember' },
];
export const actions = [
  { time: 0, actor: 'aya', action: 'holdOneHand', hand: 'R', target: 'river' },
  { time: 0, actor: 'nico', action: 'holdOneHand', hand: 'L', target: 'flame' },
];
export const beats = [3, 6, 9.2];
export const impact = new Vector3(0, 1.95, 0.43);

export function motion(t) {
  const i = t < 4.6 ? 0 : t < 7.6 ? 1 : 2;
  const d = t - beats[i];
  const wind = smooth((d + 1.03) / 0.7) * (1 - smooth((d + 0.34) / 0.34));
  const cut = smooth((d + 0.34) / 0.34) * (1 - smooth((d - 0.13) / 0.45));
  const recoil = smooth((d - 0.13) / 0.35) * (1 - smooth((d - 0.48) / 0.65));
  return { i, d, wind, cut, recoil };
}

export function spar({ time: t, items }) {
  const { i, d, wind, cut, recoil } = motion(t);
  const settle = smooth((t - 10.25) / 1.2);
  for (const side of [1, -1]) {
    const lead = side > 0;
    const actor = items.get(lead ? 'aya' : 'nico').actor;
    const blade = items.get(lead ? 'river' : 'flame').root;
    const arm = lead ? 'R' : 'L',
      off = lead ? 'L' : 'R';
    const focus = lead === !(i % 2);
    const lift = wind * (focus ? 0.43 : 0.15) + (focus ? 0.13 : 0.01) * cut - 0.29 * recoil + 0.08 * settle;
    const clock = t - Math.max(0, Math.min(0.13, d)) * (1 - smooth((d - 0.13) / 0.6));
    const breath = 0.02 * Math.sin(clock * 4 + side);
    const legs = actor.profile.legs;
    // Transfer weight to the forward foot, with the heel returning on recoil.
    // Undo root travel in the supporting ankle to keep it planted.
    const step = smooth((d + 0.5) / 0.41) * (1 - smooth((d - 0.35) / 0.57));
    const advance = step * (focus ? 0.186 : 0.084);
    const heel = 0.125 * Math.sin(Math.PI * step);
    const rest = lead ? smooth((t - 7) / 0.45) * (1 - smooth((t - 8.27) / 0.41)) : 0;
    actor.root.position.x = side * (-1.04 + advance * actor.profile.height);
    actor.pose({
      t: clock,
      lean: side * (0.15 * wind - (focus ? 0.19 : 0.09) * cut + 0.16 * recoil),
      bounce: breath - 0.14 * wind - (focus ? 0.19 : 0.125) * cut - 0.065 * recoil,
      tilt: side * (0.058 + 0.07 * wind - 0.095 * cut - 0.11 * recoil),
      nod: -0.16 - 0.47 * wind + 0.17 * recoil,
      gaze: side * 0.79,
      look: 0.07,
      expression: settle > 0 ? 'grin' : recoil > cut ? 'shock' : wind > cut ? 'angry' : 'furious',
      expressionFrom: 'determined',
      expressionMix: Math.max(settle, recoil, wind, cut),
      grip: 1,
      ['grip' + arm]: [
        side * (0.51 + 0.085 * cut - 0.26 * wind - 0.25 * rest),
        legs + 0.24 + lift + breath,
        0.43 / actor.profile.height,
      ],
      ['grip' + off]: [-side * (0.51 + 0.31 * cut), legs + 0.1 + 0.4 * wind + 0.14 * cut, 0.17],
      ['foot' + arm]: [side * (0.3 + 0.12 * step), heel, 0.17],
      ['foot' + off]: [-side * (0.29 + advance), 0, -0.11],
    });
    // Transform the actual constrained wrist into mount space. Keep the guard
    // and tip on the same rigid blade across cuts, pauses and reverse seeks.
    const hand = (lead ? actor.right : actor.left).hand.getWorldPosition(new Vector3());
    const aim = Math.atan2(hand.x - impact.x, impact.y - hand.y) + 0.024;
    const guard =
      side * (-0.14 - 0.13 * wind - 0.27 * recoil + 0.04 * Math.sin(clock * 3) - 2.81 * settle + 0.14 * rest);
    // Depth separates recovering blades until the next deliberate contact.
    blade.rotation.set(
      (focus ? 0.94 : 0.42) * wind + side * (0.62 * recoil + 0.43 * Math.sin(settle * Math.PI)) - 0.91 * rest,
      0,
      guard + (aim - guard) * cut,
    );
    blade.position.copy(blade.parent.worldToLocal(hand));
    blade.updateMatrixWorld(true);
  }
}
