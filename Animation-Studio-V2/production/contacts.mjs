import { Vector3 } from 'three';
import { position, inert } from './spatial.mjs';

export function handContact(row) {
  const { object, hand } = row.held;
  const a = row.sample.action;
  const anchors = object.asset.anchors;
  const left = position(row.actor.left.hand),
    right = position(row.actor.right.hand);
  const point = hand === 'both' ? left.clone().lerp(right, 0.5) : hand === 'L' ? left : right;
  const grip = anchors.get('grip');
  const delta = grip ? point.clone().sub(position(grip)) : null;
  let distance = delta?.length() ?? Infinity;
  if (hand === 'both') {
    const gap = Math.min(0.36, object.asset.bounds.getSize(new Vector3()).x * object.desc.scale * 0.45);
    for (const [key, sign, p] of [
      ['leftGrip', -1, left],
      ['rightGrip', 1, right],
    ]) {
      const goal = anchors.has(key)
        ? position(anchors.get(key))
        : point.clone().add(new Vector3(sign * gap, 0, 0));
      distance = Math.max(distance, p.distanceTo(goal));
    }
  }
  const acquiring =
    [
      'pickUp',
      'lift',
      'grab',
      'catch',
      'receive',
      'present',
      'give',
      'drink',
      'eat',
      'usePhone',
      'write',
      'pour',
      'chop',
      'stir',
      'scoop',
    ].includes(a.value) && a.u < (['pickUp', 'lift'].includes(a.value) ? 0.37 : 0.15);
  return { delta, distance, acquiring, point };
}

export function allowed(doc, time, type, id, other) {
  return doc.exceptions?.some(
    (e) =>
      e.type === type &&
      time >= e.start &&
      time <= e.end &&
      ((e.id === id && (other == null || e.other === other)) ||
        (other != null && e.id === other && e.other === id)),
  );
}

export function groundGap(row, world, mount) {
  const p = row.physical;
  const point = mount.worldToLocal(row.root.localToWorld(p.base.clone()));
  if (
    row.asset &&
    !row.desc.physical?.base &&
    (row.root.scale.y < 0 ||
      Math.abs(row.root.rotation.x) + Math.abs(row.root.rotation.z) > 1e-6 ||
      row.root.parent !== mount)
  ) {
    const matrix = mount.matrixWorld.clone().invert().multiply(row.root.matrixWorld);
    point.y = p.local.clone().applyMatrix4(matrix).min.y;
  }
  const floor = world.ground(point.x, point.z, row.sample.floor ?? row.sample.floorAtStart);
  return { point, floor, gap: point.y - floor };
}
export function airborne(row) {
  return (
    /jump|swim|fly|dive|float|climb|fall|kick|leap/i.test(row.sample.action?.value) ||
    ['swing', 'float', 'tension', 'bury', 'sink', 'dig'].includes(row.sample.physics?.value)
  );
}

