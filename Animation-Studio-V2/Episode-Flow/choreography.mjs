import { Vector3 } from 'three';
import { smooth } from '../Camera-Presets/Camera-Kit.mjs';

// Keep the full stride clear of the foreground fence in the vertical opening.
export const characters = [{ id: 'nico', at: [-.3, 0, 0], costume: 'student' }];

export const actions = [
  { time: 0, action: 'holdOneHand', hand: 'R', target: 'bell', gaze: .35 },
  { time: .35, action: 'walk', move: [1.35, 0, 0], duration: 2.7 },
  // Let the eyes follow the bell before the shirt turns. Keep the grip on the same hand.
  { time: 3.25, action: 'idle', lookAt: 'bell', bodyTurn: .44, fade: .52 },
  { time: 6.75, gaze: 0, bodyTurn: 0, emotion: 'grin', fade: .45 },
];

// A custom gesture built on the current pose. The sampler rebuilds this pose
// for every time, including reverse scrubs and subframes during PNG export.
export function ringBell(time, items) {
  const lift = smooth((time - 3.4) / 1.15) * smooth((7.55 - time) / 1.25);
  if (!lift) return;
  const row = items.get('nico');
  const { actor, options, sample } = row;
  const bell = items.get('bell');
  const phase = (time - 4.55) * 3 * Math.PI;
  const shake = smooth((time - 4.3) / .42) * smooth((6.5 - time) / .75);
  const grip = actor.right.hand.position.clone();
  grip.x += lift * .15 + .085 * shake * Math.sin(phase);
  grip.y += lift * .49 + .04 * shake * Math.sin(2 * phase);
  grip.z -= lift * .08;
  actor.animate(sample.action.elapsed, sample.action.id, {
    ...options,
    gripR: grip.toArray(),
    wristR: -.28 * lift + .32 * shake * Math.sin(phase),
    tilt: (options.tilt ?? 0) - .09 * lift,
  });

  // Rotate about the grip and let the bell trail the wrist slightly.
  bell.root.rotation.z = -.16 * lift + .62 * shake * Math.sin(phase - .58);
  const parent = bell.root.parent;
  const to = parent.worldToLocal(actor.right.hand.getWorldPosition(new Vector3()));
  const from = parent.worldToLocal(bell.asset.anchors.get('grip').getWorldPosition(new Vector3()));
  bell.root.position.add(to.sub(from));
  bell.root.updateMatrixWorld(true);
}
