import { Box3, Group, Matrix4, Quaternion, Vector3 } from 'three';
import { isEffect } from '../world/accents.mjs';
import { bounds, centerOf, sizeOf, collider, capsule, penetration } from './colliders.mjs';

const Y = new Vector3(0, 1, 0);
export const position = (node) => node.getWorldPosition(new Vector3());
export const inert = (kind) => ['effect', 'decorative', 'trigger', 'liquid'].includes(kind);
export function solidMesh(node) {
  return (
    node.isMesh &&
    !node.isSprite &&
    !node.userData.visualOnly &&
    [node.material]
      .flat()
      .some(
        (m) =>
          m?.visible &&
          m.depthWrite &&
          !m.transparent &&
          m.opacity >= 0.98 &&
          !isEffect(m.name) &&
          !['shade', 'leaf', 'spray', 'water', 'cascade'].includes(m.name),
      )
  );
}
export function geometryBounds(root) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert(),
    result = new Box3();
  root.traverseVisible((node) => {
    if (!solidMesh(node)) return;
    const geometry = node.isInstancedMesh ? node : node.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    result.union(
      geometry.boundingBox
        .clone()
        .applyMatrix4(new Matrix4().multiplyMatrices(inverse, node.matrixWorld)),
    );
  });
  return result;
}
function addAnchor(row, name, point, override = false) {
  const anchors = row.asset.anchors;
  if (!override && anchors.has(name)) return;
  const node = new Group();
  node.name = name;
  node.position.copy(point);
  row.root.add(node);
  anchors.set(name, node);
}
export function describe(row, vehicle = false) {
  const { root, desc, asset, actor } = row;
  const config = { ...root.userData.physical, ...desc.physical };
  const profile = actor?.profile;
  const height = profile && (profile.legs + 2.15) * profile.height;
  const raw = actor
    ? bounds(
        new Vector3(0, height / 2, 0),
        new Vector3(0.64 * profile.height, height, 0.54 * profile.height),
      )
    : geometryBounds(root);
  const empty = raw.isEmpty();
  if (empty && asset) raw.copy(asset.bounds);
  const size = config.size ? new Vector3(...config.size) : sizeOf(raw);
  const center = config.center ? new Vector3(...config.center) : centerOf(raw);
  const local = bounds(center, size);
  const base = config.base ? new Vector3(...config.base) : new Vector3(center.x, local.min.y, center.z);
  if (asset) {
    addAnchor(row, 'base', base);
    for (const [name, p] of Object.entries(config.anchors ?? {}))
      addAnchor(row, name, new Vector3(...p), true);
    const seat = asset.anchors.get('seat');
    if (seat && !vehicle) {
      const point = root.worldToLocal(position(seat));
      addAnchor(row, 'backrest', new Vector3(point.x, (point.y + local.max.y) / 2, local.min.z));
      addAnchor(row, 'footrest', new Vector3(point.x, base.y, local.max.z));
    }
    const lid = root.getObjectByName('lid');
    if (lid && !asset.anchors.has('lid')) asset.anchors.set('lid', lid);
    const surface = asset.anchors.get('surface');
    if (
      surface &&
      !seat &&
      root.worldToLocal(position(surface)).y < local.max.y - 0.05 &&
      !asset.anchors.has('inside')
    )
      asset.anchors.set('inside', surface);
    for (const [name, source] of Object.entries({
      handle: 'grip',
      doorHandle: 'door',
      steeringWheel: 'wheelR',
      impact: 'tip',
      attachment: 'grip',
      opening: 'inside',
    })) {
      if (!asset.anchors.has(name) && asset.anchors.has(source))
        asset.anchors.set(name, asset.anchors.get(source));
    }
  }
  const kind = config.kind ?? (empty ? 'effect' : actor || vehicle ? 'kinematic' : 'static');
  const panels = asset?.panels?.slice()??[];
  if (asset && !asset.panels && !config.shape)
    root.traverse((node) => {
      if (node.name === 'Panel' && node.isGroup) panels.push({ node, box: geometryBounds(node) });
    });
  const tolerance =
    config.tolerance ?? Math.min(0.05, Math.max(0.008, Math.min(...size.toArray()) * 0.08));
  return {
    kind,
    vehicle,
    shape: actor ? 'capsule' : 'obb',
    layer: 1,
    mask: 0x7fffffff,
    gravity: 9.81,
    mass: 1,
    friction: 0.42,
    restitution: 0.12,
    buoyancy: 0,
    clearance: 0,
    support: !inert(kind),
    ...config,
    tolerance,
    local,
    base,
    size,
    center,
    panels,
    get world() {
      return local.clone().applyMatrix4(root.matrixWorld);
    },
    get scale() {
      return root.getWorldScale(new Vector3());
    },
    get occupancy() {
      return this.world.expandByScalar(this.clearance);
    },
  };
}
export function volumes(row) {
  const { actor, root, physical: p } = row;
  if (!actor) {
    if(row.asset.panels?.length){
      const result=[];
      for(const {node,index,box} of row.asset.panels){
        let parent=node;
        while(parent&&parent!==root&&parent.visible)parent=parent.parent;
        if(parent!==root)continue;
        const transform=new Matrix4();
        node.getMatrixAt(index,transform);
        transform.premultiply(node.matrixWorld);
        result.push(collider(box,transform,'obb',node.parent.name));
      }
      return result;
    }
    if (p.panels.length)
      return p.panels.map(({ box, node }) => collider(box, node.matrixWorld, 'obb', node.name));
    const anchors = row.asset.anchors;
    if (!row.desc.physical?.shape && anchors.has('guard') && anchors.has('tip')) {
      const guard = position(anchors.get('guard'));
      const tip = position(anchors.get('tip')),
        scale = Math.abs(p.scale.y);
      const pommel = root.localToWorld(new Vector3(0, p.local.min.y, 0));
      const width = Math.min(p.size.x, p.size.z);
      return [
        capsule(pommel, guard, width * 0.13 * scale, 'handle'),
        capsule(guard, tip, width * 0.115 * scale, 'edge'),
        collider(
          bounds(root.worldToLocal(guard.clone()), new Vector3(width, width * 0.13, width)),
          root.matrixWorld,
          'obb',
          'guard',
        ),
      ];
    }
    if (p.parts)
      return p.parts.map((part, i) =>
        collider(
          bounds(new Vector3(...(part.center ?? [0, 0, 0])), new Vector3(...part.size)),
          root.matrixWorld,
          part.shape,
          String(i),
        ),
      );
    return [collider(p.local, root.matrixWorld, p.shape)];
  }
  const scale = actor.profile.height * Math.abs(p.scale.y);
  const head = position(actor.head),
    chest = position(actor.left.shoulder).lerp(position(actor.right.shoulder), 0.5);
  // The face floats forward on an illustrated layer. The skull sits on the spine.
  const up = new Vector3(0, 1, 0).transformDirection(root.matrixWorld);
  head.copy(chest.clone().addScaledVector(up, head.clone().sub(chest).dot(up)));
  const hips = position(actor.left.hip).lerp(position(actor.right.hip), 0.5);
  const list = [capsule(head, head, 0.32 * scale, 'head'), capsule(hips, chest, 0.215 * scale, 'torso')];
  for (const limb of [actor.left, actor.right]) {
    const foot = position(limb.foot),
      hand = position(limb.hand);
    list.push(
      capsule(position(limb.shoulder), hand, 0.038 * scale, limb.hand.name + 'Arm'),
      capsule(hand, hand, 0.052 * scale, limb.hand.name),
      capsule(position(limb.hip), foot, 0.035 * scale, limb.foot.name + 'Leg'),
      capsule(foot, foot, 0.05 * scale, limb.foot.name),
    );
  }
  return list;
}
export function align(root, local, point) {
  const dest = root.parent.worldToLocal(point.clone());
  root.position.copy(dest.sub(local.clone().multiply(root.scale).applyQuaternion(root.quaternion)));
  root.updateWorldMatrix(true, true);
}

