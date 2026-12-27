import { Vector3, Raycaster } from 'three';
import { handContact } from './contacts.mjs';
import { contactPoint } from './acting-v3.mjs';
import { phoneFrame } from './story-camera.mjs';

const pos = (n) => n.getWorldPosition(new Vector3());
const on = (n) => {
  for (; n; n = n.parent) if (!n.visible) return false;
  return true;
};
const manipulation = new Set(['grab', 'reach', 'lock', 'open', 'ignite', 'switch', 'pull', 'push']);
const moving = new Set(['walk', 'run', 'climb', 'escape']);
const targetRequired = new Set([
  ...manipulation,
  'carry',
  'lift',
  'putDown',
  'drop',
  'throw',
  'crash',
  'ring',
]);
const minTravel = { walk: 0.32, run: 1, climb: 0.26, escape: 0.55, carry: 0.28 };
const ray = new Raycaster();

function inView(point, camera, layout, safe = phoneFrame) {
  const v = point.clone().project(camera),
    x = 0.5 + 0.5 * v.x,
    y = 0.5 - 0.5 * v.y;
  return (
    Math.abs(v.z) < 1 &&
    x > safe.left &&
    x < safe.right &&
    y > safe.top &&
    y < safe.bottom &&
    !(layout && Math.abs(y - layout.y) < layout.height / 2 && Math.abs(x - layout.x) < layout.width / 2)
  );
}
function obstructed(session, camera, p, ignore) {
  const delta = p.clone().sub(camera.position);
  ray.set(camera.position, delta.clone().normalize());
  ray.far = delta.length() - 0.025;
  let blocked = false;
  function visit(n) {
    if (blocked || !n.visible || ignore.includes(n) || n.userData.visualOnly) return;
    if (
      n.isMesh &&
      n.layers.test(camera.layers) &&
      n.material?.visible &&
      n.material.depthWrite &&
      !n.material.transparent &&
      !n.userData.cutoutInk &&
      ray.intersectObject(n, false).length
    ) {
      blocked = true;
      return;
    }
    for (const c of n.children) visit(c);
  }
  visit(session.scene);
  return blocked;
}
const peak = (rows, read) => rows.reduce((max, r) => Math.max(max, read(r)), 0);
function change(row) {
  const { actor } = row;
  if (!actor) return [pos(row.root)];
  // Never credit camera motion, blinks, garment shimmer or rainfall as acting.
  return [
    pos(row.root),
    pos(actor.head),
    pos(actor.left.hand),
    pos(actor.right.hand),
    pos(actor.left.foot),
    pos(actor.right.foot),
  ];
}
function distance(a, b) {
  return Math.max(...a.map((v, i) => v.distanceTo(b[i])));
}
function signature(row) {
  const o = row.options ?? {};
  return [o.gaze ?? 0, o.tilt ?? 0, o.lean ?? 0, o.headTurn ?? 0, o.bodyTurn ?? 0];
}
function monitor(session, history, warnings, t, camera) {
  const m = session.doc.actionMap;
  for (const [id, row] of session.items) {
    if (!row.actor) continue;
    const match = (b) => b.actorId === id && b.startTime <= t && t < b.endTime;
    if (!on(row.root) || !inView(pos(row.actor.head), camera) || m.stillness?.some(match)) {
      history.delete(id);
      continue;
    }
    const active = m.actions.find((b) => match(b) && !['react', 'show'].includes(b.verb));
    const role = active
      ? 'active'
      : row.desc.detail === 'crowd'
        ? 'crowd'
        : row.options?.talk
          ? 'talk'
          : 'listener';
    const limit = { active: 0.68, talk: 1.45, listener: 2.5, crowd: 4 }[role];
    const old = history.get(id),
      points = change(row),
      signals = signature(row);
    if (
      !old ||
      old.role !== role ||
      old.action !== active?.actionId ||
      (old.grip && row.held && old.grip.angleTo(row.held.object.root.quaternion) > .2) ||
      distance(old.points, points) > 0.11 * row.desc.scale ||
      signals.some((s, i) => Math.abs(s - old.signals[i]) > 0.14) ||
      old.expression !== row.options?.expression
    ) {
      history.set(id, {
        points, signals, role, start: t, expression: row.options?.expression,
        action: active?.actionId, grip: row.held?.object.root.quaternion.clone(),
      });
      continue;
    }
    if (t - old.start > limit && !old.reported) {
      old.reported = true;
      warnings.push({
        actorId: id,
        actionId: active?.actionId,
        sourcePhrase: active?.sourcePhrase,
        time: old.start,
        frame: Math.round(old.start * session.doc.fps),
        status: 'REVIEW_REQUIRED',
        severity: 'WARNING',
        reason: 'Static ' + role + ' for ' + limit + ' s',
        repair: 'Check intent, stage a response or document a timed stillness.',
      });
    }
  }
}
function sample(session, frame, layout, b, checkOcclusion) {
  const { items, doc } = session,
    { time: t, camera } = frame;
  const actor = items.get(b.actorId),
    target = items.get(b.targetId);
  if (!actor || (b.targetId && !target)) return { t, missing: true };
  const item = target ?? actor;
  const part = b.part ? item.root.getObjectByName(b.part) : item.root;
  const anchor = b.targetAnchor ? contactPoint(item, b.targetAnchor) : null;
  if (!part || (b.targetAnchor && !anchor)) return { t, missing: true };
  const center = pos(part),
    points = change(actor),
    root = points[0],
    head = points[1] ?? root;
  const grip = anchor ?? contactPoint(item) ?? center;
  const hand = b.hand === 'L' ? points[2] : points[3];
  const gap = hand && target ? hand.distanceTo(grip) : Infinity;
  const contact = target && actor.held?.object === target ? handContact(actor) : null;
  const held = !!(
    contact &&
    !contact.acquiring &&
    contact.distance <= 0.14 &&
    (b.hand !== 'both' || actor.held.hand === 'both')
  );
  let surface = false;
  if (b.part)
    part.traverseVisible((node) => {
      if (node.isLight && node.intensity > 0) surface = true;
      if (
        node.isMesh &&
        node.count !== 0 &&
        node.geometry?.attributes?.position?.count &&
        [node.material].flat().some((m) => m?.visible && m.colorWrite !== false && m.opacity > 0)
      )
        surface = true;
    });
  const isOn =
    on(part) &&
    (!b.part || surface) &&
    part.material?.visible !== false &&
    part.material?.opacity !== 0 &&
    Math.abs(part.scale.x * part.scale.y * part.scale.z) > 1e-8;
  const subject = b.part ? center : target ? grip : head;
  const required = [head, subject];
  if (hand && (manipulation.has(b.verb) || held || b.requiredContact)) required.push(hand);
  if (b.hand === 'both' && held) required.push(points[2]);
  const members = (b.members ?? []).map((id) => items.get(id)).filter(Boolean);
  const visible =
    on(actor.root) &&
    isOn &&
    required.every((p) => inView(p, camera, layout, doc.stability?.safeArea)) &&
    members.every((r) => on(r.root) && inView(pos(r.root), camera, layout));
  const clear =
    visible &&
    checkOcclusion &&
    !required.some((p) => obstructed(session, camera, p, [actor.root, item.root])) &&
    members.every((r) => !obstructed(session, camera, pos(r.actor?.head ?? r.root), [r.root]));
  const screen = head.clone().project(camera);
  const size =
    Math.abs(
      screen.y -
        head
          .clone()
          .add(new Vector3(0, 0.2 * actor.desc.scale, 0))
          .project(camera).y,
    ) * 320;
  const vectors = members.map((r) => pos(r.root).sub(root));
  const angles = vectors.map((v) => Math.atan2(v.z, v.x)).sort((a, b) => a - b);
  const gapAngle = angles.length
    ? Math.max(...angles.map((a, i) => (angles[i + 1] ?? angles[0] + 2 * Math.PI) - a))
    : 7;
  const measure = members.length ? vectors.reduce((n, v) => n + v.length(), 0) / members.length : 0;
  return {
    t,
    root,
    points,
    center,
    memberPoses: b.verb === 'react' ? members.map(change) : [],
    held,
    gap,
    visible,
    clear: clear && size >= 3,
    on: isOn,
    pose: signature(actor),
    scale: part.scale.clone(),
    rot: part.quaternion.clone(),
    local: part.position.clone(),
    state: item.sample.state?.value,
    mode: actor.sample.action?.value,
    head: head.y,
    expression: actor.options?.expression,
    measure,
    gapAngle,
    range: (anchor ?? center).distanceTo(root),
    reaction:
      b.requiredReaction && items.get(b.requiredReaction)?.actor
        ? change(items.get(b.requiredReaction))
        : null,
  };
}

