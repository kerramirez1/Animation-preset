// Reference animation. Time is absolute, in seconds. No frame history is needed.
// Keep scene placement on a parent Group. This shot owns actor.root.position.x.
import { Box3 } from 'three';
import { cast } from './profiles.mjs';
import { motion } from './motion.mjs';
import { ease, range } from './ink.mjs';

export const duration = 8;
export const walkStart = 0.6;
export const stepTime = 0.44;
export const steps = 4;
export const stride = 0.36;
const walkEnd = walkStart + stepTime * steps;
const travel = (steps / 2) * stride;

// Replace these illustrative [seconds, openness] keys with the real line.
// Zero keys on both sides of a pause keep the mouth closed through that pause.
export const speechKeys = [
  [4.32, 0], [4.43, 0.59], [4.56, 0.22], [4.70, 0.85], [4.91, 0],
  [5.08, 0], [5.19, 0.56], [5.33, 0.29], [5.47, 0.77], [5.68, 0],
  [5.82, 0], [5.96, 0.63], [6.08, 0.32], [6.20, 0.71], [6.35, 0],
];

export function speechAt(t, keys = speechKeys) {
  if (!keys.length || t < keys[0][0]) return 0;
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t > t1) continue;
    const [t0, v0] = keys[i - 1];
    return v0 + (v1 - v0) * ease(t0, t1, t);
  }
  return 0;
}

// Provide explicit rest targets before interpolating sparse preset channels.
// This mirrors settings() and makeSide() in index.mjs. Leave blink automatic.
export function samplePose(a, t, action) {
  const i = cast.indexOf(a);
  if (i < 0) throw new RangeError('Pass actor.profile from createCharacter');
  const stance = a.everyday ? 0.18 : 0.286;
  const reach = a.width + (a.everyday ? 0.187 : 0.119);
  const hand = s => [s * reach, a.legs + 0.009 + 0.013 * Math.sin(3*t+s), 0.168];
  return {
    t, happy: a.happy, laugh: 0, surprise: 0, talk: 0, frown: 0,
    seat:0, kneel:0, offset:[0,0,0], wristL:0, wristR:0, recline:0,
    alert: 0, grip: 0.67, look: 0, nod: 0,
    gripL: hand(-1), gripR: hand(1),
    footL: [-stance, 0, 0.037], footR: [stance, 0, 0.037],
    ...motion(a, t, action, i),
  };
}

// Sample both actions at the SAME time. Interpolate their pose data once.
// Pass complete poses from samplePose; numeric keys and XYZ targets only.
export function blendPose(from, to, weight) {
  const w = Math.min(1, Math.max(0, weight));
  const blend = (a, b) => a + w * (b - a);
  const pose = {};
  for (const key of new Set([...Object.keys(from),...Object.keys(to)])) {
    if(from[key]==null||to[key]==null||typeof from[key]==='string'||typeof to[key]==='string'){
      const value=w<.5?from[key]:to[key];
      if(value!=null)pose[key]=value;
      continue;
    }
    const v = from[key];
    pose[key] = Array.isArray(v)
      ? v.map((x, i) => blend(x, to[key][i]))
      : blend(v, to[key]);
  }
  return pose;
}

function sideSteps(a, t, pose) {
  // Two pairs of rightward side steps. Each lifted foot advances one whole stride.
  // Feet are in body space, so subtract the root displacement before posing.
  const phase = Math.min(steps, Math.max(0, (t - walkStart) / stepTime));
  const k = Math.min(steps - 1, Math.floor(phase));
  const u = phase - k;
  const s = ease(0, 1, u);
  const lift = Math.sin(Math.PI * u) ** 2;
  const distance = (k + s) * stride / 2;
  const stance = a.everyday ? 0.18 : 0.286;
  for (const side of [-1, 1]) {
    const right = side === 1;
    const lifted = right === (k % 2 === 0);
    const done = right ? Math.ceil(k / 2) : Math.floor(k / 2);
    const x = side * stance + stride * (done + (lifted ? s : 0));
    pose[right ? 'footR' : 'footL'] = [
      x - distance,
      lifted ? 0.124 * lift : 0,
      0.037 + (lifted ? 0.061 * lift : 0),
    ];
  }
  const weight = range(t, walkStart - 0.28, walkStart, walkEnd, walkEnd + 0.3);
  const armPhase = (k % 2 === 0 ? 1 : -1) * lift;
  const moving = {
    ...pose, yaw: 0.435, gaze: 0.86,
    lean: -0.036 + 0.023 * armPhase, bounce: -0.038 + 0.04 * lift,
    gripL: [-a.width - 0.17 - 0.083*armPhase, a.legs + 0.085, 0.236],
    gripR: [a.width + 0.17 - 0.083*armPhase, a.legs + 0.085, 0.236],
  };
  return {
    x: a.height * (distance - travel / 2),
    pose: blendPose(pose, moving, weight),
  };
}

export function sampleSequence(profile, seconds, keys = speechKeys) {
  if (!Number.isFinite(seconds)) throw new TypeError('Expected finite seconds');
  const t = Math.min(duration, Math.max(0, seconds));
  const sample = action => samplePose(profile, t, action);
  let { x, pose } = sideSteps(profile, t, sample('idle'));
  const wave = range(t, 2.69, 3.13, 3.65, 4.14);
  if (wave > 0) {
    const target = sample('wave');
    target.gripR[0] -= 0.09;
    pose = blendPose(pose, target, wave);
    // Arc the hand around the shoulder instead of passing through the torso.
    pose.gripR[0] += 0.21 * Math.sin(Math.PI * wave);
    pose.gripR[2] += 0.065 * Math.sin(Math.PI * wave);
  }
  const talk = range(t, 4.01, 4.37, 6.29, 6.68);
  if (talk > 0) pose = blendPose(pose, sample('talk'), talk);
  pose.talk = speechAt(t, keys);
  pose.nod += 0.19 * range(t, 6.61, 6.84, 6.89, 7.18);
  return { x, pose };
}

export function createSequence(actor, keys = speechKeys) {
  function at(seconds, overrides = {}) {
    const { x, pose } = sampleSequence(actor.profile, seconds, keys);
    actor.root.position.x = x;
    actor.pose({ ...pose, ...overrides, t: pose.t, manualGaze: overrides.gaze != null });
  }
  function bounds(fps = 60, overrides = {}) {
    if (!Number.isFinite(fps) || fps <= 0 || fps > 240)
      throw new RangeError('Expected fps in (0, 240]');
    const box = new Box3();
    for (let i = 0; i <= Math.ceil(duration * fps); i++) {
      at(i / fps, overrides);
      box.expandByObject(actor.root);
    }
    at(0, overrides);
    return box;
  }
  return { at, bounds, duration };
}
