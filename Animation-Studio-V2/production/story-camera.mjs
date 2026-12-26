import { reelProfiles, reelProgress } from '../Camera-Presets/Camera-Kit.mjs';
import { Box3, Vector3 } from 'three';
import { resolveCamera, registry } from './registry.mjs';
import { smooth } from './rig.mjs';
import {detailRegion} from './camera-detail.mjs';

// Portrait composition defaults, normalized from the top left. Leave space
// for a right-side button column and a bottom description on short videos.
export const phoneFrame = Object.freeze({left:.08, right:.84, top:.10, bottom:.79});

const ceilings = {
  extreme: 0.2,
  establishing: 0.35,
  environment: 0.45,
  dialogue: 0.5,
  action: 0.55,
  reaction: 0.7,
  close: 0.85,
};
const defaults = {
  dialogue: 'dialogue',
  twoCharacterTracking: 'dialogue',
  reactionCutIn: 'reaction',
  environmentalPullback: 'environment',
  wideCinematicOrbit: 'environment',
  extremePullOut: 'establishing',
  aerialSweep: 'establishing',
  reactionPullback: 'reaction',
};
export const transitions = ['objectToCharacterReveal', 'causeAndEffectTracking'];
export const storyMoves = [
  ...transitions,
  ...Object.keys(reelProfiles),
  'wideStoryFollow',
  'environmentalPullback',
  'twoCharacterTracking',
  'windowToInteriorReveal',
  'wideCinematicOrbit',
  'reactionPullback',
];
export const transfer = (u) => smooth((u - 0.12) / 0.72);
// Ease into a constraint over half a world unit without ever violating it.
const safeMax = (a, b) => Math.max(a, b) + Math.max(0, 0.5 - Math.abs(a - b)) ** 2 / 2;

// Round the corner when two silhouettes exchange the outermost screen edge.
function includeBox(frame, box) {
  for (const axis of ['x','y','z']) {
    frame.min[axis] = -safeMax(-frame.min[axis],-box.min[axis]);
    frame.max[axis] = safeMax(frame.max[axis],box.max[axis]);
  }
}
export function anchorOf(row) {
  if (row.actor) {
    // Frame the sleeping silhouette, then travel with the hips instead of
    // chasing the moving toe at the edge of the portrait frame.
    const anchor = new Vector3();
    if (['lieDown', 'sleep', 'wakeUp', 'fall', 'getUp'].includes(row.sample.action.id)) {
      anchor.x = row.actor.body.position.x * 0.45;
      anchor.y = -0.62 * Math.abs(Math.sin(row.actor.body.rotation.z));
    }
    return row.root.localToWorld(anchor);
  }
  const anchor = bounds(row).getCenter(new Vector3());
  anchor.y -= 1;
  return anchor;
}
const cap = (shot) => ceilings[shot?.framing ?? defaults[resolveCamera(shot?.camera)] ?? 'action'];

// Anticipate a wider limit before the join. Relax a tighter limit after it.
// This depends on time alone so scrubbing and shutter samples agree.
function limit(shots, i, time, duration) {
  const current = shots[i],
    next = shots[i + 1];
  let value = cap(current);
  const end = next?.time ?? duration;
  const ramp = Math.min(0.65, (end - (current?.time ?? 0)) * 0.48);
  if (ramp > 0 && current && i > 0 && !current.cut)
    value -= Math.max(0, value - cap(shots[i - 1])) * (1 - smooth((time - current.time) / ramp));
  if (ramp > 0 && next && !next.cut)
    value -= Math.max(0, value - cap(next)) * (1 - smooth((end - time) / ramp));
  return value;
}

function bounds(row, camera) {
  if (!row.actor) {
    row.root.updateWorldMatrix(true, false);
    return row.asset?.bounds.clone().applyMatrix4(row.root.matrixWorld) ?? new Box3().setFromObject(row.root);
  }
  const a = row.actor;
  a.faceCamera(camera);
  const scale = a.profile.height * row.desc.scale;
  const point = (node) => node.getWorldPosition(new Vector3());
  const box = new Box3().setFromCenterAndSize(
    point(a.head),
    new Vector3(1.3, 1.45, 1.3).multiplyScalar(scale),
  );
  for (const limb of [a.left, a.right]) {
    box.expandByPoint(point(limb.hand));
    box.expandByPoint(point(limb.foot));
  }
  return box.expandByScalar(0.06 * scale);
}

