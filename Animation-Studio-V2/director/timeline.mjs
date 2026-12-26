import * as T from 'three';
import { actions, cast, directions, expressions, phonemes, props } from '../src/index.mjs';
import { locations } from '../world/locations.mjs';
import { moods, weathers } from '../world/weather.mjs';
import { catalog } from '../world/land.mjs';
import { swimmingActions } from '../src/adventure.mjs';
import { movement, presets, smooth } from '../Camera-Presets/Camera-Kit.mjs';

export const transitions = [
  'cut',
  'crossfade',
  'zoomThrough',
  'objectWipe',
  'whipPan',
  'matchCut',
  'focusBlur',
  'motionBlur',
  'flash',
  'dayToNight',
];
export const framing = ['auto', 'full', 'authored'];
export const ramps = {
  linear: undefined,
  accelerate: [
    [0, 0],
    [0.6, 0.22],
    [1, 1],
  ],
  decelerate: [
    [0, 0],
    [0.4, 0.78],
    [1, 1],
  ],
  burst: [
    [0, 0],
    [0.32, 0.09],
    [0.68, 0.91],
    [1, 1],
  ],
};
export const suggestedProps = {
  pressButton: 'button',
  openDoor: 'door',
  closeDoor: 'door',
  drink: 'cup',
  pour: 'pot',
  usePhone: 'phone',
  read: 'book',
  eat: 'spoon',
  write: 'pencil',
  dig: 'shovel',
  pullRope: 'rope',
  grab: 'ball',
  pickUp: 'ball',
  putDown: 'ball',
  holdOneHand: 'cup',
  holdTwoHands: 'box',
  carry: 'box',
  give: 'book',
  receive: 'book',
  push: 'box',
  pull: 'box',
};
export const defaults = Object.freeze({
  actor: 'nico',
  world: 'station',
  seed: 42,
  mood: 'morning',
  weather: 'clear',
  crowd: 0,
  partner: 'none',
  action: 'idle',
  expression: 'auto',
  direction: 'auto',
  prop: 'auto',
  camera: 'cinematicDrift',
  duration: 3,
  transition: 'crossfade',
  overlap: 0.35,
  ramp: 'linear',
  reverse: false,
  framing: 'auto',
  vignette: 0.18,
  gaze: null,
  night: false,
});
const choices = {
  world: ['station', ...catalog, ...locations],
  mood: moods,
  weather: weathers,
  actor: cast.map((a) => a.id),
  partner: ['none', ...cast.map((a) => a.id)],
  action: actions,
  expression: ['auto', ...expressions],
  direction: ['auto', ...directions],
  prop: ['auto', ...props],
  camera: ['worldRoute', 'castRoute', ...Object.keys(presets)],
  transition: transitions,
  ramp: Object.keys(ramps),
  framing,
};
function within(n, min, max, label) {
  if (!Number.isFinite(n) || n < min || n > max)
    throw RangeError('Invalid ' + label + ' (' + min + ' to ' + max + ')');
}
const channels = {
  gaze: [-1, 1],
  look: [-1, 1],
  nod: [-1, 1],
  talk: [0, 1],
  focus: [0.01, 240],
  aperture: [0, 4],
  cue: [0, 1],
  wristR: [-3.14, 3.14],
  wristL: [-3.14, 3.14],
  puff: [0, 1],
  blush: [0, 1],
  sweat: [0, 1],
  anger: [0, 1],
  tears: [0, 1],
  raise: [0, 1],
  dart: [0, 1],
  pupil: [0, 1],
};
const discrete = { phoneme: phonemes, expression: choices.expression, direction: directions };
function tracksFor(tracks, duration) {
  if (!tracks || Array.isArray(tracks) || typeof tracks !== 'object')
    throw TypeError('Expected keyframe tracks');
  return Object.entries(tracks).map(([key, keys]) => {
    const step = Object.hasOwn(discrete, key);
    if (
      !(step || Object.hasOwn(channels, key)) ||
      !Array.isArray(keys) ||
      !keys.length ||
      keys.length > 4096
    )
      throw RangeError('Invalid track ' + key);
    let last = -1;
    for (const pair of keys) {
      if (!Array.isArray(pair) || pair.length !== 2) throw TypeError('Expected [time,value]');
      const [t, value] = pair;
      within(t, 0, duration, key + ' time');
      if (t <= last) throw RangeError('Key times must increase');
      last = t;
      if (step) {
        if (!discrete[key].includes(value)) throw RangeError('Unknown ' + key);
      } else within(value, ...channels[key], key);
    }
    return [
      key,
      (t) => {
        let lo = 0,
          hi = keys.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (keys[mid][0] <= t) lo = mid + 1;
          else hi = mid;
        }
        if (!lo) return step ? undefined : keys[0][1];
        const [at, v] = keys[lo - 1];
        if (lo === keys.length) return v;
        const [next, w] = keys[lo];
        if (key === 'direction') {
          const start = directions.indexOf(v);
          const delta = ((directions.indexOf(w) - start + 12) % 8) - 4;
          return (start + delta * smooth((t - at) / (next - at)) + 8) % 8;
        }
        if (step) return v;
        return T.MathUtils.lerp(v, w, smooth((t - at) / (next - at)));
      },
    ];
  });
}

