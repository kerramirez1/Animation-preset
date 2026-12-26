import { storyRooms } from './story-rooms.mjs';
import { districts, districtOf, indoor, undergroundSets } from './districts.mjs';
import { land, smooth } from './land.mjs';

// Additional sets opt in to a cleared foreground. The catalog and the original
// terrain functions are left untouched when a regular world is requested.
export const collections = {
  'Crown & keep': ['castle', 'throneRoom', 'dungeon', 'fortress', 'royalCourtyard'],
  'Iron & steam': ['railway', 'trainStation', 'trainInterior', 'suspensionBridge'],
  'Work & trade': ['office', 'workplace', 'warehouse', 'workshop'],
  'On the water': ['sailingShip', 'shipDeck', 'captainsCabin', 'shipKitchen'],
  'Below deck': ['sinkingShipInterior', 'shipEngineRoom'],
  'House & garden': [
    'victorianHouse',
    'attic',
    'basement',
    'snowyNeighborhood',
    'cemetery',
    'burialGround',
    'excavationSite',
  ],
  'On the road': ['highwayOak', 'carInterior', 'truckCabin', 'policeInterior'],
  ...districts,
  'Story rooms': storyRooms,
  'Courtyards': ['lanternCourt'],
};
export const locations = Object.freeze(Object.values(collections).flat());
const rooms = [
  ...indoor,
  ...storyRooms,
  'throneRoom',
  'dungeon',
  'office',
  'workplace',
  'warehouse',
  'workshop',
  'attic',
  'basement',
  'trainInterior',
  'shipKitchen',
  'captainsCabin',
  ...collections['Below deck'],
];
const cars = ['carInterior', 'policeInterior', 'truckCabin'];
export const supportsExtras = (id) =>
  !['station', 'railway', 'suspensionBridge', 'burialGround', 'excavationSite', ...cars].includes(id);
export function modelFor(id, seed) {
  if (!locations.includes(id)) return land(id, seed);
  const belowDeck = collections['Below deck'].includes(id),
    sea = belowDeck || id === 'sinkingShip' || collections['On the water'].includes(id),
    rail = collections['Iron & steam'].includes(id);
  const cutaway = ['burialGround', 'excavationSite'].includes(id);
  const base = land(
    sea ? 'openSea' : rail ? 'canyon' : id === 'snowyNeighborhood' ? 'snowyForest' : 'countryside',
    seed,
  );
  const vehicle = cars.includes(id),
    room = rooms.includes(id);
  const height =
    id === 'cliffside'
      ? (x) => -0.07 - 11 * smooth(1.6, 7, x)
      : sea
        ? base.height
        : cutaway
          ? () => -7.4
          : rail && id !== 'trainStation' && id !== 'trainInterior'
            ? (x, z) => -12 + smooth(12, 21, Math.abs(z)) * 11.91 + smooth(16, 32, Math.abs(x)) * 15
            : () => -0.07;
  return {
    ...base,
    preset: id,
    location: id,
    districtName: districtOf(id),
    underground: undergroundSets.includes(id),
    sea,
    belowDeck,
    rail,
    room,
    cutaway,
    vehicle,
    road: false,
    grid: false,
    checkpoint: false,
    harvest: false,
    height,
    street: height,
    lane: () => Infinity,
    bridge: () => false,
    routeSeconds: 16,
  };
}

// Share the deck datum with the tour so it stays above the water as the hull settles.
export function deckHeight(w, u) {
  return w.location === 'sinkingShipInterior' ? 0.44 - 1.57 * smooth(0.06, 1, u) : 0.7;
}

export function locationView(w, u) {
  const s = Math.sin(Math.PI * u),
    a = u * 2 - 1;
  const pose = (eye, target, fov = 51) => ({ eye, target, fov });
  if (w.vehicle) return pose([0.14 * a - 0.23, 1.43, 1.09], [-0.24, 1.02, -5], 72);
  if (w.cutaway) {
    const drop = smooth(0.15, 0.6, u),
      pull = smooth(0.62, 1, u);
    return pose(
      [2.8 * (1 - drop), 2.15 - drop * 3.98, 7.35 - 2 * pull],
      [-0.2, -0.65 - drop * 2.29, -0.24],
      54,
    );
  }
  if (w.location === 'trainStation')
    return pose([1.22 + a, 1.95 + 0.7 * s, 8 - 4 * u], [-1.72, 2.12, -3.54], 55);
  if (w.location === 'dungeon')
    return pose([1.02 * a, 1.61 + 0.4 * s, 3.86 - 1.65 * u], [-1.37, 1.5, -2.4], 53);
  if (w.location === 'workplace')
    return pose([1.02 * a, 1.84 + 0.74 * s, 4.17 - 0.9 * u], [0.84, 1.3, -2.4], 58);
  if (w.location === 'deepSwamp') return pose([0.38 * a, 1.52 + 0.36 * s, 4 - 5 * u], [0, 1.21, -7], 59);
  if (['palengke', 'sariSariStore'].includes(w.location))
    return pose([a * 2.11, 1.73 + 0.67 * s, 5.6 - 5 * u], [0, 1.66, -4.58], 54);
  if (['jeepneyTerminal', 'busTerminal', 'fireStation'].includes(w.location))
    return pose([3 + 2 * a, 1.64 + 0.81 * s, 6.74 - 2 * u], [-0.34, 1.29, -4.1], 54);
  if (w.location === 'landslide') return pose([0.33 * a, 4.72 + s, 12 - 3 * u], [0, 1.49, -5], 61);
  if (w.belowDeck) {
    const y = deckHeight(w, u);
    return pose([0.86 * a, y + 1.73 + 0.25 * s, 4.46 - 1.62 * u],
      [0.42 * a, y + 1.54, -2.57], 63);
  }
  if (w.room) {
    const y = w.sea ? 2.41 : 0;
    return pose([1.75 * a, y + 2.02 + 0.41 * s, 4.04 - 0.91 * s], [0, y + 1.58, -1.46], 59);
  }
  if (w.location === 'sinkingShip')
    return pose([14 * Math.cos(u * 1.54), 5.5 + 2 * s, 17 + 3 * s], [0, 3.91 - u * u * 3.6, 0], 48);
  if (['tornado', 'constructionSite', 'powerPlant', 'airport'].includes(w.location))
    return pose([4 * a, 4 + 3 * s, 13 - 5 * u], [0, 4, -5], 55);
  if (w.location === 'sailingShip')
    return pose([14 * Math.cos(u * 1.54), 5.5 + 2 * s, 17 + 3 * s], [0, 3.91, 0], 48);
  if (w.sea) return pose([1.85 * a, 3.32 + 0.65 * s, 4.55 - 1.21 * s], [0, 2.93, -2.27], 61);
  if (w.rail && w.location !== 'trainStation')
    return pose([10.5 + 5.5 * s, -3.55 + 9.77 * u, 12 - 4 * u], [0, 0, -3], 56);
  if (w.location === 'highwayOak')
    return pose([2.6 * a, 1.25 + 1.84 * s, 9.68 - 4.7 * u], [1.1, 2.36, -2.7], 53);
  const grand = ['castle', 'fortress', 'royalCourtyard'].includes(w.location);
  return pose(
    [a * (grand ? 5 : 3), 2.26 + (grand ? 3.85 : 1.38) * s, (grand ? 13 : 9) - 4 * u],
    [0, grand ? 3.86 : 2.25, -4],
    54,
  );
}