function place(row, target, place) {
  const { relation, offset = [0, 0, 0] } = place;
  const { physical: p, root } = row;
  const t = target.physical;
  if (p.surfaces && !p.surfaces.includes(target.desc.type ?? target.desc.model))
    return 'incompatible surface';
  if (!target.root.visible || inert(t.kind)) return 'support missing';
  const anchor =
    place.anchor ?? { on: 'surface', inside: 'inside', seat: 'seat', attached: 'attachment' }[relation];
  const socket = target.asset?.anchors.get(anchor) ?? target.root.getObjectByName(anchor ?? '__none__');
  if (anchor && !socket && (place.anchor || relation !== 'on')) return 'missing ' + anchor;
  const parent = socket ?? target.root;
  const q = root.parent
    .getWorldQuaternion(new Quaternion())
    .invert()
    .multiply(parent.getWorldQuaternion(new Quaternion()));
  root.quaternion.copy(q).multiply(new Quaternion().setFromAxisAngle(Y, row.desc.yaw));
  const dest = new Vector3(...offset);
  if (!socket) {
    dest.add(t.base);
    if (relation === 'on') dest.y = t.local.max.y + offset[1];
    else
      dest.z +=
        (relation === 'behind' ? -1 : 1) *
        (t.size.z / 2 + ((p.size.z * row.desc.scale) / 2 + p.clearance) / target.desc.scale);
  }
  const base = p.base.clone();
  if (['behind', 'against'].includes(relation)) base.x = 0;
  if (relation === 'seat' && row.actor)
    base.y += row.actor.profile.legs * row.actor.profile.height * 0.56;
  if (relation === 'attached') {
    const grip = row.asset?.anchors.get('attachment');
    if (grip) base.copy(root.worldToLocal(position(grip)));
  }
  align(root, base, parent.localToWorld(dest));
  const relative = new Matrix4().multiplyMatrices(
    target.root.matrixWorld.clone().invert(),
    root.matrixWorld,
  );
  if (['on', 'inside'].includes(relation)) {
    const box = p.local.clone().applyMatrix4(relative);
    for (const axis of ['x', 'z'])
      if (box.min[axis] < t.local.min[axis] - 1e-5 || box.max[axis] > t.local.max[axis] + 1e-5)
        return 'insufficient width or depth';
    if (
      relation === 'inside' &&
      (box.min.y < t.local.min.y - 0.001 || box.max.y > t.local.max.y + 0.001)
    )
      return 'insufficient height';
    if (relation === 'on' && Math.abs(offset[1]) > p.tolerance) return 'vertical gap on support';
  }
  return null;
}

