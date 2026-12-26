import { createRig, presets, applyPose } from '../Camera-Presets/Camera-Kit.mjs';
import { motion } from './choreography.mjs';

const [left, front, right] = structuredClone(presets.twoCharacterTracking.keys);
const [arc] = structuredClone(presets.wideCinematicOrbit.keys);
const [react] = structuredClone(presets.reactionPullback.keys);
const pair = { camera: 'twoCharacterTracking', focus: 'aya', target: 'nico', framing: 'action' };
export const shots = [
  { time: 0, camera: 'reactionPullback', focus: 'aya', framing: 'close', reason: 'Aya prepares her guard.' },
  { time: 1.3, ...pair, cut: true, reason: 'Reveal the two opponents before the first clash.' },
  { time: 4.5, camera: 'wideCinematicOrbit', focus: 'aya', include: ['nico'], framing: 'action' },
  {
    time: 7.3,
    camera: 'reactionPullback',
    focus: 'nico',
    framing: 'close',
    cut: true,
    reason: 'Read the counterattack.',
  },
  { time: 8.5, ...pair, cut: true, reason: 'See both blades converge for the final strike.' },
  { time: 10.4, camera: 'environmentalPullback', focus: 'aya', include: ['nico'] },
];
const face = (x, yaw, start) =>
  createRig(
    [0, 1.3].map((u, i) => ({
      ...react,
      t: start + u,
      distance: 6.6 - 0.95 * i,
      pitch: 4,
      yaw: yaw * (1 - i * 0.75),
      fov: 41,
      target: [x, 1.21, 0.07],
      aperture: 1.3,
    })),
  );
const opening = face(-1.04, 9, 0),
  reply = face(1.04, -10, 7.3);
const middle = createRig([
  { ...left, t: 1.3, distance: 10.6, pitch: 3, target: [0, 1.12, 0] },
  { ...front, t: 3, distance: 9.4, pitch: 5, target: [0, 1.14, 0] },
  { ...right, t: 4.5, distance: 10.3, pitch: 14, target: [0, 1.19, 0] },
  { ...arc, t: 5.55, distance: 10.2, pitch: 34, yaw: 1, target: [0, 1.12, 0] },
  { ...arc, t: 6.35, distance: 10.2, pitch: 21, yaw: -9, target: [0, 1.15, 0] },
  { ...left, t: 7.3, distance: 9.8, pitch: 5, target: [0, 1.12, 0] },
]);
const ending = createRig([
  { ...right, t: 8.5, pitch: 2, distance: 10.3, target: [0, 1.15, 0] },
  { ...front, t: 9.3, pitch: 3, distance: 9.4, target: [0, 1.18, 0] },
  { ...left, t: 10.4, pitch: 7, distance: 10.6, target: [0, 1.15, 0] },
  {
    ...presets.environmentalPullback.keys.at(-1),
    t: 12,
    yaw: -15,
    pitch: 10,
    distance: 12.3,
    target: [0, 1.31, 0],
  },
]);
export function film({ camera, time, aspect }) {
  const rig = time < 1.3 ? opening : time < 7.3 ? middle : time < 8.5 ? reply : ending;
  applyPose(camera, rig.sample(time, aspect), aspect);
  const { d } = motion(time);
  // Reserve the swept blade volume before the attack. A last-frame camera
  // correction here would make the framing jerk on impact.
  if (rig === middle || rig === ending) camera.translateZ(4.28);
  if (d > 0 && d < 0.43) camera.translateY(0.024 * Math.sin(33 * d) * (1 - d / 0.43) ** 2);
}
