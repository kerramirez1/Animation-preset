import { Matrix3, Matrix4, Raycaster, Vector3 } from 'three';
import { climbingActions, swimmingActions } from '../src/index.mjs';
import { seaLevel } from '../world/weather.mjs';
import { inert, position, solidMesh } from './spatial.mjs';
import { watercraft } from './vehicles.mjs';

const down = new Vector3(0, -1, 0);
const seated = /^(sleep|wakeUp|lieOnBed|sitOnChair|standUp|enterVehicle|exitVehicle|brake|drive|steer)$/;
const visual = /^(contact(?: |$)|shadow|spray|foam|mist|decal|rain|particle|reflection|glow)/i;
const boxes = new WeakMap();

// Reuse local bounds only. Transforms, visibility, water and the support candidates
// are resolved again after direction on every frame and seek.
function bounds(mesh) {
  const shape = mesh.isInstancedMesh ? mesh : mesh.geometry;
  const version = mesh.instanceMatrix?.version ?? mesh.geometry.attributes.position?.version;
  const previous = boxes.get(shape);
  if (!shape.boundingBox || !previous || previous.version !== version || previous.count !== mesh.count) {
    shape.computeBoundingBox();
    boxes.set(shape, { version, count: mesh.count });
  }
  return shape.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
}

function survey(session, frame) {
  const { items, world, scene } = session;
  const roots = new Map([...items.values()].map((row) => [row.root, row]));
  const surfaces = [],
    liquids = [],
    solidItems = new Map();
  function visit(node, owner) {
    owner = roots.get(node) ?? owner;
    if (!node.visible || owner?.actor || node.userData.visualOnly || visual.test(node.name)) return;
    if (node.isMesh && node.layers.test(frame.camera.layers) && node.geometry.attributes.position) {
      const water =
        node.name === 'Water' ||
        node.material?.name === 'water' ||
        node.userData.physical?.kind === 'liquid' ||
        owner?.physical.kind === 'liquid';
      if (water || solidMesh(node)) {
        const entry = { node, owner, box: bounds(node) };
        if (water) liquids.push(entry);
        else {
          if (owner) {
            const box = solidItems.get(owner);
            if (box) box.union(entry.box);
            else solidItems.set(owner, entry.box.clone());
          }
          // A mislabeled rock can be geometrically present. Report its invalid
          // classification on the prop itself instead of inventing a water gap.
          if (
            !owner?.owner &&
            (!inert(owner?.physical.kind) || owner.physical.kind === 'decorative') &&
            !inert(node.userData.physical?.kind)
          )
            surfaces.push(entry);
        }
      }
    }
    for (const child of node.children) visit(child, owner);
  }
  visit(scene, null);

  const ray = new Raycaster();
  const matrix = new Matrix4();
  const normalMatrix = new Matrix3();
  function below(point, row, candidates, up, depth) {
    let best;
    ray.ray.origin.copy(point);
    ray.ray.origin.y += up;
    ray.ray.direction.copy(down);
    ray.far = up + depth;
    for (const { node, owner, box } of candidates) {
      if (
        row === owner ||
        point.x < box.min.x ||
        point.x > box.max.x ||
        point.z < box.min.z ||
        point.z > box.max.z ||
        point.y - depth > box.max.y ||
        point.y + up < box.min.y
      )
        continue;
      for (const hit of ray.intersectObject(node, false)) {
        const mat = Array.isArray(node.material)
          ? node.material[hit.face?.materialIndex]
          : node.material;
        if (!mat?.visible || !mat.colorWrite || mat.opacity <= 0) continue;
        if (candidates === surfaces) {
          if (mat.transparent || !mat.depthWrite || mat.opacity < 0.98 || !hit.face) continue;
          if (hit.instanceId != null) {
            node.getMatrixAt(hit.instanceId, matrix);
            matrix.premultiply(node.matrixWorld);
          } else matrix.copy(node.matrixWorld);
          if (hit.face.normal.clone().applyNormalMatrix(normalMatrix.getNormalMatrix(matrix)).y < 0.5)
            continue;
        }
        if (!best || hit.distance < best.distance) best = { ...hit, owner };
        break;
      }
    }
    return best;
  }
  function waterAt(point, row) {
    const liquid = below(point, row, liquids, 50, 50);
    const { model } = world;
    if (!liquid && !model.marine && !model.sub) return null;
    const datum = liquid?.point.y ?? 0;
    return (
      datum + (model.marine || model.sea ? seaLevel(point.x, point.z, frame.time, model.amplitude) : 0)
    );
  }
  return {
    solidItems,
    waterAt,
    contact: (point, row, limit) => below(point, row, surfaces, limit, limit),
  };
}

function footPoints(row) {
  const { actor, sample } = row;
  const feet = [actor.left, actor.right].map((limb) => position(limb.foot));
  // gaitPose swings left on even steps. Keep both soles for a stationary stance.
  if (sample.plantedStep != null && sample.leg && sample.leg.elapsed <= sample.leg.span)
    return [feet[sample.plantedStep % 2 ? 0 : 1]];
  const low = Math.min(...feet.map((p) => p.y));
  // The rig also animates carry steps in place without a travel leg.
  return feet.filter((p) => p.y - low <= 0.012);
}

