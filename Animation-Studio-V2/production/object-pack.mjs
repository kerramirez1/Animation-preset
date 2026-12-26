import { createObject, imageSlot } from './object-kit.mjs';
import { art } from './object-art.mjs';
import { home } from './object-home.mjs';
import { work } from './object-work.mjs';
import { city } from './object-city.mjs';
import { story } from './object-story.mjs';
import { outdoors } from './object-outdoors.mjs';
const entries = [...art, ...home, ...work, ...city, ...story, ...outdoors];
export const objectPack = new Map(entries.map((recipe) => [recipe.id, recipe]));
if (objectPack.size !== entries.length) throw Error('Duplicate object pack ID');
export const objectPhases = Object.fromEntries(
  entries.filter((e) => e.phases).map((e) => [e.id, e.phases]),
);
export function packProp(lib, id) {
  const recipe = objectPack.get(id);
  if (!recipe) throw RangeError('Unknown object ' + id);
  return imageSlot(createObject(lib, recipe));
}
