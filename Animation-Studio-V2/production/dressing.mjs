import { storyRooms } from '../world/story-rooms.mjs';

const finishes = {
  clean: 'clean',
  messy: 'dirty',
  abandoned: 'abandoned',
  poor: 'worn',
  luxury: 'polished',
  damaged: 'damaged',
  flooded: 'wet',
};
export const dressingStyles = Object.freeze(Object.keys(finishes));

// All positions are relative to the set mount. Expand before ID and cue validation
// so a dressed item is an ordinary, targetable actor throughout the episode.
export function dressRoom(world, style = 'clean') {
  if (!storyRooms.includes(world) || !Object.hasOwn(finishes, style))
    throw RangeError('Unknown room or dressing style');
  const items = [];
  function put(type, x, z, y = 0, scale = 1) {
    const id = 'set' + type[0].toUpperCase() + type.slice(1);
    items.push({ id, type, at: [x, y, z], scale, state: finishes[style] });
  }
  function service(x, z, types) {
    put('table', x, z);
    types.forEach((type, i) => put(type, x + (i - (types.length - 1) / 2) * 0.64, z, 1));
  }
  switch (world) {
    case 'dirtyKitchen':
      put('kitchenSink', -3.76, -1.82);
      put('gasTank', -4.984, -1.39);
      put('stove', -2.016, -1.89);
      put('refrigerator', 4.222, -3.528);
      service(2.477, -1.47, ['riceCooker', 'kettle', 'cookingOil']);
      break;
    case 'wetMarket':
    case 'karinderya':
    case 'schoolCanteen':
    case 'bakery': {
      const goods = {
        wetMarket: ['rawFish', 'weighingScale', 'mango'],
        karinderya: ['sinigang', 'adobo', 'silog'],
        schoolCanteen: ['juice', 'spaghetti', 'hotdog'],
        bakery: ['cake', 'pandesal', 'cookies'],
      };
      service(-1.027, -1.59, goods[world]);
      put('basket', -2.56, -0.641);
      break;
    }
    case 'diningRoom':
      put('cookedMeal', -0.458, -2.455, 1.093);
      put('glass', 0.445, -2.44, 1.093);
      put('fan', 2.8, -1.65);
      break;
    case 'icu':
      put('ivStand', -2.678, -2.288);
      put('oxygenTank', 2.79, -2.642);
      service(3.854, -0.861, ['heartMonitor', 'medicineBottle', 'bandage']);
      break;
    case 'pharmacy':
    case 'laboratory':
      put('medicineBottle', -1.58, -1.739, 1.093);
      put('thermometer', 1.618, -1.736, 1.093);
      put('medicalKit', 3.62, -2.2);
      break;
    case 'waitingRoom':
    case 'library':
      service(2.01, -0.614, ['book', 'tissue', 'phone']);
      put('backpack', -2.93, -0.817);
      break;
    case 'laundryRoom':
      put('washingMachine', -2.693, -1.853);
      put('laundryBasket', -1.667, -1.135);
      service(2.23, -1.62, ['towel', 'soap', 'hanger']);
      break;
    case 'bedroom':
    case 'passengerCabin':
      put('slippers', -1.72, -1.147);
      put('suitcase', 2.573, -0.863);
      put('aircon', world === 'passengerCabin' ? -3.54 : -0.578, -5.091, 3.35);
      break;
    case 'cockpit':
    case 'shipBridge':
    case 'controlRoom':
    case 'submarineInterior':
      put('fireExtinguisher', 3.275, -1.626);
      put(world === 'cockpit' ? 'suitcase' : 'rescueKit', -3.64, -1.43);
      break;
    case 'cargoHold':
    case 'boilerRoom':
    case 'floodedBasement':
      put('waterPump', -1.68, -0.528);
      put('toolbox', 1.79, -0.776);
      put('generator', 3.463, -0.337);
      break;
    default:
      throw RangeError('Room has no dressing plan');
  }
  if (style === 'messy') {
    put('trashBin', -4.68, 0.639);
    put('broom', -4.138, 0.491);
    put('cannedGoods', -3.814, 0.938);
  }
  if (style === 'abandoned') put('crate', -3.576, 0.621);
  if (style === 'poor') put('barrel', -3.576, 0.621);
  if (style === 'damaged') put('plate', -2.072, 0.294);
  if (style === 'damaged') items.at(-1).phase = 'broken';
  if (style === 'luxury') put('plant', -3.576, 0.621, 0, 1.4);
  if (style === 'flooded') put('puddle', -1.11, 0.649, 0, 1.63);
  return items;
}