function assess(session, b, all, critical) {
  const { fps } = session.doc;
  const rows = all.filter((r) => r.t < b.endTime);
  const initial = rows[0],
    last = rows.at(-1);
  const info = {
    actionId: b.actionId,
    actorId: b.actorId,
    targetId: b.targetId,
    verb: b.verb,
    sourcePhrase: b.sourcePhrase,
    time: b.startTime,
    frame: Math.round(b.startTime * fps),
    samples: rows.length,
  };
  const fail = (status, reason, repair, t = b.startTime) => ({
    ...info,
    time: t,
    frame: Math.round(t * fps),
    status,
    reason,
    repair,
    severity: critical ? 'CRITICAL' : 'WARNING',
  });
  if (
    !rows.length ||
    all.some((r) => r.missing) ||
    (targetRequired.has(b.verb) && !b.targetId) ||
    b.members?.some((id) => !session.items.has(id))
  )
    return fail(
      'MISSING',
      'Missing actor, target, part or sample',
      'Restore the declared actors and measured anchors.',
    );
  const x = session.items.get(b.actorId),
    scale = x.desc.scale;
  if (
    !x.actor &&
    [
      'grab',
      'reach',
      'carry',
      'lift',
      'putDown',
      'drop',
      'throw',
      'walk',
      'run',
      'climb',
      'react',
    ].includes(b.verb)
  )
    return fail('WRONG_ACTION', 'Performer must be a character', 'Assign the correct actor.');
  const v = b.verb,
    min = Math.max(b.requiredMovement ?? 0, (minTravel[v] ?? 0) * scale);
  const travel = peak(rows, (r) => r.root.distanceTo(initial.root));
  const movement = peak(rows, (r) => distance(initial.points, r.points));
  const displacement = peak(rows, (r) => r.center.distanceTo(initial.center));
  const contacts = rows.filter((r) => r.gap <= 0.075 * scale || r.held);
  const held = rows.filter((r) => r.held);
  const firstClear = rows.find((r) => r.clear);
  const onsets = rows.filter((r, i) => r.on && !rows[i - 1]?.on);
  const changed = (r) =>
    r.local.distanceTo(initial.local) > 0.025 * scale ||
    r.rot.angleTo(initial.rot) > 0.16 ||
    r.scale.distanceTo(initial.scale) > 0.12 ||
    r.on !== initial.on;
  const firstChange = rows.find(changed);
  const state = (r) => (r.on ? (r.state ?? 'on') : 'off');
  const matches = (r, s) => (s === 'on' ? r.on : s === 'off' ? !r.on : state(r) === s);
  let impact = contacts[0] ?? firstChange;
  Object.assign(info, {
    travel: +travel.toFixed(3),
    movement: +movement.toFixed(3),
    targetTravel: +displacement.toFixed(3),
    contactFrames: contacts.length,
    heldFrames: held.length,
    visibleFrames: rows.filter((r) => r.visible).length,
    clearSamples: rows.filter((r) => r.clear).length,
  });
  if (!rows.some((r) => r.on) && !['switch'].includes(v))
    return fail('MISSING', 'No visible geometry', 'Restore the actor or named surface.');
  if (travel < min)
    return fail(
      'PARTIAL',
      'Moved ' + info.travel + ' m, need ' + min.toFixed(2) + ' m',
      'Stage the route and allow enough time.',
    );
  if (moving.has(v)) {
    const jump = rows.some(
      (r, i) => i && r.root.distanceTo(rows[i - 1].root) > Math.max(0.2, 18 / fps) * scale,
    );
    if (jump)
      return fail(
        'CONTINUITY_ERROR',
        'Position jumped across frames',
        'Measure and animate the path between marks.',
      );
    const gait = rows.filter((r) =>
      v === 'run'
        ? ['run', 'sprint'].includes(r.mode)
        : v === 'climb'
          ? r.mode?.startsWith('climb')
          : true,
    );
    const leg = (r) => r.points[4]?.clone().sub(r.root);
    if (
      !leg(initial) ||
      gait.length < rows.length * 0.45 ||
      !rows.some((r) => leg(initial).distanceTo(leg(r)) > 0.055 * scale) ||
      (v === 'run' && travel / (b.endTime - b.startTime) < 0.85 * scale) ||
      (v === 'climb' && last.root.y - initial.root.y < 0.18 * scale)
    )
      return fail(
        'WRONG_ACTION',
        'Gait, elevation or speed mismatch',
        'Match stride, planted feet and the intended route.',
      );
    impact = rows.find((r) => r.root.distanceTo(initial.root) >= min);
  }
  if (v === 'carry' || v === 'lift') {
    if (
      held.length < rows.length * (v === 'carry' ? 1 : 0.25) ||
      !last.held ||
      (v === 'carry' && displacement < min * 0.75) ||
      (v === 'lift' && last.center.y - initial.center.y < 0.12 * scale)
    )
      return fail(
        'NO_CONTACT',
        'Grip or load movement missing',
        'Pick up the same object and sustain its grip.',
      );
    impact = held[0];
  }
  if (
    v === 'ring' &&
    (held.length !== rows.length || !rows.some((r) => r.rot.angleTo(initial.rot) > 0.24))
  )
    return fail('NO_RESULT', 'Bell did not swing in hand', 'Move the held bell through a readable arc.');
  if (manipulation.has(v) || b.requiredContact) {
    if (!contacts.length || (v === 'grab' && contacts.length < Math.min(rows.length * 0.2, fps * 0.16)))
      return fail(
        'NO_CONTACT',
        'Hand misses target or releases early',
        'Approach the measured grip before contact.',
      );
    if (
      v === 'grab' &&
      session.items.get(b.targetId)?.actor &&
      displacement < 0.025 * scale &&
      !rows.some((r) => r.reaction && distance(r.reaction, initial.reaction) > 0.075 * scale)
    )
      return fail('NO_RESULT', 'Partner did not respond', 'Stage a tug and a reaction.');
  }
  if (
    ['push', 'pull', 'open', 'lock', 'switch', 'break'].includes(v) &&
    (!firstChange ||
      !changed(last) ||
      (v === 'break' && (!b.part || last.local.distanceTo(initial.local) < 0.12 * scale)))
  )
    return fail(
      'NO_RESULT',
      'Missing persistent joint or structural change',
      'Animate a real joint or separate the damaged parts.',
    );
  if (v === 'ignite' && (!b.part || initial.on || !last.on))
    return fail(
      'NO_RESULT',
      'Missing unlit to lit transition',
      'Bind the flame and light it at contact.',
    );
  if (v === 'show' && b.count != null && 1 + (b.members?.length ?? 0) !== b.count)
    return fail('MISSING', 'Wrong cast count', 'List each required subject.');
  if (v === 'signal' && (!b.part || onsets.length !== (b.count ?? 3)))
    return fail(
      'NO_RESULT',
      'Signal count ' + onsets.length,
      'Show discrete flashes on the specified part.',
    );
  if (['drop', 'putDown', 'throw'].includes(v)) {
    const release = rows.find((r, i) => i && !r.held && rows[i - 1].held);
    if (
      !initial.held ||
      !release ||
      last.held ||
      displacement < 0.14 * scale ||
      (v !== 'throw' && last.center.y > initial.center.y - 0.1 * scale)
    )
      return fail(
        'NO_RESULT',
        'Missing release or landing',
        'Include the held pose, release and destination.',
      );
    impact = release;
  }
  if (v === 'fall' && peak(rows, (r) => initial.head - r.head) < 0.35 * scale)
    return fail('NO_RESULT', 'No descent', 'Show loss of balance, fall and impact.');
  if (v === 'crash') {
    impact = rows.find((r) => r.range < 0.35 * scale || r.gap < 0.075 * scale);
    if (!impact || travel < 0.3 * scale || !firstChange)
      return fail(
        'NO_RESULT',
        'Missing collision and response',
        'Approach an impact anchor and show damage.',
      );
  }
  if (
    v === 'surround' &&
    (!(b.members?.length >= 3) ||
      last.gapAngle > Math.PI + 0.1 ||
      initial.measure - last.measure < 0.3 * scale)
  )
    return fail('NO_RESULT', 'Formation did not close', 'Bring separate actors around the target.');
  if (
    v === 'react' &&
    b.members?.length &&
    initial.memberPoses.some(
      (pose, i) => !rows.some((r) => distance(pose, r.memberPoses[i]) > 0.14 * scale),
    )
  )
    return fail(
      'REVIEW_REQUIRED',
      'No group staging change',
      'Review individual listener gestures or add distinct group reactions.',
    );
  if (
    v === 'react' &&
    movement < 0.12 * scale &&
    !rows.some((r) => r.pose.some((n, i) => Math.abs(n - initial.pose[i]) > 0.18))
  )
    return fail('PARTIAL', 'No meaningful response', 'Stage weight transfer, head or hand reaction.');
  if (
    b.requiredReaction &&
    (!initial.reaction || !rows.some((r) => distance(r.reaction, initial.reaction) > 0.1 * scale))
  )
    return fail('NO_RESULT', 'Missing reaction', 'Show the affected character responding.');
  if (
    (b.requiredStateBefore && !matches(initial, b.requiredStateBefore)) ||
    (b.requiredStateAfter && !matches(last, b.requiredStateAfter))
  )
    return fail('NO_RESULT', 'Wrong start or end state', 'Check state before and after contact.');
  if (!b.offscreenReason && v === 'signal' && onsets.some((e) => !e.visible))
    return fail('NOT_VISIBLE', 'Signal outside frame', 'Frame every pulse.');
  const lost = all.find(
    (r) =>
      r.t >= b.endTime &&
      ((b.requiredStateAfter && !matches(r, b.requiredStateAfter)) ||
        (v === 'carry' && !r.held) ||
        (v === 'break' && r.local.distanceTo(initial.local) < 0.12 * scale) ||
        (['lock', 'open', 'switch'].includes(v) && !changed(r)) ||
        (v === 'ignite' && !r.on) ||
        (['drop', 'throw', 'putDown'].includes(v) && r.held)),
  );
  if (lost)
    return fail(
      'CONTINUITY_ERROR',
      'Result lost after beat',
      'Preserve ownership or joint state after the cut.',
      lost.t,
    );
  if (['ignite', 'lock', 'open', 'switch', 'break'].includes(v)) impact = firstChange;
  if (v === 'signal') impact = onsets[0];
  if (
    b.clip &&
    !session.doc.audio.some(
      (c) => c.id === b.clip && c.time < b.endTime && c.time + c.duration > b.startTime,
    )
  )
    return fail('TIMING_MISMATCH', 'Missing audio cue', 'Align the beat to its narration.');
  if (b.impactTime != null && (!impact || Math.abs(impact.t - b.impactTime) > (b.tolerance ?? 0.15)))
    return fail(
      'TIMING_MISMATCH',
      'Observed impact ' + (impact?.t ?? 'missing'),
      'Align contact with the spoken verb.',
      b.impactTime,
    );
  if (
    !b.offscreenReason &&
    (!firstClear ||
      info.visibleFrames < Math.min(rows.length * 0.3, 0.16 * fps) ||
      (impact && !rows.some((r) => r.clear && Math.abs(r.t - impact.t) < 0.16)))
  )
    return fail(
      'NOT_VISIBLE',
      'Action obscured, cropped or too small',
      'Clear the sightline and caption band.',
      impact?.t,
    );
  return {
    ...info,
    status: 'PASS',
    severity: 'INFO',
    frame: Math.round((impact?.t ?? b.startTime) * fps),
    time: impact?.t ?? b.startTime,
    review: b.offscreenReason ?? b.requiredEvidence,
  };
}

