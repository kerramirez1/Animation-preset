import {contextualPose,partnerPoses} from './acting-v3.mjs';
import * as T from 'three';
import { kitchenActions, resolveEmotion, resolveAction } from './registry.mjs';
import { motion, restingHand } from '../src/motion.mjs';
import { cast } from '../src/index.mjs';
import { gaitPose, secondaryControls, accentPerformance, followThrough } from './motion.mjs';
import { smooth } from './rig.mjs';
const V = () => new T.Vector3();
const holds = [
  ...Object.keys(kitchenActions),
  'present',
  'pickUp',
  'grab',
  'holdOneHand',
  'holdTwoHands',
  'carry',
  'give',
  'receive',
  'throw',
  'catch',
  'lift',
  'drink',
  'eat',
  'usePhone',
  'read',
  'write',
  'pour',
];
const paired = [
  'handshake',
  'highFive',
  'hug',
  'patShoulder',
  'helpStand',
  'carryInjured',
  'rescue',
  'struggle',
];
const doors = [
  'openChest',
  'closeChest',
  'openDoor',
  'closeDoor',
  'openCabinet',
  'openWindow',
  'closeWindow',
];
const sitting = ['sitOnChair', 'enterVehicle', 'exitVehicle', 'drive', 'steer', 'brake', 'lieOnBed'];

