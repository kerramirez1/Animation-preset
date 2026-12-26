import { environment } from './environment.mjs';
import { characters, actions } from './choreography.mjs';
import { shots, film } from './camera.mjs';
export { assets } from './custom-assets.mjs';

export const episode = {
  version: 1,
  cameraPolicy: 'story',
  stability: { version: 1, strict: true },
  polish: { version: 1, characters: 'hybrid', cutout: { version: 1 } },
  title: 'Soundings | Sampling run',
  duration: 6.6,
  fps: 24,
  seed: 42,
  ...environment,
  characters,
  sequence: [...shots, ...actions].sort((a, b) => a.time - b.time),
};
export function direct(frame) {
  film(frame);
}
