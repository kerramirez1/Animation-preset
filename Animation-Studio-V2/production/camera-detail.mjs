import { Box3, Vector3, Raycaster } from 'three';

export function detailRegion(row, motion) {
  const node = row?.asset?.anchors.get(motion.anchor);
  if (!node) throw RangeError('Missing detail anchor ' + motion.anchor + ' on ' + row?.desc.id);
  const [width, height] = motion.size ?? [node.userData.width, node.userData.height];
  if (![width, height].every((n) => Number.isFinite(n) && n > 0))
    throw RangeError('Provide measured local size for detail anchor ' + motion.anchor);
  const corners = [];
  for (const i of [-0.5, 0.5])
    for (const j of [-0.5, 0.5]) corners.push(node.localToWorld(new Vector3(i * width, j * height, 0)));
  const origin = node.getWorldPosition(new Vector3());
  return {
    corners,
    origin,
    width: corners[0].distanceTo(corners[2]),
    height: corners[0].distanceTo(corners[1]),
  };
}

export function aimDetail(camera, row, motion) {
  const { origin, width, height } = detailRegion(row, motion);
  const coverage = motion.coverage ?? 0.55;
  // Frame an anchor's local XY plane from its front. Maintain lens clearance
  // for tiny details by narrowing the field of view instead of entering the prop.
  const span = Math.max(width / (camera.aspect * coverage), height / 0.58);
  const distance = Math.max(0.4, span / (2 * Math.tan(Math.PI / 6)));
  const normal = new Vector3(0, 0, 1).transformDirection(
    row.asset.anchors.get(motion.anchor).matrixWorld,
  );
  camera.position.copy(origin).addScaledVector(normal, distance);
  camera.lookAt(origin);
  camera.focus = distance;
  camera.zoom = 1;
  camera.fov = (360 / Math.PI) * Math.atan(span / (2 * distance));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

export function measureDetail(camera, row, motion) {
  const region = detailRegion(row, motion);
  const box = new Box3().setFromPoints(region.corners.map((p) => p.clone().project(camera)));
  const size = box.getSize(new Vector3());
  return {
    width: size.x / 2,
    height: size.y / 2,
    origin: region.origin,
    corners: region.corners,
    minimum:
      Math.min(motion.coverage ?? 0.55, (0.58 * region.width) / (region.height * camera.aspect)) * 0.85,
  };
}

// Check foreground occlusion at the middle and four interior points.
// A free-floating socket with no nearby surface cannot stand in for geometry.
export function visibleDetail(scene, camera, row, detail) {
  const meshes = [],
    ray = new Raycaster();
  scene.traverseVisible((m) => {
    if(m.userData.cutoutInk || m.parent?.userData.visualOnly)return;
    if (m.isMesh && m.material.visible && m.material.depthWrite && m.material.opacity >= 0.5)
      meshes.push(m);
  });
  const probes = [detail.origin, ...detail.corners.map((p) => p.clone().lerp(detail.origin, 0.36))];
  let surface = false;
  for (const target of probes) {
    const delta = target.clone().sub(camera.position);
    const distance = delta.length();
    const tolerance = Math.min(0.1, Math.max(0.012, distance * 0.08));
    ray.far = distance + tolerance;
    ray.near = camera.near;
    ray.set(camera.position, delta.normalize());
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit) continue;
    let own = false;
    for (let n = hit.object; n; n = n.parent) if (n === row.root) own = true;
    if ((!own && hit.distance < distance) || (own && hit.distance < distance - tolerance))
      return 'occludedDetail';
    if (own) surface = true;
  }
  return surface ? null : 'missingDetail';
}
