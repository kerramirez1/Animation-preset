import { ease, range, clamp, sin, cos } from './ink.mjs';

import { adventure, swimmingActions, climbingActions } from './adventure.mjs';

export const travelActions = ['walkForward', 'walkAway', 'walkTravel', 'run', 'sprint', 'stepBack'];
export const bodyActions = [
  ...travelActions,
  'turnAround',
  'sitDown',
  'sitIdle',
  'standUp',
  'kneel',
  'crouch',
  'bendOver',
  'lieDown',
  'sleep',
  'wakeUp',
  'jump',
  'fall',
  'getUp',
  'stumble',
];
export const interactions = [
  'reach',
  'grab',
  'pickUp',
  'putDown',
  'holdOneHand',
  'holdTwoHands',
  'carry',
  'give',
  'receive',
  'openDoor',
  'closeDoor',
  'pressButton',
  'pour',
  'drink',
  'eat',
  'usePhone',
  'read',
  'write',
  'dig',
  'pullRope',
  'push',
  'pull',
];
export const reactions = [
  'lookLeft',
  'lookRight',
  'lookUp',
  'lookDown',
  'doubleTake',
  'nodYes',
  'shakeHeadNo',
  'shrug',
  'crossArms',
  'handsOnHips',
  'facepalm',
  'panic',
  'tremble',
  'angryTalk',
  'argue',
  'explain',
  'whisper',
  'sigh',
  'leanBack',
  'listen',
];
export const extraActions = [
  ...bodyActions,
  ...interactions,
  ...reactions,
  ...swimmingActions,
  ...climbingActions,
];

// Destination is a displacement on the local ground plane in scene units.
// The support foot cancels body displacement exactly, including the closing step.
function travel(a, o, id, u, options) {
  const running = id === 'run' || id === 'sprint';
  const depth = id === 'walkForward' || id === 'walkAway';
  const dist = { walkForward: 1.8, walkAway: -1.8, walkTravel: 2, run: 3.6, sprint: 5, stepBack: -0.46 }[
    id
  ];
  const path = options.travel ?? (depth ? [0, dist] : [dist, 0]);
  if (!Array.isArray(path) || path.length !== 2 || ![path[0], path[1]].every(Number.isFinite))
    throw new TypeError('travel needs finite [x,z]');
  const [x, z] = path.map((n) => n / a.height);
  const length = Math.hypot(x, z);
  if (length > 100) throw new RangeError('Split long paths into shorter shots');
  const steps = Math.max(2, Math.ceil(length / (running ? 0.45 : 0.34)) + 1);
  const phase = u * steps,
    k = Math.min(steps - 1, Math.floor(phase)),
    f = phase - k;
  const part = ease(0, 1, f),
    lift = sin(Math.PI * f) ** 2;
  const progress = (Math.max(0, k - 0.5) + part * (k === 0 || k === steps - 1 ? 0.5 : 1)) / (steps - 1);
  o.offset = [x * progress, 0, z * progress];
  o.direction = depth ? (id === 'walkAway' ? 4 : 0) : 2;
  o.lean = (id === 'stepBack' ? 0.16 : running ? -0.25 : -0.065) * sin(Math.PI * u);
  o.bounce = (running ? 0.09 : 0.042) * lift;
  if (running) o.offset[1] = Math.max(0, lift - 0.6) * (id === 'sprint' ? 0.44 : 0.24);
  for (const s of [-1, 1]) {
    const key = s < 0 ? 'L' : 'R',
      swing = (k % 2 === 0) === s > 0;
    const prev = Math.max(0, k - 1),
      next = Math.min(steps - 1, k + 1);
    const rel = (swing ? prev + (next - prev) * part : k) / (steps - 1) - progress;
    o['foot' + key] = [
      (depth ? 0.18 : 0.04) * s + x * rel,
      swing ? lift * (running ? 0.3 : 0.14) : 0,
      z * rel + (depth ? 0.04 : -s * 0.06),
    ];
    o['grip' + key] = [
      depth ? s * (a.width + 0.15) : -x * rel * 1.1,
      a.legs + (running ? 0.35 : 0.1) + 0.12 * lift,
      depth ? 0.27 - z * rel * 0.48 : -s * 0.24,
    ];
  }
}