// Each clip owns its local clock. The incoming clip owns the transition.
export function timeline(input) {
  if (!Array.isArray(input) || input.length < 1 || input.length > 100)
    throw RangeError('Use 1 to 100 shots');
  let duration = 0;
  const clips = Array.from(structuredClone(input)).map((data, index) => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw TypeError('Invalid shot');
    for (const k of Object.keys(data))
      if (!Object.hasOwn(defaults, k) && !['tracks', 'travel'].includes(k))
        throw RangeError('Unknown shot setting ' + k);
    const c = { ...defaults, ...data, index };
    for (const [k, values] of Object.entries(choices))
      if (!values.includes(c[k])) throw RangeError('Invalid ' + k + ' in shot ' + (index + 1));
    if (c.world === 'station' && ['worldRoute', 'castRoute'].includes(c.camera))
      throw RangeError('Select a 3D world for World route');
    within(c.crowd, 0, 12, 'crowd');
    if (!Number.isInteger(c.crowd)) throw RangeError('Crowd must be an integer');
    within(c.seed, 0, 2147483647, 'world seed');
    if (!Number.isInteger(c.seed)) throw RangeError('World seed must be an integer');
    within(c.duration, 0.25, 60, 'duration');
    within(c.overlap, 0, 3, 'overlap');
    within(c.vignette, 0, 1, 'vignette');
    if (c.gaze !== null) within(c.gaze, -1, 1, 'gaze');
    if (typeof c.reverse !== 'boolean' || typeof c.night !== 'boolean')
      throw TypeError('Check reverse and night flags');
    if (
      c.travel !== undefined &&
      (!Array.isArray(c.travel) ||
        c.travel.length !== 2 ||
        ![...c.travel].every((n) => Number.isFinite(n) && Math.abs(n) <= 25))
    )
      throw RangeError('Invalid travel');
    const tracks = tracksFor(c.tracks ?? {}, c.duration);
    c.fade =
      !index || ['cut', 'matchCut'].includes(c.transition)
        ? 0
        : Math.min(
            c.overlap,
            c.duration * 0.45,
            (input[index - 1].duration ?? defaults.duration) * 0.45,
          );
    c.start = duration - c.fade;
    c.end = duration = c.start + c.duration;
    c.sample = (t) => {
      const time = T.MathUtils.clamp(t - c.start, 0, c.duration);
      const controls = { duration: c.duration, expression: c.expression, travel: c.travel };
      if (c.direction !== 'auto') controls.direction = c.direction;
      if (c.gaze !== null) controls.gaze = c.gaze;
      const lens = {};
      for (const [key, fn] of tracks) {
        const value = fn(time);
        if (value === undefined) continue;
        if (key === 'focus' || key === 'aperture' || key === 'cue') lens[key] = value;
        else if (['puff', 'blush', 'tears', 'sweat', 'anger', 'pupil', 'dart', 'raise'].includes(key))
          (controls.effects ??= {})[key] = value;
        else controls[key] = value;
      }
      return { clip: c, time, controls, lens };
    };
    return c;
  });
  for (let i = 1; i < clips.length; i++)
    if (clips[i].transition === 'matchCut') {
      clips[i - 1].matchOut = true;
      clips[i].matchIn = true;
    }
  function at(t) {
    if (!Number.isFinite(t)) throw TypeError('Invalid playhead');
    const time = T.MathUtils.clamp(t, 0, duration);
    const i = clips.findLastIndex((c) => c.start <= time),
      c = clips[i];
    const outgoing = i && time < clips[i - 1].end ? clips[i - 1].sample(time) : null;
    return { incoming: c.sample(time), outgoing, mix: outgoing ? smooth((time - c.start) / c.fade) : 1 };
  }
  return { clips, duration, at };
}

export function visibleBox(root) {
  root.updateWorldMatrix(true, true);
  const box = new T.Box3();
  root.traverseVisible((m) => {
    if (!m.isMesh) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));
  });
  if (box.isEmpty()) throw RangeError('Subject has no visible geometry');
  return box;
}

// Fit by moving along the current camera axis, retaining perspective, roll and FOV.
export function fitFrame(camera, box, padding = 0.065) {
  within(padding, 0, 0.45, 'padding');
  const tan = Math.tan((camera.fov * Math.PI) / 360) * (1 - 2 * padding);
  const v = new T.Vector3();
  let distance = 0;
  for (const x of [box.min.x, box.max.x])
    for (const y of [box.min.y, box.max.y])
      for (const z of [box.min.z, box.max.z]) {
        v.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
        distance = Math.max(
          distance,
          v.z + Math.max(camera.near, Math.abs(v.y) / tan, Math.abs(v.x) / (tan * camera.aspect)),
        );
      }
  if (distance > 0) {
    camera.translateZ(distance);
    camera.focus += distance;
    camera.updateMatrixWorld(true);
  }
  return camera;
}

