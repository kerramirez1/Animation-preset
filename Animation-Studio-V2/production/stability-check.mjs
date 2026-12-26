import { checkConnected } from './connected-check.mjs';
import { connected } from './connected-camera.mjs';
import { checkFlight } from './flight-check.mjs';
import { Box3, Matrix4, Ray, Vector3, MathUtils } from 'three';
import { reelProfiles } from '../Camera-Presets/Camera-Kit.mjs';
import { phoneFrame } from './story-camera.mjs';
import { allowed } from './contacts.mjs';
import { visibleDetail } from './camera-detail.mjs';
import { captionLayout } from './composition.mjs';

export const cameraLimits = Object.freeze({speed:20,pan:155,lens:95,acceleration:85});

const point = (node) => node.getWorldPosition(new Vector3());
const screen = (v, c) => v.clone().project(c).multiplyScalar(0.5).addScalar(0.5);

// A room with side walls and a rear wall has an open filming side.
// Portrait corner rays must enter the covered volume before that side
// falls out of frame. Explicit bounds are in set-local metres.
function coverage(session) {
  const { world, doc } = session;
  const set = world.set;
  const explicit = doc.stability.setBounds;
  if (world.plan && !explicit) return;
  const room = new Box3();
  if (explicit) {
    room.min.fromArray(explicit);
    room.max.fromArray(explicit, 3);
  } else {
    const walls = set?.walls ?? [];
    const sides = walls.filter((w) => w.max.z - w.min.z > 3 && w.max.y - w.min.y > 2);
    if (sides.length < 2 || !walls.some((w) => w.max.x - w.min.x > 2 && w.max.y - w.min.y > 2)) return;
    for (const w of sides) room.union(w);
    if (room.max.x - room.min.x < 3) return;
  }
  const ray = new Ray(),
    hit = new Vector3(),
    inv = new Matrix4();
  return (camera) => {
    if (set) inv.copy(set.root.matrixWorld).invert();
    ray.origin.copy(camera.position).applyMatrix4(inv);
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        ray.direction.set(x, y, 0.5).unproject(camera).applyMatrix4(inv).sub(ray.origin).normalize();
        if (!ray.intersectBox(room, hit)) return { corner: [x, y], eye: ray.origin.toArray() };
      }
  };
}
function subject(item, camera) {
  if (!item) return;
  const { center, size } = item.physical;
  const p = item.root.localToWorld(center.clone());
  const q = item.root.localToWorld(center.clone().add(new Vector3(0, size.y / 2, 0)));
  const pos = screen(p, camera);
  const upper = screen(q, camera);
  return {
    pos,
    height: 2 * Math.hypot(pos.x - upper.x, pos.y - upper.y),
    distance: p.distanceTo(camera.position),
  };
}