// Leave the shoulders down for the first blink. Fold at the hips, draw the
// feet in, pause under load, then extend the knees with both soles planted.
function rise(a, o, id, u, t, bedHeight) {
  const chair = id === 'standUp', wake = id === 'wakeUp';
  const sit = chair ? 1 : ease(wake ? .16 : .11, wake ? .5 : .45, u);
  const plant = ease(chair ? .02 : .24, chair ? .25 : .53, u);
  const push = ease(chair ? .33 : .63, .92, u);
  const lean = chair ? range(u,.05,.32,.39,.87) : range(u,.42,.62,.68,.89);
  const settle = range(u,.84,.92,.93,1);
  const roll = (1-sit)*Math.PI/2;
  const h = a.legs;
  const fold = (chair ? 1 : ease(.085,.35,u))*(1-push);
  o.seat = fold;
  o.recline = -roll;
  const mattress = wake ? bedHeight : 0;
  const compression = chair ? .49 : Math.max(.12,Math.min(.7,1-mattress/h));
  o.bounce = -compression*h*fold + .025*settle + (wake ? .018*sin(3*t)*(1-sit) : 0);
  const tuck = chair ? 0 : range(u,.09,.29,.34,.52);
  const pivot = .49-.095*tuck;
  o.offset = [-1.28*(1-sit)-sin(roll)*(h+o.bounce), pivot*sin(roll), 0];
  o.lean = .15*sin(Math.PI*sit) - .28*lean + .038*settle;
  o.nod = .32*lean + (chair ? 0 : .23*range(u,.06,.2,.29,.48));
  if (wake) o.blink = 1-ease(.035,.14,u)+.76*range(u,.16,.19,.2,.25);
  for (const s of [-1,1]) {
    const key = s < 0 ? 'L' : 'R';
    const step = s < 0 ? plant : ease(chair ? .1 : .32,chair ? .28 : .51,u);
    const restX = s*(a.everyday ? .18 : .286);
    const fromX = chair ? s*.21+.06 : restX;
    o['foot'+key] = [
      (fromX*(1-step)+(s*.21+.025)*step)*(1-tuck)+(s>0 ? pivot : -.28)*tuck,
      0,
      (chair ? .31 : .037)*(1-step)+(.066-s*.087)*step+(s<0 ? .29 : .1)*tuck
        + (mattress ? .64*range(u,.09,.215,.32,.47) : 0),
    ];
    const brace = chair ? ease(0,.22,u) : ease(s>0 ? .07 : .17,s>0 ? .3 : .46,u);
    const release = ease(chair ? .39 : .62,s>0 ? .93 : .85,u);
    const rest = s*(a.width+(a.everyday ? .187 : .119));
    const start = chair ? [s*(a.width+.08),h*.51+.14,.43]
      : wake ? (s>0 ? [.17,h+.36,.37] : [-.19,h+.32,.36])
      : s>0 ? [.41,h+1,.28] : [rest,h,.168];
    const support = [s*(a.width+.08)+.09*lean,h+o.bounce+(s>0 ? -.23 : .08),s>0 ? .14 : .38];
    if (!chair && s>0) {
      // Express a stationary supporting palm in the rotating body frame.
      const swing = ease(.15,.53,u);
      const dx=.43-o.offset[0], dy=.085+mattress*swing-o.offset[1];
      support[0]=cos(roll)*dx-sin(roll)*dy;
      support[1]=sin(roll)*dx+cos(roll)*dy;
      if (mattress) support[2]=.14-.62*swing;
    }
    const end = [rest,h+.01,.168];
    o['grip'+key] = start.map((v,i) => (v+(support[i]-v)*brace)*(1-release)+end[i]*release);
  }
}

