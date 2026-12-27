import * as T from 'three';
import { clamp, smooth } from './rig.mjs';
const { sin, cos, PI } = Math;
const gait = [
  'walk',
  'walkTravel',
  'walkForward',
  'walkAway',
  'run',
  'sprint',
  'march',
  'stepBack',
  'carry',
];
// Derive a stationary planted point along the path, then interpolate only
// the swinging foot. Use the inverse body transform for mirrored rigs.
export function gaitPose(row, t, options, world) {
  const { sample, actor, desc } = row,
    { leg, action } = sample;
  const travelingHold = desc.traveler && ['holdOneHand', 'holdTwoHands'].includes(action.value);
  if (!leg || (!gait.includes(action.id) && !travelingHold) || t > leg.end + 0.16) return;
  const path = leg.at(t);
  if (path.total < 0.01) return;
  const running = ['run', 'sprint'].includes(action.id);
  const scale = actor.profile.height * desc.scale;
  const load = Math.min(1, (row.held?.object.desc.physical?.mass ?? 0) / 10);
  const stride = (running ? 0.42 : 0.29) * (1 - .2 * load);
  const count = Math.max(2, Math.ceil(path.total / (scale * stride)) + 1);
  const phase = clamp(path.x / path.total) * count;
  const i = Math.min(count - 1, Math.floor(phase)),
    u = phase - i;
  const envelope = desc.traveler
    ? 1
    : smooth((t - leg.start) / 0.15) * (1 - smooth((t - leg.end) / 0.16));
  const amplitude = sin(PI * u) ** 2;
  sample.plantedStep = i;
  options.bounce = (running ? 0.078 : 0.038) * amplitude * envelope;
  options.offset = [0, 0, 0];
  options.lean = (running ? -0.14 : -0.042) * envelope;
  const step = (x) => leg.byDistance(path.total * clamp(x / count));
  for (const sign of [-1, 1]) {
    const swing = sign === (i % 2 ? 1 : -1);
    const plant = (j) => step(j <= 0 ? 0 : j >= count - 1 ? count : j + 0.5);
    const from = plant(swing ? i - 1 : i),
      to = plant(swing ? i + 1 : i);
    const planted = new T.Vector3(...from).lerp(new T.Vector3(...to), smooth(u));
    const delta = planted
      .clone()
      .sub(new T.Vector3(...sample.position))
      .applyAxisAngle(new T.Vector3(0, 1, 0), -desc.yaw)
      .divideScalar(scale);
    const foot = sign < 0 ? 'footL' : 'footR';
    const base = actor.profile.everyday ? 0.18 : 0.286;
    const lift = Math.min(
      actor.profile.legs * 0.45,
      Math.max(
        0,
        world.ground(planted.x, planted.z, sample.floor) -
          (sample.floor ?? world.ground(sample.position[0], sample.position[2])),
      ) / scale,
    );
    options[foot] = [
      sign * base + delta.x * envelope,
      lift + (swing ? amplitude * (running ? 0.23 : 0.137) : 0),
      0.037 + delta.z * envelope,
    ];
    if (action.id !== 'carry')
      options[sign < 0 ? 'gripL' : 'gripR'] = [
        sign * (actor.profile.width + 0.17),
        actor.profile.legs + 0.06 + 0.052 * amplitude,
        0.17 + sign * 0.22 * cos(PI * phase) * envelope,
      ];
  }
}
export function followThrough(row, t) {
  const { actor, sample } = row;
  const phase = actor.profile.width * 31;
  const motion = sample.leg ? Math.min(1, (sample.leg.at(t).x - sample.leg.at(t - 0.14).x) * 6) : 0;
  const kick = motion * sin(10 * t + phase),
    breath = sin(2.45 * t + phase);
  if(row.performance?.hair)row.performance.hair.rotation.z=.027*kick-.13*(row.options.tilt??0);
  for (const part of actor.head.children)
    if (part.name === 'Headgear') part.rotation.x = 0.012 * breath + 0.046 * kick;
  if (actor.headwear) actor.headwear.rotation.x = 0.012 * breath + 0.047 * kick;
  for (const part of actor.torso.children) {
    if (part.name === 'Backpack') {
      part.rotation.z = 0.057 * kick;
      part.position.y = 0.009 * breath + 0.034 * motion * cos(10 * t);
    } else if (part.name === 'Wardrobe') part.scale.y = 1 + 0.008 * breath + 0.013 * kick;
  }
}
export function secondaryControls(actor, t, options) {
  const phase = actor.profile.width * 32,
    slow = sin(2.45 * t + phase);
  options.tilt = (options.tilt ?? 0) + 0.013 * slow;
  if(!actor.cutout)options.nod = (options.nod ?? 0) + 0.017 * sin(2.45 * t + phase - 0.51);
  for (const side of ['L', 'R'])
    options['wrist' + side] =
      (options['wrist' + side] ?? 0) + 0.021 * sin(3.26 * t + phase + (side === 'R' ? 0 : 1.82));
}

// Contacts are solved after these accents. Never blend a planted foot or move the root.
export function accentPerformance(row,t,options){
 const {energy,phase,gestures}=row.performance;
 const a=row.sample.action;
 const next=gestures.find(e=>e.time>t && e.time-t<.2);
 const prep=next?Math.sin(PI*(next.time-t)/.2)**2:0;
 const rest=['idle','talk','listen'].includes(a.id);
 const accent=gestures.includes(a.event)?Math.sin(PI*a.u)**2:0;
 const held=row.held?.object??(a.event?.target?row.target:null);
 const load=Math.min(1,(held?.desc.physical?.mass??0)/10);
 const pulse=sin(3.6*t+phase);
 if(rest||accent||prep){
   options.lean=(options.lean??0)+energy*(.056*prep-.021*accent);
   options.tilt=(options.tilt??0)+energy*(.017*pulse+.035*prep-.029*accent);
   options.alert=(options.alert??0)+energy*(.05*(1+pulse)+.18*prep);
 }
 if(['pickUp','lift'].includes(a.value)){
   const strain=smooth(a.u/.32)*smooth((1-a.u)/.48);
   options.bounce=(options.bounce??0)-.1*strain*load;
   options.kneel=Math.min(1,(options.kneel??0)+.1*strain*load);
 }
 if(row.held){
   const type=row.held.object.desc.type;
   const grasp=({letter:.34,paper:.33,document:.35,book:.49,cup:.66,glass:.59,hammer:.85,paintBucket:.72})[type]??.63;
   options.grip=Math.min(1,grasp+.22*load);
 }
}