const closeups = [
  'push',
  'punch',
  'zoom',
  'pushAndDrift',
  'reactionCutIn',
  'focusAndPush',
  'shoulder',
  'handheld',
  'rack',
];
// Shift the background around the subject during a turn. The optical axis
// stays on the focus point and both ends join the original drift at rest.
export function turnParallax(camera, action, direction, u) {
  const d = typeof direction === 'string' ? directions.indexOf(direction) : direction;
  const away = Math.max(0, 1 - Math.abs((d ?? 0) - 4) / 2);
  const amount = action === 'walkAway' || action === 'turnAround' ? 1 : away;
  if (!amount) return;
  const shift = .085 * amount * Math.sin(Math.PI * u) ** 2;
  camera.translateX(camera.focus * shift);
  camera.rotateY(Math.atan(shift));
  camera.focus *= Math.hypot(1, shift);
  camera.updateMatrixWorld(true);
}

export function actorShot(actor, clip, partner = null) {
  actor.animate(0, 'idle');
  const scale = visibleBox(actor.root).getSize(new T.Vector3()).y / 1.8;
  const physical = ['door', 'windowThrough', 'rack', 'undergroundReveal'].includes(clip.camera);
  const shot = movement(clip.camera, {
    duration: clip.duration,
    scale,
    portrait: clip.framing === 'authored' || physical ? 0 : 0.45,
    reverse: clip.reverse,
    ramp: ramps[clip.ramp],
  });
  const anchor = new T.Vector3(),
    other = new T.Vector3();
  // A swimmer turns about the hips. Track the hips rather than the rotating feet.
  function origin(out) {
    if (!swimmingActions.includes(clip.action)) return actor.body.getWorldPosition(out);
    actor.body.localToWorld(out.set(0, actor.profile.legs, 0));
    out.y -= actor.profile.legs * actor.profile.height;
    return out;
  }
  // Cache a relative silhouette for the shot. Fitting only the live frame causes
  // zoom pulses with every hand gesture. Include a live guard for fast accents.
  let envelope;
  function silhouette(subject, frame, attachment, camera) {
    if (!envelope) {
      envelope = new T.Box3();
      const samples = Math.min(72, Math.max(24, Math.ceil(clip.duration * 10)));
      for (let i = 0; i <= samples; i++) {
        const s = clip.sample(clip.start + (i * clip.duration) / samples);
        actor.animate(s.time, clip.action, s.controls);
        attachment?.at(s.time);
        const pivot = origin(new T.Vector3());
        envelope.union(visibleBox(subject).translate(pivot.negate()));
      }
      actor.animate(frame.time, clip.action, frame.controls);
      attachment?.at(frame.time);
    }
    const box = envelope.clone().translate(origin(new T.Vector3()));
    actor.faceCamera(camera);
    return box.union(visibleBox(subject));
  }
  function at(frame, aspect, attachment) {
    origin(anchor);
    if (partner) anchor.lerp(partner.body.getWorldPosition(other), 0.5);
    if (physical && clip.world === 'station') anchor.set(0, 0, 0);
    const cam = shot.at(frame.time, aspect, anchor);
    const { camera, framing: mode } = clip;
    if (camera === 'cinematicDrift' && mode !== 'authored')
      turnParallax(cam, clip.action, frame.controls.direction, frame.time / clip.duration);
    // Align both head centers at a match cut, easing back to the authored composition.
    const blend = Math.max(
      clip.matchIn ? 1 - smooth(frame.time / 0.22) : 0,
      clip.matchOut ? 1 - smooth((clip.duration - frame.time) / 0.22) : 0,
    );
    if (mode === 'full') {
      const box = silhouette(actor.root, frame, attachment, cam);
      if (partner) box.union(visibleBox(partner.faceCamera(cam).root));
      fitFrame(cam, box);
    } else if (mode === 'auto') {
      if (closeups.includes(camera)) fitFrame(cam, silhouette(actor.head, frame, attachment, cam), 0.035);
      else if (['follow', 'lead', 'arc', 'cinematicDrift', 'floatingCamera'].includes(camera))
        fitFrame(cam, silhouette(actor.root, frame, attachment, cam));
      else if (camera === 'insert' && actor.propTarget) {
        const target = actor.propTarget.getWorldPosition(new T.Vector3());
        cam.position.add(target.clone().sub(anchor)).sub(new T.Vector3(0, 0.42 * scale, 0));
        cam.lookAt(target);
        cam.focus = cam.position.distanceTo(target);
        cam.updateMatrixWorld(true);
      }
    }
    if (blend) {
      actor.faceCamera(cam);
      const q = cam.quaternion.clone();
      cam.lookAt(actor.head.getWorldPosition(new T.Vector3()));
      cam.quaternion.slerp(q, 1 - blend);
      cam.updateMatrixWorld(true);
    }
    if (frame.lens.focus != null) cam.focus = frame.lens.focus;
    if (frame.lens.aperture != null) cam.userData.aperture = frame.lens.aperture;
    return cam;
  }
  at.scale = scale;
  return at;
}
