import { hash, random, catalog } from './land.mjs';

// Each kit owns its silhouette vocabulary. A roof option belongs to only
// one archetype in a kit, so swapping a finish can never clone a neighbour.
function type(archetype, floors, roofs, finish, entry, windows, mass, accessory) {
  return { archetype, floors, roofs, finish, entry, windows, mass, accessory };
}
const metro = [
  type('brickMidrise', [3, 5], ['parapet', 'cornice'], 'brick', 'shop', 'tall', 'block', 'tank'),
  type('glassTower', [7, 11], ['crown'], 'concrete', 'lobby', 'ribbon', 'terrace', 'aerial'),
  type('decoOffice', [4, 7], ['ziggurat'], 'plaster', 'lobby', 'tall', 'deco', 'spire'),
  type('diner', [1, 2], ['dinerCanopy', 'butterfly'], 'tile', 'shop', 'wide', 'block', 'hvac'),
  type('apartments', [3, 6], ['mansard'], 'brick', 'steps', 'balcony', 'block', 'escape'),
];
const future = [
  type('orbitalTower', [8, 12], ['halo'], 'glass', 'lobby', 'ribbon', 'round', 'spire'),
  type('skyDeck', [5, 8], ['cantilever'], 'concrete', 'lobby', 'wide', 'cantilever', 'solar'),
  type('arcology', [7, 11], ['ziggurat'], 'glass', 'shop', 'ribbon', 'terrace', 'tank'),
  type('transitExchange', [5, 7], ['butterfly'], 'patina', 'lobby', 'tall', 'deco', 'aerial'),
  type('prismApartments', [6, 9], ['crown'], 'glass', 'shop', 'balcony', 'block', 'hvac'),
];
const suburban = [
  type('bungalow', [1, 1], ['hip'], 'wood', 'porch', 'shutter', 'block', 'mail'),
  type('garageHouse', [2, 2], ['gable'], 'plaster', 'garage', 'wide', 'wing', 'solar'),
  type('ranch', [1, 1], ['crossGable'], 'brick', 'steps', 'bay', 'wing', 'garden'),
  type('townhouse', [2, 3], ['mansard', 'parapet'], 'brick', 'steps', 'tall', 'narrow', 'balcony'),
  type('dormerCottage', [1, 1], ['dormer'], 'wood', 'porch', 'shutter', 'block', 'chimney'),
];
const salvage = [
  type('shanty', [1, 1], ['shed'], 'wornSteel', 'steps', 'patched', 'narrow', 'aerial'),
  type('stackedHouse', [2, 2], ['corrugated'], 'wood', 'steps', 'balcony', 'stack', 'laundry'),
  type('repairStall', [1, 1], ['tarp'], 'wood', 'shop', 'wide', 'block', 'crates'),
  type('compound', [2, 2], ['split'], 'brick', 'stairs', 'patched', 'compound', 'barrel'),
  type('blockHouse', [1, 2], ['parapet'], 'concrete', 'porch', 'shutter', 'block', 'tank'),
];
const islands = [
  type('bahayKubo', [1, 1], ['nipa'], 'sawali', 'veranda', 'shutter', 'narrow', 'garden'),
  type('bahayNaBato', [2, 2], ['hip'], 'wood', 'steps', 'capiz', 'stack', 'lantern'),
  type('yeroBungalow', [1, 1], ['corrugated'], 'plaster', 'veranda', 'wide', 'block', 'aerial'),
  type('sariSari', [1, 1], ['shed', 'tarp'], 'wood', 'shop', 'shutter', 'block', 'bench'),
  type('provincialHouse', [1, 2], ['gable'], 'wood', 'porch', 'balcony', 'wing', 'laundry'),
];
const castle = [
  type('timberHouse', [2, 3], ['gable'], 'plaster', 'steps', 'shutter', 'stack', 'lantern'),
  type('guildhall', [2, 2], ['hip'], 'brick', 'arch', 'arch', 'block', 'banner'),
  type('watchtower', [3, 3], ['turret'], 'brick', 'arch', 'tall', 'narrow', 'spire'),
  type('smithy', [1, 1], ['shed'], 'rock', 'shop', 'wide', 'wing', 'chimney'),
  type('merchantHouse', [2, 3], ['steppedGable'], 'plaster', 'steps', 'arch', 'narrow', 'banner'),
];
const antiquity = [
  type('courtyard', [1, 2], ['parapet'], 'brick', 'arch', 'wide', 'courtyard', 'garden'),
  type('temple', [1, 1], ['pediment'], 'rock', 'colonnade', 'tall', 'block', 'urn'),
  type('terraces', [2, 3], ['ziggurat'], 'brick', 'steps', 'wide', 'terrace', 'urn'),
  type('agora', [1, 1], ['cornice'], 'plaster', 'market', 'arch', 'block', 'crates'),
  type('weaver', [1, 1], ['tarp'], 'plaster', 'shop', 'shutter', 'wing', 'bench'),
];
const kits = {
  urban: [metro, [0xa64c37, 0xc99c72, 0x68788b, 0xf0dabb, 0x508997, 0x454960]],
  ruins: [metro, [0x844738, 0x89776c, 0x635e64, 0xb3957d, 0x586e71, 0x514956]],
  future: [future, [0x385577, 0x277f92, 0x545381, 0xc4d9df, 0x254565, 0x668baf]],
  suburb: [suburban, [0xffe5b9, 0x99bed0, 0x97b499, 0xe3b65c, 0xd98767, 0xf7f0e2]],
  salvage: [salvage, [0x827e77, 0xd29088, 0x83aea0, 0xd6b56f, 0xa06547, 0x989fa1]],
  province: [islands, [0xca965a, 0xeac681, 0x86b6a5, 0xf6dfa7, 0xb96e47, 0x70a0bb]],
  port: [islands, [0x309796, 0xdd8450, 0xffcf79, 0xa9d9ca, 0x559bbe, 0xeec69a]],
  medieval: [castle, [0xf2d8a9, 0xcca06e, 0xc8b18d, 0xd3c7ab, 0xbf7862, 0xa6afa1]],
  enchanted: [castle, [0xf7dfbb, 0xdfaddc, 0x9dd6cb, 0x99b7de, 0xe8bb78, 0xe9d5ff]],
  ancient: [antiquity, [0xd49053, 0xf9d8a4, 0xc47942, 0xf1bd73, 0xf4e2c5, 0xcbab7d]],
};
const districts = {
  city: 'urban',
  downtown: 'urban',
  futuristicCity: 'future',
  ruinedCity: 'ruins',
  residentialArea: 'suburb',
  slums: 'salvage',
  village: 'province',
  oldVillage: 'province',
  philippineProvince: 'province',
  coastalVillage: 'port',
  floodedTown: 'port',
  medievalTown: 'medieval',
  enchantedKingdom: 'enchanted',
  ancientCivilization: 'ancient',
  farmland: 'province',
  countryside: 'suburb',
  journey: 'province',
  bahayKubo: 'province',
  mountainCabin: 'province',
  simpleHouse: 'suburb',
  studioApartment: 'suburb',
  connectedRooms: 'suburb',
  hallways: 'suburb',
  floors: 'suburb',
  staircases: 'suburb',
};
const mod = (n, d) => ((n % d) + d) % d;

