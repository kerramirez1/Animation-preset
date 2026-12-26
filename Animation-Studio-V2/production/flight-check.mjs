import { Box3, Vector3, Ray, Matrix4, Frustum, Raycaster } from 'three';
import { SIZE } from '../world/land.mjs';

// Expanded local slabs cover the camera centre, the near rectangle and the
// entire segment between samples. Test in local space for rotated frames.
export function crosses(box, a, b, r) {
  const safe = box.clone().expandByScalar(r);
  if (safe.containsPoint(a) || safe.containsPoint(b)) return true;
  const length = a.distanceTo(b);
  if (length < 1e-9) return false;
  const hit = new Ray(a, b.clone().sub(a).normalize()).intersectBox(safe, new Vector3());
  return hit && hit.distanceTo(a) <= length;
}
function localRadius(node, r) {
  const scale = node.getWorldScale(new Vector3());
  return r / Math.min(...scale.toArray().map(Math.abs));
}
export function obstruction(world, a, b, r, section) {
  for (const { node, kind, box } of world.aerial?.solids ?? []) {
    if (kind === 'section' && node === world.aerial.openings.get(section)?.panel) continue;
    const x = node.worldToLocal(a.clone()),
      y = node.worldToLocal(b.clone());
    if (crosses(box, x, y, localRadius(node, r))) return kind;
  }
}
function covers(world, point, name) {
  const index = (x) => Math.floor(x / SIZE + 0.5);
  const tile = world.tiles.get(index(point.x) + ',' + index(point.z));
  const mesh = tile?.getObjectByName(name);
  if (tile?.visible && mesh?.visible && mesh.geometry?.attributes.position?.count) return true;
  const type = name === 'Water' ? 'water' : 'ground';
  return world.aerial?.solids.some(
    (s) => s.kind === type && s.box.containsPoint(s.node.worldToLocal(point.clone())),
  );
}
export function checkFlight(session, c, flight, previous, item, subject, issue, stats) {
  const { world } = session;
  const p = c.position,
    a = previous ?? p;
  const r = flight.clearance + new Vector3(1, 1, -1).unproject(c).distanceTo(p);
  const fail = (code, value, expected, why, fix) => issue(code, 'CRITICAL', value, expected, why, fix);
  const collision = obstruction(world, a, p, r, flight.section);
  if (collision)
    fail(
      'camera_' + collision,
      p.toArray(),
      r,
      'Swept lens intersects ' + collision,
      'Reroute around the solid or measure an opening.',
    );
  const passage = world.aerial?.openings.get(flight.opening);
  if (passage && !flight.section) {
    const center = passage.node.worldToLocal(p.clone());
    const margin = localRadius(passage.node, r);
    if (Math.abs(center.z) < passage.depth / 2 + margin) {
      if (
        Math.abs(center.x) + margin > passage.size[0] / 2 ||
        Math.abs(center.y) + margin > passage.size[1] / 2
      )
        fail(
          'openingClearance',
          center.toArray(),
          passage.size,
          'Lens outside aperture',
          'Center the approach or enlarge the opening.',
        );
      stats.entered = true;
    }
  }
  const direction = c.getWorldDirection(new Vector3());
  const roll = new Vector3(1, 0, 0).applyQuaternion(c.quaternion).y;
  if (Math.abs(roll) > 0.01)
    fail('aerialRoll', roll, 0, 'Tilted horizon', 'Keep the camera right vector level.');
  if (item?.asset) {
    const bounds = item.asset.bounds;
    const footprint = new Box3();
    for (const x of [bounds.min.x, bounds.max.x])
      for (const y of [bounds.min.y, bounds.max.y])
        for (const z of [bounds.min.z, bounds.max.z])
          footprint.expandByPoint(new Vector3(x, y, z).applyMatrix4(item.root.matrixWorld).project(c));
    const size = footprint.getSize(new Vector3()).multiplyScalar(0.5);
    const coverage = Math.max(size.x, size.y);
    const floor = flight.id === 'birdEyeReveal' ? 0.12 : flight.id === 'droneFollow' ? 0.1 : 0.05;
    stats.minSubjectSpan = Math.min(stats.minSubjectSpan ?? Infinity, coverage);
    if (coverage < floor)
      fail(
        'subjectTooSmall',
        coverage,
        floor,
        'Subject is too small on phone',
        'Move closer or use a dedicated insert.',
      );
  }
  if (item?.asset && (world.set || world.aerial)) {
    const target = item.root.localToWorld(item.physical.center.clone());
    const meshes = [];
    const visit = (node) => {
      if (node.isMesh && node.material.depthWrite) meshes.push(node);
    };
    world.set?.root.traverseVisible(visit);
    for (const group of world.aerial?.sets.values() ?? []) group.traverseVisible(visit);
    const ray = new Raycaster(p, target.clone().sub(p).normalize(), c.near, p.distanceTo(target) - 0.02);
    const hit = ray.intersectObjects(meshes, false).find(({ object }) => {
      for (let n = object; n; n = n.parent) if (n === item.root) return false;
      return true;
    });
    if (hit)
      fail(
        'aerialOcclusion',
        hit.point.toArray(),
        'Unobstructed subject',
        'Solid between the lens and the focus',
        'Move below the ceiling or change the angle.',
      );
  }
  if (item?.actor && subject) {
    stats.minHeight = Math.min(stats.minHeight ?? 1, subject.height);
    if (subject.height < 0.055 || direction.y < -0.82)
      fail(
        'characterReadability',
        [subject.height, direction.y],
        '5.5% or taller with readable pitch',
        'Severe foreshortening',
        'Reduce elevation or land closer.',
      );
  }
  const frustum = new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse),
  );
  const solids = world.aerial?.solids ?? [];
  for (const wall of solids)
    if (wall.kind === 'building') {
      const bounds = wall.box.clone().applyMatrix4(wall.node.matrixWorld);
      if (p.y <= bounds.max.y || !frustum.intersectsBox(bounds)) continue;
      const roof = solids.some((s) => {
        if (s.kind !== 'roof') return false;
        const cover = s.box.clone().applyMatrix4(s.node.matrixWorld);
        return (
          Math.abs(cover.min.y - bounds.max.y) < 0.06 &&
          ['x', 'z'].every(
            (k) => cover.min[k] <= bounds.min[k] + 0.01 && cover.max[k] >= bounds.max[k] - 0.01,
          )
        );
      });
      if (!roof)
        fail(
          'missingRoof',
          bounds.max.y,
          'Closed top',
          'Building exposed from above',
          'Fit a roof to the local footprint or lower the view.',
        );
    }
  if (world.plan) return; // Connected chunks have their own route and seam audit.
  const model = world.model;
  const sea = model.sea || model.preset === 'openSea';
  const count = Math.max(1, Math.ceil(p.distanceTo(a) / 0.08));
  for (let i = 0; i <= count; i++) {
    const q = a.clone().lerp(p, i / count);
    const altitude = q.y - world.ground(q.x, q.z, q.y);
    stats.minAltitude = Math.min(stats.minAltitude ?? Infinity, altitude);
    if (altitude < r && !model.sub && !model.underground && !model.belowDeck)
      fail('cameraTerrain', altitude, r, 'Ground clearance lost', 'Raise the complete approach.');
    if (world.blocked(q.x, q.y - r, q.z, r, 2 * r))
      fail(
        'cameraSolid',
        q.toArray(),
        r,
        'World collision proxy in corridor',
        'Move the entire path clear of the obstacle.',
      );
  }
  if (model.space || model.preset === 'floatingIslands') {
    if (
      !world.aerial?.solids.some(
        (s) => s.kind === 'ground' && frustum.intersectsBox(s.box.clone().applyMatrix4(s.node.matrixWorld)),
      )
    )
      fail(
        'aerialWorld',
        model.preset,
        'Verified stage',
        'No continuous terrain in the survey',
        'Build a measured landing area or use a level view.',
      );
    return;
  }
  if (model.room || model.interior || model.underground || model.sub) return;
  // Sample the visible footprint, omitting sky and points beyond opaque fog.
  for (const x of [-0.98, 0, 0.98])
    for (const y of [-0.95, 0, 0.95]) {
      const ray = new Vector3(x, y, 0.5).unproject(c).sub(p).normalize();
      if (ray.y >= -0.02) continue;
      const t = (world.ground(p.x, p.z, p.y) - p.y) / ray.y;
      if (t < 0 || t > Math.min(c.far, session.scene.fog?.far ?? SIZE * 1.4)) continue;
      const hit = p.clone().addScaledVector(ray, t);
      const name = sea ? 'Water' : 'Ground';
      if (!covers(world, hit, name))
        fail(
          'missing' + name,
          hit.toArray(),
          name + ' in loaded tile',
          'Missing visible coverage',
          'Extend the set, shorten the view or lower the camera.',
        );
    }
}
