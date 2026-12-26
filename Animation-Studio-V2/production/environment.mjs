import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import { collider, sizeOf, centerOf, penetration } from './colliders.mjs';
import { solidMesh, inert, align, volumes } from './spatial.mjs';

const identity = new Matrix4();
const cell = (x) => Math.floor(x / 2);
function bins(box, visit) {
  const x = cell(box.min.x),
    z = cell(box.min.z),
    x1 = cell(box.max.x),
    z1 = cell(box.max.z);
  if (![x, z, x1, z1].every(Number.isSafeInteger) || (x1 - x + 1) * (z1 - z + 1) > 256) return false;
  for (let i = x; i <= x1; i++) for (let j = z; j <= z1; j++) visit(i + '/' + j);
  return true;
}
function classify(name, box) {
  const { x, y, z } = sizeOf(box);
  const tag = name.match(
    /door|sash|window|bed|table|chair|shelf|stairs?|ladder|platform|deck|water|entry|exit|restricted/i,
  );
  if (tag) return tag[0].toLowerCase();
  if (y > 1.2 && Math.min(x, z) < 0.6) return 'wall';
  if (y < 0.45 && Math.min(x, z) > 0.35) {
    if (box.max.y < 0.25) return 'floor';
    if (box.min.y > 2.6) return 'ceiling';
    return 'platform';
  }
  return 'solid';
}
function index(parts) {
  const grid = new Map(),
    wide = [];
  for (const part of parts)
    if (
      !bins(part.box, (key) => {
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(part);
      })
    )
      wide.push(part);
  return {
    parts,
    query(box) {
      const matches = new Set(wide);
      if (!bins(box, (k) => grid.get(k)?.forEach((p) => matches.add(p)))) return parts;
      return matches;
    },
  };
}
function instances(mesh) {
  const parts = [];
  const meta = mesh.userData.physical ?? {};
  if (inert(meta.kind) || (!solidMesh(mesh) && !meta.size)) return parts;
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const local = meta.size
    ? new Box3().setFromCenterAndSize(
        new Vector3(...(meta.center ?? [0, 0, 0])),
        new Vector3(...meta.size),
      )
    : mesh.geometry.boundingBox;
  for (let i = 0; i < (mesh.isInstancedMesh ? mesh.count : 1); i++) {
    const matrix = new Matrix4();
    if (mesh.isInstancedMesh) mesh.getMatrixAt(i, matrix);
    const box = local.clone().applyMatrix4(matrix);
    const dim = sizeOf(box);
    if (!meta.size && (Math.max(dim.x, dim.y, dim.z) < 0.12 || Math.min(dim.x, dim.y, dim.z) < 0.009))
      continue;
    const name = (mesh.parent?.name ?? '') + ' ' + mesh.name;
    const label = mesh.parent?.isGroup && mesh.parent.parent?.isGroup ? name : mesh.name;
    parts.push({
      node: mesh,
      matrix,
      box,
      local,
      id: mesh.uuid + '/' + i,
      kind: meta.surface ?? classify(label, box),
      layer: meta.layer ?? 1,
      mask: meta.mask ?? 0x7fffffff,
      shape: meta.shape,
      name,
    });
  }
  return parts;
}
function solids(rows) {
  return index(
    rows.map((b) => {
      const box = b.isBox3
        ? b
        : new Box3(
            new Vector3(b.x - b.hx, b.min, b.z - b.hz),
            new Vector3(b.x + b.hx, b.max, b.z + b.hz),
          );
      return {
        box,
        local: box,
        matrix: identity,
        id: b,
        kind: classify('', box),
        layer: 1,
        mask: 0x7fffffff,
      };
    }),
  );
}
// Spatial hashes stay in mesh space. Moving the hull invalidates no static cells.
export function analyzeEnvironment(world, scene, items) {
  const cache = new WeakMap(),
    groups = new Map(),
    previous = new Map();
  const mount = world.set?.mount ?? scene;
  const excluded = new Set([...items.values()].map((row) => row.root));
  const duplicates = new Set();
  const ignored = /blossom|particle|spray|dust|debris|shadow|smoke|spark|inrush|rising water/i;
  function add(node, source, make, matrix = identity, version = 0) {
    let entry = cache.get(source);
    if (!entry || entry.version !== version) {
      entry = { data: make(), version };
      cache.set(source, entry);
    }
    if (!entry.data.parts.length) return;
    const before = previous.get(node);
    const moving = before && !before.equals(matrix);
    groups.set(node, {
      ...entry.data,
      matrix: matrix.clone(),
      inverse: matrix.clone().invert(),
      before: moving ? before : null,
    });
  }
  function visit(node) {
    if (node.userData.physicalId && !excluded.has(node) && items.has(node.userData.physicalId))
      duplicates.add(node.userData.physicalId);
    if (
      !node.visible ||
      excluded.has(node) ||
      node === mount ||
      ignored.test(node.name) ||
      node.userData.visualOnly ||
      inert(node.userData.physical?.kind)
    )
      return;
    if (node.isMesh)
      add(node, node, () => index(instances(node)), node.matrixWorld, node.instanceMatrix?.version);
    for (const child of node.children) visit(child);
  }
  function refresh() {
    duplicates.clear();
    previous.clear();
    for (const [key, g] of groups) previous.set(key, g.matrix.clone());
    groups.clear();
    if (world.plan) {
      const walls = world.set.walls;
      add(walls, walls, () => solids(walls), identity, walls[0]);
    } else if (world.set) visit(world.set.root);
    for (const tile of world.tiles?.values() ?? []) {
      const list = tile.userData?.solids;
      if (list?.length) add(tile, list, () => solids(list));
    }
    for (const child of scene.children) if (child !== world.root) visit(child);
    if (mount !== scene) for (const child of mount.children) visit(child);
    // Exterior sets have no interior mount. Include authored slabs and passage frames.
    for (const root of world.aerial?.sets.values()??[]) if(root.parent!==mount)visit(root);
  }
  function query(region) {
    const found = [];
    for (const group of groups.values()) {
      const { matrix, inverse, before } = group;
      const local = region?.clone().applyMatrix4(inverse);
      if (before && local) local.union(region.clone().applyMatrix4(before.clone().invert()));
      for (const p of local ? group.query(local) : group.parts) {
        if (local && !local.intersectsBox(p.box)) continue;
        const transform = new Matrix4().multiplyMatrices(matrix, p.matrix);
        const body = collider(p.local, transform, p.shape);
        found.push({
          ...p,
          box: body.box,
          body,
          transform,
          dimensions: sizeOf(body.box),
          point: centerOf(body.box),
          previous: before
            ? collider(p.local, new Matrix4().multiplyMatrices(before, p.matrix), p.shape)
            : body,
        });
      }
    }
    return found;
  }
  function surfaces(region) {
    if (!groups.size) refresh();
    const list = query(region);
    for (const [id, row] of items) {
      const { physical: p, root } = row;
      if (!root.visible || inert(p.kind) || (region && !region.intersectsBox(p.occupancy))) continue;
      const box = p.world;
      list.push({
        id,
        kind: row.desc.type ?? 'actor',
        box,
        point: centerOf(box),
        dimensions: sizeOf(box),
        transform: root.matrixWorld.clone(),
        anchors: row.asset?.anchors,
        clearance: p.clearance,
      });
    }
    return list;
  }
  // Choose a mark once in the original assembly. Re-solving against a later
  // camera sample would jump between platforms when their extents change.
  function findSpace(row, spec) {
    const p = row.physical,
      root = row.root;
    const candidates = query().filter(
      (s) =>
        s.node &&
        s.kind === spec.surface &&
        s.layer & p.mask &&
        p.layer & s.mask &&
        (!p.surfaces || p.surfaces.includes(s.kind)),
    );
    candidates.sort((a, b) => b.dimensions.x * b.dimensions.z - a.dimensions.x * a.dimensions.z);
    for (const s of candidates) {
      const scale = new Vector3(),
        rotation = new Quaternion(),
        origin = new Vector3();
      s.transform.decompose(origin, rotation, scale);
      const size = sizeOf(s.local).multiply(scale);
      const wall = spec.relation === 'against';
      const turn = wall && size.x < size.z ? Math.PI / 2 : 0;
      const frame = new Matrix4().compose(
        centerOf(s.local).applyMatrix4(s.transform),
        rotation.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn)),
        new Vector3(1, 1, 1),
      );
      const w = turn ? size.z : size.x,
        d = turn ? size.x : size.z;
      if (w < p.size.x * row.desc.scale || (!wall && d < p.size.z * row.desc.scale)) continue;
      const offsets = spec.offset
        ? [spec.offset]
        : [
            [0, 0, 0],
            [w / 4, 0, 0],
            [-w / 4, 0, 0],
            [0, 0, d / 4],
            [0, 0, -d / 4],
          ];
      for (const offset of offsets) {
        const mark = new Vector3(...offset);
        mark.y += wall ? -size.y / 2 : size.y / 2;
        if (wall) mark.z += d / 2 + (p.size.z * row.desc.scale) / 2 + p.clearance;
        root.quaternion
          .copy(root.parent.getWorldQuaternion(new Quaternion()).invert())
          .multiply(rotation);
        root.rotateY(row.desc.yaw);
        align(root, p.base, mark.applyMatrix4(frame));
        const box = p.local.clone().applyMatrix4(frame.clone().invert().multiply(root.matrixWorld));
        if (
          box.min.x < -w / 2 ||
          box.max.x > w / 2 ||
          (!wall && (box.min.z < -d / 2 || box.max.z > d / 2))
        )
          continue;
        const body = collider(
          p.local.clone().expandByScalar(p.clearance / row.desc.scale),
          root.matrixWorld,
        );
        if (
          query(body.box).some(
            (part) => part.id !== s.id && penetration(body, part.body) > p.tolerance + p.clearance,
          )
        )
          continue;
        if (
          [...items.values()].some(
            (other) =>
              other !== row &&
              other.root.visible &&
              !inert(other.physical.kind) &&
              volumes(other).some((v) => penetration(v, body) > p.tolerance),
          )
        )
          continue;
        return {
          target: { root: s.node, desc: { id: s.kind } },
          relation: spec.relation,
          relative: s.node.matrixWorld.clone().invert().multiply(root.matrixWorld),
        };
      }
    }
    throw RangeError('Layout adjustment required for ' + row.desc.id + ' — no clear ' + spec.surface);
  }
  return { mount, refresh, query, surfaces, findSpace, duplicates, ground: world.ground };
}
