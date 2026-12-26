import { spatialAudit } from './validation.mjs';
import { handContact } from './contacts.mjs';

export function physicsCheck(session) {
  const { doc, items } = session;
  const issues = new Map();
  const spatial = spatialAudit(session);
  const repairs = new Map();
  const coverage = new Set();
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
    function issue(type, id, other, distance, expected, actual, repair, severity = 'CRITICAL') {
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
      };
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
    for(const face of session.world.set?.shell??[]){
      if(!face.visible||!face.parent||!face.children.some(c=>c.visible&&c.isMesh&&c.material.visible))
        issue('room shell',doc.world,face.name,null,'Closed visible shell','Missing '+face.name,'Restore the '+face.name+' or build an opening.');
    }
    spatial(frame, index, issue, extra);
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
