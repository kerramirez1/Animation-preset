import { catalog, houses, groupOf, smooth, clamp } from './land.mjs';
import { locations, modelFor } from './locations.mjs';
import { districtOf } from './districts.mjs';

export const connectors = Object.freeze([
  'doorConnector',
  'hallwayConnector',
  'streetConnector',
  'ruralRoadConnector',
  'forestTrailConnector',
  'bridgeConnector',
  'mountainPassConnector',
  'shorelineConnector',
  'underwaterConnector',
  'tunnelConnector',
  'stairConnector',
  'elevatorConnector',
  'caveEntranceConnector',
  'gateConnector',
]);
export const travelPresets = Object.freeze([
  'followThroughDoor',
  'continuousTracking',
  'vehicleTravel',
  'droneTransition',
  'bridgeCrossing',
  'diveUnderwater',
  'overMountainReveal',
  'aroundCornerReveal',
  'hiddenTransition',
]);
const valid = new Set([...catalog, ...locations]);
const pair = (a, b, ids) => ids.includes(a.id) || ids.includes(b.id);
const controls = ['terrainBlending', 'continuousCamera', 'preserveCharacters'];
export function routeOptions(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw RangeError('Expected route options');
  const ids = input.locations;
  if (
    !Array.isArray(ids) ||
    ids.length < 2 ||
    ids.length > 16 ||
    !Array.from(ids).every((id) => valid.has(id))
  )
    throw RangeError('Use 2 to 16 known locations');
  const connections = input.connections === undefined ? 'auto' : input.connections;
  if (connections !== 'auto' && (!Array.isArray(connections) || connections.length !== ids.length - 1))
    throw RangeError('Specify one connection per pair of locations');
  for (const key of controls)
    if (input[key] !== undefined && input[key] !== true)
      throw RangeError(key + ' must be enabled for a continuous route');
  if (input.quality !== undefined && !['standard', 'cinematic'].includes(input.quality))
    throw RangeError('Invalid route quality');
  return { ids, connections };
}
function stop(id, i, n, seed) {
  const w = modelFor(id, seed);
  const house = houses.includes(id) || w.interior || w.journey;
  const indoor = !!w.room || !!house;
  const group = groupOf(id) ?? districtOf(id);
  const water = ['openSea', 'coralReef', 'underwater'].includes(id);
  const street =
    w.urban ||
    w.paved ||
    ['Commercial', 'Transportation', 'Philippines', 'Emergency', 'Medical', 'Industrial'].includes(
      group,
    );
  const placed = !!w.location || house;
  const terminal = i === 0 || i === n - 1;
  const pad = house ? (terminal ? 8 : 9) : w.room ? (terminal ? 4 : 7) : w.rail ? 26 : placed ? 19 : 6;
  return { id, i, w, house, indoor, group, water, street, placed, terminal, pad, s: 0, y: 0 };
}
export function autoConnector(a, b) {
  if (a.indoor && b.indoor) {
    if (pair(a, b, ['staircases'])) return 'stairConnector';
    if (pair(a, b, ['floors'])) return 'elevatorConnector';
    return 'hallwayConnector';
  }
  if (a.indoor || b.indoor) return 'doorConnector';
  if (a.w.sub || b.w.sub) return 'underwaterConnector';
  if (a.water || b.water || pair(a, b, ['beach', 'island', 'coastalVillage']))
    return 'shorelineConnector';
  if (a.w.underground !== b.w.underground && (a.w.underground || b.w.underground))
    return 'caveEntranceConnector';
  if (a.w.underground || b.w.underground || pair(a, b, ['subway', 'buriedTunnel']))
    return 'tunnelConnector';
  if (pair(a, b, ['rivers', 'waterfalls', 'canyon', 'suspensionBridge', 'piratePort']))
    return 'bridgeConnector';
  if (pair(a, b, ['mountains', 'cliffside', 'glacier', 'hills'])) return 'mountainPassConnector';
  if (
    pair(a, b, [
      'castle',
      'royalCourtyard',
      'fortress',
      'medievalTown',
      'ancientTemple',
      'enchantedKingdom',
      'mansion',
    ])
  )
    return 'gateConnector';
  if (pair(a, b, ['forest', 'jungle', 'snowyForest', 'denseRainforest', 'magicalForest', 'deepSwamp']))
    return 'forestTrailConnector';
  if (a.street || b.street) return 'streetConnector';
  return 'ruralRoadConnector';
}
function travelFor(type, a, b) {
  if (a.w.space || b.w.space || a.w.vehicle || b.w.vehicle || a.w.sea || b.w.sea)
    return 'hiddenTransition';
  return (
    {
      doorConnector: 'followThroughDoor',
      hallwayConnector: 'aroundCornerReveal',
      streetConnector: 'vehicleTravel',
      ruralRoadConnector: 'droneTransition',
      bridgeConnector: 'bridgeCrossing',
      mountainPassConnector: 'overMountainReveal',
      underwaterConnector: 'diveUnderwater',
      gateConnector: 'aroundCornerReveal',
      caveEntranceConnector: 'aroundCornerReveal',
    }[type] ?? 'continuousTracking'
  );
}
function spec(value, a, b) {
  if (typeof value === 'string') value = { type: value };
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).some((k) => !['type', 'travel', 'length', 'rise'].includes(k))
  )
    throw RangeError('Invalid connection settings');
  const type = (value.type ?? 'auto') === 'auto' ? autoConnector(a, b) : value.type;
  const travel = value.travel ?? travelFor(type, a, b);
  if (!connectors.includes(type) || !travelPresets.includes(travel))
    throw RangeError('Unknown connector or travel preset');
  const lift = type === 'elevatorConnector',
    stairs = type === 'stairConnector',
    hall = type === 'hallwayConnector';
  const length =
    value.length ??
    (lift
      ? 12
      : stairs
        ? 10
        : hall
          ? 9
          : type === 'doorConnector'
            ? 14
            : type === 'bridgeConnector'
              ? 26
              : 24);
  const rise = value.rise ?? (lift || stairs ? 3.8 : 0);
  if (!Number.isFinite(length) || length < 8 || length > 80 || !Number.isInteger(length * 2))
    throw RangeError('Connection length must be 8 to 80 metres in half-metre steps');
  if (
    !Number.isFinite(rise) ||
    Math.abs(rise) > (lift ? 12 : stairs ? length * 0.56 : length * 0.18) ||
    ((stairs || lift) && Math.abs(rise) < 0.25)
  )
    throw RangeError('Unsafe connection grade');
  return { type, travel, length, rise, lift, stairs, hall };
}
export function planConnections(input) {
  const { ids, connections } = routeOptions(input),
    seed = input.seed ?? 42;
  if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647) throw RangeError('Invalid route seed');
  const stops = ids.map((id, i) => stop(id, i, ids.length, seed)),
    links = [];
  let duration = 0;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1],
      b = stops[i],
      settings = spec(connections === 'auto' ? 'auto' : connections[i - 1], a, b);
    const start = a.s + a.pad,
      end = start + settings.length;
    b.s = end + b.pad;
    b.y = a.y + settings.rise;
    const link = { a, b, ...settings, start, end, mid: (start + end) / 2 };
    links.push(link);
    duration += (b.s - a.s) / (settings.hall || settings.stairs || settings.lift ? 2.1 : 4.2);
  }
  const length = stops.at(-1).s;
  const at = (s) => links.find((l) => s < l.b.s) ?? links.at(-1);
  function section(s) {
    const link = at(s),
      { a, b, start, end, length: L } = link;
    const u = clamp((s - start) / L),
      mix = smooth(0, 1, u),
      near = mix < 0.5 ? a : b;
    return { link, a, b, u, mix, near };
  }
  function profile(s) {
    const { link, a, b, u, mix, near } = section(s);
    const mountain = link.type === 'mountainPassConnector',
      bridge = link.type === 'bridgeConnector';
    const special = link.lift || link.stairs || link.hall;
    const curve =
      special ||
      bridge ||
      mountain ||
      link.type === 'tunnelConnector' ||
      link.type === 'caveEntranceConnector'
        ? 0
        : Math.min(1.45, 0.069 * link.length);
    const wave = Math.sin(Math.PI * u) ** 2;
    const x = curve * wave * (a.i % 2 ? -1 : 1);
    const width = (n) => (n.indoor ? 1.43 : n.street ? 2.61 : n.water ? 1.6 : 1.76);
    const baseWidth = width(a) + (width(b) - width(a)) * mix;
    const half =
      baseWidth +
      ((special ? 1.57 : bridge ? 2.24 : baseWidth) - baseWidth) *
        smooth(0, 0.16, u) *
        smooth(1, 0.84, u);
    const steps = Math.ceil(Math.abs(link.rise) / 0.19);
    const level = link.lift
      ? Number(u >= 0.5)
      : link.stairs
        ? Math.min(steps, Math.floor(u * steps + 0.5)) / steps
        : mix;
    const y =
      a.y + link.rise * level + wave * (mountain ? Math.min(4, 0.106 * link.length) : bridge ? 0.36 : 0);
    const water = Number(a.water) * (1 - mix) + Number(b.water) * mix;
    const sub = Number(!!a.w.sub) * (1 - mix) + Number(!!b.w.sub) * mix;
    return { s, x, y, half, link, u, mix, near, water, sub, bridge, mountain };
  }
  // Progress is a clock, distance is a physical coordinate. The car stops
  // horizontally during a lift ride, while all other tracks keep advancing.
  function pose(progress) {
    const raw = length * clamp(progress),
      link = at(raw);
    let s = raw,
      h;
    if (link.lift && raw >= link.start && raw <= link.end) {
      const u = (raw - link.start) / link.length;
      s =
        link.start +
        link.length *
          (u < 0.3
            ? 0.5 * (1 - (1 - u / 0.3) ** 2)
            : u > 0.7
              ? 0.5 + 0.5 * ((u - 0.7) / 0.3) ** 2
              : 0.5);
      h = link.a.y + link.rise * smooth(0.33, 0.67, u);
    }
    const pos = profile(s);
    if (h !== undefined) pos.y = h;
    return pos;
  }
  return { stops, links, length, seed, at, profile, section, pose, duration: Math.ceil(duration) };
}