function posture(a, o, id, u, t, bedHeight = 0) {
  const h = a.legs,
    enter = ease(0.07, 0.83, u);
  let fold = 0,
    roll = 0;
  switch (id) {
    case 'turnAround': {
      o.direction = 4 * ease(0.12, 0.87, u);
      // Return the limbs to their own side as the gaze moves into depth.
      const angle = (Math.PI / 2) * sin((o.direction * Math.PI) / 4);
      o.bounce = -0.06 * sin(angle) ** 2;
      for (const s of [-1, 1]) {
        const key = s < 0 ? 'L' : 'R';
        o['grip' + key] = [
          s * (a.width + 0.16) * cos(angle),
          h + 0.052,
          0.17 * cos(angle) - s * 0.31 * sin(angle),
        ];
        o['foot' + key] = [s * 0.19 * cos(angle), 0, 0.04 - s * 0.17 * sin(angle)];
      }
      break;
    }
    case 'standUp':
    case 'wakeUp':
    case 'getUp':
      return rise(a,o,id,u,t,bedHeight);
    case 'sitDown':
    case 'sitIdle':
      fold = id === 'sitIdle' ? 1 : enter;
      o.seat = fold;
      o.lean = -0.15 * sin(Math.PI * fold);
      break;
    case 'kneel':
      fold = enter;
      o.kneel = fold;
      o.nod = 0.5 * fold;
      break;
    case 'crouch':
      fold = range(u, 0.04, 0.31, 0.69, 0.98);
      o.lean = -0.28 * fold;
      break;
    case 'bendOver':
      fold = 0.46 * range(u, 0.03, 0.34, 0.67, 0.97);
      o.lean = -1.46 * fold;
      o.nod = fold;
      break;
    case 'sleep':
    case 'lieDown':
    case 'fall':
      roll = id === 'sleep' ? 1 : id === 'fall' ? ease(.08,.59,u) : enter;
      o.recline = (-roll * Math.PI) / 2;
      o.offset = [-roll * (h + 1.28), 0.49 * roll, 0];
      if (id === 'fall') {
        o.expression = 'shock';
        o.offset[1] += 0.135 * range(u, 0.59, 0.68, 0.69, 0.82);
        o.gripR = [0.41, h + 1, 0.28];
      } else {
        o.blink = ease(0.56, 0.92, roll);
        o.bounce = 0.018 * sin(3 * t);
        o.gripR = [0.17, h + 0.36, 0.37];
        o.gripL = [-0.19, h + 0.32, 0.36];
      }
      return;
    case 'jump': {
      const air = clamp((u - 0.24) / 0.5);
      o.offset = [0, 2.8 * air * (1 - air), 0];
      fold = 0.41 * (range(u, 0, 0.14, 0.15, 0.27) + range(u, 0.68, 0.8, 0.84, 1));
      const swing = range(u, 0.13, 0.39, 0.61, 0.88);
      for (const s of [-1, 1]) o[s < 0 ? 'gripL' : 'gripR'] = [s * 0.62, h + 0.1 + 1.24 * swing, 0.25];
      break;
    }
    case 'stumble':
      o.lean = -0.55 * range(u, 0.12, 0.37, 0.4, 0.85) + 0.1 * range(u, 0.7, 0.86, 0.9, 1);
      o.footR = [0.25 + 0.34 * enter, 0.28 * range(u, 0.16, 0.33, 0.4, 0.55), 0.08];
      o.gripL = [-0.94, h + 0.71, 0.15];
      o.gripR = [1, h + 0.83, 0.18];
      o.expression = 'nervous';
      break;
  }
  if (fold) {
    o.bounce = -h * fold * (id === 'kneel' ? 0.74 : 0.49);
    for (const s of [-1, 1]) {
      o[s < 0 ? 'gripL' : 'gripR'] = [s * (a.width + 0.08), h + o.bounce + 0.14, 0.27 + 0.16 * fold];
      o[s < 0 ? 'footL' : 'footR'] = [
        s * 0.21 + (id === 'kneel' ? -0.27 : 0.06) * fold,
        0,
        0.05 + 0.26 * fold,
      ];
    }
  }
}

