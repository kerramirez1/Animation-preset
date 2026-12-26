import { sin, cos, ease, range, clamp, tau } from './ink.mjs';

export const swimmingActions = Object.freeze([
  'swimIdle',
  'swimForward',
  'swimFast',
  'swimUnderwater',
  'dive',
  'surface',
  'treadWater',
  'struggleWater',
  'sink',
]);
export const climbingActions = Object.freeze([
  'climbLadder',
  'climbDown',
  'climbRope',
  'climbWall',
  'climbLedge',
  'hang',
  'hangSwing',
  'pullUp',
  'slideRope',
  'jumpOff',
]);

// All contact coordinates are local to the rig, before applying its uniform scale.
export function course(a) {
  const pitch = 0.26 * a.legs;
  return {
    pitch,
    steps: 8,
    handRung: Math.round((a.legs + 1.04) / pitch),
    rail: a.width + 0.19,
    bar: a.legs + 1.52,
    water: a.legs + 0.79,
    platform: 1.55,
    ropeX: 0.44,
  };
}
const sides = [-1, 1];
const limb = (s) => (s < 0 ? 'L' : 'R');

// Rotate about the pelvis. Keeping the pivot on the stroke path avoids tracing
// a large arc with the hips as the swimmer changes pitch.
function swim(a, o, id, u, options) {
  const h = a.legs,
    { water } = course(a);
  const fast = id === 'swimFast',
    under = id === 'swimUnderwater',
    diving = id === 'dive',
    surfacing = id === 'surface';
  const crossing = fast || under || id === 'swimForward' || diving || surfacing;
  const cycles = fast ? 5 : under ? 2 : 3;
  const q = tau * cycles * u;
  const bob = 0.06 * sin(tau * 2 * u);
  let angle = 0,
    y = h + bob,
    x = 0,
    z = 0;
  o.lean = 0;
  // The waterline drives the pelvis. A standing bounce would offset horizontal travel.
  o.bounce = 0;
  o.grip = 0.12;
  o.gaze = 0.68;
  if (crossing) {
    const path = options.travel ?? [fast ? 5.4 : diving || surfacing ? 1.7 : 3.25, 0];
    if (
      !Array.isArray(path) ||
      path.length !== 2 ||
      ![...path].every((n) => Number.isFinite(n) && Math.abs(n) <= 25)
    )
      throw RangeError('Swimming travel requires [x,z] within ±25');
    const progress = diving || surfacing ? ease(0, 1, u) : u;
    x = (path[0] * progress) / a.height;
    z = (path[1] * progress) / a.height;
    o.direction = options.facing === -1 ? 6 : 2;
    angle = under ? -1.53 : -1.36;
    y = water - (under ? 1.38 : 0.26) + 0.043 * sin(2 * q);
    if (diving) {
      angle = -2.24 * ease(0.02, 0.38, u) + 0.71 * ease(0.43, 0.93, u);
      y = h + 0.17 * range(u, 0, 0.14, 0.16, 0.34) - 0.59 * ease(0.18, 0.88, u);
    } else if (surfacing) {
      angle = -1.53 + 1.53 * ease(0.04, 0.93, u);
      y = h - 0.59 + 0.59 * ease(0.05, 0.79, u) + 0.13 * range(u, 0.58, 0.81, 0.83, 1);
    }
    o.tilt = 0.28 + 0.06 * cos(q);
    o.nod = -0.22 + 0.16 * sin(q);
    for (const s of sides) {
      const side = limb(s),
        phase = q + (s === 1 ? Math.PI : 0);
      const kick = sin(phase * 3);
      if (diving || under) {
        const sweep = diving ? 1 - ease(0.4, 0.9, u) : 0.5 + 0.5 * cos(q);
        o['grip' + side] = [
          0.06 + 0.32 * sin(q) * (1 - sweep),
          h + 0.19 + 1.36 * sweep,
          -s * (0.23 + 0.27 * (1 - sweep)),
        ];
      } else {
        // Reach, catch below the water, draw back and recover above it.
        o['grip' + side] = [
          0.56 * sin(phase),
          h + 0.76 + 0.81 * cos(phase),
          -s * (0.26 + 0.09 * cos(phase)),
        ];
      }
      o['foot' + side] = [0.21 * kick, 0.045 + 0.12 * (1 - cos(3 * phase)) * 0.5, -s * 0.11];
      o['wrist' + side] = -0.3 * sin(phase);
    }
  } else {
    const panic = id === 'struggleWater',
      tread = id === 'treadWater',
      sink = id === 'sink';
    const beat = tau * u * (panic ? 6 : tread ? 4 : 2);
    if (sink) {
      y -= 2.65 * u * u;
      angle = 0.29 * ease(0, 1, u);
      o.blink = ease(0.29, 0.7, u);
    }
    if (panic) {
      o.expression = 'terrified';
      angle = 0.14 * sin(beat);
      y += 0.165 * sin(beat * 2);
    }
    if (tread) y += 0.04 * cos(beat * 2);
    if (id === 'swimIdle') {
      angle = 0.1 * sin(beat);
      o.expression = 'relief open';
    }
    for (const s of sides) {
      const side = limb(s),
        wave = s * sin(beat),
        spread = tread ? 0.24 : 0.11;
      o['grip' + side] = [
        s * (a.width + 0.35 + spread * cos(beat)),
        h + (panic ? 1.02 + 0.48 * wave : sink ? 0.24 + 0.73 * u : 0.65 + spread * wave),
        0.21 + 0.15 * wave,
      ];
      o['foot' + side] = [
        s * (0.2 + spread * wave),
        0.045 + (tread || panic ? 0.29 : 0.09) * (0.5 + 0.5 * wave),
        0.19 * wave,
      ];
    }
  }
  o.recline = angle;
  o.offset = [x + h * sin(angle), y - h * cos(angle), z];
}

