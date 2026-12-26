import { HOME } from '../world/buildings.mjs';
import * as T from 'three';
import { smooth } from './rig.mjs';

const dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const mix = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);
const spacing = 0.32;
// Build a bounded walkable grid in local set space. A continuous segment
// test is shared by the graph and the line-of-sight simplifier.
export function findPath(start, end, free, ground = () => 0) {
  const center = mix(start, end, 0.5);
  if (dist(start, end) > 40) throw RangeError('Split navigation into legs of at most 40 m');
  function line(a, b) {
    let last = ground(a[0], a[2]);
    const count = Math.max(1, Math.ceil(dist(a, b) / 0.12));
    for (let i = 1; i <= count; i++) {
      const [x, , z] = mix(a, b, i / count),
        h = ground(x, z, last);
      if (!free(x, z, h) || Math.abs(h - last) > 0.34) return false;
      last = h;
    }
    return true;
  }
  if (
    !free(start[0], start[2], ground(start[0], start[2])) ||
    !free(end[0], end[2], ground(end[0], end[2]))
  )
    throw RangeError('Blocked navigation endpoint');
  if (line(start, end)) return [start, end];
  const queue = [],
    cost = new Map();
  function enqueue(node) {
    let i = queue.length;
    queue.push(node);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (queue[p].score <= node.score) break;
      queue[i] = queue[p];
      i = p;
    }
    queue[i] = node;
  }
  function pop() {
    const top = queue[0],
      last = queue.pop();
    if (queue.length) {
      let i = 0;
      while (i * 2 + 1 < queue.length) {
        let child = i * 2 + 1;
        if (queue[child + 1]?.score < queue[child].score) child++;
        if (queue[child].score >= last.score) break;
        queue[i] = queue[child];
        i = child;
      }
      queue[i] = last;
    }
    return top;
  }
  enqueue({ i: 0, j: 0, g: 0, score: 0, p: start, key: '0/0' });
  cost.set('0/0', 0);
  while (queue.length && cost.size < 5500) {
    const node = pop();
    if (cost.get(node.key) < node.g) continue;
    if (dist(node.p, end) < 0.54 && line(node.p, end)) {
      const points = [end];
      let tail = end;
      for (let n = node; n; n = n.parent) {
        if (n.parent && line(tail, n.parent.p)) continue;
        points.push(n.p);
        tail = n.p;
      }
      return points.reverse();
    }
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue;
        const i = node.i + dx,
          j = node.j + dz,
          key = i + '/' + j,
          g = node.g + Math.hypot(dx, dz) * spacing;
        if ((cost.get(key) ?? Infinity) <= g) continue;
        const p = [start[0] + i * spacing, start[1], start[2] + j * spacing];
        if (dist(p, center) > Math.min(28, dist(start, end) / 2 + 7) || !line(node.p, p)) continue;
        cost.set(key, g);
        enqueue({ i, j, p, key, g, score: g + dist(p, end), parent: node });
      }
  }
  throw RangeError('No clear navigation path. Move a waypoint or split the route.');
}
function pathSampler(points) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + dist(points[i - 1], points[i]));
  const total = lengths.at(-1);
  const byDistance = (x) => {
    const i = Math.min(
      points.length - 2,
      lengths.findLastIndex((v) => v <= x),
    );
    const point = mix(
      points[i],
      points[i + 1],
      (x - lengths[i]) / Math.max(1e-6, lengths[i + 1] - lengths[i]),
    );
    point[1] = points[0][1] + (points.at(-1)[1] - points[0][1]) * (total > 0 ? x / total : 0);
    return point;
  };
  const sample = (u) => {
    const x = total * smooth(u),
      point = byDistance(x);
    if (!total) point[1] = points[0][1] + (points.at(-1)[1] - points[0][1]) * smooth(u);
    return { point, x, total };
  };
  sample.byDistance = byDistance;
  return sample;
}
// Preserve the landing reached by the actor even when both storeys
// occupy the same X/Z coordinates. Evaluate once for repeatable seeks.
function elevations(sample, ground, initial) {
  const total = sample(1).total;
  const count = Math.max(1, Math.min(512, Math.ceil(total / 0.12)));
  const heights = [initial];
  for (let i = 1; i <= count; i++) {
    const [x, , z] = sample.byDistance((total * i) / count);
    heights.push(ground(x, z, heights[i - 1]));
  }
  return (distance) => {
    const q = Math.min(count, Math.max(0, (distance * count) / (total || 1)));
    const fraction = q - Math.floor(q),
      last = heights.length - 1;
    const h = (j) => (heights[Math.max(0, j - 1)] + 2 * heights[j] + heights[Math.min(j + 1, last)]) / 4;
    const step = Math.min(last - 1, Math.floor(q));
    return q >= last
      ? heights[last]
      : q === 0
        ? heights[0]
        : h(step) + (h(step + 1) - h(step)) * fraction;
  };
}
function actionSpan(doc, event) {
  const end =
    doc.sequence.find((e) => e.time > event.time && e.actor === event.actor && e.action)?.time ??
    doc.duration;
  return Math.min(event.duration ?? Infinity, end - event.time);
}
// Split only the performance tracks. Camera, lighting and audio retain
// their editorial timestamps and the authored scene stays serializable.
export function performancePlan(doc) {
  const sequence = doc.sequence
    .flatMap((e) => {
      if (!e.approach) return [e];
      const span = actionSpan(doc, e),
        duration = span * 0.53;
      if (span < 0.02) throw RangeError('Approach needs a nonzero action duration');
      return [
        { ...e, action: 'walk', duration },
        {
          ...e,
          time: e.time + duration,
          duration: span - duration,
          effect: undefined,
          physics: undefined,
        },
      ];
    })
    .sort((a, b) => a.time - b.time);
  return { ...doc, sequence };
}
export function planRoutes(doc, items, world) {
  const routes = new Map();
  for (const event of doc.sequence) {
    if (!event.navigate && !event.approach && !event.move) continue;
    const row = items.get(event.actor);
    const legs = routes.get(row) ?? [];
    const prior = legs.at(-1),
      start = prior ? prior.at(event.time).point : row.desc.at;
    let end = event.move;
    const target = items.get(event.target);
    const span = event.approach
      ? actionSpan(doc, event)
      : (event.duration ??
        (doc.sequence.find(
          (e) => e.time > event.time && e.actor === event.actor && (e.move || e.approach),
        )?.time ?? doc.duration) - event.time);
    if (event.approach) {
      const destination = target.sampleAt(event.time + span).position;
      const reach = target.asset
        ? Math.max(0.43, target.asset.bounds.max.z * target.desc.scale + 0.34)
        : 0.89;
      const offset = new T.Vector3(-0.28, 0, -reach).applyAxisAngle(
        new T.Vector3(0, 1, 0),
        row.desc.yaw,
      );
      end = [destination[0] + offset.x, start[1], destination[2] + offset.z];
    }
    const useGraph = event.navigate || event.approach;
    const multilevel = (world.model.interior || world.model.journey) && !world.model.house;
    const initial =
      prior?.at(event.time).floor ??
      world.ground(
        start[0],
        start[2],
        event.action === 'walkDownstairs' ? HOME.base + HOME.rise : HOME.base,
      );
    const floorAt = (x, z, feet = initial) => world.ground(x, z, feet);
    let points = [start, end];
    if (useGraph) {
      const [x, , z] = mix(start, end, 0.5);
      if (!world.model.location) world.update(new T.Vector3(x, world.ground(x, z), z), event.time);
      world.prepareRoute?.(-z);
      const boxes = [...(world.set?.walls ?? [])];
      const rotation = new T.Quaternion(),
        axis = new T.Vector3(0, 1, 0);
      const carried = row.carryAt?.(event.time)?.object;
      for (const other of items.values()) {
        if (other === row || other === target || carried === other ||
          ['decorative','liquid','trigger','effect'].includes(other.physical.kind) ||
          !(other.physical.mask & row.physical.layer) || !(row.physical.mask & other.physical.layer)) continue;
        const times=[event.time,...doc.sequence.filter(e=>e.actor===other.desc.id && e.move &&
          e.time>=event.time && e.time<=event.time+span).map(e=>e.time),event.time+span];
        const sweptBox=new T.Box3();
        for (const time of times) {
        const p = other.sampleAt(time).position;
        const base = other.actor || other.physical.vehicle ? 0 : -other.physical.base.y*other.desc.scale;
        const mat = new T.Matrix4().compose(
          new T.Vector3(p[0],p[1]+floorAt(p[0],p[2])+base,p[2]),
          rotation.setFromAxisAngle(axis, other.desc.yaw),
          new T.Vector3().setScalar(other.desc.scale),
        );
        sweptBox.union(other.physical.local.clone().applyMatrix4(mat));
        }
        boxes.push(sweptBox.expandByScalar(other.physical.clearance));
      }
      const size=row.physical.size.clone().multiplyScalar(row.desc.scale);
      const load=carried?.physical.size.clone().multiplyScalar(carried.desc.scale);
      const radius = Math.max(row.actor ? Math.max(.29*row.desc.scale,size.x/2) : Math.max(size.x,size.z)/2,
        load ? Math.hypot(load.x,load.z)/2+carried.physical.clearance : 0)+row.physical.clearance;
      const height=Math.max(size.y, load ? size.y*.5+load.y : 0);
      const free = (x, z, h) =>
        !boxes.some(
          (b) =>
            x > b.min.x - radius &&
            x < b.max.x + radius &&
            z > b.min.z - radius &&
            z < b.max.z + radius &&
            b.max.y > h+0.08 &&
            b.min.y < h+height,
        ) &&
        (world.model.location || !world.blocked(x, h + 0.03, z, radius, height));
      if (event.approach && !free(end[0],end[2],floorAt(end[0],end[2]))) {
        const candidates=[.14,-.14,.26,-.26].map(dx=>[end[0]+dx,end[1],end[2]]);
        end=candidates.find(([x,,z])=>free(x,z,floorAt(x,z)))??end;
      }
      points = findPath(start, end, free, floorAt);
    }
    const sample = pathSampler(points),
      floor = multilevel ? elevations(sample, floorAt, initial) : null;
    const length = Math.max(0.01, span * (event.approach ? 0.53 : 1));
    const offset = prior ? prior.offset + prior.at(event.time).x : 0;
    const leg = {
      start: event.time,
      end: event.time + length,
      offset,
      byDistance: sample.byDistance,
      at: (t) => {
        const p = sample((t - event.time) / length);
        p.floor = floor?.(p.x);
        return p;
      },
      event,
    };
    legs.push(leg);
    routes.set(row, legs);
  }
  for (const [row, legs] of routes) {
    const base = row.sampleAt;
    row.sampleAt = (t) => {
      const state = base(t),
        leg = legs.findLast((l) => l.start <= t);
      if (leg) {
        const p = leg.at(t);
        state.position = p.point;
        state.distance = leg.offset + p.x;
        state.leg = leg;
        state.floor = p.floor;
      }
      return state;
    };
  }
}
