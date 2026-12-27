import { spatialAudit } from './validation.mjs';
import { handContact } from './contacts.mjs';
import { surfaceAudit } from './surface-audit.mjs';

export function physicsCheck(session) {
  const { doc, items } = session;
  const issues = new Map();
  const spatial = spatialAudit(session);
  const repairs = new Map();
  const coverage = new Set();
  const supports = new Map();
  let previous = new Map(),
    previousIndex = -2;
  let frames = 0;
  function read(frame, index, extra = false) {
    if (
      !extra &&
      Number.isInteger(index) &&
      index >= 0 &&
      index < session.count &&
      !coverage.has(index)
    ) {
      coverage.add(index);
      frames++;
    }
    const time = frame.time;
    function issue(
      type,
      id,
      other,
      distance,
      expected,
      actual,
      repair,
      severity = 'CRITICAL',
      evidence,
    ) {
      const key = JSON.stringify([type, id, other, severity]);
      const entry = issues.get(key) ?? {
        type,
        id,
        other,
        severity,
        firstFrame: index,
        timestamp: time,
        expected,
        actual,
        characterId: items.get(id)?.actor ? id : items.get(other)?.actor ? other : undefined,
        objectId: items.get(id)?.asset ? id : items.get(other)?.asset ? other : undefined,
        suggestedRepair: repair,
        automaticRepair: 'Author revision required',
        ...evidence,
      };
      if (time < entry.timestamp)
        Object.assign(entry, { actual, expected, suggestedRepair: repair }, evidence);
      if (Number.isFinite(distance)) {
        entry.distance = Math.max(entry.distance ?? 0, Math.abs(distance));
        if (type === 'penetration') entry.penetrationDepth = entry.distance;
        if (['contact', 'support', 'attachment', 'foot contact'].includes(type))
          entry.contactDistance = entry.distance;
      }
      entry.firstFrame = Math.min(index, entry.firstFrame);
      entry.timestamp = Math.min(entry.timestamp, time);
      entry.lastFrame = Math.max(index, entry.lastFrame ?? index);
      entry.ranges ??= [];
      const recent = entry.ranges.at(-1);
      if (!recent || index > recent[1] + 1 || index < recent[0]) {
        if (!entry.ranges.some(([start, end]) => index >= start && index <= end))
          entry.ranges.push([index, index]);
      } else recent[1] = Math.max(recent[1], index);
      issues.set(key, entry);
    }
    for (const repair of frame.repairs ?? []) {
      const key = repair.type + '/' + repair.id;
      const entry = repairs.get(key) ?? {
        ...repair,
        firstFrame: index,
        automaticRepair: 'Applied and rechecked',
      };
      entry.lastFrame = index;
      repairs.set(key, entry);
    }
    for (const face of session.world.set?.shell ?? []) {
      if (
        !face.visible ||
        !face.parent ||
        !face.children.some((c) => c.visible && c.isMesh && c.material.visible)
      )
        issue(
          'room shell',
          doc.world,
          face.name,
          null,
          'Closed visible shell',
          'Missing ' + face.name,
          'Restore the ' + face.name + ' or build an opening.',
        );
    }
    spatial(frame, index, issue, extra);
    const standing = new Map();
    surfaceAudit(session, frame, issue, ({ id, point, water, hit, carrier, valid }) => {
      const record = supports.get(id) ?? { id, probes: 0, unsupported: 0, wet: 0, maxGap: 0 };
      supports.set(id, record);
      record.probes++;
      if (!valid) record.unsupported++;
      if (water != null && water > point.y) record.wet++;
      if (hit) record.maxGap = Math.max(record.maxGap, Math.abs(hit.y - point.y));
      const row = items.get(id);
      if (
        extra ||
        !valid ||
        !row.actor ||
        standing.has(id) ||
        !['idle', 'talk', 'listen'].includes(row.sample.action.value) ||
        (row.sample.leg && time <= row.sample.leg.end)
      )
        return;
      // Track in carrier space. A broad moving deck can stay under the feet
      // while the actor silently slides across it. Reset on seeks or a new mesh.
      const old = previousIndex + 1 === index && previous.get(id);
      const current = row.root.getWorldPosition(point.clone());
      const mark =
        old?.carrier === carrier
          ? old
          : {
              carrier,
              local: carrier.worldToLocal(current.clone()),
              transform: carrier.matrixWorld.clone(),
            };
      standing.set(id, mark);
      if (mark.transform.equals(carrier.matrixWorld)) return;
      const slip = current.distanceTo(carrier.localToWorld(mark.local.clone()));
      if (slip > 0.12)
        issue(
          'moving support drift',
          id,
          carrier.name || 'deck',
          slip,
          'Follow the moving surface',
          'Stationary actor separated from deck mark',
          'Use a local anchor on the moving deck.',
        );
    });
    if (!extra) {
      previous = standing;
      previousIndex = index;
    }
    for (const message of frame.warnings) {
      if (message.includes(' cannot reach '))
        issue(
          'reach',
          message.split(' ')[0],
          null,
          null,
          'Reachable interaction',
          message,
          'Adjust approach or support height.',
        );
      if (message.startsWith('Blueprint '))
        issue(
          'blueprint',
          message.split(' ')[1],
          message,
          null,
          'Meet the approved requirement',
          message,
          'Restore the required anchor, visibility or ownership.',
        );
    }
    const owners = new Set();
    for (const [id, row] of items) {
      const planned = row.carryAt?.(time);
      if (
        row.held?.object !== planned?.object ||
        row.held?.hand !== planned?.hand ||
        (row.held && (owners.has(row.held.object) || !row.held.object?.asset))
      ) {
        issue(
          'ownership',
          id,
          planned?.object.desc.id,
          null,
          'One owner per object',
          'Invalid ownership after direction',
          'Use the timeline to transfer the original object.',
        );
        continue;
      }
      if (!row.held) continue;
      const { object } = row.held;
      owners.add(object);
      if (!object.asset.anchors.has('grip')) {
        issue(
          'anchor',
          id,
          object.desc.id,
          null,
          'Required grip',
          'Missing grip',
          'Restore the physical anchor.',
        );
        continue;
      }
      const { distance: d, acquiring } = handContact(row);
      if (acquiring) continue;
      if (!(d <= 0.14))
        issue(
          'contact',
          id,
          object.desc.id,
          d,
          'Grip at hand',
          'Lost hand contact',
          'Align the grip in parent space after posing.',
        );
    }
  }
  return {
    read,
    summary() {
      const list = [...issues.values()];
      return {
        version: 2,
        supports: [...supports.values()],
        episode: doc.title,
        world: doc.world,
        duration: doc.duration,
        fps: doc.fps,
        frames,
        complete: frames === session.count,
        status: list.some((e) => e.severity === 'CRITICAL')
          ? 'CRITICAL'
          : list.length
            ? 'WARNING'
            : 'PASS',
        repairs: [...repairs.values()],
        issues: list,
      };
    },
  };
}

export function requirePhysics(report) {
  if (report.version !== 2) throw Error('Run Physics Validation V2 before delivery.');
  if (!report.complete) throw Error('Full-frame Physics Check required for delivery.');
  const errors = report.issues.filter((e) => e.severity === 'CRITICAL');
  if (errors.length)
    throw Object.assign(
      Error(
        'Physics Check blocked delivery\n' +
          errors
            .slice(0, 12)
            .map(
              (e) =>
                'Frame ' +
                e.firstFrame +
                ' (' +
                e.timestamp.toFixed(3) +
                's) ' +
                e.type +
                ' ' +
                e.id +
                ' ' +
                (e.other ?? '') +
                ' — ' +
                e.actual +
                '. ' +
                e.suggestedRepair,
            )
            .join('\n'),
      ),
      { report },
    );
}
