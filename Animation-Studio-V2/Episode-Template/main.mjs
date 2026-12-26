import { environment } from './environment.mjs';
import { characters } from './choreography.mjs';
import { timeline } from './timeline.mjs';
export { direct } from './camera.mjs';
export const episode = {
  version: 1,
  title: 'Morning at the market',
  ...environment,
  characters,
  ...timeline,
};