function interact(a, o, id, u, t) {
  const h = a.legs,
    inOut = range(u, 0.03, 0.34, 0.69, 0.98);
  const take = ease(0.17, 0.53, u),
    pulse = sin(t * 6),
    pull = ease(0.26, 0.84, u);
  const right = (x, y, z = 0.42) => {
    o.gripR = [x, h + y, z];
  };
  const pair = (x, y, w, z = 0.46) => {
    right(x + w, y, z);
    o.gripL = [x - w, h + y, z];
  };
  o.grip = 0.95;
  o.gaze = 0.7;
  switch (id) {
    case 'reach':
    case 'grab':
    case 'pressButton': {
      const amount = id === 'pressButton' ? range(u, 0.03, 0.38, 0.58, 0.98) : take;
      o.grip = id === 'grab' ? ease(0.45, 0.62, u) : 0.18;
      o.lean = -0.13 * amount;
      right(
        0.43 + 0.58 * amount,
        0.09 + 0.5 * amount,
        0.2 + 0.22 * amount + 0.17 * range(u, 0.35, 0.45, 0.51, 0.65),
      );
      break;
    }
    case 'pickUp':
    case 'putDown': {
      const low = range(u, 0.04, 0.37, 0.53, 0.94),
        held = id === 'pickUp' ? take : 1 - take;
      o.lean = -0.49 * low;
      o.bounce = -h * 0.63 * low;
      o.grip = 0.12 + 0.87 * held;
      o.look = -low;
      right(0.51 + 0.21 * low, (0.08 + 0.45 * held) * (1 - low) + (0.17 - h) * low, 0.32);
      break;
    }
    case 'holdOneHand':
      right(0.54, 0.46 + 0.02 * pulse);
      break;
    case 'holdTwoHands':
    case 'carry':
    case 'read':
      pair(0, id === 'read' ? 0.82 : 0.51 + 0.014 * pulse, 0.245);
      if (id === 'read') {
        o.look = -1;
        o.nod = 0.52;
        o.gaze = 0.5 * sin(4 * t);
      }
      if (id === 'carry') {
        o.bounce = 0.032 * cos(10 * t);
        o.lean = 0.055;
        o.gripL[1] += o.bounce;
        o.gripR[1] += o.bounce;
      }
      break;
    case 'give':
    case 'receive': {
      const extension = id === 'give' ? take : 1 - pull;
      right(0.34 + 0.68 * extension, 0.39 + 0.22 * extension, 0.39 + 0.12 * extension);
      o.grip = id === 'give' ? 1 - ease(0.64, 0.79, u) : ease(0.08, 0.27, u);
      break;
    }
    case 'openDoor':
    case 'closeDoor': {
      const angle = (id === 'openDoor' ? pull : 1 - pull) * 1.35;
      right(0.96 - 0.6 * (1 - cos(angle)), 0.42, 0.22 + 0.6 * sin(angle));
      o.wristR = -0.6 * range(u, 0.06, 0.23, 0.74, 0.97);
      o.yaw = 0.8;
      o.lean = -0.08;
      break;
    }
    case 'pour':
      pair(0.43, 0.75 + 0.13 * inOut, 0.23);
      o.wristR = -1.27 * inOut;
      o.look = -0.7;
      o.gripL[1] += 0.26 * inOut;
      o.gripR[1] -= 0.18 * inOut;
      break;
    case 'drink':
    case 'eat':
      right(0.52 - 0.48 * inOut, 0.43 + 0.68 * inOut, 0.53);
      o.wristR = (id === 'drink' ? 0.95 : 0.35) * inOut;
      o.nod = -0.29 * inOut;
      o.talk = id === 'eat' ? 0.36 * Math.abs(sin(12 * t)) * inOut : 0.11 * inOut;
      break;
    case 'usePhone':
      right(0.21, 0.67, 0.51);
      o.gripL = [0.085, h + 0.69 + 0.065 * pulse, 0.56];
      o.nod = 0.54;
      o.look = -0.94;
      break;
    case 'write':
      right(0.27 + 0.15 * sin(3 * t), 0.17 + 0.025 * sin(24 * t), 0.58);
      o.wristR = -0.48 + 0.13 * pulse;
      o.gripL = [-0.24, h + 0.14, 0.57];
      o.look = -0.9;
      o.nod = 0.47;
      break;
    case 'dig':
      o.bounce = -0.28 * inOut;
      o.lean = -0.32 * inOut;
      right(0.6, 0.67 - 0.38 * inOut);
      o.gripL = [0.18, h + 0.98 - 0.59 * inOut, 0.45];
      o.look = -0.92;
      break;
    case 'pullRope':
      pair(0.25, 1.29 - 0.95 * inOut, 0.055);
      o.gripL[1] -= 0.23;
      o.lean = 0.15 * inOut;
      break;
    case 'push':
    case 'pull':
      pair(0, 0.65, 0.23, 0.33 + 0.57 * (id === 'push' ? pull : 1 - pull));
      o.lean = (id === 'push' ? -0.13 : 0.19) * pull;
      break;
  }
}

