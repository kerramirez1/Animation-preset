import { Box3, Vector3 } from 'three';
import { capsule, envelope, penetration, swept } from './colliders.mjs';
import { position, volumes, inert } from './spatial.mjs';
import { groundGap, airborne, allowed } from './contacts.mjs';
import { seaLevel } from '../world/weather.mjs';

const seated = /^(sleep|wakeUp|lieOnBed|sitOnChair|standUp|enterVehicle|exitVehicle|brake|drive|steer)$/;
function deliberate(a, b) {
  if (
    a.row?.support?.relation === 'on' &&
    a.row.support.target === b.row &&
    b.row?.asset?.anchors.has('surface')
  )
    return true;
  if (
    a.owner === b.id ||
    (a.row?.support &&
      a.row.support.target === b.row &&
      ['seat', 'inside', 'attached'].includes(a.row.support.relation))
  )
    return true;
  if (!a.row?.actor || a.row.target !== b.row) return false;
  const action = a.row.sample.action.value;
  return seated.test(action) || /^(hug|carryInjured|rescue|struggle)$/.test(action);
}
function permitted(a, b, doc, time) {
  return (
    deliberate(a, b) ||
    deliberate(b, a) ||
    allowed(doc, time, 'overlap', a.id, b.id) ||
    allowed(doc, time, 'impact', a.id, b.id)
  );
}
function mask(a, b) {
  return !!(a.layer & b.mask && b.layer & a.mask);
}
function intendedContact(a, b, v, w) {
  if (
    v.part === 'edge' &&
    w.part === 'edge' &&
    a.row?.root.userData.edgeContact === b.row?.root.uuid &&
    b.row?.root.userData.edgeContact === a.row?.root.uuid
  )
    return true;
  if (!a.row?.actor || !v.part?.startsWith('hand')) return false;
  const action = a.row.sample.action;
  if (action.event?.handoff === b.id && w.part?.startsWith('hand')) return true;
  if (
    a.row.target === b.row &&
    /^(push|pull|reach|pressButton|openDoor|closeDoor|putDown|release|throw|dig|pullRope)$/.test(
      action.value,
    )
  )
    return action.value !== 'release' || action.elapsed < 0.16;
  if (b.row?.owner && b.row.transferTo === a.id && v.part.startsWith('handL')) return true;
  return false;
}
function overlap(a, b, oldA, oldB, limit, issue, other) {
  if (!mask(a, b)) return;
  const region = a.region;
  if (!region.intersectsBox(b.region)) return;
  for (const [i, v] of a.parts.entries()) {
    const last = oldA?.parts[i];
    for (const [j, w] of b.parts.entries()) {
      if (intendedContact(a, b, v, w) || intendedContact(b, a, w, v)) continue;
      const prior = oldB?.parts[j];
      const depth = penetration(v, w);
      const part = v.part ?? w.part ?? 'body';
      const threshold = Math.min(limit, Math.min(v.radius || Infinity, w.radius || Infinity) * 0.72);
      if (depth > threshold) {
        issue(
          'penetration',
          a.id,
          other,
          depth,
          'Clear solid volumes',
          part + ' intersects ' + (b.name || other),
          'Move the mark, use a measured compound shape or clear the path.',
        );
        return;
      }
      if (!last || !prior || depth || !envelope(last, v).intersectsBox(envelope(prior, w))) continue;
      if (penetration(last, prior) > 0 || swept(last, v, prior, w, threshold) == null) continue;
      issue(
        'swept collision',
        a.id,
        other,
        null,
        'Clear path between samples',
        part + ' crossed ' + (b.name || other),
        'Route around the obstacle or change the swing arc.',
      );
      return;
    }
  }
}
function state(id, row, parts, old) {
  const region = new Box3();
  parts.forEach((v, i) => region.union(old?.parts[i] ? envelope(old.parts[i], v) : v.box));
  return {
    id,
    row,
    parts,
    region,
    owner: row?.owner,
    layer: row?.physical.layer ?? 1,
    mask: row?.physical.mask ?? 0x7fffffff,
  };
}
function support(row, session, issue, time) {
  const { id } = row.desc,
    { physical: p, root, sample } = row;
  const { world, environment, doc, items } = session;
  const mount = environment.mount;
  const { point, floor, gap } = groundGap(row, world, mount);
  const action = sample.action.value;
  const tolerance = Math.min(0.1, Math.max(0.012, p.tolerance * Math.abs(p.scale.y)));
  if (row.actor && (world.model.marine || world.model.sea)) {
    const head = position(row.actor.head);
    if (head.y < seaLevel(head.x, head.z, time, world.model.amplitude) && !airborne(row))
      issue(
        'immersion',
        id,
        'water',
        null,
        'Head clear of water',
        'Submerged head',
        'Review swimming or flooding cues.',
        'WARNING',
      );
  }
  if (row.owner || !p.support || airborne(row) || allowed(doc, time, 'airborne', id)) return;
  if (row.support) {
    const { target, relative, relation } = row.support;
    const expected = target.root.matrixWorld.clone().multiply(relative);
    const error = Math.max(
      ...expected.elements.map((x, i) => Math.abs(x - root.matrixWorld.elements[i])),
    );
    if (!target.root.visible || !target.root.parent || error > tolerance)
      issue(
        'attachment',
        id,
        target.desc.id,
        error,
        'Stable local alignment',
        'Lost ' + relation + ' anchor',
        'Re-evaluate placement after moving the support.',
      );
    return;
  }
  if (row.actor && seated.test(action) && row.target?.asset?.anchors.has('seat')) {
    if (!row.target.root.visible)
      issue('seat', id, row.target.desc.id, null, 'Visible seat', 'Invisible seat', 'Restore the seat.');
    if (row.seatPosition && row.seatPosition.distanceTo(root.position) > tolerance)
      issue(
        'seat',
        id,
        row.target.desc.id,
        row.seatPosition.distanceTo(root.position),
        'Body follows the seat',
        'Lost seat alignment',
        'Recalculate the seat in local space after direction.',
      );
    return;
  }
  if (row.actor) {
    const feet = [row.actor.left, row.actor.right].map((l) => mount.worldToLocal(position(l.foot)));
    const lifts = feet.map((f) => f.y - world.ground(f.x, f.z, floor));
    const low = Math.min(...lifts);
    if (Math.abs(low) > Math.max(0.09, tolerance) && (!sample.leg || Math.abs(low) > 0.34))
      issue(
        'foot contact',
        id,
        'ground',
        low,
        'A planted sole',
        'Both feet above or a sole below ground',
        'Align planted feet with the actual terrain.',
      );
  }
  if (
    row.dynamicState === 'falling' ||
    row.dynamicState === 'floating' ||
    (['fall', 'bounce', 'impact', 'tumble'].includes(sample.physics?.value) && sample.physics.u < 1)
  )
    return;
  if (Math.abs(gap) <= tolerance) return;
  let nearest = gap;
  const base = mount.localToWorld(point.clone());
  const near = new Box3().setFromCenterAndSize(base, new Vector3(0.05, 0.25, 0.05));
  function consider(box, matrix) {
    const q = base.clone().applyMatrix4(matrix.clone().invert());
    if (q.x < box.min.x || q.x > box.max.x || q.z < box.min.z || q.z > box.max.z) return;
    const d = (q.y - box.max.y) * new Vector3().setFromMatrixColumn(matrix, 1).length();
    if (Math.abs(d) < Math.abs(nearest)) nearest = d;
  }
  for (const other of items.values())
    if (
      other !== row &&
      !other.actor &&
      other.root.visible &&
      !inert(other.physical.kind) &&
      !other.owner
    )
      consider(other.physical.local, other.root.matrixWorld);
  for (const s of environment.query(near)) consider(s.local, s.transform);
  if (Math.abs(nearest) > tolerance)
    issue(
      'support',
      id,
      'ground',
      nearest,
      'Physical base on a stable surface',
      nearest > 0 ? 'Unsupported base' : 'Below floor',
      'Use a compatible support, release or airborne action.',
    );
}