export function defaultTarget(event, items) {
  if (!event) return;
  if (event.target) return items.get(event.target);
  if (['openDoor', 'closeDoor'].includes(event.action))
    return [...items.values()].find((it) => ['door', 'watertightDoor'].includes(it.desc.type));
  const match = [...items.values()].filter(
    (it) => it.desc.id !== event.actor && !!it.actor === paired.includes(event.action),
  );
  return match.length === 1 ? match[0] : undefined;
}
export function propCue(row, t) {
  const event = row.sample.value;
  let value = event.previous + (event.value - event.previous) * smooth(event.u);
  for (const e of row.links) {
    if (e.time > t) break;
    if (e.time < (event.event?.time ?? -1)) continue;
    const u = smooth((t - e.time) / (e.duration ?? 1.15));
    if (doors.includes(e.action)) value = e.action.startsWith('close') ? 1 - u : u;
    if (e.action === 'enterVehicle' || e.action === 'exitVehicle') value = Math.sin(PI * u);
    if (e.action === 'breakdown') value = 1;
  }
  return value;
}
// Ownership is derived from the authored timeline, including when the
// playhead jumps over the pickup or when another actor takes the prop.
export function carryTracks(doc, items) {
  const owners = new Map(),
    tracks = new Map();
  function set(actor, time, entry) {
    const list = tracks.get(actor) ?? [];
    list.push({ time, entry });
    tracks.set(actor, list);
  }
  const operations = [];
  for (const e of doc.sequence) {
    if (!e.action) continue;
    const object = defaultTarget(e, items);
    if (holds.includes(e.action) && object?.asset) {
      if (object.physical?.interactions && !object.physical.interactions.includes(e.action))
        throw RangeError('Unsupported interaction '+e.action+' with '+object.desc.id);
      operations.push({
        time: e.time,
        actor: e.actor,
        object,
        hand: e.hand ?? (['carry', 'holdTwoHands', 'read'].includes(e.action) ? 'both' : 'R'),
      });
      if (e.handoff || e.action==='throw') {
        const next = doc.sequence.find(
          (other) => other.actor === e.actor && other.action && other.time > e.time,
        );
        const span = e.duration ?? (next?.time ?? doc.duration) - e.time;
        if (e.action==='throw') {
          operations.push({time:e.time+span*.51,actor:e.actor,object,from:e.actor,release:true});
          continue;
        }
        operations.push({
          time: e.time + span * 0.6,
          actor: e.handoff,
          object,
          from: e.actor,
          hand: 'L',
        });
      }
    } else if (['putDown', 'release'].includes(e.action)) {
      // A placed prop returns to its socket when the lowering curve reaches it.
      let time = e.time;
      if (e.action === 'putDown' && (items.get(e.target)?.desc.place || doc.actionMap?.actions.some(b=>b.verb==='putDown'&&b.targetId===e.target&&b.actorId===e.actor&&b.startTime<=e.time&&e.time<b.endTime))) {
        const next = doc.sequence.find(c => c.actor === e.actor && c.action && c.time > e.time);
        const span = e.duration ?? (next?.time ?? doc.duration) - e.time;
        time = Math.min(next?.time ?? doc.duration, e.time + span * .45);
      }
      operations.push({ time, actor: e.actor, release: true });
    }
  }
  // A future transfer is cancelled if someone else takes the object first.
  // Resolve simultaneous transfers before explicit actions at the same time.
  operations.sort((a, b) => a.time - b.time || Number(!!b.from) - Number(!!a.from));
  for (const { time, actor, object, hand, from, release } of operations) {
    const previous = owners.get(object);
    if (from && previous !== from) continue;
    if (previous && previous !== actor) set(previous, time, null);
    if (release && object) (object.releases??=[]).push({time,actor,throwing:true});
    if (release && !object) {
      for (const [item,owner] of owners) if (owner===actor) {
        const event = doc.sequence.find(e=>e.actor===actor && e.time===time && e.action==='release');
        if (event) (item.releases ??= []).push({time,actor});
      }
    }
    for (const [item, owner] of owners) if (owner === actor || item === object) owners.delete(item);
    if (!release) owners.set(object, actor);
    set(actor, time, release ? null : { object, hand });
  }
  for (const [id, list] of tracks) {
    items.get(id).carryAt = (t) => list.findLast((k) => k.time <= t)?.entry;
  }
}
const { sin, PI } = Math;
function face(row, t, doc, speech) {
  const s = row.sample,
    emo = s.emotion,
    out = { effects: {} };
  if (emo.value) {
    out.expression = resolveEmotion(emo.value);
    out.expressionFrom = resolveEmotion(emo.previous ?? 'neutral');
    out.expressionMix = smooth(emo.elapsed / Math.max(0.001, emo.event?.fade ?? 0.32));
  }
  const cue = doc.reactions.findLast(r => r.actor === row.desc.id && r.time <= t);
  if (cue) {
    const age = t - cue.time - cue.delay;
    const end = cue.hold + 2 * cue.fade;
    if (age < 0) {
      out.tilt = -.085 * sin(PI * (1 + age / cue.delay));
    } else if (age < end) {
      out.expressionFrom = out.expression ?? 'neutral';
      out.expression = resolveEmotion(cue.emotion);
      out.expressionMix = smooth(Math.min(age, end - age) / cue.fade);
      out.tilt = .065 * out.expressionMix * Math.exp(-age * 3);
    }
  }
  for (const k of ['blink', 'nod', 'gaze', 'talk', 'direction', 'phoneme'])
    if (s[k].value !== undefined) out[k] = s[k].value;
  for (const k of ['tears', 'blush', 'sweat']) if (s[k].event) out.effects[k] = s[k].value;
  if (!Object.keys(out.effects).length) delete out.effects;
  const clip = doc.audio.findLast(
    (a) => a.actor === row.desc.id && a.phonemes.length && a.time <= t && t < a.time + a.duration,
  );
  if (clip) out.phoneme = clip.phonemes.findLast((p) => p[0] <= t - clip.time)?.[1] ?? 'SIL';
  if (s.action.value === 'chew' && !out.phoneme)
    out.talk = .19 + .18 * sin(17 * s.action.elapsed);
  if (!out.phoneme && speech) {
    const mouth = speech.get(row.desc.id);
    if (mouth !== undefined) out.talk = mouth;
  }
  return out;
}
export function poseActor(row, t, doc, items, speech, world) {
  const { actor, sample: s, root } = row,
    a = s.action;
  const options = { duration: a.span, ...face(row, t, doc, speech) };
  if(actor.garment){
    options.episodeTime = t;
    if(s.turn){
      const [eyes,head,body,follow]=s.turn;
      if(!s.gaze.event && !s.lookAt.event)options.gaze=eyes*.8;
      options.headTurn=head;
      options.bodyTurn=body;
      options.trailingTurn=follow-body;
    }
    if(s.headTurn!==undefined)options.headTurn=s.headTurn;
  }
  let blendHands;
  const transition = doc.stability ? Math.min(a.span*.42,
    ['sitDown','standUp','bendOver','kneel','crouch','idle','carry'].includes(a.id)?.32:.18) : .2;
  if (s.move.event || s.leg) options.travel = [0, 0];
  // Blend the end of the preceding motion with the new pose. Endpoints
  // are sampled again on seek, never read from a previous rendered frame.
  if (a.event && a.start > 0 && a.elapsed < transition &&
      !doc.sequence.some(e => e.cut && e.time === a.start && ['sleep','wakeUp','getUp'].includes(a.id))) {
    const previousSample = row.sampleAt(a.start - 1e-6);
    const prior = previousSample.action;
    const index = cast.indexOf(actor.profile),
      k = smooth(a.elapsed / transition);
    const prev = motion(actor.profile, prior.elapsed, resolveAction(a.previous), index, {
      duration: prior.span,
    });
    if(doc.stability && previousSample.leg)
      gaitPose({actor,desc:row.desc,sample:previousSample},a.start-1e-6,prev,world);
    const next = motion(actor.profile, a.elapsed, a.id, index, options);
    if(doc.stability)blendHands=()=>{
      for(const sign of [-1,1]){
        const key=sign<0?'gripL':'gripR';
        const from=prev[key]??restingHand(actor.profile,prior.elapsed,sign);
        const to=options[key]??next[key]??restingHand(actor.profile,a.elapsed,sign);
        options[key]=from.map((v,j)=>v+(to[j]-v)*k);
          // A free swing that changes depth travels around the shirt.
          // Explicit targets, pickups and carried props retain their exact path.
          if(actor.garment && !row.held && !a.event.target && !prior.event?.target){
            const point=options[key];
            const side=Math.max(0,actor.garment.width+.06-sign*point[0]);
            point[0]+=sign*side*4*k*(1-k)*smooth(1-Math.abs(point[2])/.38);
          }
      }
    };
    for (const key of [
      'lean',
      'tilt',
      'bounce',
      'yaw',
      'grip',
      'recline',
      'seat',
      'kneel',
      'wristL',
      'wristR',
    ]) {
      const initial = prev[key] ?? 0;
      options[key] = initial + ((next[key] ?? 0) - initial) * k;
    }
    if (['sleep','wakeUp','getUp','lieDown','fall'].includes(a.id))
      options.offset = (prev.offset ?? [0,0,0]).map((v,j)=>v+((next.offset?.[j] ?? 0)-v)*k);
    for (const key of ['gripL', 'gripR', 'footL', 'footR'])
      if ((!blendHands || key.startsWith('foot')) && prev[key] && next[key])
        options[key] = prev[key].map((v, j) => v + (next[key][j] - v) * k);
  }
  const target = defaultTarget(a.event, items);
  // Distribute a low reach across hips and knees. The contact solver
  // still owns wrists, object attachment and release timing.
  if(doc.stability && ['pickUp','putDown','bendOver'].includes(a.id)){
    const preload=doc.actionMap && a.event?.hand==='both';
    const low=smooth(a.u/(preload?.25:.4))*smooth((1-a.u)/.49);
    const reach=target?.asset?.anchors.get('grip');
    const height=reach ? (reach.getWorldPosition(V()).y-root.getWorldPosition(V()).y)/row.desc.scale : .25;
    const depth=low*smooth((actor.profile.legs+.34-height)/actor.profile.legs);
    options.lean=-.29*low;
    options.kneel=.52*depth;
    options.bounce=-actor.profile.legs*.59*depth;
  }
  if (a.event?.approach && target?.asset && ['pickUp', 'lift', 'grab'].includes(a.value)) {
    const low = target.asset.anchors.get('grip').getWorldPosition(V()).y - root.getWorldPosition(V()).y;
    const crouch = smooth(a.u / 0.29) * (1 - smooth((a.u - 0.37) / 0.36)) * smooth((0.91 - low) / 0.82);
    options.bounce = Math.max(-actor.profile.legs * 0.77, doc.stability
      ? Math.min(options.bounce??0,-.71*crouch) : (options.bounce ?? 0) - 0.71 * crouch);
    options.kneel = Math.max(options.kneel ?? 0, 0.68 * crouch);
  }
  const held = row.carryAt?.(t);
  row.controlledLower = a.value==='putDown' && doc.actionMap?.actions.some(b=>b.verb==='putDown'&&b.targetId===a.event?.target&&b.actorId===row.desc.id&&b.startTime<=a.start&&a.start<b.endTime);
  row.held = held ? {...held} : held;
  row.target = target;
  row.linked = items.get(a.event?.link);
  row.options = options;
  row.seatPosition=null;
  const bed = ['bed','hospitalBed','stretcher'].includes(target?.desc.type) &&
    ['lieOnBed','sleep','wakeUp'].includes(a.value);
  const chairRise = a.value==='standUp' && a.event?.target;
  if ((bed || chairRise || sitting.includes(a.value)) && target?.asset?.anchors.has('seat')) {
    const seat = root.parent.worldToLocal(target.asset.anchors.get('seat').getWorldPosition(V()));
    const h = actor.profile.legs * actor.profile.height * row.desc.scale;
    let u =
      a.value === 'exitVehicle'
        ? 1 - smooth(a.u)
        : ['steer', 'drive', 'brake'].includes(a.value)
          ? 1
          : smooth(a.u);
    if (bed) {
      // The pillow sits along the bed's local -Z. Return to the authored
      // floor mark before the knees extend, even when seeking backwards.
      if (a.value === 'sleep') u = 1;
      if (a.value === 'wakeUp') {
        u = 1-smooth((a.u-.15)/.38);
        options.bedHeight = Math.max(0,Math.min(h, seat.y-root.position.y)) /
          (actor.profile.height * row.desc.scale);
      }
      const yaw = target.root.rotation.y + Math.PI/2;
      const delta = yaw-root.rotation.y;
      root.rotation.y += u*Math.atan2(Math.sin(delta),Math.cos(delta));
      seat.addScaledVector(new T.Vector3(Math.cos(yaw),0,-Math.sin(yaw)),.96*target.desc.scale);
    } else {
      if (chairRise) u = 1-smooth(a.u/.28);
      seat.y -= h * 0.56;
    }
    root.position.lerp(seat, u);
    row.seatPosition=root.position.clone();
  }
  gaitPose(row, t, options, world);
  blendHands?.();
  secondaryControls(actor, t, options);
  if(row.performance)accentPerformance(row,t,options);
  // The portrait counter-rotates back hair using the current headwear angle.
  // Set it before both pose passes so a seek never reads the previous frame.
  contextualPose(row,doc,t,options);
  followThrough(row,t);
  actor.animate(a.elapsed, a.id, options);
}
function footContact(row, world) {
  if (row.sample.leg && row.options.footL) return;
  if (
    world.model.location ||
    row.desc.at[1] !== 0 ||
    !['walk', 'walkTravel', 'walkForward', 'run', 'idle', 'talk'].includes(row.sample.action.id)
  )
    return;
  for (const side of ['L', 'R']) {
    const foot = (side === 'L' ? row.actor.left : row.actor.right).foot;
    const p = foot.getWorldPosition(V());
    const lift = world.ground(p.x, p.z) - row.root.position.y;
    if (lift > 0 && lift < 0.32) {
      const pos = foot.position.clone();
      pos.y += lift / (row.desc.scale * row.actor.profile.height);
      row.options['foot' + side] = pos.toArray();
    }
  }
}
export function partnerContacts(doc,items,time,warnings){partnerPoses(doc,items,time,warnings,reach)}
function reach(row, side, worldPoint, k, warnings) {
  const a = row.actor,
    limb = side === 'L' ? a.left : a.right;
  const goal = a.body.worldToLocal(worldPoint.clone());
  const origin = a.body.worldToLocal(limb.shoulder.getWorldPosition(V()));
  if (origin.distanceTo(goal) > 1.08 && k > 0.72)
    warnings.add(row.desc.id + ' cannot reach the ' + side + ' target. Move the subjects closer.');
  row.options['grip' + side] = limb.hand.position.clone().lerp(goal, k).toArray();
}
function placeAt(item, point) {
  const now = item.asset.anchors.get('grip').getWorldPosition(V()),
    parent = item.root.parent;
  item.root.position.add(parent.worldToLocal(point.clone()).sub(parent.worldToLocal(now)));
  item.root.updateMatrixWorld(true);
}
export function solveContacts(people, world, warnings) {
  const attachments = [];
  for (const row of people) {
    const { actor, sample: s } = row,
      a = s.action;
    const ongoing =
      row.held && a.value !== 'putDown' && !holds.includes(a.value) && !paired.includes(a.value) && !doors.includes(a.value);
    const target = ongoing ? row.held.object : row.target;
    const name = ongoing ? 'holdOneHand' : a.value,
      u = a.u;
    if (a.event?.handoff && a.u >= 0.6) continue;
    if (holds.includes(name) && !row.held) continue;
    footContact(row, world);
    if (a.value === 'coverNose') {
      const nose = actor.head.getWorldPosition(V()).add(new T.Vector3(0,-.096,.41));
      reach(row, a.event.hand === 'L' ? 'L' : 'R', nose, smooth(u/.24), warnings);
      continue;
    }
    if (!target && world.set && doors.includes(name)) {
      const window = name.includes('Window');
      const door =
        world.set.root.getObjectByName(window ? 'Sash' : 'Door') ??
        world.set.root.getObjectByName('Front door') ??
        (!window && world.set.root.getObjectByName('Locking wheel'));
      if (door) {
        const handle = door.localToWorld(door.name === 'Locking wheel'
          ? new T.Vector3(.24,0,.014) : new T.Vector3(1.34, 1.14, 0.13));
        reach(
          row,
          a.event.hand === 'L' ? 'L' : 'R',
          handle,
          smooth(u / 0.3) * smooth((1 - u) / 0.16),
          warnings,
        );
      }
    }
    if (!target) continue;
    const side = ongoing ? row.held.hand : (a.event?.hand ?? 'R');
    if (target.actor && paired.includes(name)) {
      const other = target.actor;
      const point = actor.right.shoulder
        .getWorldPosition(V())
        .lerp(other.left.shoulder.getWorldPosition(V()), 0.5);
      point.y += name === 'highFive' ? 0.26 : name === 'hug' ? 0 : -0.36;
      point.z += 0.25;
      const k = smooth(u / 0.3) * smooth((1 - u) / 0.21);
      if (name === 'handshake') point.y += 0.069 * sin(PI * 6 * u);
      if (['carryInjured', 'rescue', 'helpStand'].includes(name)) {
        const hero = actor.body.getWorldPosition(V());
        const lift = name === 'carryInjured' ? 1.23 : name === 'rescue' ? 0.51 : 0.17;
        const end = target.root.parent.worldToLocal(hero.add(new T.Vector3(0.48, lift, 0.27)));
        target.root.position.lerp(end, smooth(u / 0.63));
        if (name === 'carryInjured') target.root.rotation.z = -1.21 * smooth(u / 0.63);
        target.root.updateWorldMatrix(true, true);
        point.copy(other.body.getWorldPosition(V())).add(new T.Vector3(0, 0.32, 0.18));
      }
      if (name === 'patShoulder') point.copy(other.left.shoulder.getWorldPosition(V()));
      reach(row, 'R', point, k, warnings);
      if (name === 'carryInjured')
        reach(row, 'L', point.clone().add(new T.Vector3(-0.49, 0, 0)), k, warnings);
      if (name !== 'patShoulder' && name !== 'carryInjured') reach(target, 'L', point, k, warnings);
      if (name === 'hug') {
        reach(row, 'L', other.left.shoulder.getWorldPosition(V()), k, warnings);
        reach(target, 'R', actor.right.shoulder.getWorldPosition(V()), k, warnings);
      }
      continue;
    }
    if (!target.asset) continue;
    if (['drive', 'brake', 'steer'].includes(name) && target.asset.anchors.has('wheelL')) {
      for (const key of ['L', 'R'])
        reach(
          row,
          key,
          target.asset.anchors.get('wheel' + key).getWorldPosition(V()),
          smooth(u / 0.21),
          warnings,
        );
      continue;
    }
    if (['enterVehicle', 'exitVehicle'].includes(name) && target.asset.anchors.has('door')) {
      const progress = name === 'enterVehicle' ? u : 1 - u;
      reach(
        row,
        side === 'L' ? 'L' : 'R',
        target.asset.anchors.get('door').getWorldPosition(V()),
        smooth(progress / 0.2) * smooth((0.61 - progress) / 0.27),
        warnings,
      );
      continue;
    }
    const socket = target.asset.anchors.get(a.event?.anchor??'grip');
    if(!socket)throw RangeError('Missing reach anchor on '+target.desc.id);
    const point = socket.getWorldPosition(V());
    if (name==='release' && target.releases?.some(e=>e.time===a.start)) {
      const key=side==='L'?'L':'R';
      const goal=actor.body.localToWorld(new T.Vector3(key==='L'?-.34:.34,actor.profile.legs+.37,.56));
      reach(row,key,goal,1-smooth(a.elapsed/.16),warnings);
      continue;
    }
    if (holds.includes(name) || name === 'putDown' || name === 'release') {
      const both = side === 'both' || ['holdTwoHands', 'carry', 'read'].includes(name);
      const sign = side === 'L' ? -1 : 1;
      const hand = sign < 0 ? actor.left.hand : actor.right.hand;
      const lowering = name === 'putDown' || name === 'release';
      const lowered = lowering && row.controlledLower;
      const carry =
        ['holdOneHand', 'holdTwoHands', 'carry'].includes(name) || holds.includes(a.previous);
      const k = lowering
        ? 1 - smooth(u / 0.45)
        : carry
          ? 1
          : name === 'pickUp' || name === 'lift'
            ? smooth((u - 0.29) / 0.41)
            : smooth((u - 0.08) / 0.34);
      const load=row.performance?Math.min(1,(target.desc.physical?.mass??0)/10):0;
      const goal = actor.body.localToWorld(
        new T.Vector3(both ? 0 : 0.34 * sign, actor.profile.legs + 0.37 - .11*load, 0.56-.05*load),
      );
      if (Object.hasOwn(kitchenActions, name)) {
        const surface = row.linked.asset.anchors.get('surface');
        const angle = 6 * PI * u, chop = name === 'chop';
        const lift = chop ? .103 * (1 + Math.cos(angle)) : name === 'scoop' ? .29 * smooth((u-.45)/.42) : 0;
        const spot = surface.localToWorld(new T.Vector3(
          chop ? .24 * (u-.5) : .071 * Math.cos(angle), .008 + lift, chop ? 0 : .071 * sin(angle)));
        const tip = target.asset.anchors.get('tip').getWorldPosition(V());
        goal.copy(spot).add(point).sub(tip);
      } else if (a.event?.handoff) {
        const receiver = people.find((person) => person.desc.id === a.event.handoff);
        const point = receiver.actor.body.localToWorld(
          new T.Vector3(-0.34, receiver.actor.profile.legs + 0.37, 0.56),
        );
        const blend = smooth((u - 0.18) / 0.42);
        goal.lerp(point, blend);
        reach(receiver, 'L', point, blend, warnings);
      } else if (name === 'give' || name === 'throw') goal.z += 0.3 * smooth(u);
      if (['drink', 'eat'].includes(name))
        goal.copy(actor.head.getWorldPosition(V())).add(new T.Vector3(0, -0.16, 0.46));
      const center = point.clone().lerp(goal, k);
      const contact = lowering
        ? 1 - smooth((u - (target.desc.place || lowered ? .45 : .4)) / .26)
        : carry
          ? 1
          : name === 'pickUp' || name === 'lift'
            ? smooth(u / (target.desc.place ? .29 : .37))
            : smooth(u / 0.15);
      const gap = both
        ? Math.min(0.36, target.asset.bounds.getSize(V()).x * target.desc.scale * 0.45)
        : 0;
      for (const key of both ? ['L', 'R'] : [side]) {
        const p = center.clone();
        const anchor = both && target.asset.anchors.get(key==='L'?'leftGrip':'rightGrip');
        if (anchor) p.add(anchor.getWorldPosition(V()).sub(point));
        else p.x += (key === 'L' ? -1 : 1) * gap;
        reach(row, key, p, contact, warnings);
      }
      attachments.push(() => {
        const p = hand.getWorldPosition(V());
        if (both) p.lerp((sign < 0 ? actor.right : actor.left).hand.getWorldPosition(V()), 0.5);
        // A hand approaching a fixed support cannot pull the object through it.
        const planted = (target.desc.place || lowered) && (name === 'pickUp' || name === 'lift' || lowering);
        const held = planted && (k === 0 || contact < 1) ? point : point.clone().lerp(p, contact);
        placeAt(target, held);
      });
    } else if (
      doors.includes(name) ||
      ['reach', 'push', 'pull', 'pressButton', 'pullRope', 'dig'].includes(name)
    ) {
      const k = smooth(u / 0.32) * smooth((1 - u) / 0.23);
      if (name === 'dig' || name === 'pullRope') {
        const dig = name === 'dig',
          wave = sin(PI * u * 4) * k;
        const goal = actor.body.localToWorld(
          new T.Vector3(
            0.24,
            actor.profile.legs + (dig ? 0.14 : 0.59) + wave * 0.24,
            0.58 + (dig ? 0.17 * wave : 0),
          ),
        );
        if (dig) target.root.rotation.x = -0.52 * k + 0.63 * wave;
        if (row.linked) {
          const linked = row.linked;
          linked.root.position.y -= .24 * wave;
          if (linked.desc.type === 'bell') linked.root.rotation.z = .42 * wave;
          linked.root.updateMatrixWorld(true);
        }
        target.root.updateMatrixWorld(true);
        placeAt(target, point.lerp(goal, k));
        if (row.linked) {
          const upper = target.root.getObjectByName('Upper rope');
          const delta = target.root.worldToLocal(row.linked.root.getWorldPosition(V())).sub(upper.position);
          upper.scale.y = Math.max(.001, delta.length() / 1.75);
          upper.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), delta.normalize());
        }
        const second =
          target.asset.anchors.get('support')?.getWorldPosition(V()) ??
          goal.clone().add(new T.Vector3(-0.16, dig ? -0.21 : 0.21, 0.044));
        reach(row, side === 'L' ? 'R' : 'L', second, k, warnings);
      }
      if (name === 'push' || name === 'pull') {
        const d = (name === 'push' ? 1 : -1) * smooth(u) * 0.63;
        target.root.position.z += d;
        point.z += d;
      }
      reach(row, side === 'L' ? 'L' : 'R', point, k, warnings);
    }
  }
  for (const row of people) {
    const a = row.sample.action;
    if (Object.keys(row.options).some((k) => k.startsWith('foot') || k.startsWith('grip')))
      row.actor.animate(a.elapsed, a.id, row.options);
  }
  for (const attach of attachments) attach();
}
export function presentToCamera(row, camera) {
  if (row.sample.action.value !== 'present' || !row.held) return;
  const prop = row.held.object;
  const grip = prop.asset.anchors.get('grip').getWorldPosition(V());
  prop.root.lookAt(camera.position);
  placeAt(prop, grip);
}