function floating(row) {
  return (
    row.dynamicState === 'floating' ||
    watercraft.includes(row.desc.type) ||
    row.physical.surfaceRole === 'watercraft'
  );
}

// A single source for debug markers and the blocking audit. Only real upward
// triangles may bear weight. Never use world.ground or a contact decal as proof.
export function surfaceAudit(session, frame, issue, marker) {
  const { solidItems, waterAt, contact } = survey(session, frame);
  const { items } = session;
  for (const [id, row] of items) {
    const { actor, physical: body, sample, root, support } = row;
    if (!root.parent || !root.visible || row.broken) continue;
    const role = body.surfaceRole;
    const action = sample.action;
    const base = position(root);
    const water = waterAt(base, row);
    const proof = { surface: water == null ? 'none' : 'water', waterY: water };
    const fail = (type, actual, repair, point = base) => {
      issue(
        type,
        id,
        proof.surface,
        proof.waterY == null ? null : Math.abs(point.y - proof.waterY),
        'Verified physical support',
        actual,
        repair,
        'CRITICAL',
        { ...proof, point: point.toArray() },
      );
    };
    if (row.owner || (support && ['attached', 'inside', 'seat'].includes(support.relation))) {
      if (support && !solidItems.has(support.target))
        fail('attachment', 'The carrier has no visible solid geometry', 'Restore the carrier or seat.');
      continue;
    }
    if (actor) {
      if (swimmingActions.includes(action.value)) {
        if (water == null || base.y > water + 0.1)
          fail(
            'invalid swimming',
            'Swimming without immersion',
            'Check the water body and swim height.',
          );
        continue;
      }
      if (seated.test(action.value) && row.target?.asset?.anchors.has('seat')) {
        if (!solidItems.has(row.target)) fail('seat', 'No solid seat', 'Restore the seat mesh.');
        continue;
      }
      if (climbingActions.includes(action.value) && row.target && solidItems.has(row.target)) {
        const carrier = solidItems.get(row.target);
        if (
          [actor.left, actor.right].some((limb) => carrier.distanceToPoint(position(limb.hand)) < 0.15)
        )
          continue;
      }
      if (action.value === 'jump' && action.u > 0.24 && action.u < 0.74) {
        const phase = (action.u - 0.24) / 0.5;
        const lift = 2.8 * phase * (1 - phase) * actor.profile.height * Math.abs(body.scale.y);
        const soles = footPoints(row);
        if (soles.some((point) => Math.abs(point.y - base.y - lift) > 0.09))
          fail(
            'jump trajectory',
            'Feet do not follow the jump arc',
            'Use the rig trajectory and restore takeoff and landing.',
          );
        continue;
      }
      if (water != null && position(actor.head).y < water)
        fail(
          'submerged character',
          'Submerged without swimming',
          'Use a swim action or a shallower route.',
        );
    } else {
      if (inert(body.kind)) {
        if (solidItems.has(row) && (row.desc.physical?.kind || body.kind === 'decorative'))
          fail(
            'unverified prop',
            'Solid prop marked non-physical',
            'Use a solid body or a real visual effect.',
          );
        continue;
      }
      if (
        row.dynamicState === 'falling' ||
        (sample.physics?.u < 1 &&
          ['fall', 'bounce', 'impact', 'tumble', 'swing', 'throw'].includes(sample.physics.value))
      )
        continue;
      if (floating(row) || role === 'coast') {
        const box = solidItems.get(row);
        if (water == null || !box || box.min.y > water + 0.08 || box.max.y < water - 0.08)
          fail(
            'water contact',
            'Body misses the waterline',
            'Measure the hull or coastline against the waves.',
          );
        continue;
      }
    }

    const points = actor ? footPoints(row) : [root.localToWorld(body.base.clone())];
    // A rotating tire's world AABB grows at 45 degrees. Its rig base stays
    // at the wheel contact plane regardless of axle rotation.
    if (!actor && !body.vehicle && solidItems.has(row)) points[0].y = solidItems.get(row).min.y;
    const limit = actor ? 0.09 : Math.min(0.08, Math.max(0.04, body.tolerance * Math.abs(body.scale.y)));
    for (const point of points) {
      const hit = contact(point, row, limit);
      const wet = actor ? waterAt(point, row) : water;
      const depth = wet == null ? 0 : wet - point.y;
      const submerged =
        actor && depth > (role === 'wade' ? actor.profile.height * row.desc.scale * 0.95 : 0.16);
      const valid = hit && !submerged;
      marker?.({
        id,
        point,
        water: wet,
        hit: hit?.point,
        carrier: hit?.object,
        valid: !!valid,
        attachment: !!support,
      });
      if (valid) continue;
      proof.surface = hit ? 'submerged' : wet == null ? 'none' : 'water';
      proof.waterY = wet;
      const reason =
        submerged && hit
          ? 'Standing too deep in water'
          : 'No solid surface within ' + limit.toFixed(2) + ' m of ' + (actor ? 'planted foot' : 'base');
      fail(
        actor ? 'unsupported character' : 'unsupported prop',
        reason,
        actor
          ? 'Build the missing floor, deck or seabed and recheck the route.'
          : 'Mount the prop or supply a real support.',
        point,
      );
    }
  }
}
