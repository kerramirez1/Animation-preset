import { applyPose, lensPose } from '../Camera-Presets/Camera-Kit.mjs';
export const shots = [
  {
    time: 0,
    camera: 'droneFollow',
    focus: 'boat',
    motion: { distance: 15, anticipation: 0.14, deadzone: [0.05, 0.03] },
  },
  {
    time: 2.2,
    camera: 'droneOrbit',
    focus: 'boat',
    cut: true,
    reason: 'Reveal the coast beyond the bow',
    motion: { distance: 15, yaw: -56, orbit: 18 },
  },
  {
    time: 4.4,
    camera: 'droneDescentReveal',
    focus: 'boat',
    cut: true,
    reason: 'Return to the forward mount',
  },
];
const opening = lensPose({ eye: [0, 7, 14], target: [0, 1, 0], fov: 42 });
export function film({ camera, aspect }) {
  applyPose(camera, opening, aspect);
}