// Only scalar evidence and the previous pose are retained. Findings merge
// by shot, subject and type so a long hold cannot flood a delivery report.
export function stabilityCheck(session) {
  const { doc, items } = session,
    config = doc.stability;
  const shots = doc.sequence.filter((e) => e.camera);
  const strict = config.strict || shots.some(k => connected(k.camera)||Object.hasOwn(reelProfiles,k.camera));
  const boundary = coverage(session);
  const quality = strict ? 'CRITICAL' : 'WARNING';
  const summary = {
    strict:Boolean(strict),
    episode: doc.title ?? 'Untitled',
    shots: shots.length,
    cuts: shots.filter((s) => s.cut).length,
    microCuts: 0,
    lockedSeconds: 0,
    movingSeconds: 0,
    captionChanges: 0,
    reversals: 0,
    discontinuities: 0,
    violations: 0,
    peakJerk: 0,
    peakAngularAcceleration: 0,
    maxCorrection: 0,
    maxScreenCorrection: 0,
    maxLensCorrection: 0,
    correctionFrames: 0,
    maxAxisCorrection: [0, 0, 0],
    maxFovCorrection: 0,
    maxRotationCorrection: 0,
    maxZoomCorrection: 0,
  };
  const moves = [];
  const findings = new Map();
  let prev, lastCaption;
  const history = new Map(),
    reversals = [],
    checks = [];
  let checked = false;
  function read(frame, i, layout, checkpoint = false) {
    const { camera: c, stability: s, time: t } = frame;
    if (!s) return;
    const shot = shots[s.index];
    const required = c.userData.story.required;
    const lead = shot.focus ?? shot.actor;
    // During a reveal the subject can leave after handing off to the target.
    const id = required.includes(lead)
      ? lead
      : required.includes(shot.target)
        ? shot.target
        : required[0];
    const a = subject(items.get(id), c),
      dt = checkpoint ? 0 : t - (prev?.t ?? t);
    const cut = !checkpoint && prev && shots.some((k) => k.cut && k.time > prev.t && k.time <= t);
    const current = {
      t,
      id,
      a,
      eye: c.position.clone(),
      q: c.quaternion.clone(),
      fov: c.fov,
      effective: c.getEffectiveFOV(),
      zoom: c.zoom,
      index: s.index,
    };
    const impact = s.mode === 'impactShake';
    if (
      !checkpoint &&
      (i === 0 ||
        i === session.count - 1 ||
        i === Math.floor(session.count / 2) ||
        (cut && checks.length < 12))
    )
      checks.push({
        i,
        aspect: c.aspect,
        transform: [...c.matrixWorld.elements, c.fov, c.zoom],
        caption: layout?.y,
        index: s.index,
      });
    const issue = (code, severity, measured, expected, cause, repair, subject = id) => {
      const key = [s.index, subject, code].join('/');
      const prior = findings.get(key);
      if (prior && !(severity === 'CRITICAL' && prior.severity !== 'CRITICAL')) {
        prior.count++;
        prior.lastFrame = Math.max(i, prior.lastFrame);
        return;
      }
      findings.set(key, {
        code,
        severity,
        shot: s.index + 1,
        preset: shot.camera,
        mode: s.mode,
        subject,
        frame: i,
        time: t,
        measured,
        expected,
        cause,
        repair,
        count: 1,
        lastFrame: i,
      });
    };
    checkConnected(session,frame,shot,!checkpoint&&!cut?prev?.eye:undefined,issue,summary);
    if(s.flight){
      summary.flights??={};
      const stats=summary.flights[s.index+1]??={...s.flight};
      checkFlight(session,c,s.flight,!checkpoint&&!cut?prev?.eye:undefined,items.get(id),a,issue,stats);
      for(const [code,why,repair] of s.flight.errors)issue(code,'CRITICAL',s.flight.opening??shot.motion.opening,'Verified path',why,repair);
    }
    const exposure = boundary?.(c);
    if (exposure) issue('worldBoundary',quality,exposure,'All corners inside set coverage',
      'View extends beyond the dressed room','Reduce the pullback, move the cast or extend the set.');
    if (shot.cut && !shot.reason)
      issue(
        'cutReason',
        'CRITICAL',
        null,
        'Story reason',
        'Unmotivated cut',
        'Document why the audience needs this cut.',
      );
    if (layout) {
      if (!checkpoint && lastCaption && layout.y !== lastCaption.y) {
        summary.captionChanges++;
        const active = frame.caption === lastCaption.caption;
        issue(
          'captionSwitch',
          active ? 'CRITICAL' : 'INFO',
          layout.y,
          lastCaption.y,
          'Caption safe zone changed',
          'Reserve one clear band for the full take.',
        );
      }
      if (!checkpoint) lastCaption = { caption: frame.caption, y: layout.y };
      if (layout.conflicts.length)
        issue(
          'captionConflict',
          'CRITICAL',
          layout.conflicts,
          [],
          'No clear slot',
          'Reframe or split the line.',
        );
    }
    // Compare the outgoing landmark on both sides. Changing the focus ID
    // alone cannot turn a near-identical frame into a readable cut.
    const shared = cut ? items.get(prev.id) : undefined;
    const match = shared?.root.visible && (prev.id===id ? a : subject(shared,c));
    if (match && prev.a) {
      const angle = MathUtils.radToDeg(current.q.angleTo(prev.q));
      const size = Math.abs(match.height / Math.max(1e-6, prev.a.height) - 1);
      const shift = Math.hypot(match.pos.x - prev.a.pos.x, match.pos.y - prev.a.pos.y);
      const distance = current.eye.distanceTo(prev.eye);
      // Estimate parallax with a fixed world point behind the outgoing subject.
      const background = new Vector3(0, 0, -2 * prev.a.distance).applyQuaternion(prev.q).add(prev.eye);
      const projected = screen(background, c);
      const backgroundShift = Math.hypot(projected.x - 0.5, projected.y - 0.5);
      const fov = Math.abs(current.fov - prev.fov);
      if (angle < (config.cutAngle ?? 30) && size < (config.cutSize ?? 0.3) && shift < 0.22 && backgroundShift < .22) {
        summary.microCuts++;
        issue(
          'microCut',
          quality,
          { from:prev.id, to:id, angle, size, shift, distance, fov, backgroundShift, reason: shot.reason },
          { angle: config.cutAngle ?? 30, size: config.cutSize ?? 0.3 },
          'Similar framing on both sides of the cut',
          'Keep the same path or change the viewpoint to emphasize the new beat.',
        );
      }
    }
    if (!checkpoint && a) {
      const profile = reelProfiles[shot.camera];
      const m = shot.motion;
      const end = shots[s.index + 1]?.time ?? doc.duration;
      const duration = profile?.seconds ? m.duration : s.locked ? 0 : end - shot.time;
      const start = shot.time + (m?.start ?? 0);
      // A fixed world landmark isolates lens motion from walking, bobbing
      // and changing billboard silhouettes. Also log the actual subject.
      const move = (moves[s.index] ??= {
        shot: s.index + 1,
        preset: shot.camera,
        start,
        duration,
        expected: m?.amount,
        anchor: items.get(id).root.localToWorld(items.get(id).physical.center.clone()),
        height: a.height,
        extreme: 0,
        reverse: 0,
        maxTracking: 0,
      });
      const depth = -move.anchor.clone().applyMatrix4(c.matrixWorldInverse).z;
      const scale = c.projectionMatrix.elements[5] / Math.max(c.near, depth);
      move.initial ??= scale;
      move.scaleChange = scale / move.initial - 1;
      move.subjectChange = a.height / Math.max(1e-6, move.height) - 1;
      move.maxTracking = Math.max(move.maxTracking, s.offset.distanceTo(s.correction));
      const sign = s.mode === 'slowPush' ? 1 : s.mode === 'slowPullback' ? -1 : 0;
      const progress = sign * move.scaleChange;
      move.extreme = Math.max(move.extreme, progress);
      move.reverse = Math.max(move.reverse, move.extreme - progress);
      if (sign && move.reverse > 0.025)
        issue(
          'zoomReversal',
          quality,
          move.reverse,
          0.025,
          'Projected scale reversed direction',
          'Check the anchor, easing and fitted lens.',
        );
      if (sign && t + 1 / doc.fps >= end - 1e-7) {
        const target = Math.abs(m.amount ?? 0);
        if (progress >= -0.025 && (progress < 0.04 || (target && Math.abs(progress - target) > 0.025)))
          issue(
            'ineffectiveZoom',
            quality,
            move.scaleChange,
            m.amount ?? 'at least 4% in the requested direction',
            'Insufficient or incorrect scale change',
            'Check the final landmark and shorten the move.',
          );
        if (duration > (profile?.range?.[1] ?? 2) && !shot.reason?.trim())
          issue(
            'zoomDuration',
            quality,
            duration,
            'Document a long reveal',
            'Unmotivated extended zoom',
            'Use a short move and hold.',
          );
      }
      if (
        profile?.seconds &&
        prev?.index === s.index &&
        (t <= start || prev.t >= start + duration) &&
        (prev.eye.distanceTo(current.eye) > 1e-6 ||
          prev.q.angleTo(current.q) > 1e-6 ||
          prev.fov !== c.fov ||
          prev.zoom !== c.zoom)
      )
        issue(
          'holdDrift',
          'CRITICAL',
          t,
          'stationary handles',
          'Pose changed outside the movement',
          'Replan the full landing.',
        );
    }
    const drift = s.correction.length(),
      clearance = s.collision.length();
    summary.maxCorrection = Math.max(summary.maxCorrection, drift);
    summary.maxLensCorrection = Math.max(summary.maxLensCorrection, clearance);
    if (!checkpoint && drift + clearance > 1e-5) summary.correctionFrames++;
    for (const [k, x] of s.correction.toArray().entries())
      summary.maxAxisCorrection[k] = Math.max(summary.maxAxisCorrection[k], Math.abs(x));
    summary.maxFovCorrection = Math.max(summary.maxFovCorrection, Math.abs(c.fov - s.authored.fov));
    summary.maxZoomCorrection = Math.max(summary.maxZoomCorrection, Math.abs(c.zoom - s.authored.zoom));
    summary.maxRotationCorrection = Math.max(
      summary.maxRotationCorrection,
      MathUtils.radToDeg(c.quaternion.angleTo(s.authored.rotation)),
    );
    if (drift > (config.maxCorrection ?? 1))
      issue(
        'correction',
        quality,
        drift,
        config.maxCorrection ?? 1,
        'Large safety translation',
        'Start wider and measure the full path.',
      );
    if (s.residual.length() > 0.0001) {
      summary.violations++;
      issue(
        'safeArea',
        'CRITICAL',
        s.residual.toArray(),
        0,
        'Unplanned displacement outside safe framing',
        'Widen the planned pose or change blocking.',
      );
    }
    if (clearance > 0)
      issue(
        'lensClearance',
        s.locked ? 'CRITICAL' : 'WARNING',
        clearance,
        0,
        'Camera near a wall',
        'Move the path out of the collision margin.',
      );
    if (s.detail) {
      const problem = visibleDetail(session.scene, c, items.get(id), s.detail);
      if (problem)
        issue(
          problem,
          'CRITICAL',
          shot.motion.anchor,
          'Visible detail',
          'Missing or blocked line of sight',
          'Move the obstruction or create the missing surface.',
        );
      if (
        s.detail.width < s.detail.minimum ||
        s.detail.corners.some((v) => Math.abs(v.clone().project(c).z) > 1)
      )
        issue(
          'detailSize',
          'CRITICAL',
          s.detail.width,
          s.detail.minimum,
          'Detail too small or clipped',
          'Reframe around the measured region.',
        );
    }
    const safe = s.safeArea ?? phoneFrame;
    if (
      a &&
      !s.detail &&
      c.aspect < 1 &&
      (a.pos.x < safe.left ||
        a.pos.x > safe.right ||
        1 - a.pos.y < safe.top ||
        1 - a.pos.y > safe.bottom)
    ) {
      summary.violations++;
      issue(
        'drift',
        'CRITICAL',
        a.pos.toArray(),
        safe,
        'Primary subject outside phone composition',
        'Recompose the shot.',
      );
    }
    if (a) {
      const v = items.get(id).root.localToWorld(items.get(id).physical.center.clone());
      const local = v.sub(s.authored.eye).applyQuaternion(s.authored.rotation.clone().invert());
      const scale = (-2 * local.z * Math.tan(MathUtils.degToRad(s.authored.fov / 2))) / s.authored.zoom;
      if (scale > 0.001) {
        const displacement = Math.hypot(
          local.x / (scale * c.aspect) + 0.5 - a.pos.x,
          local.y / scale + 0.5 - a.pos.y,
        );
        summary.maxScreenCorrection = Math.max(summary.maxScreenCorrection, displacement);
      }
    }
    if (checkpoint) return;
    if (prev && !cut && dt > 0) {
      const v = (current.velocity = current.eye.clone().sub(prev.eye).divideScalar(dt));
      const angle = current.q.angleTo(prev.q);
      current.angularSpeed = MathUtils.radToDeg(angle) / dt;
      if (!impact) {
        const lensRate = Math.abs(current.effective-prev.effective)/dt;
        for (const [code,value,limit] of [
          ['positionSnapCamera',v.length(),cameraLimits.speed],
          ['rotationSnap',current.angularSpeed,cameraLimits.pan],
          ['lensSnap',lensRate,cameraLimits.lens],
        ]) if (value>limit)
          issue(code,quality,value,limit,'Abrupt camera change within a take','Ease the motion or author a motivated cut.');
      }
      if (prev.angularSpeed !== undefined) {
        const acceleration = Math.abs(current.angularSpeed - prev.angularSpeed) / dt;
        summary.peakAngularAcceleration = Math.max(summary.peakAngularAcceleration, acceleration);
        if (!impact && acceleration > (config.maxAngularAcceleration ?? 540))
          issue(
            'angularAcceleration',
            quality,
            acceleration,
            config.maxAngularAcceleration ?? 540,
            'Abrupt pan or tilt speed change in degrees per second squared',
            'Ease the turn or carry angular velocity across the join.',
          );
      }
      current.pan = c.getWorldDirection(new Vector3());
      if (prev.pan) current.turn = current.pan.clone().sub(prev.pan).divideScalar(dt);
      if (prev.index === s.index && s.deadzone && prev.a && a && v.length() > 0.1) {
        const delta = a.pos.distanceTo(prev.a.pos);
        current.trackingAge = delta < 0.0001 ? (prev.trackingAge ?? 0) + dt : 0;
        if (current.trackingAge > (shot.motion.response ?? 0.38) + (shot.motion.settle ?? 0.5))
          issue(
            'overTracking',
            'WARNING',
            current.trackingAge,
            'brief settle',
            'Persistent 1:1 tracking',
            'Check the root anchor and increase the deadzone.',
          );
      }
      if (
        s.locked &&
        prev.index === s.index &&
        (v.length() * dt > 1e-6 || angle > 1e-6 || c.zoom !== prev.zoom || c.fov !== prev.fov)
      )
        issue(
          'lock',
          'CRITICAL',
          v.length(),
          0,
          'Locked lens moved',
          'Choose a single safe composition.',
        );
      if (prev.velocity) {
        const acc = (current.accel = v.clone().sub(prev.velocity).divideScalar(dt));
        if (!impact && acc.length()>cameraLimits.acceleration)
          issue('abruptStop',quality,acc.length(),cameraLimits.acceleration,
            'Excessive camera acceleration','Give the lens a longer handle.');
        if (prev.accel) {
          const jerk = acc.distanceTo(prev.accel) / dt;
          summary.peakJerk = Math.max(summary.peakJerk, jerk);
          if (!impact && jerk > (config.maxJerk ?? 360))
            issue(
              'jerk',
              'WARNING',
              jerk,
              config.maxJerk ?? 360,
              'Abrupt change of acceleration',
              'Extend the ease or share the tangent.',
            );
        }
        if (prev.index !== s.index && acc.length() > 18 && !impact)
          issue(
            'continuity',
            quality,
            acc.length(),
            18,
            'Velocity change at join',
            'Share the same rig across the beat.',
          );
        if (
          (v.dot(prev.velocity) < -0.0004 ||
            (current.turn && prev.turn && current.turn.dot(prev.turn) < -0.0001)) &&
          !impact
        ) {
          summary.reversals++;
          reversals.push(t);
          while (reversals[0] < t - 0.5) reversals.shift();
          if (reversals.length >= 3)
            issue(
              'jitter',
              quality,
              reversals.length,
              2,
              'Repeated camera reversals in half a second',
              'Hold the lens or increase the tracking deadzone.',
            );
        }
      }
    } else reversals.length = 0;
    for (const [name, item] of items) {
      const actor = item.actor;
      if (!actor) continue;
      const root = point(item.root);
      const joints = [
        actor.body,
        actor.head,
        actor.left.hand,
        actor.right.hand,
        actor.left.foot,
        actor.right.foot,
      ].map((n) => item.root.worldToLocal(point(n)));
      const old = history.get(name);
      if (old && dt > 0 && !allowed(doc, t, 'transition', name) && !allowed(doc, t, 'impact', name)) {
        const jump = root.distanceTo(old.root);
        // A cut reorients the billboard around the neck. Keep checking torso,
        // hands, feet and world motion across the cut without counting that turn.
        const speed =
          Math.max(
            ...joints.map((v, k) => (cut && k === 1 ? 0 : v.distanceTo(old.joints[k]))),
            actor.body.quaternion.angleTo(old.rotation),
            item.root.scale.distanceTo(old.scale),
          ) / dt;
        if (jump > Math.max(0.65, 16 * dt)) {
          summary.discontinuities++;
          issue(
            'positionSnap',
            'CRITICAL',
            jump,
            Math.max(0.65, 16 * dt),
            'World-space position jump',
            'Add travel or a justified transition.',
            name,
          );
        }
        if (speed > (config.poseSpeed ?? 14)) {
          summary.discontinuities++;
          issue(
            'poseSnap',
            speed > Math.max(32, config.poseSpeed ?? 14) ? 'CRITICAL' : 'WARNING',
            speed,
            config.poseSpeed ?? 14,
            'Local joint moved abruptly',
            'Blend the body and keep contact anchors pinned.',
            name,
          );
        }
      }
      history.set(name, {
        root,
        joints,
        rotation: actor.body.quaternion.clone(),
        scale: item.root.scale.clone(),
      });
    }
    prev = current;
  }
  function result(metrics, complete) {
    if (complete && !checked) {
      checked = true;
      for (const { i, aspect, transform, caption, index } of checks.reverse()) {
        const f = session.frame(i, aspect),
          c = f.camera;
        const values = [...c.matrixWorld.elements, c.fov, c.zoom];
        const error = Math.max(...transform.map((n, k) => Math.abs(values[k] - n)));
        if (error > 1e-6 || captionLayout(session, f)?.y !== caption) {
          findings.set('seek/' + index, {
            code: 'nonDeterministic',
            severity: 'CRITICAL',
            shot: index + 1,
            preset: shots[index].camera,
            mode: f.stability.mode,
            subject: f.stability.subject,
            frame: i,
            time: f.time,
            measured: error,
            expected: 1e-6,
            cause: 'Reverse seek differed',
            repair: 'Use time-based poses and persistent caption slots.',
          });
        }
      }
      summary.reverseChecks = checks.length;
    }
    summary.lockedSeconds = shots.reduce(
      (sum, k, i) =>
        sum +
        (['locked', 'twoShotHold', 'reaction', 'detailInsert'].includes(k.motion?.mode ?? 'locked')
          ? (shots[i + 1]?.time ?? doc.duration) - k.time
          : 0),
      0,
    );
    for (const [i,k] of shots.entries()) if (reelProfiles[k.camera]?.seconds)
      summary.lockedSeconds += (shots[i+1]?.time ?? doc.duration)-k.time-k.motion.duration;
    for(const k of shots)if(connected(k.camera))summary.lockedSeconds+=k.motion.hold+k.motion.settle;
    summary.movingSeconds = doc.duration - summary.lockedSeconds;
    summary.moves = moves.filter(Boolean).map(({anchor,initial,height,extreme,...m})=>m);
    return {
      ...summary,
      ...metrics,
      findings: [...findings.values()].map((f) => ({
        ...f,
        world:doc.world,
        episode: summary.episode,
        start: shots[f.shot - 1].time,
        end: shots[f.shot]?.time ?? doc.duration,
      })),
    };
  }
  return { read, result };
}
