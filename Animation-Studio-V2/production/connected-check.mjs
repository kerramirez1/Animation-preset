import { Raycaster, Vector3, Box3 } from 'three';
import { crosses, obstruction } from './flight-check.mjs';
import { connected } from './connected-camera.mjs';

function meshes(root) {
  const list = [];
  root.traverseVisible((n) => {
    if (n.isMesh && n.material.visible !== false && !n.userData.cutoutInk) list.push(n);
  });
  return list;
}
function depthMask(scene, camera, panel) {
  const list = meshes(scene),
    faces = new Set(panel ? meshes(panel) : []);
  const ray = new Raycaster();
  ray.near = camera.near;
  ray.far = camera.far;
  let hits = 0;
  // Restrict hidden edits to opaque, unlit, solid box panels. Test actual first hits,
  // including the four extreme corners. Alpha and reflective surfaces are unsafe.
  for (let i = 0; i <= 8; i++)
    for (let j = 0; j <= 8; j++) {
      ray.setFromCamera({ x: i / 4 - 1, y: j / 4 - 1 }, camera);
      const h = ray.intersectObjects(list, false)[0]?.object,
        m = h?.material;
      if (
        faces.has(h) &&
        m.isMeshBasicMaterial &&
        m.depthWrite &&
        m.colorWrite &&
        !m.transparent &&
        m.opacity === 1 &&
        !m.alphaTest &&
        !m.map &&
        !m.alphaMap &&
        !m.envMap &&
        !m.metalness
      )
        hits++;
    }
  return hits / 81;
}

export function checkConnected(session, frame, shot, previous, issue, summary) {
  const { world, scene, items, doc } = session,
    { camera: c, time, stability: s } = frame;
  const fail = (code, value, expected, cause, repair) =>
    issue(code, 'CRITICAL', value, expected, cause, repair);
  const m = shot.motion;
  if (shot.camera.startsWith('verticalCutaway') && s.flight?.section) {
    const panel = world.aerial.openings.get(s.flight.section).panel;
    const solids = world.aerial.solids.filter((v) => v.node.visible && v.node.parent === panel.parent.parent);
    const exposed = time >= s.flight.start && (s.flight.openThroughHold || time < s.flight.end);
    if (panel.visible === exposed)
      fail('sectionState', panel.visible, !exposed, 'Stale cutaway', 'Restore the cover from absolute time.');
    if (!['floor', 'roof', 'wall'].every((k) => solids.some((v) => v.kind === k && meshes(v.node).length)))
      fail(
        'sectionShell',
        s.flight.section,
        'visible roof, floor and backing',
        'Unfinished cross-section',
        'Complete the cut faces before filming.',
      );
  }
  if (!connected(shot.camera)) return;
  summary.connected ??= {};
  const stats = (summary.connected[s.index + 1] ??= {
    id: shot.camera,
    checks: 0,
    travel: 0,
    maxAnchorError: 0,
  });
  stats.checks++;
  const p = c.position,
    a = previous ?? p;
  stats.travel += a.distanceTo(p);
  const r = m.clearance + new Vector3(1, 1, -1).unproject(c).distanceTo(p);
  let block = obstruction(world, a, p, r);
  for (const [id, item] of items) {
    if (!item.root.visible) continue;
    const box = item.asset
      ? item.asset.bounds.clone().applyMatrix4(item.root.matrixWorld)
      : new Box3().setFromCenterAndSize(
          item.root.localToWorld(item.physical.center.clone()),
          item.physical.size,
        );
    if (crosses(box, a, p, r)) block = id;
  }
  // Measure terrain under the swept near volume, in the destination's coordinates.
  const probes = Math.max(1, Math.ceil(a.distanceTo(p) / Math.max(r, 0.05)));
  let groundGap = Infinity;
  for (let i = 0; i <= probes; i++) {
    const v = a.clone().lerp(p, i / probes);
    for (const [dx, dz] of [
      [0, 0],
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ]) {
      const ground = world.ground(v.x + dx, v.z + dz, v.y);
      groundGap = Math.min(groundGap, v.y - ground);
    }
  }
  stats.minGroundGap = Math.min(stats.minGroundGap ?? Infinity, groundGap);
  if (block || !Number.isFinite(groundGap) || groundGap < r)
    fail(
      'travelClearance',
      block ?? groundGap,
      r,
      'Blocked swept near plane',
      'Measure the route and widen the corridor.',
    );
  const focus = items.get(shot.focus);
  if (m.anchor) {
    const q = focus.asset.anchors.get(m.anchor).getWorldPosition(new Vector3()).project(c);
    const error = Math.max(Math.abs(q.x), Math.abs(q.y)) * 0.5;
    stats.maxAnchorError = Math.max(stats.maxAnchorError, error);
    if (error > 0.32 || Math.abs(q.z) > 1)
      fail(
        'anchorDrift',
        error,
        0.32,
        'Tracking socket outside safe area',
        'Widen framing or reduce offset.',
      );
  }
  if (m.panel) {
    const dt = Math.abs(time - shot.time - m.edit),
      panel = world.aerial?.anchors.get(m.panel);
    if (dt <= 0.5 / doc.fps + 1e-7) {
      const coverage = depthMask(scene, c, panel);
      stats.minCoverage = Math.min(stats.minCoverage ?? 1, coverage);
      if (coverage !== 1)
        fail(
          'wipeCoverage',
          coverage,
          1,
          'Uncovered or reflective edit',
          'Use an opaque unlit panel or a distinct cut.',
        );
    }
    if (dt >= m.window - 1e-7 && panel) {
      const dir = focus.root.localToWorld(focus.physical.center.clone()).sub(p);
      const ray = new Raycaster(p, dir.clone().normalize(), c.near, dir.length());
      if (ray.intersectObjects(meshes(panel), false).length)
        fail(
          'hiddenLanding',
          dt,
          m.window,
          'Panel hides subject past the planned window',
          'Shorten the post or extend the route.',
        );
    }
  }
}
