import { actionMap } from './action-map.mjs';
import { environment } from './environment.mjs';
import { characters, actions, ringBell } from './choreography.mjs';
import { shots, film } from './camera.mjs';

export const episode = {
  version: 1,
  actionMap,
  cameraPolicy: 'story',
  stability: { version: 1, strict: true },
  polish: { version: 1, wind: .22, characters: 'hybrid', cutout: { version: 1 } },
  title: 'Nico · Ang munting kampana',
  duration: 9,
  fps: 30,
  ...environment,
  characters,
  sequence: [...shots, ...actions].sort((a, b) => a.time - b.time),
  reactions: [{ actor: 'nico', time: 4.72, emotion: 'surprised', delay: .12, hold: .68 }],
  // Replace this evidence with what the approved voice-over actually promises.
  blueprint: [{
    time: 5.05, until: 5.45,
    needs: [{ id: 'nico', emotion: 'surprised' }, { id: 'bell', anchor: 'grip', heldBy: 'nico' }],
  }],
};

export function direct(frame) {
  ringBell(frame.time, frame.items);
  film(frame);
}
