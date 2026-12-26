import { Vector3, Raycaster } from 'three';
import { resolveEmotion } from './registry.mjs';
import { phoneFrame } from './story-camera.mjs';
import { handContact } from './contacts.mjs';
import { garmentCheck } from './garment-check.mjs';
import { cutoutCheck } from './cutout-check.mjs';

const point = (node) => node.getWorldPosition(new Vector3());
// Editorial lower bounds. Keep deliberate short gestures available to authors.
const minimumTime = new Map([
  ['wave', 0.24],
  ['point', 0.2],
  ['reach', 0.32],
  ['give', 0.36],
  ['pickUp', 0.54],
  ['lift', 0.65],
  ['putDown', 0.48],
  ['pour', 0.64],
  ['standUp', 0.85],
  ['getUp', 1.3],
  ['wakeUp', 1.6],
]);
function visible(node) {
  for (let p = node; p; p = p.parent) if (!p.visible) return false;
  return true;
}

function hasSurface(feature) {
  if (!feature || !visible(feature)) return false;
  let found = false;
  feature.traverseVisible((node) => {
    if (found || !(node.isMesh || node.isSprite || node.isPoints) || node.count === 0) return;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    found = materials.some((m) => m?.visible && m.opacity > 0 && m.colorWrite !== false);
  });
  return found;
}

// Only the declared point may be touched. Test the sight line against other
// placed subjects. Environment clearance is handled by the world/physics audit.
function blocked(session, camera, at, id, hand) {
  const delta = at.clone().sub(camera.position);
  const ray = new Raycaster(
    camera.position,
    delta.clone().normalize(),
    camera.near,
    delta.length() - 0.025,
  );
  for (const [other, row] of session.items) {
    if (other === id || !row.root.visible) continue;
    let hit = false;
    row.root.traverseVisible((n) => {
      if (hit || !n.isMesh || n.userData.cutoutInk || !n.material.visible || n.material.opacity < 0.5 || !n.material.depthWrite)
        return;
      if (hand) for (let p = n; p; p = p.parent) if (p === hand) return;
      if (ray.intersectObject(n, false).length) hit = true;
    });
    if (hit) return other;
  }
}

