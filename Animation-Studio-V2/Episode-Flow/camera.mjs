import { applyPose, lensPose } from '../Camera-Presets/Camera-Kit.mjs';

// One connected take. Only a deliberate cut opens a new composition.
// Movement times are relative to the shot. Each landing holds until the next cue.
export const shots = [
  {
    time: 0,
    camera: 'actionTracking',
    focus: 'nico',
    motion: { axes: 'x', deadzone: [0.09, 0.06], response: 0.3, settle: 0.5 },
    reason: 'Follow the entrance without chasing each step',
  },
  {
    time: 3.6,
    camera: 'storyPush',
    focus: 'nico',
    motion: { start: 0.1, duration: 0.9, amount: 0.18 },
    reason: 'Land on the raised bell before the reaction',
  },
  { time: 5.7, camera: 'stableHold', focus: 'nico', reason: 'Read the smile' },
  {
    time: 7.3,
    camera: 'quickPullback',
    focus: 'nico',
    motion: { duration: 0.85, amount: -0.22 },
    reason: 'Return to the farm',
  },
];

// Measure this opening pose in the destination set. The planner carries it
// through connected cues and keeps action, caption and camera clocks separate.
const opening = lensPose({ eye: [0.1, 2.35, 11.5], target: [0.1, 1.62, 0], fov: 42 });
export function film({ camera, aspect }) {
  applyPose(camera, opening, aspect);
}
