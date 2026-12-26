import { shots } from './camera.mjs';
import { actions } from './choreography.mjs';
export const timeline = {
  duration: 10.5,
  fps: 30,
  sequence: [...shots, ...actions].sort((a, b) => a.time - b.time),
};
