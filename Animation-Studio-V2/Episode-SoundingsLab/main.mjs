import { environment } from './environment.mjs';
import { characters, actions } from './choreography.mjs';
import { shots, film } from './camera.mjs';
export { assets } from './custom-assets.mjs';

export const episode = {
  version: 1,
  cameraPolicy: 'story',
  stability: { version: 1, strict: true },
  polish: { version: 1, characters: 'hybrid', cutout: { version: 1 } },
  title: 'Soundings | Tidal calibration',
  duration: 7.5,
  fps: 24,
  seed: 42,
  ...environment,
  characters,
  sequence: [...shots, ...actions].sort((a, b) => a.time - b.time),
  blueprint: [
    { time: 4.45, until: 4.8, needs: [{ id: 'meter', anchor: 'screen', inFrame: true, heldBy: 'nico' }] },
    { time: 5.8, until: 6.1, needs: [{ id: 'meter', anchor: 'screen', inFrame: true, heldBy: 'vera' }] },
  ],
};
export function direct(frame) {
  film(frame);
}
