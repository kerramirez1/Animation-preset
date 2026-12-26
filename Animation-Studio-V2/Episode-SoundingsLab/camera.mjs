import { applyPose, lensPose } from '../Camera-Presets/Camera-Kit.mjs';
export const shots = [
  { time: 0, camera: 'stableHold', focus: 'gate', reason: 'Pressure partition and both operators' },
  { time: 1.85, camera: 'stableHold', focus: 'kit', cut: true, reason: 'Read the latch and seal' },
  {
    time: 3.25,
    camera: 'birdEyeReveal',
    focus: 'bench',
    motion: { anchor: 'surface' },
    cut: true,
    reason: 'Check tray clearance from above',
  },
  {
    time: 4.7,
    camera: 'stableHold',
    focus: 'nico',
    include: ['vera'],
    cut: true,
    reason: 'Keep both hands in view through the transfer',
  },
];
const wide = lensPose({ eye: [0, 3.7, 10.4], target: [0, 1.7, -1], fov: 42 });
const detail = lensPose({ eye: [-0.63, 3.24, 3.67], target: [-0.86, 1.26, 0.93], fov: 44 });
const pair = lensPose({ eye: [0, 2.3, 10], target: [0, 1.35, 0.3], fov: 43 });
export function film({ camera, aspect, time }) {
  applyPose(camera, time < 1.85 ? wide : time < 3.25 ? detail : pair, aspect);
}
