import { sin, cos } from './ink.mjs';
import { extraActions, act } from './acting.mjs';
export function restingHand(a,t,s){
  return [s*(a.width+(a.everyday?.187:.119)),a.legs+.009+.013*sin(3*t+s),.168];
}
export const actions = Object.freeze([
  'idle',
  'wave',
  'walk',
  'talk',
  'think',
  'point',
  'laugh',
  'surprise',
  'march',
  ...extraActions,
]);

// Ang kanan at kaliwa ay ayon sa screen habang nakaharap sa camera ang tauhan.
// Ang mga keyframe ay nasa local space ng rig. Huwag isama ang posisyon ng camera o scene dito.
export function motion(a, t, action, phase, options = {}) {
  const sway = sin(t * 2.65 + phase),
    hip = a.legs;
  const o = {
    t,
    lean: 0.016 * sway,
    tilt: -0.024 * sway,
    bounce: 0.011 * sway,
    happy: a.happy,
    gaze: 0.6 * sin(1.68 * t + phase),
    yaw: 0.092 * cos(1.18 * t + phase),
  };
  switch (action) {
    case 'idle': {
      if (a.everyday) {
        const side = phase % 2 ? -1 : 1;
        o[side > 0 ? 'gripR' : 'gripL'] = phase % 3 === 0
          ? [side*(a.width+.019), hip+.25+.015*sway, .26]
          : [side*(a.width+.31+.034*sway), hip+.163+.03*sway, .192];
        break;
      }
      const side = phase % 2 === 0 ? 1 : -1;
      o[side > 0 ? 'gripR' : 'gripL'] = [
        side * (a.width - 0.008),
        hip + 0.213 + 0.02 * sway,
        0.226,
      ];
      break;
    }
    case 'wave': {
      const w = sin(t * 8);
      o.gripR = [0.85 + 0.173 * w, hip + 1.297 - 0.051 * w * w, 0.285];
      o.happy = 1;
      o.tilt = 0.083 + 0.021 * w;
      o.lean = 0.041;
      o.gaze = 0.79;
      break;
    }
    case 'march': {
      const force = Math.max(0, Math.min(2, options.stomp ?? 1));
      const side = options.view === 'bodySide';
      const q = t * Math.PI * 2 * 1.04;
      o.lean = -.026;
      o.bounce = -.019 - force*.038*cos(q*2);
      o.tilt = .014*sin(q);
      for (const s of [-1,1]) {
        const key = s < 0 ? 'L' : 'R';
        const forward = s*cos(q);
        const lift = Math.max(0,-s*sin(q))**2;
        o['foot'+key] = [side ? .401*forward : s*.205+.068*forward,
          lift*(.09+.123*force), side ? -.066*s : .034+.257*forward];
        o['grip'+key] = [side ? -.48*forward : s*(a.width+.152)-.15*forward,
          hip+.045+.194*forward**2,side ? -.252*s : .26-.06*forward];
      }
      break;
    }
    case 'walk': {
      if (options.view === 'bodySide') {
        const m = motion(a,t*.84,'march',phase,{...options,stomp:.39});
        m.lean=-.072;
        return m;
      }
      // Ang paa sa sahig ang sumasalo ng bigat. Iangat lang ang paa na isinusulong.
      // Ang unang kalahati ng hakbang ay lapat sa lupa, kasunod ang pag-angat.
      const q = t * 2 * Math.PI * 1.19;
      o.bounce = -0.045 * Math.cos(q * 2) - 0.018;
      o.lean = -0.047;
      o.yaw = 0.294;
      o.gaze = 0.81;
      for (const s of [-1, 1]) {
        const step = s * cos(q);
        const up = Math.max(0, -s * sin(q));
        const forward = 0.168 * step;
        o[s < 0 ? 'footL' : 'footR'] = [
          s * 0.24 + 0.103 * up,
          0.171 * up * up,
          0.046 + 0.185 * up,
        ];
        o[s < 0 ? 'gripL' : 'gripR'] = [
          s * (a.width + 0.119) - forward,
          hip + 0.024 + 0.104 * step * step,
          0.32 - 0.054 * step,
        ];
      }
      break;
    }
    case 'talk':
      o.talk = 0.18 + 0.69 * Math.abs(sin(12 * t) * cos(3.4 * t));
      o.nod = 0.097 * sin(4 * t);
      o.gripL = [-0.716 + 0.079 * sway, hip + 0.542 + 0.139 * cos(t * 4), 0.312];
      o.gripR = [0.636, hip + 0.196 - 0.086 * sway, 0.242];
      break;
    case 'think':
      o.gripR = [0.09, hip + 0.939 + 0.012 * sway, 0.416];
      o.gripL = [-0.447, hip + 0.266, 0.254];
      o.happy = 0;
      o.frown = 0.412;
      o.tilt = -0.123;
      o.look = 0.91;
      o.gaze = -0.843;
      break;
    case 'point':
      o.lean = -0.083;
      o.yaw = 0.397;
      o.gaze = 1;
      o.gripR = [1.319, hip + 0.861 + 0.073 * sway, 0.226];
      o.gripL = [-0.382, hip + 0.261, 0.27];
      o.grip = 0.95;
      break;
    case 'laugh':
      o.laugh = 0.77 + 0.216 * cos(17 * t);
      o.tilt = 0.064 * sin(t * 6);
      o.nod = -0.196;
      o.bounce = 0.029 * sin(17 * t);
      o.gripL = [-0.211, hip + 0.318 + 0.027 * sway, 0.357];
      o.gripR = [0.265, hip + 0.394 + 0.016 * sway, 0.37];
      break;
    case 'surprise':
      o.alert = 1;
      o.happy = 0;
      o.surprise = 0.991;
      o.nod = -0.142;
      o.gripL = [-0.614, hip + 1.024, 0.233];
      o.gripR = [0.603, hip + 1.037, 0.23];
      break;
    default:
      if(extraActions.includes(action)) return act(a,o,action,t,options);
      throw new RangeError('Unknown motion ' + action);
  }
  return o;
}
