import { terrainHeight } from './corridor.mjs';

// Inspect the actual streamed geometry, including the duplicated rings where
// two chunks meet. Leave the production clock and live resources to the caller.
export function auditConnections(world) {
  const { plan } = world;
  if (!plan) throw TypeError('Expected a connected route');
  const findings = new Map(),
    lots = [],
    seen = new Set();
  let samples = 0,
    seams = 0;
  function note(message, s) {
    const key = message + '/' + Math.round(s);
    if (!findings.has(key)) findings.set(key, { message, metre: Math.round(s * 100) / 100 });
  }
  const compare = (left, right, name, s) => {
    const a = left.root.getObjectByName(name),
      b = right.root.getObjectByName(name);
    if (!a || !b) {
      note(name + ' missing at join', s);
      return;
    }
    const count = a.userData.ringSize;
    if (!count || count !== b.userData.ringSize) note('Mismatched edge tessellation', s);
    for (const key of ['position', 'color', 'uv']) {
      const src = a.geometry.attributes[key],
        dst = b.geometry.attributes[key];
      for (let j = 0; j < count * src.itemSize; j++) {
        const d = src.array[src.array.length - count * src.itemSize + j] - dst.array[j];
        if (!Number.isFinite(d) || Math.abs(d) > 0.001) {
          note(name + (key === 'position' ? ' gap' : ' material mismatch'), s);
          break;
        }
      }
    }
  };
  for (const stop of plan.stops) {
    world.prepareRoute(stop.s);
    const parts = Array.from(world.tiles.values());
    const left = parts.find((p) => p.link?.b === stop),
      right = parts.find((p) => p.link?.a === stop);
    if (left && right) {
      compare(left, right, 'Landscape', stop.s);
      compare(left, right, 'Lane', stop.s);
      seams++;
    }
    for (const part of parts) {
      if (!part.link || seen.has(part.link)) continue;
      seen.add(part.link);
      for (const lot of part.lots) {
        const h = terrainHeight(plan.profile(-lot.z), lot.x);
        if (!Number.isFinite(h) || Math.abs(h - lot.base) > 0.08 || lot.min > h + 0.04)
          note('Building foundation does not meet ground', -lot.z);
        if (lots.some((other) => other.bounds.intersectsBox(lot.bounds)))
          note('Overlapping building footprints', -lot.z);
        lots.push(lot);
      }
    }
  }
  let last;
  for (let i = 0; i <= Math.ceil(plan.length * 4); i++) {
    const progress = i / Math.ceil(plan.length * 4);
    const p = plan.pose(progress);
    if (!last || p.link !== last.link || i % 24 === 0) world.prepareRoute(p.s);
    if (![p.x, p.y, p.s, p.half].every(Number.isFinite) || p.half < 0.42)
      note('Invalid passage width or surface', p.s);
    if (last && ((!p.link.lift && Math.abs(last.y - p.y) > 0.34) || Math.abs(last.x - p.x) > 0.6))
      note('Discontinuous travel surface', p.s);
    if (world.blocked(p.x, p.y + 0.08, -p.s, 0.27, 2.55)) note('Blocked route or entrance', p.s);
    last = p;
    samples++;
  }
  return { metres: plan.length, samples, seams, buildings: lots.length, issues: [...findings.values()] };
}