export function placementPlan(items, environment) {
  const order = [],
    stack = new Set(),
    done = new Set();
  function visit(row) {
    if (done.has(row) || !row.desc.place) return;
    if (stack.has(row)) throw RangeError('Cyclic placement ' + row.desc.id);
    stack.add(row);
    const spec = row.desc.place;
    const targets = spec.surface
      ? []
      : [spec.target, ...(spec.alternatives ?? [])].map((id) => items.get(id));
    targets.forEach(visit);
    order.push({ row, spec, targets });
    done.add(row);
    stack.delete(row);
  }
  items.forEach(visit);
  if (order.some((entry) => entry.spec.surface)) {
    for (const row of items.values()) row.update(0);
    environment.refresh();
    for (const { row, spec } of order) if (spec.surface) row.mark = environment.findSpace(row, spec);
  }
  return (people, t, after = false, final = false) => {
    for (const { row, spec, targets } of order) {
      if (after && (row.dynamicState || people.some((person) => person.carryAt?.(t)?.object === row))) {
        row.support = null;
        continue;
      }
      if (final) {
        if (!row.support?.target.root.visible || !row.root.parent) continue;
        row.root.updateMatrix();
        if (!row.support.local.equals(row.root.matrix)) continue;
      } else if (after && row.actor) continue;
      if (row.mark) {
        const { root } = row;
        const { target, relative } = row.mark;
        target.root.updateWorldMatrix(true, false);
        root.parent.updateWorldMatrix(true, false);
        root.parent.matrixWorld
          .clone()
          .invert()
          .multiply(target.root.matrixWorld)
          .multiply(relative)
          .decompose(root.position, root.quaternion, root.scale);
        root.updateWorldMatrix(true, true);
        row.support = { ...row.mark, local: root.matrix.clone() };
        continue;
      }
      let reason;
      for (const target of targets) {
        reason = place(row, target, spec);
        if (!reason && targets.length > 1) {
          const body = collider(row.physical.local, row.root.matrixWorld);
          for (const other of items.values()) {
            if (
              other === row ||
              other === target ||
              inert(other.physical.kind) ||
              !other.root.visible ||
              other.desc.place?.target === row.desc.id
            )
              continue;
            if (volumes(other).some((v) => penetration(body, v) > row.physical.tolerance)) {
              reason = 'blocked by ' + other.desc.id;
              break;
            }
          }
        }
        if (!reason) {
          row.support = {
            target,
            relation: spec.relation,
            local: row.root.matrix.clone(),
            relative: target.root.matrixWorld.clone().invert().multiply(row.root.matrixWorld),
          };
          break;
        }
      }
      if (reason) throw RangeError('Layout adjustment required for ' + row.desc.id + ' — ' + reason);
    }
  };
}
