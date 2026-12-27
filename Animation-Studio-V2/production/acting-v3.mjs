import { Vector3 } from 'three';
import { smooth } from './rig.mjs';
const profiles = {
  quiet: [0.015, 0.012, 0.1],
  listen: [0.045, 0.04, 0.24],
  fear: [-0.11, 0.12, 0.38],
  anger: [0.12, -0.08, 0.3],
  tired: [0.09, 0.08, 0.18],
  storm: [-0.14, -0.09, 0.22],
  carry: [-0.095, 0.04, 0.1],
};
export function contextualPose(row, doc, t, o) {
  const map = doc.actionMap;
  if (!map) return;
  const match = (b) => b.actorId === row.desc.id && b.startTime <= t && t < b.endTime;
  if (map.stillness?.some(match)) return;
  const cue = map.contexts?.find(match);
  const load = row.held?.object.desc.physical?.mass ?? 0;
  const mode = cue?.mode ?? (load >= 4 ? 'carry' : null);
  if (!mode) return;
  const age = t - (cue?.startTime ?? row.sample.action.start);
  const strength = cue ? 1 : Math.min(1, load / 10);
  const pulse = (phase) =>
    smooth((age - phase) / 0.35) * smooth(((cue?.endTime ?? doc.duration) - t) / 0.34) * strength;
  const [lean, tilt, gaze] = profiles[mode];
  const offset = [...row.desc.id].reduce((n, s) => n + s.charCodeAt(0), 0);
  const breath = Math.sin(t * (mode === 'fear' ? 5 : 2.2) + offset);
  o.tilt = (o.tilt ?? 0) + pulse(0.09) * (tilt + 0.016 * breath);
  o.lean = (o.lean ?? 0) + pulse(0.16) * (lean + 0.018 * breath);
  if (!row.sample.gaze.event && !row.sample.lookAt.event) o.gaze = pulse(0) * gaze;
  if (mode === 'carry' || mode === 'tired')
    o.kneel = (o.kneel ?? 0) + pulse(0.2) * (0.09 + 0.018 * breath);
}

export function partnerAnchor(row, key = 'coat') {
  const actor = row.actor;
  if (!actor) return;
  if (key === 'wrist') return actor.left.hand;
  if (key === 'collar') return actor.left.shoulder;
  if (key === 'coat') return actor.left.shoulder;
  return row.root.getObjectByName(key);
}
export function contactPoint(row, key) {
  const n = row.actor ? partnerAnchor(row, key) : row.asset?.anchors.get(key ?? 'grip');
  if (!n) return;
  const p = n.getWorldPosition(new Vector3());
  if (row.actor && (!key || key === 'coat'))
    p.lerp(row.actor.body.getWorldPosition(new Vector3()), 0.28);
  return p;
}
// Stage close to the partner. A distant target still produces a reach violation.
export function partnerPoses(doc, items, time, warnings, reach) {
  for (const b of doc.actionMap?.actions ?? []) {
    if (!['grab', 'push', 'pull'].includes(b.verb) || time < b.startTime || time >= b.endTime) continue;
    const row = items.get(b.actorId),
      other = items.get(b.targetId);
    if (!other?.actor || !row?.actor || !b.targetAnchor || row.held) continue;
    if (
      row.sample.action.event?.target !== b.targetId ||
      !['reach', 'push', 'pull', 'struggle'].includes(row.sample.action.value)
    )
      continue;
    const span = b.endTime - b.startTime,
      u = (time - b.startTime) / span;
    // Keep the performance independent of the expected narration timestamp.
    const impact = 0.36;
    const blend = smooth(u / Math.max(0.05, impact)) * smooth((1 - u) / 0.16);
    const tug = smooth((u - impact) / 0.18) * smooth((1 - u) / 0.21);
    const sign = Math.sign(row.root.position.x - other.root.position.x) * (b.verb === 'push' ? -1 : 1);
    for (const [person, k] of [
      [other, 0.24],
      [row, -0.12],
    ]) {
      person.options.tilt = (person.options.tilt ?? 0) + sign * k * tug;
      person.options.lean = (person.options.lean ?? 0) + k * tug;
      person.actor.animate(person.sample.action.elapsed, person.sample.action.id, person.options);
    }
    const p = contactPoint(other, b.targetAnchor);
    if (!p) continue;
    reach(row, b.hand ?? 'R', p, blend, warnings);
    row.actor.animate(row.sample.action.elapsed, row.sample.action.id, row.options);
  }
}