export function polishCheck(session) {
  const { doc, items } = session;
  const findings = new Map();
  const garments = doc.polish.characters==='hybrid' ? garmentCheck(doc) : null;
  const cutouts = doc.polish.cutout && doc.polish.cutout.enabled!==false ? cutoutCheck(session) : null;
  let previous,
    checkpoints = 0;
  function read(frame, i, layout, exact = false) {
    const { camera, caption, time: t } = frame;
    const shot = doc.sequence.findLast((s) => s.camera && s.time <= t);
    function issue(code, id, measured, repair, severity = 'CRITICAL', expected) {
      const key = [code, id, shot?.time, severity, repair].join('/');
      const existing = findings.get(key);
      if (existing) {
        existing.lastFrame = Math.max(i, existing.lastFrame);
        return;
      }
      findings.set(key, {
        code,
        id,
        time: t,
        frame: i,
        lastFrame: i,
        shot: shot?.camera,
        measured,
        ...(expected!==undefined?{expected,episode:doc.title??doc.world}:{}),
        severity,
        repair,
      });
    }
    for (const [id, row] of items) {
      garments?.(row,frame,issue,exact,shot);
      cutouts?.read(row,frame,issue,exact,shot);
      const a = row.sample.action;
      if (row.actor && a.event && a.elapsed < 1 / doc.fps && minimumTime.has(a.value)) {
        const next = doc.sequence.find((e) => e.actor === id && e.action && e.time > a.start);
        const available = Math.min(a.span, (next?.time ?? doc.duration) - a.start);
        if (available < minimumTime.get(a.value))
          issue(
            'acting',
            id,
            available,
            'Review ' +
              a.value +
              ' anticipation and recovery. Allow about ' +
              minimumTime.get(a.value) +
              ' s or longer.',
            'WARNING',
          );
      }
      if (!row.actor || !a.event?.anchor || a.u < 0.4 || a.u > 0.68) continue;
      const target = items.get(a.event.target);
      const socket = target.asset.anchors.get(a.event.anchor);
      const arm = a.event.hand === 'L' ? row.actor.left : row.actor.right;
      const gap = point(arm.hand).distanceTo(point(socket));
      const length = row.actor.body
        .worldToLocal(point(arm.hand))
        .distanceTo(row.actor.body.worldToLocal(point(arm.shoulder)));
      if (gap > 0.055 || length > 1.08 || !visible(socket))
        issue(
          'contact',
          id,
          { gap, length },
          'Keep the actual hand within reach of ' + a.event.anchor + '.',
        );
    }
    for (const b of doc.blueprint ?? []) {
      if (b.until !== undefined ? t < b.time || t >= b.until : Math.abs(t - b.time) > 1e-7) continue;
      checkpoints++;
      if (b.line && !caption?.text.toLowerCase().includes(b.line.toLowerCase()))
        issue(
          'story',
          b.line,
          caption?.text ?? null,
          'Align the caption and action with the approved phrase.',
        );
      if (b.clip && !doc.audio.some((a) => a.id === b.clip && t >= a.time && t < a.time + a.duration))
        issue('timing', b.clip, t, 'Move this beat into its voice clip.');
      for (const need of b.needs) {
        const { id, part, anchor, touchBy, heldBy } = need;
        const item = items.get(id);
        const feature = part ? item.root.getObjectByName(part) : undefined;
        if (part && !hasSurface(feature))
          issue('environment', id, part, 'Show the named part for the entire beat.');
        for (const k of ['phase', 'state', 'action'])
          if (need[k] && item.sample[k].value !== need[k])
            issue(
              k === 'action' ? 'acting' : 'objectState',
              id,
              item.sample[k].value,
              'Keep ' + need[k] + ' until the beat ends.',
            );
        if (need.emotion) {
          const o = item.options;
          const emotion = (o.expressionMix ?? 1) < 0.5 ? o.expressionFrom : o.expression;
          if ((emotion ?? 'neutral') !== resolveEmotion(need.emotion))
            issue(
              'expression',
              id,
              emotion ?? 'neutral',
              'Time the expression and its fade to the reaction.',
            );
        }
        if (heldBy) {
          const owner = items.get(heldBy);
          if (owner.held?.object !== item || handContact(owner).distance > 0.14)
            issue('contact', id, heldBy, 'Maintain ownership and the grip through the beat.');
        }
        const node = anchor
          ? item.asset.anchors.get(anchor)
          : (feature ?? item.actor?.head ?? item.root);
        if (!node || !visible(node)) {
          issue('environment', id, anchor ?? id, 'Restore the required subject and anchor.');
          continue;
        }
        const at = point(node);
        let hand;
        if (touchBy) {
          const person = items.get(touchBy).actor;
          hand = (need.hand === 'L' ? person.left : person.right).hand;
          const distance = point(hand).distanceTo(at);
          if (distance > 0.055)
            issue(
              'contact',
              id,
              distance,
              'Move the performer within reach of ' + anchor + ' and match the actual hand.',
            );
        }
        if (need.inFrame || touchBy) {
          const safe =
            camera.aspect < 1
              ? (doc.stability.safeArea ?? phoneFrame)
              : { left: 0, right: 1, top: 0, bottom: 1 };
          const p = at.clone().project(camera),
            x = 0.5 + p.x / 2,
            y = 0.5 - p.y / 2;
          const obstacle = blocked(session, camera, at, id, hand);
          if (
            obstacle ||
            Math.abs(p.z) > 1 ||
            x < safe.left ||
            x > safe.right ||
            y < safe.top ||
            y > safe.bottom ||
            (layout &&
              Math.abs(y - layout.y) < layout.height / 2 &&
              Math.abs(x - layout.x) < layout.width / 2)
          )
            issue(
              'visibility',
              id,
              obstacle ?? [x, y],
              'Clear the line of sight and reserve the phone-safe area.',
            );
        }
      }
    }
    if (exact) return;
    for (const problem of frame.warnings)
      if (problem.includes('needs a closer, lower receiving vessel'))
        issue('contact', 'pour', problem, 'Move the receiving rim below the pouring lip.');
    if (caption && layout) {
      if (layout.tooWide)
        issue(
          'mobile',
          caption.text,
          layout.fontHeight,
          'Shorten the caption to preserve the minimum phone font.',
        );
      const rate = caption.text.split(/\s+/).length / caption.duration;
      if (rate > 4.5)
        issue(
          'timing',
          caption.text,
          rate,
          'Allow more reading time or shorten this phrase.',
          'WARNING',
        );
    }
    if (previous && !doc.sequence.some((e) => e.cut && e.time > previous.t && e.time <= t)) {
      const difference = Math.abs(frame.lighting.exposure - previous.exposure);
      if (difference > 0.12 * Math.max(1, (t - previous.t) * doc.fps))
        issue('lighting', 'exposure', difference, 'Ease exposure across this shot.');
    }
    previous = { t, exposure: frame.lighting.exposure };
  }
  return { read, summary: () => ({ checkpoints, findings: [...findings.values()],
    ...(cutouts?{cutout:cutouts.metrics}:{}) }) };
}
