import { Matrix4, Vector3 } from 'three';

function shown(node, head) {
  for (let n = node; n; n = n.parent) {
    if (
      !n.visible ||
      (n.isMesh && (!n.material.visible || !n.material.colorWrite || n.material.opacity <= 0))
    )
      return false;
    if (n === head) return true;
  }
  return false;
}

// Capture the dressed rig before direct() can detach parts. Poses may move
// the hair and rotate earrings, but the mounting points stay on the skull.
function mounts(actor) {
  const head = actor.head;
  const parts = head
    .getObjectsByProperty('name', 'Earring')
    .concat(head.children.filter((n) => ['Headgear', 'Wardrobe'].includes(n.name)));
  return parts
    .filter((n) => shown(n, head))
    .map((node) => ({ node, parent: node.parent, rest: node.position.clone() }));
}
export function cutoutCheck({ doc, items }) {
  const states = new Map();
  for (const row of items.values()) if (row.actor?.cutout) states.set(row, { parts: mounts(row.actor) });
  const inverse = new Matrix4(),
    eye = new Vector3(),
    front = new Vector3(),
    shift = new Vector3(),
    aim = new Vector3();
  const left = new Vector3(),
    right = new Vector3(),
    edge = new Vector3();
  const metrics = { samples: 0, maxShift: 0, minRim360: null };
  function read(row, frame, issue, exact, shot) {
    const state = states.get(row);
    if (!state || !row.root.visible) return;
    const { camera, time } = frame,
      { id } = row.desc,
      { head, headwear, cutout, headSocket, garment } = row.actor;
    function report(code, value, expected, repair, severity) {
      issue('cutout' + code, id, value, repair, severity, expected);
    }
    const layers = head.getObjectsByProperty('name', 'Cutout ink');
    const back = layers[0],
      paper = head.getObjectByName('Face surface');
    if (
      layers.length !== 1 ||
      !shown(back, head) ||
      back.castShadow ||
      !back.userData.visualOnly ||
      !back.material.isMeshBasicMaterial ||
      !back.material.depthTest ||
      !back.material.depthWrite ||
      back.parent.children.filter((n) => n.visible && n.isMesh && n !== paper).length !== 1
    )
      report(
        'Outline',
        layers.length,
        'one opaque unlit backing',
        'Restore a single visual ink shell with depth testing.',
      );
    if (
      !shown(paper, head) ||
      !paper.material.depthTest ||
      paper.parent !== back?.parent ||
      paper.position.z <= back?.matrix.elements[14] ||
      paper.scale.x <= 0 ||
      paper.scale.y <= 0
    )
      report(
        'Face',
        paper?.visible ?? false,
        'visible paper in front of ink',
        'Keep the face surface above the ink cap.',
      );
    for (const { node, parent, rest } of state.parts)
      if (!shown(node, head) || node.parent !== parent || node.position.distanceTo(rest) > 0.065)
        report(
          'Accessory',
          node.name,
          'attached within .065 local units',
          'Restore the head attachment and its local offset.',
        );
    const hair = row.performance?.hair;
    if (
      headwear.visible &&
      hair?.children.length &&
      (hair.parent !== headwear || hair.position.z > -0.22 || Math.abs(headwear.position.y) > 0.09)
    )
      report(
        'Hair',
        hair.position.z,
        'rear hair behind the ink',
        'Restore the rear hair anchor and check eyebrow clearance.',
      );
    if (!back || !paper) return;
    const depth = back.matrix.elements[10];
    if (
      !Number.isFinite(depth) ||
      Math.abs(depth - cutout.headDepth) > 1e-5 ||
      back.geometry.attributes.position.count === 0
    )
      report(
        'Depth',
        depth,
        cutout.headDepth,
        'Restore the closed silhouette and configured negative-Z depth.',
      );
    // Use true projection and the socket-to-eye ray. This is independent
    // of the authored cue, parent reflection and the rig's calibration.
    function project(point, matrix, x, y, z) {
      point.set(x, y, z).applyMatrix4(matrix).project(camera);
      point.y /=
        camera.aspect ??
        Math.abs(camera.projectionMatrix.elements[5] / camera.projectionMatrix.elements[0]);
      point.z = 0;
      return point;
    }
    const width = project(left, back.matrixWorld, -0.489, 0, 0).distanceTo(
      project(right, back.matrixWorld, 0.489, 0, 0),
    );
    if (!Number.isFinite(width) || width < 1e-6) {
      report(
        'Camera',
        width,
        'positive finite width',
        'Check the final camera and character transform.',
      );
      return;
    }
    project(front, back.matrixWorld, 0, 0, 0);
    project(shift, back.matrixWorld, 0, 0, -1).sub(front).divideScalar(width);
    inverse.copy(head.matrixWorld).invert();
    if (camera.isOrthographicCamera) camera.getWorldDirection(eye).negate().transformDirection(inverse);
    else camera.getWorldPosition(eye).applyMatrix4(inverse).sub(aim.fromArray(headSocket));
    if (!(eye.z > 0) || !Number.isFinite(shift.length())) {
      report(
        'Camera',
        eye.z,
        'front faces final lens',
        'Call faceCamera after the last camera correction.',
      );
      return;
    }
    const k = cutout.headDepth / eye.z;
    project(aim, head.matrixWorld, eye.x * k, eye.y * k, 0)
      .sub(project(edge, head.matrixWorld, 0, 0, 0))
      .divideScalar(width);
    const displacement = shift.length();
    if (aim.length() < 0.0015 && displacement > 0.003)
      report(
        'Neutral',
        displacement,
        'balanced within 0.3% of head width',
        'Recalibrate from the neck socket and camera distance.',
      );
    else if (shift.distanceTo(aim) > 0.004)
      report(
        head.matrixWorld.determinant() < 0 ? 'Mirror' : 'Direction',
        shift.toArray().slice(0, 2),
        aim.toArray().slice(0, 2),
        'Use the final head orientation and remove secondary offsets.',
      );
    const rim =
      Math.min(
        project(edge, paper.matrixWorld, -0.489, 0, 0).distanceTo(left),
        project(edge, paper.matrixWorld, 0.489, 0, 0).distanceTo(right),
      ) / width;
    if (!Number.isFinite(rim) || rim < 0.014 || rim > 0.045 || rim + displacement > 0.084)
      report(
        'Thickness',
        rim + displacement,
        '1.4–4.5% rim and up to 8.4% combined',
        'Check the face inset, turn limits and head depth.',
      );
    const body = garment.outline.userData.edgeNDC;
    if (!body || !Number.isFinite(body.length()) || body.length() / width > 0.06)
      report(
        'Body',
        body?.length(),
        'subtle projected hull',
        'Keep the suit shell attached and update its edge after framing.',
      );
    const required = camera.userData.story?.required;
    const focus = required
      ? required.includes(id)
      : (shot?.focus ?? shot?.actor ?? doc.characters[0]?.id) === id;
    const pixels = rim * width * 180;
    if (focus && pixels < 0.9)
      report(
        'Mobile',
        pixels,
        'at least .9 px at 360 wide',
        'Review the speaker at phone size and adjust blocking.',
        'WARNING',
      );
    if (focus) metrics.minRim360 = Math.min(metrics.minRim360 ?? Infinity, pixels);
    metrics.samples++;
    metrics.maxShift = Math.max(metrics.maxShift, displacement);
    if (exact) return;
    const prev = state.previous;
    if (
      prev &&
      time > prev.time &&
      !doc.sequence.some((e) => e.cut && e.time > prev.time && e.time <= time)
    ) {
      const delta = Math.hypot(shift.x - prev.x, shift.y - prev.y) / (time - prev.time);
      if (delta > 0.45)
        report(
          'Temporal',
          delta,
          'up to .45 head widths/s',
          'Ease the turn or mark a motivated cut.',
          'WARNING',
        );
    }
    state.previous = { x: shift.x, y: shift.y, time };
  }
  return { read, metrics };
}
