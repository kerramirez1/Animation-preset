import { MathUtils } from 'three';

// Public coordinates use Y up and forward along -Z. A tile is centered on
// (i * SIZE, j * SIZE). All noise is sampled in world space, never tile space.
export const SIZE = 32;
export const houses = Object.freeze(['simpleHouse', 'bahayKubo', 'mountainCabin', 'studioApartment']);
export const checkpoints = Object.freeze(['harvestCheckpoint', 'gravelCheckpoint', 'gravelRun']);
export const TRACK_GAP = 11.7;
export const categories = {
  Nature: ['forest', 'jungle', 'mountains', 'hills', 'waterfalls', 'rivers'],
  Desert: ['sandDunes', 'oasis', 'canyon', 'rockyDesert'],
  Ocean: ['openSea', 'underwater', 'coralReef', 'beach', 'island'],
  Urban: ['city', 'downtown', 'residentialArea', 'slums'],
  Rural: [...checkpoints, 'village', 'farmland', 'riceFields', 'countryside'],
  Snow: ['snowyForest', 'frozenLake', 'glacier'],
  Tropical: ['philippineProvince', 'coconutPlantation', 'coastalVillage'],
  Historical: ['medievalTown', 'ancientCivilization', 'oldVillage'],
  Fantasy: ['floatingIslands', 'magicalForest', 'enchantedKingdom'],
  'Science fiction': ['futuristicCity', 'alienPlanet', 'space'],
  Underground: ['cave', 'mine', 'tunnel', 'sewer'],
  Disaster: ['floodedTown', 'ruinedCity', 'volcanicLandscape'],
  Interior: [...houses, 'connectedRooms', 'hallways', 'floors', 'staircases'],
};
export const names = Object.freeze(Object.values(categories).flat());
export const catalog = Object.freeze(['journey', ...names]);
export function title(id) {
  if (id === 'journey') return 'House to sea';
  return id
    .replace(/[A-Z]/g, (c) => ' ' + (houses.includes(id) ? c : c.toLowerCase()))
    .replace(/^./, (s) => s.toUpperCase());
}
export const groupOf = (id) => Object.keys(categories).find((k) => categories[k].includes(id));
export const clamp = (x) => MathUtils.clamp(x, 0, 1);
export const smooth = (a, b, x) => {
  const v = clamp((x - a) / (b - a));
  return v * v * (3 - 2 * v);
};
const { sin, abs, max, min, floor, hypot } = Math;
export function hash(x, z, seed) {
  let n = (Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed, 1597334677)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function random(x, z, seed) {
  let i = 0;
  return () => hash(x, z, seed + ++i);
}
function noise(x, z, seed) {
  const i = floor(x),
    j = floor(z),
    a = smooth(0, 1, x - i),
    b = smooth(0, 1, z - j);
  return MathUtils.lerp(
    MathUtils.lerp(hash(i, j, seed), hash(i + 1, j, seed), a),
    MathUtils.lerp(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), a),
    b,
  );
}
// The hauler cruises, then decelerates at a constant rate over the
// last quarter of the shot. The camera and chassis share this distance.
export function haulPose(progress) {
  const u = clamp(progress),
    braking = max(0, u - 0.75);
  const distance = 68 * (u - 2 * braking * braking);
  return { z: 65 - distance, distance, speed: 1 - 4 * braking };
}
export const wrap = (v, n) => v - n * floor(v / n + 0.5);
export function land(preset = 'journey', seed = 42) {
  if (!catalog.includes(preset)) throw RangeError('Unknown world preset');
  if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647)
    throw RangeError('Seed must be an integer from 0 to 2147483647');
  const p = preset,
    group = groupOf(p),
    journey = p === 'journey',
    checkpoint = checkpoints.includes(p),
    highway = checkpoint && p !== 'harvestCheckpoint' ? -TRACK_GAP : 0,
    house = houses.includes(p),
    interior = group === 'Interior';
  const marine = group === 'Ocean',
    sub = ['underwater', 'coralReef'].includes(p);
  const urban = group === 'Urban' || ['futuristicCity', 'ruinedCity', 'floodedTown'].includes(p);
  const underground = group === 'Underground',
    snow = group === 'Snow',
    desert = group === 'Desert';
  const space = p === 'space',
    lava = p === 'volcanicLandscape',
    tropical = group === 'Tropical' || marine || p === 'oasis';
  const coast = ['coastalVillage', 'beach'].includes(p);
  const river = ['rivers', 'waterfalls'].includes(p);
  const road =
    !marine &&
    !space &&
    ![
      'glacier',
      'frozenLake',
      'floatingIslands',
      'alienPlanet',
      'sandDunes',
      'oasis',
      'volcanicLandscape',
    ].includes(p);
  const paved =
    p === 'harvestCheckpoint' || urban || (interior && !['bahayKubo', 'mountainCabin'].includes(p));
  const halfWidth = checkpoint ? 3.6 : paved ? 2.55 : journey ? 2 : underground ? 1.6 : 1.55;
  const grid =
    (paved && !checkpoint) ||
    house ||
    ['village', 'medievalTown', 'philippineProvince', 'oldVillage', 'enchantedKingdom'].includes(p);
  const meander = (s) => sin(s * 0.064 + seed * 0.17) * 3.8 + sin(s * 0.093 + seed * 0.012) * 1.75;
  function center(z) {
    if (checkpoint || grid || underground || p === 'waterfalls') return 0;
    if (journey) return smooth(9, 26, -z) * meander(z) * (1 - smooth(110, 132, -z));
    return meander(z) - meander(0);
  }
  function lane(x, z) {
    if (!road || (journey && (-z > 125 || z > 0))) return Infinity;
    if (checkpoint) return min(abs(x - highway), abs(x - highway - TRACK_GAP));
    const d = abs(wrap(x - center(z), 64));
    return grid ? min(d, abs(wrap(z + 16, 32))) : d;
  }
  function bed(z) {
    if (!journey) return p === 'floodedTown' ? -0.23 : 1.2;
    return 1.2 + 6.1 * smooth(48, 81, -z) * (1 - smooth(83, 119, -z)) - 3.8 * smooth(116, 144, -z);
  }
  const channel = (x, z) =>
    journey
      ? abs(z + 38)
      : abs(wrap(z + 11 + sin(x * 0.14) * 2 * smooth(2, 7, abs(wrap(x - center(z), 64))), 52));
  function height(x, z) {
    if (checkpoint) return bed(z);
    const a = noise(x * 0.039, z * 0.039, seed),
      b = noise(x * 0.117, z * 0.117, seed + 43);
    const f = a * 0.78 + b * 0.22;
    const side = abs(x - center(z)),
      d = -z;
    let h = 1.2 + 2.5 * (f - 0.4);
    if (journey) {
      const ridge = smooth(40, 66, d) * (1 - smooth(88, 119, d));
      h = bed(z) + smooth(3, 13, side) * (1.8 * (f - 0.3) + ridge * (5 + 20 * f) * smooth(5, 24, side));
      h -= smooth(116, 142, d) * (0.9 + f);
      // Rocky outcrop below the coastal light, outside the camera corridor.
      h += smooth(9, 3, hypot(x + 6, z + 183)) * (6.2 + f);
      h = MathUtils.lerp(h, -2, smooth(10, 4, channel(x, z)));
      h = MathUtils.lerp(
        h,
        1.2,
        smooth(-2, 0, z) * (1 - smooth(13, 16, z)) * (1 - smooth(9, 12, abs(x))),
      );
    } else if (interior || urban) h = bed(z) + 0.22 * (f - 0.5);
    else if (underground) h = p === 'sewer' && side < 1 ? -1 : 1.2 + 0.12 * f;
    else if (coast) h = 1.7 + f - 5.2 * smooth(-3, 10, x + sin(z * 0.21) * 1.7);
    else if (p === 'island') h = -3.6 + smooth(29, 3, hypot(wrap(x, 80), wrap(z, 80))) * (5.4 + 3 * f);
    else if (sub || p === 'openSea') h = -8 + 2.4 * f;
    else if (p === 'oasis' || p === 'frozenLake') {
      // Warp the shoreline in world coordinates. Keep an open basin under
      // the camera even at the maximum excursion of the two noise fields.
      const X = wrap(x, 65),
        Z = wrap(z, 65);
      const bank =
        hypot(X * 0.9, Z * 1.13) +
        1.39 * sin(0.42 * X + 0.24 * Z) +
        0.83 * sin(0.78 * Z - 0.16 * X) +
        2.85 * (b - 0.5);
      h = -1.6 + smooth(5.2, 11.5, bank) * (3 + 2 * a);
    } else if (p === 'sandDunes')
      h = 0.6 + 3.1 * (0.5 + 0.5 * sin(x * 0.32 + z * 0.13 + 4 * a)) ** 1.65 + 1.1 * a;
    else if (p === 'canyon') h = 1 + smooth(5, 10, side + 4 * b) * (10 + Math.floor(a * 6) * 1.7);
    else if (p === 'rockyDesert') h = 0.6 + 4.5 * f * f;
    else if (p === 'mountains' || p === 'glacier')
      h = (snow ? -3 : 1) + 26 * f * f * smooth(1, 16, side);
    else if (p === 'hills' || p === 'countryside') h = 0.9 + 7 * a * a + 0.65 * b;
    else if (river) h = -1.9 + smooth(2.7, 6, channel(x, z)) * (3.3 + 1.8 * a);
    else if (p === 'alienPlanet') h = 0.5 + 7 * f * f + 1.1 * sin(x * 0.32 + 3 * b);
    else if (p === 'floatingIslands' || space) h = -20;
    else if (lava) h = 3.6 * (f - 0.4) + max(0, 15 - hypot(x - 12, z + 21) * 1.13);
    else if (
      [
        'riceFields',
        'farmland',
        'coconutPlantation',
        'philippineProvince',
        'village',
        'medievalTown',
        'oldVillage',
        'enchantedKingdom',
        'ancientCivilization',
      ].includes(p)
    )
      h = 1.2 + 0.13 * f;
    if (interior) h = MathUtils.lerp(h, 1.2, 1 - smooth(10, 15, max(abs(x), abs(z))));
    if (river) h = MathUtils.lerp(h, 1.74, (1 - smooth(3, 5, lane(x, z))) * smooth(3, 5, channel(x, z)));
    if (road && !river && !underground) {
      const blend = smooth(halfWidth + 1.1, halfWidth + (p === 'mountains' ? 10 : 4), lane(x, z));
      const weight = journey ? smooth(6, 9, channel(x, z)) * (1 - smooth(118, 125, d)) : 1;
      h = MathUtils.lerp(h, bed(z), weight * (1 - blend));
    }
    return h;
  }
  const bridge = (x, z) =>
    journey
      ? abs(z + 38) <= 10 && abs(wrap(x - center(z), 64)) < 2.16
      : river && abs(wrap(x - center(z), 64)) < 1.8 && channel(x, z) <= 7;
  function street(x, z) {
    if (journey && channel(x, z) <= 11) return 1.248 + 0.23 * smooth(11, 8, channel(x, z));
    if (river && channel(x, z) <= 7) return 1.788 + 0.18 * smooth(7, 5, channel(x, z));
    return height(x, z) + 0.048;
  }
  const water =
    ['oasis', 'rivers', 'waterfalls', 'frozenLake', 'glacier', 'floodedTown', 'sewer'].includes(p) ||
    marine ||
    journey ||
    coast ||
    lava;
  function district(x, z) {
    if (!journey) return p;
    if (-z < 25) return 'philippineProvince';
    if (-z < 50) return 'rivers';
    if (-z < 99) return 'mountains';
    return -z < 137 ? 'beach' : 'openSea';
  }
  return {
    preset: p,
    seed,
    group,
    journey,
    checkpoint,
    routeSeconds: journey ? 30 : p === 'gravelRun' ? 12 : house || checkpoint ? 22 : 12,
    highway,
    harvest: checkpoint || p === 'farmland' || p === 'countryside',
    house,
    interior,
    urban,
    marine,
    sub,
    underground,
    snow,
    desert,
    tropical,
    space,
    lava,
    coast,
    river,
    road,
    grid,
    paved,
    halfWidth,
    water,
    center,
    lane,
    height,
    street,
    bed,
    bridge,
    district,
    channel,
  };
}