// Solve all screen edges in camera space. Keep authored yaw, pitch, roll and
// lens, and only move back when necessary. No automatic push toward a face.
export function protectShot(doc, items, camera, time, measure=false) {
  delete camera.userData.story;
  const shots = doc.sequence.filter((e) => e.camera);
  const i = shots.findLastIndex((e) => e.time <= time);
  const shot = shots[i] ?? {};
  const id = resolveCamera(shot.camera);
  const route = ['droneThroughWindow','verticalCrossSection','verticalCutawayDive','verticalCutawayRise','droneLocationTransition'].includes(id) || id === 'worldRoute' || registry.travelPresets.includes(id) || (!id && doc.locations);
  const lead = shot.focus ?? (route ? undefined : (shot.actor ?? doc.characters[0]?.id));
  const ids = new Set(shot.include);
  if (id==='subjectTransfer' && doc.stability) {
    const progress = reelProgress(time-shot.time,shot.motion);
    if (progress<=.5) ids.add(lead);
    if (progress>=.5) ids.add(shot.target);
  } else if (shot.target && ['droneDescentReveal','droneFlyover'].includes(id) && shot.motion){
    const elapsed=time-shot.time-shot.motion.start;
    if (elapsed<=shot.motion.duration*.5 && lead) ids.add(lead);
    if (elapsed>=shot.motion.duration*.5) ids.add(shot.target);
  } else if (transitions.includes(id)) {
    const span = shot.duration ?? (shots[i + 1]?.time ?? doc.duration) - shot.time;
    const progress = transfer((time - shot.time) / Math.max(0.001, span));
    if (progress === 0) ids.add(lead);
    if (progress === 1) ids.add(shot.target);
  } else if (lead) ids.add(lead);
  if (shot.target && ['dialogue', 'twoCharacterTracking'].includes(id)) ids.add(shot.target);
  camera.userData.story = { subjects: [], required: [...ids] };
  if (!ids.size) return;
  const max = limit(shots, i, time, doc.duration);
  const frame = new Box3();
  let minDistance = measure && id==='droneFollow' ? -Infinity : 0;
  const tan = Math.tan((camera.getEffectiveFOV() * Math.PI) / 360);
  const subjects = [];
  for (const key of ids) {
    const row = items.get(key);
    if (!row?.root.visible) continue;
    const box = shot.motion?.mode==='detailInsert' && key===shot.focus
      ? new Box3().setFromPoints(detailRegion(row,shot.motion).corners.map(p=>p.applyMatrix4(camera.matrixWorldInverse)))
      : bounds(row, camera).applyMatrix4(camera.matrixWorldInverse);
    if (box.isEmpty()) continue;
    includeBox(frame, box);
    if (row.actor) {
      subjects.push(key);
      // Size the dolly from standing height. Footsteps, blinking and crouching
      // must not make the lens breathe or zoom in as the actor goes down.
      const scale = row.desc.scale * row.actor.profile.height;
      const root = row.root.getWorldPosition(new Vector3()).applyMatrix4(camera.matrixWorldInverse);
      const reach = (row.actor.profile.legs + 2.15) * scale;
      const needed = root.z + 0.6 * scale + reach / (2 * tan * max);
      // A take-wide intersection already anticipates every extremum.
      // Reapplying the per-frame soft maximum would add retreat on each pass.
      minDistance = measure ? Math.max(minDistance,needed) : safeMax(minDistance, needed);
      if (row.held && !ids.has(row.held.object.desc.id))
        includeBox(frame, bounds(row.held.object, camera).applyMatrix4(camera.matrixWorldInverse));
    }
  }
  if (frame.isEmpty()) return;
  const portrait = camera.aspect < 1;
  const safe=doc.stability?.safeArea??phoneFrame;
  const left = portrait ? 1-2*safe.left : .86;
  const right = portrait ? 2*safe.right-1 : .86;
  const top = portrait ? 1-2*safe.top : .88;
  const bottom = portrait ? 2*safe.bottom-1 : (doc.captions.length ? .66 : .88);
  if (measure) {
    Object.assign(camera.userData.story,{subjects,max});
    return {frame,minDistance,subjects:subjects.length,left:left*tan*camera.aspect,right:right*tan*camera.aspect,
      top:top*tan,bottom:bottom*tan};
  }
  const mid = frame.getCenter(new Vector3());
  const size = frame.getSize(new Vector3());
  const fit = frame.max.z + Math.max(size.x / ((left + right) * camera.aspect), size.y / (top + bottom)) / tan;
  // Round the handoff between free movement and the minimum distance.
  const retreat = safeMax(minDistance, fit);
  const height = (retreat - frame.max.z) * tan;
  const clamp = (low, high) => {
    const width = Math.min(0.32, (high - low) / 2);
    if (width < 1e-6) return (high + low) / 2;
    const positive = x => x >= width ? x : Math.max(0, x + width) ** 2 / (4 * width);
    return positive(low) - positive(-high);
  };
  camera.translateX(
    clamp(frame.max.x - height * camera.aspect * right, frame.min.x + height * camera.aspect * left),
  );
  camera.translateY(clamp(frame.max.y - height * top, frame.min.y + height * bottom));
  camera.translateZ(retreat);
  camera.focus = Math.max(0.1, retreat - mid.z);
  Object.assign(camera.userData.story, { subjects, max });
  camera.updateMatrixWorld(true);
}

// Ease away from a nearby wall along its outward normal. Larger intrusions,
// corners and occupied destinations are left for the delivery gate.
export function lensClearance(camera,world,repairs) {
  const set=world.set;
  if (!set?.walls.length || world.plan) return;
  const eye=set.root.worldToLocal(camera.position.clone());
  const margin=.09;
  let closest=margin, normal;
  const point=new Vector3();
  for (const wall of set.walls) {
    const d=wall.clampPoint(eye,point).distanceTo(eye);
    if (d>=closest) continue;
    if (d<.055) return;
    normal=eye.clone().sub(point).normalize();
    closest=d;
  }
  if (!normal) return;
  const correction=margin-closest;
  const proposed=eye.addScaledVector(normal,correction);
  if (set.walls.some(box=>box.distanceToPoint(proposed)<margin-1e-6)) return;
  camera.position.copy(set.root.localToWorld(proposed));
  camera.updateMatrixWorld(true);
  repairs.push({id:'camera',type:'lens clearance',distance:correction});
}
