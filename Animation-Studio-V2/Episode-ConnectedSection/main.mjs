import { environment, stage } from './environment.mjs';
import { characters, actions, perform } from './choreography.mjs';
import { shots } from './camera.mjs';

// Isolated lens study. The strict planner owns the camera on every seek.
export const episode = {
  version: 1,
  seed: 42,
  cameraPolicy: 'story',
  stability: { version: 1, strict: true },
  polish: { version: 1, characters: 'hybrid', cutout: { version: 1 } },
  title: 'Camera study | Section',
  duration: 4,
  fps: 24,
  ...environment,
  characters,
  sequence: [...shots, ...actions].sort((a, b) => a.time - b.time),
  blueprint: [],
};
export function direct(frame) {
  stage(frame);
  perform(frame);
}
