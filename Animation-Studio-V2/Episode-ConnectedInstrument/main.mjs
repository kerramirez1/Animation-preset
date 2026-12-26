import { environment, stage } from './environment.mjs';
import { characters, actions, perform } from './choreography.mjs';
import { shots, holdStart } from './camera.mjs';
export { assets } from './custom-assets.mjs';
// Isolated lens study. The strict planner owns the camera on every seek.
export const episode = {
  version: 1,
  seed: 42,
  cameraPolicy: 'story',
  stability: { version: 1, strict: true },
  polish: { version: 1, characters: 'hybrid', cutout: { version: 1 } },
  title: 'Camera study | Instrument',
  duration: 9,
  fps: 24,
  ...environment,
  characters,
  sequence: [...shots, ...actions].sort((a, b) => a.time - b.time),
  blueprint: [
    { time: 6.15, until: 6.35, needs: [{ id: 'meter', anchor: 'screen', inFrame: true, heldBy: 'nico' }] },
    { time: 7.45, until: 7.7, needs: [{ id: 'meter', anchor: 'screen', inFrame: true, heldBy: 'vera' }] },
  ],
};
export function direct(frame) {
  stage(frame);
  perform(frame);
  holdStart(frame);
}