function climb(a, o, id, u) {
  const { pitch, steps, handRung, rail, ropeX } = course(a);
  const rope = id === 'climbRope',
    wall = id === 'climbWall';
  const phase = (id === 'climbDown' ? 1 - u : u) * steps;
  const k = Math.min(steps - 1, Math.floor(phase)),
    f = phase - k;
  const move = ease(0, 1, f),
    lift = sin(Math.PI * f) ** 2;
  // The planted pair stays on the same world rungs. The other hand and
  // opposite foot each advance two rungs while the hips rise one.
  o.offset = [0, (k + move) * pitch, 0];
  o.direction = wall ? 4 : rope ? 2 : 3;
  o.lean = 0.055 * cos(Math.PI * phase);
  o.nod = -0.45;
  o.look = id === 'climbDown' ? -0.9 : 0.85;
  o.grip = 0.96;
  o.bounce = -0.032 * lift;
  for (const s of sides) {
    const side = limb(s),
      reach = (k % 2 === 0) === s > 0;
    const arm = reach ? move : 1 - move,
      leg = 1 - arm;
    const off = wall ? rail - 0.07 : rope ? 0.035 : rail - 0.13;
    o['grip' + side] = [
      (rope ? ropeX : 0) + s * off,
      (handRung + arm) * pitch,
      (rope ? 0 : -0.23) + (reach ? 0.22 * lift : 0),
    ];
    o['foot' + side] = [
      rope ? ropeX + s * 0.046 : s * (wall ? off : 0.22),
      leg * pitch,
      (rope ? 0 : -0.2) + (!reach ? 0.28 * lift : 0),
    ];
  }
}

function suspended(a, o, id, u) {
  const h = a.legs,
    { bar, platform, ropeX } = course(a);
  o.lean = 0;
  o.grip = 1;
  o.look = 0.9;
  if (id === 'jumpOff') {
    const flight = clamp((u - 0.19) / 0.62);
    const height = platform * (1 - flight) + 4 * 1.03 * flight * (1 - flight);
    const curl = range(u, 0, 0.12, 0.13, 0.22) + range(u, 0.76, 0.83, 0.85, 1);
    o.direction = 2;
    o.offset = [2.48 * flight, height, 0];
    o.bounce = -0.29 * curl;
    o.lean = -0.27 * range(u, 0.05, 0.19, 0.29, 0.78);
    o.look = -0.7;
    for (const s of sides) {
      o['grip' + limb(s)] = [s * 0.59, h + 0.26 + 1.02 * sin(Math.PI * flight), -0.23 * s];
      o['foot' + limb(s)] = [
        s * (0.15 + 0.32 * sin(Math.PI * flight)),
        0.22 * sin(Math.PI * flight) ** 2,
        -s * 0.07,
      ];
    }
    return;
  }
  if (id === 'slideRope') {
    o.direction = 2;
    o.offset = [0, 2.8 * (1 - ease(0.09, 0.91, u)), 0];
    o.look = -0.95;
    o.grip = 0.98 - 0.52 * range(u, 0.04, 0.19, 0.72, 0.89);
    for (const s of sides) {
      o['grip' + limb(s)] = [ropeX + s * 0.035, h + 1.23 + s * 0.17, 0];
      o['foot' + limb(s)] = [ropeX + s * 0.052, 0.29 + 0.05 * s * sin(4 * Math.PI * u), 0];
    }
    return;
  }
  if (id === 'climbLedge') {
    const pull = ease(0.03, 0.65, u),
      stand = ease(0.56, 0.98, u),
      plant = range(u, 0.32, 0.59, 0.63, 0.98);
    const rise = (bar - 0.64 * h) * pull + 0.64 * h * stand;
    o.offset = [0, rise, 0];
    o.bounce = -0.36 * h * plant;
    o.lean = -0.13 * plant;
    o.direction = 4;
    o.grip = 1 - stand;
    for (const s of sides) {
      const side = limb(s);
      const release = ease(s < 0 ? 0.59 : 0.66, 0.91, u);
      o['grip' + side] = [
        s * (0.4 + 0.12 * release),
        (bar - rise) * (1 - release) + (h + 0.09) * release,
        -0.23 + 0.48 * release,
      ];
      o['foot' + side] = [
        s * 0.24,
        s < 0
          ? Math.min(0.68 * h * ease(0.26, 0.58, u), bar - rise)
          : 0.29 * range(u, 0.56, 0.75, 0.78, 0.98),
        0.09 - 0.42 * stand,
      ];
    }
    return;
  }
  const swing = id === 'hangSwing' ? 0.63 * sin(4 * Math.PI * u) : 0.04 * sin(tau * u);
  const rise = id === 'pullUp' ? 1.04 * range(u, 0.05, 0.44, 0.59, 0.99) : 0;
  o.offset = [bar * sin(swing), bar * (1 - cos(swing)) + rise, 0];
  o.recline = swing;
  for (const s of sides) {
    const side = limb(s),
      x = s * 0.32;
    // Inverse rotation of the stationary grip about the bar midpoint.
    o['grip' + side] = [
      x * cos(swing) - rise * sin(swing),
      bar - x * sin(swing) - rise * cos(swing),
      -0.23,
    ];
    o['foot' + side] = [s * 0.15 - 0.19 * sin(tau * 2 * u), 0.06 + 0.17 * rise + 0.07 * swing, 0.08 * s];
  }
}

export function adventure(a, o, id, u, options) {
  if (swimmingActions.includes(id)) swim(a, o, id, u, options);
  else if (['climbLadder', 'climbDown', 'climbRope', 'climbWall'].includes(id)) climb(a, o, id, u);
  else suspended(a, o, id, u);
  return o;
}
