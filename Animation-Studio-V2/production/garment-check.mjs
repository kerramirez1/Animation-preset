import { BackSide, Matrix4, Vector3 } from 'three';

const validUV = new WeakMap();
function readableEye(socket) {
  if (Math.abs(socket.position.x) > 0.36) return false;
  for (let part = socket; part; part = part.parent) if (!part.visible) return false;
  let drawn = false;
  socket.traverseVisible((part) => {
    if (part.isMesh && part.material.visible && part.material.opacity > 0 && part.material.colorWrite)
      drawn = true;
  });
  return drawn;
}
function mapped(geometry) {
  const uv = geometry.getAttribute('uv');
  if (!uv || uv.count !== geometry.getAttribute('position').count) return false;
  const cached = validUV.get(uv);
  if (cached?.version === uv.version) return cached.ok;
  let lo = Infinity,
    hi = -Infinity,
    bottom = Infinity,
    top = -Infinity;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i);
    lo = Math.min(lo, u);
    hi = Math.max(hi, u);
    bottom = Math.min(bottom, v);
    top = Math.max(top, v);
  }
  const ok = lo >= 0 && bottom >= 0 && hi <= 1 && top <= 1 && hi - lo > 0.8 && top - bottom > 0.7;
  validUV.set(uv, { version: uv.version, ok });
  return ok;
}

// The geometry limits are evaluated in local units. Screen readability uses
// normalized portrait height and is independent of preview resolution.
export function garmentCheck(doc) {
  const history = new Map();
  const inverse = new Matrix4(),
    point = new Vector3(),
    other = new Vector3();
  return function read(row, frame, issue, exact, shot) {
    const {
      actor,
      desc: { id },
    } = row;
    if (!actor?.garment || !row.root.visible) return;
    const { surface, outline, anchors, width, depth } = actor.garment;
    const { camera, time } = frame;
    const suit = surface.parent,
      material = surface.material;
    if (!suit || !suit.visible || !surface.visible || !material.visible || suit.parent !== actor.torso) {
      issue('silhouette', id, 'missing', 'Restore the attached torso and its visible fabric.');
      return;
    }
    if (
      !outline.visible ||
      !outline.material.visible ||
      outline.material.side !== BackSide ||
      outline.geometry !== surface.geometry ||
      outline.parent !== suit ||
      outline.castShadow ||
      !surface.matrix.equals(outline.matrix) ||
      suit.children.filter((n) => n.name === 'Clothing outline' && n.visible).length !== 1
    )
      issue('outline', id, 'detached or missing', 'Keep one aligned back-facing ink shell.');
    if (
      !mapped(surface.geometry) ||
      !material.map?.image?.width ||
      material.map.repeat.x !== 1 ||
      material.map.repeat.y !== 1
    )
      issue(
        'uv',
        id,
        'invalid mapping',
        'Restore the wrapped garment map and normalized UV coordinates.',
      );
    if (material.roughness !== 1 || material.metalness !== 0 || material.name !== 'Two tone fabric')
      issue(
        'shading',
        id,
        material.name,
        'Use the matte two-tone material. Apply a state through the episode.',
      );
    if (surface.position.length() > 0.01 || Math.abs(surface.rotation.y) > 0.01)
      issue(
        'clothing',
        id,
        'fabric offset',
        'Move the actor through the rig instead of translating clothing.',
      );
    for (const [name, part] of anchors) {
      if (
        part.visible &&
        (part.parent !== suit ||
          Math.abs(part.position.x) > width * 1.3 ||
          Math.abs(part.position.z) > depth + 0.22)
      )
        issue('clothing', id, name, 'Restore the ' + name + ' attachment and its local offset.');
    }
    const size = surface.scale.x * suit.scale.x,
      turn = suit.rotation.y;
    if (
      !Number.isFinite(size) ||
      Math.abs(size - 1) > 0.18 ||
      Math.abs(surface.scale.y * suit.scale.y - 1) > 0.14 ||
      Math.abs(surface.scale.z * suit.scale.z - 1) > 0.18
    )
      issue('silhouette', id, size, 'Keep the original scale of the shaped torso.');
    if (!Number.isFinite(turn) || Math.abs(turn) > 0.437)
      issue('rotation', id, turn, 'Use bodyTurn between -1 and 1 to keep the front readable.');
    const previous = history.get(id);
    if (
      !exact &&
      previous &&
      time > previous.time &&
      !doc.sequence.some((e) => e.cut && e.time > previous.time && e.time <= time)
    ) {
      const change = Math.max(Math.abs(turn - previous.turn), Math.abs(size - previous.size));
      if (change > 0.24 * Math.max(1, (time - previous.time) * doc.fps))
        issue('temporal', id, change, 'Ease the turn or scale change through the shot.', 'WARNING');
    }
    if (!exact) history.set(id, { time, turn, size });
    // Physics Check already measures the actual grip after direction, including handoffs.
    // The shoulder deliberately meets the shell. Test only the interior of
    // the forearm and palm against a conservative inner elliptical volume.
    inverse.copy(surface.matrixWorld).invert();
    function inside(p) {
      return p.y > 0.075 && p.y < 0.72 && (p.x / width) ** 2 + (p.z / depth) ** 2 < 0.48;
    }
    for (const limb of [actor.left, actor.right]) {
      const hand = limb.hand.getWorldPosition(point).applyMatrix4(inverse);
      const buried = inside(hand);
      const buffer = limb.arm.geometry.attributes.position;
      const rings = actor.garment.crowd ? 10 : 18,
        stride = buffer.count / (rings + 1);
      let crossed = 0;
      for (let i = Math.ceil(rings * 0.45); i < rings; i++) {
        const index = i * stride;
        point
          .fromBufferAttribute(buffer, index)
          .lerp(other.fromBufferAttribute(buffer, index + stride / 2), 0.5)
          .applyMatrix4(limb.arm.matrixWorld)
          .applyMatrix4(inverse);
        if (inside(point)) crossed++;
      }
      if (buried || crossed >= 3)
        issue(
          'limbIntersection',
          id,
          limb.hand.name,
          'Move the elbow or wrist clear of the front panel. Check the grip.',
          'WARNING',
        );
    }
    const required = camera.userData.story?.required;
    if (
      !(required ? required.includes(id) : (shot?.focus ?? shot?.actor ?? doc.characters[0]?.id) === id)
    )
      return;
    const head = actor.head;
    const facing = point
      .set(0, 0, 1)
      .transformDirection(head.matrixWorld)
      .dot(other.setFromMatrixPosition(head.matrixWorld).sub(camera.position).normalize().negate());
    const sockets = head.getObjectsByProperty('name', 'Eye socket');
    if (facing < 0.65 || sockets.length !== 2 || sockets.some((n) => !readableEye(n)))
      issue('face', id, facing, 'Keep both eye sockets inside the front-facing portrait.');
    if (camera.aspect < 1 && sockets.length === 2) {
      point.setFromMatrixPosition(sockets[0].matrixWorld).project(camera);
      other.setFromMatrixPosition(sockets[1].matrixWorld).project(camera);
      const gap = Math.hypot(point.x - other.x, (point.y - other.y) / camera.aspect) / 2;
      if (gap < 0.029)
        issue(
          'mobile',
          id,
          gap,
          'Check the speaker at phone size. Separate the cast or reframe.',
          'WARNING',
        );
    }
  };
}