function react(a, o, id, u, t) {
  const h = a.legs,
    amount = range(u, 0.04, 0.27, 0.74, 0.98),
    beat = sin(7 * t);
  switch (id) {
    case 'lookLeft':
    case 'lookRight':
      o.gaze = (id === 'lookLeft' ? -1 : 1) * ease(0.01, 0.13, u);
      o.yaw = o.gaze * ease(0.08, 0.39, u);
      break;
    case 'lookUp':
    case 'lookDown':
      o.look = (id === 'lookUp' ? 1 : -1) * amount;
      o.nod = -0.8 * o.look;
      break;
    case 'doubleTake':
      o.yaw = range(u, 0.02, 0.2, 0.3, 0.47) + ease(0.5, 0.63, u);
      o.gaze = o.yaw;
      o.alert = ease(0.46, 0.52, u);
      break;
    case 'nodYes':
      o.nod = 0.7 * sin(4 * Math.PI * u) * amount;
      break;
    case 'shakeHeadNo':
      o.yaw = 0.94 * sin(6 * Math.PI * u) * amount;
      break;
    case 'shrug':
      o.tilt = 0.17 * amount;
      o.bounce = 0.07 * amount;
      for (const s of [-1, 1]) o[s < 0 ? 'gripL' : 'gripR'] = [s * 0.76, h + 0.12 + 0.73 * amount, 0.25];
      break;
    case 'crossArms':
      o.gripL = [0.26, h + 0.53, 0.46];
      o.gripR = [-0.27, h + 0.47, 0.52];
      break;
    case 'handsOnHips':
      o.gripL = [-a.width, h + 0.18, 0.24];
      o.gripR = [a.width, h + 0.18, 0.24];
      break;
    case 'facepalm':
      o.gripR = [0.44 - 0.44 * amount, h + 0.14 + 1.18 * amount, 0.58];
      o.blink = amount;
      o.nod = 0.52 * amount;
      break;
    case 'panic':
      o.expression = 'terrified';
      o.lean = 0.08 * beat;
      o.bounce = 0.08 * Math.abs(beat);
      o.gripL = [-0.71, h + 1.12 + 0.28 * beat, 0.21];
      o.gripR = [0.71, h + 1.12 - 0.28 * beat, 0.21];
      break;
    case 'tremble':
      o.expression = 'scared';
      o.lean = 0.033 * sin(40 * t);
      o.tilt = -o.lean;
      o.bounce = 0.022 * sin(28 * t);
      break;
    case 'angryTalk':
    case 'argue':
    case 'explain':
    case 'whisper':
      o.talk = Math.abs(sin(12 * t) * cos(3 * t));
      o.nod = 0.13 * beat;
      if (id === 'whisper') {
        o.gripR = [0.24, h + 1.08, 0.48];
        o.talk *= 0.42;
        o.lean = -0.17;
      } else {
        const angry = id !== 'explain';
        o.expression = angry ? 'angry' : 'neutral';
        o.lean = angry ? -0.13 : 0.04;
        o.gripR = [0.79 + 0.11 * beat, h + (angry ? 0.81 : 0.59) + 0.2 * beat, 0.3];
        o.gripL = id === 'argue' ? [-0.8, h + 0.59 - 0.32 * beat, 0.33] : [-0.39, h + 0.2, 0.33];
      }
      break;
    case 'sigh':
      o.blink = amount;
      o.nod = 0.69 * amount;
      o.bounce = -0.14 * amount;
      o.talk = 0.45 * amount;
      break;
    case 'leanBack':
      o.lean = 0.29 * amount;
      o.nod = -0.36 * amount;
      break;
    case 'listen':
      o.tilt = -0.18;
      o.gaze = 0.87;
      o.nod = 0.2 * sin(4 * t);
      o.gripR = [0.48, h + 1.23, 0.39];
      break;
  }
}

export function act(a, o, id, t, options) {
  const duration = options.duration ?? 3;
  if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('Invalid action duration');
  const u = clamp(t / duration);
  if (travelActions.includes(id)) travel(a, o, id, u, options);
  else if (swimmingActions.includes(id) || climbingActions.includes(id))
    return adventure(a, o, id, u, options);
  else if (bodyActions.includes(id)) posture(a, o, id, u, t, options.bedHeight);
  else if (interactions.includes(id)) {
    if (id === 'carry') {
      travel(a, o, 'walkTravel', u, options);
      o.direction = 1;
    }
    interact(a, o, id, u, t);
  } else react(a, o, id, u, t);
  return o;
}