// Give every grid cell a stable colour class, including cells in unloaded
// tiles. A horizontal step is +/-2 and a vertical step +/-1 modulo N>=5.
// No orthogonal or diagonal neighbour can land on the same class. Directions
// can reverse at the ends of complete cycles without breaking this invariant.
function slot(x, z, n, key) {
  function phase(v, axis) {
    const t = v + Math.floor(hash(axis, 91, key) * n);
    return mod(t, n) * (hash(Math.floor(t / n), axis, key) < 0.5 ? -1 : 1);
  }
  const order = Array.from({ length: n }, (_, k) => k);
  const r = random(7, 8, key);
  for (let k = n - 1; k > 0; k--) {
    const j = Math.floor(r() * (k + 1));
    [order[j], order[k]] = [order[k], order[j]];
  }
  return order[mod(2 * phase(x, 1) + phase(z, 2), n)];
}

// Pass {column,row} for streamed lots or a signed integer for a single street.
export function createModularBuilding(biome, lotIndex, seed = 42) {
  const { column, row } = Number.isSafeInteger(lotIndex)
    ? { column: 0, row: lotIndex }
    : (lotIndex ?? {});
  const family = districts[biome];
  if (
    !catalog.includes(biome) ||
    !family ||
    ![column, row, seed].every(Number.isSafeInteger) ||
    Math.abs(column) > 2147483647 ||
    Math.abs(row) > 2147483647 ||
    seed < 0 ||
    seed > 2147483647
  )
    throw new RangeError('Invalid building lot, biome or seed');
  const [types, palette] = kits[family];
  let key = seed;
  for (const ch of biome) key = Math.imul(key ^ ch.charCodeAt(0), 16777619);
  const r = random(column, row, key);
  const pick = (items) => items[Math.floor(r() * items.length)];
  const {
    floors: [low, high],
    roofs,
    ...design
  } = types[slot(column, row, types.length, key)];
  const wall = palette[slot(row, column, palette.length, key + 719)];
  const roof = pick(roofs);
  const urban = types === metro || types === future;
  const levels = low + Math.floor(r() * (high - low + 1)) + (biome === 'downtown' && high >= 5 ? 1 : 0);
  const height = design.archetype === 'temple' ? 4.39 : urban ? 2.58 + r() * 0.34 : 2.63 + r() * 0.45;
  const stilts = family === 'port' || design.archetype === 'bahayKubo';
  const plinth = stilts ? (biome === 'floodedTown' ? 1.25 : 0.82) : urban ? 0.135 : 0.225 + r() * 0.165;
  const width =
    (design.mass === 'narrow'
      ? 3.27
      : design.mass === 'wing' || design.mass === 'compound'
        ? 4.55
        : urban
          ? 4.39
          : 3.92) +
    r() * 0.39;
  const depth = (urban ? 3.85 : 3.36) + 0.54 * r();
  const setback = (urban ? 0.1 : 0.17) + r() * (urban ? 0.24 : 0.39);
  const angle = (r() - 0.5) * (urban ? 0.039 : 0.104);
  const roofColor = pick(
    family === 'enchanted'
      ? [0x633ca1, 0x226ea1, 0xae3b73, 0x258982]
      : family === 'salvage'
        ? [0x99543d, 0x78939a, 0x8f8272, 0x805442]
        : family === 'ancient'
          ? [0xc09263, 0xb86739, 0xe9c181]
          : [0x384457, 0x773d31, 0xb8492e, 0x34647b, 0x654b3e],
  );
  const accent = pick(
    family === 'future' ? [0x51ffff, 0xff58be, 0x65afff] : [0xc8442c, 0x257888, 0xe3a439, 0x3b8166],
  );
  const yard = pick(['picket', 'hedge', 'slats', 'open']);
  return Object.freeze({
    ...design,
    biome,
    family,
    column,
    row,
    wall,
    roof,
    roofColor,
    accent,
    levels,
    height,
    width,
    depth,
    angle,
    setback,
    plinth,
    stilts,
    yard,
    urban,
    variation: r(),
  });
}