// One bounded correction per independent constraint. The final audit re-tests
// every affected pair. Never carry an incremental correction across seeks.
export function reconcile(items, people, world, mount, doc, time) {
  const repairs = [];
  const owners = new Map();
  for (const person of people) {
    if (!person.held?.object?.asset) continue;
    const object = person.held.object;
    owners.set(object, person);
    const { distance, delta, acquiring } = handContact(person);
    if (
      !acquiring &&
      distance > 1e-5 &&
      distance <= Math.min(0.04, object.physical.tolerance * 1.5) &&
      object.root.parent
    ) {
      const { root } = object;
      const now = position(root);
      root.position.copy(root.parent.worldToLocal(now.add(delta)));
      root.updateWorldMatrix(true, true);
      repairs.push({ id: object.desc.id, type: 'grip alignment', distance });
    }
  }
  for (const row of items.values()) {
    const { root, physical: p, desc, sample } = row;
    const owner = owners.get(row);
    row.owner = owner?.desc.id;
    row.transferTo = owner?.sample.action.event?.handoff;
    const approach = row.links?.some(
      (e) => e.approach && e.action === 'walk' && time >= e.time && time < e.time + e.duration,
    );
    const releasing = row.releases?.some((e) => time >= e.time && time < e.time + 1 / doc.fps);
    row.contact = owner
      ? handContact(owner).acquiring
        ? 'grasping'
        : owner.sample.action.event?.handoff
          ? 'transferring'
          : 'held'
      : approach
        ? 'approaching'
        : releasing
          ? 'releasing'
          : row.broken
            ? 'broken'
            : (row.dynamicState ??
              (row.support?.relation === 'attached'
                ? 'attached'
                : row.support
                  ? 'supported'
                  : p.support
                    ? 'resting'
                    : 'free'));
    if (
      !root.parent ||
      owner ||
      inert(p.kind) ||
      row.support ||
      !p.support ||
      p.vehicle ||
      airborne(row) ||
      sample.physics?.value ||
      row.dynamicState ||
      !root.visible ||
      allowed(doc, time, 'airborne', desc.id) ||
      (row.actor && !['idle', 'talk', 'walk', 'run'].includes(sample.action.id))
    )
      continue;
    if (!root.matrixWorld.elements.every(Number.isFinite)) continue;
    let surfaceRepair;
    for (const support of items.values()) {
      const surface = support.asset?.anchors.get('surface');
      if (!surface || support===row || !support.root.visible || support.owner ||
          support.root.parent!==root.parent) continue;
      support.root.updateWorldMatrix(true,true);
      root.updateWorldMatrix(true,true);
      const baseWorld=root.localToWorld(p.base.clone());
      const local=surface.worldToLocal(baseWorld.clone());
      const bounds=support.physical.local;
      if (Math.abs(local.y)>Math.min(.05,p.tolerance*2) ||
          local.x<bounds.min.x-p.tolerance || local.x>bounds.max.x+p.tolerance ||
          local.z<bounds.min.z-p.tolerance || local.z>bounds.max.z+p.tolerance) continue;
      const expected=surface.localToWorld(new Vector3(local.x,0,local.z));
      const delta=expected.sub(baseWorld);
      if (delta.length()>.06) continue;
      const corrected=root.parent.localToWorld(root.position.clone()).add(delta);
      root.position.copy(root.parent.worldToLocal(corrected));
      root.updateWorldMatrix(true,true);
      row.support={target:support,relation:'on',
        relative:support.root.matrixWorld.clone().invert().multiply(root.matrixWorld)};
      surfaceRepair={id:desc.id,type:'surface alignment',distance:delta.length()};
      break;
    }
    if (surfaceRepair) {
      repairs.push(surfaceRepair);
      continue;
    }
    const { gap, point } = groundGap(row, world, mount);
    const tolerance = p.tolerance * Math.min(2, desc.scale);
    let offset = gap;
    if (gap > tolerance && !row.actor && root.parent === mount) {
      const base = mount.localToWorld(point);
      for (const other of items.values()) {
        if (
          other === row ||
          !other.asset ||
          !other.root.visible ||
          owners.has(other) ||
          inert(other.physical.kind) ||
          other.physical.kind === 'dynamic' ||
          other.root.parent !== mount ||
          !(p.layer & other.physical.mask) ||
          !(other.physical.layer & p.mask)
        )
          continue;
        const box = other.physical.local;
        const q = other.root.worldToLocal(base.clone());
        if (q.x < box.min.x || q.x > box.max.x || q.z < box.min.z || q.z > box.max.z) continue;
        const surface = other.asset.anchors.get('surface');
        const height = surface ? other.root.worldToLocal(position(surface)).y : box.max.y;
        const delta = (q.y - height) * other.root.scale.y;
        if (
          Math.abs(delta) < Math.abs(offset) &&
          Math.abs(other.root.rotation.x) + Math.abs(other.root.rotation.z) < 1e-6
        )
          offset = delta;
      }
    }
    if (Math.abs(offset) > 1e-5 && Math.abs(offset) <= tolerance && root.parent === mount) {
      root.position.y -= offset;
      root.updateWorldMatrix(true, true);
      repairs.push({
        id: desc.id,
        type: offset === gap ? 'ground alignment' : 'surface alignment',
        distance: Math.abs(offset),
      });
    }
  }
  return repairs;
}