export function actionCheck(session) {
  const map = session.doc.actionMap;
  if (!map)
    return { read() {}, summary: () => ({ version: 3, status: 'LEGACY', complete: false, rows: [] }) };
  const tracks = map.actions.map((b) => ({ b, all: [] }));
  const history = new Map(),
    warnings = [];
  const groups = new Map();
  for (const e of session.doc.sequence)
    if (e.move && session.items.get(e.actor)?.actor) {
      const key = [e.time, e.duration, e.action].join('/');
      const batch = groups.get(key) ?? [];
      batch.push(e.actor);
      groups.set(key, batch);
      if (batch.length === 3)
        warnings.push({
          status: 'REVIEW_REQUIRED',
          severity: 'WARNING',
          actorId: batch.join(', '),
          time: e.time,
          frame: Math.round(e.time * session.doc.fps),
          reason: 'Synchronized travel',
          repair: 'Check group intent or stagger individual routes and reactions.',
        });
    }
  let next = 0,
    ordered = true;
  return {
    read(frame, i, layout) {
      if (i !== next) ordered = false;
      next = i + 1;
      const t = frame.time;
      if (Math.abs(t - i / session.doc.fps) > 1e-5) ordered = false;
      monitor(session, history, warnings, t, frame.camera);
      for (const { b, all } of tracks)
        if (t >= b.startTime && t < (b.persistUntil ?? b.endTime)) {
          const probe =
            !all.length ||
            i % Math.max(1, Math.round(session.doc.fps / 10)) === 0 ||
            Math.abs(t - b.impactTime) < 0.03;
          all.push(sample(session, frame, layout, b, probe));
        }
    },
    summary() {
      const rows = [];
      for (const { b, all } of tracks) {
        const critical = map.required.includes(b.actionId);
        const result = assess(session, b, all, critical);
        if (b.dependencies?.some((id) => rows.find((r) => r.actionId === id)?.status !== 'PASS'))
          Object.assign(result, {
            status: 'CONTINUITY_ERROR',
            reason: 'Unfulfilled dependency',
            repair: 'Fix prerequisite action.',
            severity: critical ? 'CRITICAL' : 'WARNING',
          });
        rows.push(result);
      }
      const passed = rows.filter((r) => map.required.includes(r.actionId) && r.status === 'PASS').length;
      const complete = ordered && next === session.count;
      return {
        version: 3,
        status: !complete ? 'INCOMPLETE' : passed === map.required.length ? 'PASS' : 'BLOCKED',
        complete,
        passed,
        total: map.required.length,
        coverage: passed / map.required.length,
        rows,
        warnings,
      };
    },
  };
}

export function requireActions(report) {
  if (!report || report.status === 'LEGACY') return;
  if (!report.complete || report.status !== 'PASS' || report.rows.some((r) => r.severity === 'CRITICAL'))
    throw Error(
      'Action Check blocked delivery. ' +
        report.rows
          .filter((r) => r.status !== 'PASS')
          .slice(0, 8)
          .map((r) => r.actionId + ' ' + r.status + ' ' + r.reason)
          .join(' / '),
    );
}