export function spatialAudit(session) {
  const { items, doc, environment } = session;
  const originals = new Map([...items].map(([id, row]) => [id, row.root]));
  const cameraKey = Symbol('camera');
  let prior = new Map(),
    previousTime;
  return function read(frame, index, issue, extra) {
    environment.refresh();
    const { camera, time } = frame;
    const dt = time - previousTime;
    const cut = doc.sequence.some((e) => e.cut && e.time > previousTime && e.time <= time);
    const sequential = !extra && dt > 0 && dt <= 1.001 / doc.fps;
    const states = new Map();
    for (const id of environment.duplicates)
      issue(
        'duplicate',
        id,
        null,
        null,
        'One physical instance',
        'Cloned identity',
        'Give independent props separate IDs.',
      );
    for (const [id, root] of originals) {
      const row = items.get(id);
      if (
        !row ||
        row.root !== root ||
        !root.parent ||
        !root.getWorldPosition(new Vector3()).toArray().every(Number.isFinite)
      ) {
        issue(
          'identity',
          id,
          null,
          null,
          'Stable root',
          'Missing or invalid object',
          'Keep the same parented instance.',
        );
        continue;
      }
      let attached = false,
        visible = true;
      for (let n = root; n; n = n.parent) {
        if (n === session.scene) attached = true;
        visible &&= n.visible;
      }
      const p = row.physical;
      if (inert(p.kind)) continue;
      if ((!attached || !visible) && !row.broken && !allowed(doc, time, 'break', id)) {
        issue(
          'missing',
          id,
          null,
          null,
          'Visible scene object',
          'Hidden or detached',
          'Check lifecycle and parent transforms.',
        );
        continue;
      }
      if (!visible) continue;
      let invalid = false;
      root.traverse((n) => {
        if (!n.matrixWorld.elements.every(Number.isFinite)) invalid = true;
      });
      if (invalid || Math.abs(root.matrixWorld.determinant()) < 1e-12) {
        issue(
          'transform',
          id,
          null,
          null,
          'Finite invertible pose',
          'Invalid transform',
          'Check scale, rotation and rig inputs.',
        );
        continue;
      }
      const transition = doc.exceptions?.some(
        (e) => e.type === 'transition' && e.id === id && e.start > previousTime && e.start <= time,
      );
      const last = sequential && !transition ? prior.get(id) : undefined;
      const panels=row.asset?.panels;
      if(panels?.length&&(p.panels.length!==panels.length||panels.some((part,k)=>
          p.panels[k]!==part||part.index>=part.node.count||!root.getObjectById(part.node.id))))
        issue('collider',id,null,null,'Mounted moving parts','Stale collider','Rebuild the joint from its current geometry.');
      const s = state(id, row, volumes(row), last);
      s.point = position(root);
      s.parent = root.parent;
      s.scale = p.scale;
      s.rotation = root.quaternion.clone();
      s.visible = visible;
      s.tolerance = Math.max(0.012, Math.min(0.08, p.tolerance * Math.abs(s.scale.y)));
      s.last = last;
      if (last) {
        const distance = last.point.distanceTo(s.point);
        const speed = distance / dt;
        s.velocity = s.point.clone().sub(last.point).divideScalar(dt);
        if (distance > Math.max(0.65, (p.vehicle ? 55 : 16) * dt))
          issue(
            'teleport',
            id,
            null,
            distance,
            'Continuous path',
            'Unexpected position jump',
            'Add movement or declare a timed transition.',
          );
        if (last.velocity && speed > 2 && s.velocity.distanceTo(last.velocity) > 10)
          issue(
            'impulse',
            id,
            null,
            null,
            'Continuous velocity',
            'Abrupt velocity change',
            'Check action timing and impacts.',
            'WARNING',
          );
        if (last.parent !== s.parent && !row.support)
          issue(
            'parent',
            id,
            null,
            null,
            'Stable parent',
            'Unexpected reparent',
            'Preserve local space or declare the transition.',
          );
        if (last.rotation.angleTo(s.rotation) > Math.PI * 0.6)
          issue(
            'rotation',
            id,
            null,
            null,
            'Continuous rotation',
            'Abrupt rotation',
            'Interpolate the rotation.',
          );
        if (
          s.scale.clone().divide(last.scale).subScalar(1).length() > 0.35 &&
          !allowed(doc, time, 'stretch', id)
        )
          issue(
            'scale',
            id,
            null,
            null,
            'Consistent size',
            'Abrupt scale change',
            'Preserve the physical scale.',
          );
        if (
          last.owner &&
          s.owner &&
          last.owner !== s.owner &&
          !doc.sequence.some(
            (e) => e.target === id && e.actor === last.owner && e.handoff === s.owner && e.time <= time,
          )
        )
          issue(
            'ownership',
            id,
            s.owner,
            null,
            'Explicit handoff',
            'Unexpected owner change',
            'Use give and handoff.',
          );
      }
      if (row.actor)
        for (const limb of [row.actor.left, row.actor.right]) {
          const reach =
            position(limb.shoulder).distanceTo(position(limb.hand)) /
            (row.actor.profile.height * Math.abs(s.scale.y));
          if (reach > 1.046 && !allowed(doc, time, 'stretch', id))
            issue(
              'reach',
              id,
              limb.hand.name,
              reach,
              'Within rig limits',
              'Impossible extension',
              'Move the interaction closer.',
            );
          const key = limb.foot.name;
          const foot = environment.mount.worldToLocal(position(limb.foot));
          const height = foot.y - session.world.ground(foot.x, foot.z, row.sample.floor);
          if (
            row.sample.leg &&
            time <= row.sample.leg.end &&
            Math.abs(height) < 0.01 &&
            row.sample.plantedStep != null &&
            !row.support
          ) {
            const step = row.sample.plantedStep;
            s[key] = { step, foot };
            if (last?.[key]?.step === step) {
              const slip = foot.distanceTo(last[key].foot);
              if (slip > 0.44 * dt + 0.007)
                issue(
                  'foot sliding',
                  id,
                  key,
                  slip,
                  'Planted sole stays fixed',
                  'Sole drift in mount space',
                  'Check step length and foot IK.',
                  slip > 0.12 ? 'CRITICAL' : 'WARNING',
                );
            }
          }
        }
      support(row, session, issue, time);
      states.set(id, s);
    }
    const eye = position(camera);
    const near = eye.clone().addScaledVector(camera.getWorldDirection(new Vector3()), camera.near);
    const radius = Math.max(
      0.045,
      camera.near * Math.tan((camera.getEffectiveFOV() * Math.PI) / 360) * Math.hypot(1, camera.aspect),
    );
    const oldCamera = sequential && !cut ? prior.get(cameraKey) : undefined;
    const cam = state('camera', null, [capsule(eye, near, radius, 'lens')], oldCamera);
    cam.tolerance = 0.008;
    cam.last = oldCamera;
    states.set(cameraKey, cam);
    const all = [...states.values()];
    for (const [i, a] of all.entries()) {
      for (let j = i + 1; j < all.length; j++) {
        const b = all[j];
        if (permitted(a, b, doc, time)) continue;
        overlap(a, b, a.last, b.last, Math.min(a.tolerance, b.tolerance), issue, b.id);
      }
      for (const part of environment.query(a.region)) {
        if (
          allowed(doc, time, 'overlap', a.id, 'scenery') ||
          allowed(doc, time, 'impact', a.id, 'scenery')
        )
          continue;
        const obstacle = { ...part, region: envelope(part.previous, part.body), parts: [part.body] };
        if (
          a.row?.actor &&
          ['floor', 'deck'].includes(part.kind) &&
          part.dimensions.y < 0.4 &&
          part.point.y < position(a.row.root).y + 0.1
        )
          continue;
        overlap(a, obstacle, a.last, { parts: [part.previous] }, a.tolerance, issue, 'scenery');
      }
    }
    for (const s of all) delete s.last;
    prior = states;
    previousTime = time;
  };
}
