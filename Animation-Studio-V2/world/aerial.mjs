import { batch, library, freeTile } from './kit.mjs';
import { Box3, Raycaster, Vector3, Group } from 'three';

// One repeatable origin survey. A world name never certifies a flight.
export function auditWorld(world) {
  const w = world.model,
    walls = world.set?.walls ?? [];
  const scene = world.root;
  scene.updateMatrixWorld(true);
  const meshes = [],
    roof = [],
    ground = [],
    water = [];
  let instances = 0,
    invalid = 0;
  scene.traverseVisible((node) => {
    if (!node.isMesh || !node.material.visible || node.material.depthWrite === false) return;
    if (!node.matrixWorld.elements.every(Number.isFinite)) invalid++;
    meshes.push(node);
    instances += node.isInstancedMesh ? node.count : 1;
    if (/roof|pitched|hipped|mansard|leanTo|shingle/i.test(node.name)) roof.push(node);
    if (/ground|terrain/i.test(node.name)) ground.push(node);
    if (/water|ocean/i.test(node.name)) water.push(node);
  });
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 140);
  const heights = [],
    surfaceHits = [];
  const round = (y) => Number(y.toFixed(2));
  for (const x of [-5, 0, 5])
    for (const z of [-5, 0, 5]) {
      ray.ray.origin.set(x, 70, z);
      const hits = ray.intersectObjects(meshes, false);
      const hit = hits[0];
      heights.push(hit ? round(hit.point.y) : null);
      surfaceHits.push(hit?.object.name || null);
    }
  const clearances = [];
  ray.ray.direction.set(0, 1, 0);
  for (const x of [-3, 0, 3]) {
    const base = world.ground(x, 0);
    ray.ray.origin.set(x, base + 0.1, 0);
    const hit = ray.intersectObjects(meshes, false)[0];
    clearances.push(hit ? round(hit.point.y - base) : null);
  }
  const shell = new Box3();
  for (const node of meshes) if (!/sky|cloud|fog|light/i.test(node.name)) shell.expandByObject(node);
  const extent = shell.getSize(new Vector3()).toArray().map(round);
  const gaps = heights.filter((y) => y === null).length;
  const indoor = !!(w.room || w.interior || w.underground || w.belowDeck || w.vehicle);
  const status =
    !meshes.length || invalid
      ? 'UNVERIFIED'
      : indoor
        ? 'INTERIOR_ONLY'
        : gaps || ((w.sea || w.preset === 'openSea') && !water.length)
          ? 'ADAPTATION_REQUIRED'
          : 'AERIAL_LIMITED';
  return {
    status,
    meshes: meshes.length,
    instances,
    walls: walls.length,
    roofGroups: roof.length,
    ground: ground.length,
    water: water.length,
    invalid,
    gaps,
    heights,
    surfaceHits,
    clearances,
    extent,
    shadowCasters: meshes.filter((n) => n.castShadow).length,
    shadowReceivers: meshes.filter((n) => n.receiveShadow).length,
    review: indoor
      ? 'Measure an opening or use a built section'
      : w.sea || w.preset === 'openSea'
        ? 'Inspect hull, water and horizon'
        : 'Verify the actual frustum, roof backs and swept route',
  };
}

function vector(values, n, positive = false) {
  if (
    !Array.isArray(values) ||
    values.length !== n ||
    !values.every((v) => Number.isFinite(v) && (!positive || v > 0))
  )
    throw RangeError('Invalid aerial dimensions or location');
  return values;
}
function group(parent, name, at, yaw = 0) {
  if (!Number.isFinite(yaw)) throw RangeError('Invalid heading');
  const g = new Group();
  g.name = name;
  g.position.fromArray(vector(at, 3));
  g.rotation.y = yaw;
  parent.add(g);
  return g;
}

// Install once per session. Positions and sizes are measured in the parent's local metres.
export function installAerialSet(
  world,
  id,
  {
    parent = world.set?.mount ?? world.root,
    at = [0, 0, 0],
    yaw = 0,
    parts = [],
    openings = [],
    anchors = {},
  } = {},
) {
  const state = (world.aerial ??= {
    sets: new Map(),
    anchors: new Map(),
    openings: new Map(),
    solids: [],
    lib: world.aerialLibrary ?? library(world.model.seed ?? 42, 'morning', world.model),
  });
  if (state.sets.has(id)) return state.sets.get(id);
  const root = group(parent, id, at, yaw);
  const solids = [],
    sockets = new Map(),
    passages = new Map();
  function socket(key, node) {
    if (!key || sockets.has(key) || state.anchors.has(key))
      throw RangeError('Duplicate aerial anchor ' + key);
    sockets.set(key, node);
    return node;
  }
  function block(node, kind, pos, size, color = 0xb3977b, material = 'plain') {
    const b = batch(state.lib, 0);
    b.box(color, ...vector(pos, 3), ...vector(size, 3, true), material);
    b.finish(node);
    solids.push({
      node,
      kind,
      box: new Box3().setFromCenterAndSize(new Vector3(...pos), new Vector3(...size)),
    });
  }
  try {
    for (const [key, v] of Object.entries(anchors)) socket(key, group(root, key, v));
    for (const part of parts) {
      const { kind, at, size, color, material, yaw } = part;
      const node = group(root, kind, at, yaw);
      block(node, kind, [0, 0, 0], size, color, material);
      if (part.id) socket(part.id, node);
    }
    for (const o of openings) {
      const [w, h] = vector(o.size, 2, true),
        [W, H] = vector(o.span, 2, true);
      const depth = o.depth ?? 0.22;
      if (!(W > w && H > h) || !['window', 'door', 'hatch', 'section'].includes(o.kind))
        throw RangeError('Invalid opening ' + o.id);
      const node = socket(o.id, group(root, o.id, o.at, o.yaw));
      if (o.kind === 'hatch') node.rotateX(-Math.PI / 2);
      const door = o.kind === 'door';
      for (const sign of [-1, 1]) {
        block(
          node,
          'frame',
          [(sign * (W + w)) / 4, door ? (H - h) / 2 : 0, 0],
          [(W - w) / 2, H, depth],
          o.color,
        );
        if (!door || sign === 1)
          block(
            node,
            'frame',
            [0, door ? H / 2 : (sign * (H + h)) / 4, 0],
            [w, (H - h) / (door ? 1 : 2), depth],
            o.color,
          );
      }
      const panel = group(node, 'panel', [0, 0, 0]);
      if (o.sealed || o.kind === 'section')
        block(panel, o.sealed ? 'glass' : 'section', [0, 0, 0], [w, h, depth], o.sealed ? 0x8bcad6 : o.color);
      passages.set(o.id, { ...o, node, panel, depth });
    }
  } catch (err) {
    freeTile(root);
    throw err;
  }
  state.sets.set(id, root);
  for (const [k, v] of sockets) state.anchors.set(k, v);
  for (const [k, v] of passages) state.openings.set(k, v);
  state.solids.push(...solids);
  return root;
}

export function seekSections(world, flight, time) {
  if (!world.aerial) return;
  for (const [key, o] of world.aerial.openings)
    if (o.kind === 'section') {
      o.panel.visible = !(
        flight?.section === key &&
        time >= flight.start &&
        (flight.openThroughHold || time < flight.end)
      );
    }
}
export function disposeAerial(world) {
  if (!world.aerial) return;
  for (const root of world.aerial.sets.values()) freeTile(root);
  if (world.aerial.lib !== world.aerialLibrary) world.aerial.lib.dispose();
  delete world.aerial;
}
