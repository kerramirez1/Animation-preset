import * as T from 'three';
import { land, smooth, clamp } from './land.mjs';
import { batch, library, freeTile } from './kit.mjs';
import { atmosphere, moods, weathers } from './engine.mjs';
import { storyLight } from './story-light.mjs';
import { makeSet } from './sets.mjs';
import { furnishHouse, floorLevel } from './interiors.mjs';
import { home, HOME } from './buildings.mjs';
import { lamp, fern } from './props.mjs';
import { corridor, terrainHeight } from './corridor.mjs';
import { planConnections } from './connection-plan.mjs';
import { travelView } from './travel.mjs';

const { abs, PI } = Math;
function place(stop, lib, weather) {
  const { w, id, s, i, y, house, terminal } = stop;
  const first = i === 0,
    boxes = [];
  const group = new T.Group();
  group.name = id;
  let set;
  const inside = stop.indoor && terminal;
  const built = w.house;
  if (house) {
    const b = batch(lib, 0),
      solids = [];
    if (built) furnishHouse(b, group, solids, id);
    else home(b, solids, group);
    b.finish(group);
    for (const o of solids)
      boxes.push(
        new T.Box3(
          new T.Vector3(o.x - o.hx, o.min, o.z - o.hz),
          new T.Vector3(o.x + o.hx, o.max, o.z + o.hz),
        ),
      );
  } else {
    set = makeSet({ ...w, weather, amplitude: w.sea ? 0.16 : 0, connectedStop: true }, lib);
    group.add(set.root);
    boxes.push(...set.walls);
  }
  const deck = house ? (built ? floorLevel(id) : HOME.base + 0.035) : 0;
  if (inside) {
    group.rotation.y = house === first ? 0 : PI;
    group.position.set(0, y - deck, -s + (first ? -1 : 1) * (house ? 5.8 : -2.36));
  } else if (w.rail && !w.room) {
    group.position.set(id === 'trainStation' ? -10.4 : -6.7, y, -s);
  } else {
    const distance = house
      ? 3.58
      : w.room
        ? 6.84
        : [
              'palengke',
              'sariSariStore',
              'jeepneyTerminal',
              'busTerminal',
              'fireStation',
              'barangayHall',
              'mansion',
              'playground',
            ].includes(id)
          ? 3.47
          : 12.5;
    group.rotation.y = house ? -PI / 2 : PI / 2;
    group.position.set(-distance, y - deck - (w.room || house ? 0 : 0.032), -s);
  }
  group.updateMatrixWorld(true);
  const walls = boxes.map((b) => b.clone().applyMatrix4(group.matrixWorld));
  if (!inside && stop.indoor) {
    const gallery = new T.Group(),
      b = batch(lib, 0);
    for (const k of [-1, 1]) {
      if (k > 0) b.box(0x24545a, k * 1.98, 1.89, 0, 0.16, 3.8, 0.16, 'patina');
      b.box(0xe9ddc4, k * 1.98, 1.89, k * 5.81, 0.16, 3.8, 0.16, 'tile');
      lamp(b, k * 1.78, 2.57, k * 5.81, 0xffbc70, 0.61);
      fern(b, k * 1.72, 0, 3.49, 1.12);
    }
    b.box(0x89989a, 0, 3.96, 0, 4.26, 0.25, 12.3, 'tile');
    for (let j = -2; j <= 2; j++) b.box(0xe3ffff, 0, 3.77, j * 2.3, 1.43, 0.067, 0.26, 'lamp');
    if (stop.group === 'Medical') {
      for (const k of [-1, 1]) {
        b.box(0xe6f6fa, 0, 3.21, k * 5.98, 3.89, 0.85, 0.16, 'tile');
        for (const [w, h] of [
          [0.19, 0.62],
          [0.62, 0.19],
        ])
          b.box(0xcf3038, 0, 3.21, k * 6.074, w, h, 0.052, 'lamp');
      }
    }
    b.finish(gallery);
    gallery.position.set(0, y, -s);
    // Keep the gallery in route coordinates as the venue turns to face it.
    group.add(gallery);
    gallery.applyMatrix4(group.matrixWorld.clone().invert());
  }
  return {
    root: group,
    walls,
    stop,
    tick: (time, p, cue) => set?.seek(time, clamp((p.s - s + stop.pad) / (stop.pad * 2)), cue),
    dispose: () => {
      set?.dispose();
      freeTile(group);
    },
  };
}
function validPosition(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || Math.max(abs(x), abs(z)) >= 1e6)
    throw RangeError('Invalid route coordinates');
}
export function createConnectedScene(input = {}) {
  const plan = planConnections(input);
  const { mood = 'morning', weather = 'clear', quality = 'cinematic', shadows = true } = input;
  if (!moods.includes(mood) || !weathers.includes(weather) || typeof shadows !== 'boolean')
    throw RangeError('Invalid route lighting or weather');
  const root = new T.Group(),
    mount = new T.Group();
  root.name = 'Connected route';
  root.add(mount);
  const model = {
    ...land('countryside', plan.seed),
    weather,
    amplitude: 0.08,
    location: 'connectedRoute',
    districtName: 'Route',
    routeSeconds: plan.duration,
    water: plan.stops.some((n) => n.water),
    center: (z) => plan.profile(-z).x,
  };
  const lib = library(plan.seed, mood, model);
  const light = atmosphere(model, mood, root, quality === 'standard' ? 1 : 2, shadows);
  const grades = plan.stops.map(({ w }) => storyLight({ ...w, weather }, mood));
  const grade = { ...grades[0] };
  light.lighting.grade = grade;
  const sky = light.fog.color.clone(),
    ambient = light.lighting.intensity,
    near = light.fog.near,
    far = light.fog.far;
  const active = new Map(),
    walls = [],
    camera = new T.PerspectiveCamera();
  const resources = [
    ...plan.links.map((link) => ({
      start: link.a.s,
      end: link.b.s,
      make: (d) => corridor(plan, link, lib, d),
    })),
    ...plan.stops
      .filter((n) => n.placed)
      .map((n) => ({
        start: n.s - n.pad,
        end: n.s + n.pad,
        stop: n,
        make: () => place(n, lib, weather),
      })),
  ];
  let released = false,
    pos = plan.pose(0);
  function stream(s) {
    let changed = false;
    for (const node of resources) {
      const distance = Math.max(0, node.start - s, s - node.end);
      const prev = active.get(node);
      const visible = distance <= far + 8;
      const detail = node.stop || distance < (quality === 'standard' ? 10 : 26) ? 0 : 1;
      if (prev && (!visible || prev.detail !== detail)) {
        if (prev.dispose) prev.dispose();
        else freeTile(prev.root);
        active.delete(node);
        changed = true;
      }
      if (visible && !active.has(node)) {
        const part = node.make(detail);
        part.detail = detail;
        active.set(node, part);
        root.add(part.root);
        changed = true;
      }
    }
    if (changed) {
      walls.length = 0;
      for (const part of active.values()) for (const wall of part.walls) walls.push(wall);
    }
  }
  function seek(time, progress, cue) {
    if (released) throw Error('Route disposed');
    if (
      !Number.isFinite(time) ||
      !Number.isFinite(progress) ||
      (cue != null && (!Number.isFinite(cue) || cue < 0 || cue > 1))
    )
      throw RangeError('Invalid route time');
    pos = plan.pose(progress);
    // Use the same blend as the terrain, including on reverse seeks.
    const from = grades[pos.link.a.i], to = grades[pos.link.b.i];
    for (const key in grade) grade[key] = T.MathUtils.lerp(from[key], to[key], pos.mix);
    stream(pos.s);
    for (const part of active.values()) part.tick?.(time, pos, cue);
  }
  function ground(x, z) {
    validPosition(x, z);
    const p = plan.profile(-z);
    if (p.link.lift && abs(p.s - p.link.mid) <= 1.96) return pos.link === p.link ? pos.y : p.y;
    if (abs(x - p.x) <= p.half + 0.12) return p.y;
    return terrainHeight(p, x);
  }
  function blocked(x, y, z, r = 0.23, h = 1.75) {
    validPosition(x, z);
    if (![y, r, h].every(Number.isFinite) || r <= 0 || h <= 0) throw RangeError('Invalid route bounds');
    return walls.some(
      (b) =>
        x + r > b.min.x &&
        x - r < b.max.x &&
        z + r > b.min.z &&
        z - r < b.max.z &&
        y + h > b.min.y &&
        y < b.max.y,
    );
  }
  function update(position, time = 0, progress = time / plan.duration, cue) {
    const { x, y = 0, z } = position;
    validPosition(x, z);
    if (!Number.isFinite(y)) throw RangeError('Invalid camera height');
    seek(time, progress, cue);
    light.at(x, y, z, time);
    lib.animate(time);
    const water = smooth(0.05, 1.12, -y + pos.y) * pos.sub;
    light.fog.color.copy(sky).lerp(new T.Color(0x117995), water);
    light.fog.near = near * (1 - 0.82 * water);
    light.fog.far = far * (1 - 0.55 * water);
    light.lighting.intensity = ambient * (1 - 0.35 * water);
    light.lighting.immersion = water;
    light.lighting.passage =
      pos.link.travel === 'hiddenTransition' ? smooth(-2, 2, pos.s - pos.link.mid) : -1;
    root.updateMatrixWorld(true);
  }
  function dispose() {
    if (released) return;
    released = true;
    mount.clear();
    for (const part of active.values()) {
      if (part.dispose) part.dispose();
      else freeTile(part.root);
    }
    active.clear();
    walls.length = 0;
    light.dispose();
    lib.dispose();
    root.removeFromParent();
    root.clear();
  }
  try {
    seek(0, 0);
  } catch (error) {
    dispose();
    throw error;
  }
  return {
    root,
    plan,
    model,
    set: { root, mount, seek, walls },
    tiles: active,
    prepareRoute: stream,
    ground,
    blocked,
    update,
    dispose,
    lighting: light.lighting,
    fog: light.fog,
    cameraAt: (u, aspect = 9 / 16, style, follow = false) =>
      travelView(plan, u, aspect, camera, style, follow),
    get position() {
      return pos;
    },
  };
}
