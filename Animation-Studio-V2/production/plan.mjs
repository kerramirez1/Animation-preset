import {validateActionMap} from './action-map.mjs';
import { connected, validatePath } from './connected-camera.mjs';
import { reelProfiles } from '../Camera-Presets/Camera-Kit.mjs';
import { planConnections } from '../world/connection-plan.mjs';
import { registry as R, kitchenActions, resolveAction, resolveCamera } from './registry.mjs';
import { storyMoves, phoneFrame } from './story-camera.mjs';
import { dressRoom } from './dressing.mjs';
import { splitPhrases } from './mobile-captions.mjs';
import { bodyShapes } from '../src/costumes.mjs';
import { cutoutSettings } from '../src/cutout.mjs';
import { phases } from './phases.mjs';
import { clamp, smooth } from './rig.mjs';

function check(test, path) {
  if (!test) throw new RangeError('Invalid ' + path);
}
function record(o, allowed, path) {
  check(
    o &&
      typeof o === 'object' &&
      !Array.isArray(o) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(o)),
    path,
  );
  const keys = new Set(allowed.split(' '));
  for (const k of Object.keys(o)) check(keys.has(k), path + '.' + k);
}
function list(a, n, path) {
  check(Array.isArray(a) && a.length <= n, path);
  return Array.from(a);
}
function scalar(x, min, max, path) {
  check(Number.isFinite(x) && x >= min && x <= max, path);
}
function key(s, path) {
  check(
    typeof s === 'string' &&
      /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(s) &&
      !Object.hasOwn(Object.prototype, s),
    path,
  );
}
function vec(p, path) {
  check(list(p, 3, path).length === 3, path);
  for (const x of p) scalar(x, -10000, 10000, path);
}
function choices(o, map, path) {
  for (const [k, set] of Object.entries(map))
    if (Object.hasOwn(o, k)) check(R[set].includes(o[k]), path + '.' + k);
}
const objectKeys = 'id at scale yaw state traveler physical place';
function physical(body, path) {
  record(body, 'kind shape size center base mass friction restitution gravity buoyancy layer mask clearance support anchors interactions surfaces velocity breakSpeed parts tolerance surfaceRole', path);
  if ('kind' in body) check(['static','kinematic','dynamic','carried','attached','decorative','liquid',
    'breakable','trigger','effect'].includes(body.kind),path+'.kind');
  const shape = (part, p) => {
    if ('shape' in part) check(['box','obb','sphere','capsule','surface','compound'].includes(part.shape),p+'.shape');
    if ('size' in part) {
      vec(part.size,p+'.size');
      for (const n of part.size) scalar(n,.001,1000,p+'.size');
    }
    if ('center' in part) vec(part.center,p+'.center');
  };
  shape(body,path);
  if ('parts' in body || body.shape === 'compound') {
    check(body.shape === 'compound' && list(body.parts,32,path).length > 0,path+'.parts');
    for (const part of body.parts) {
      record(part,'shape size center',path);
      check(part.size && part.shape !== 'compound',path);
      shape(part,path);
    }
  }
  for (const field of ['base','velocity']) if (field in body) vec(body[field],path+'.'+field);
  for (const [field,limit] of Object.entries({friction:4,restitution:1,gravity:50,buoyancy:10,
    clearance:5,mass:1e6,breakSpeed:1000,tolerance:.05}))
    if (field in body) scalar(body[field],field==='mass' ? .001 : 0,limit,path+'.'+field);
  for (const field of ['layer','mask']) if (field in body) {
    scalar(body[field],field==='layer'?1:0,0x7fffffff,path);
    check(Number.isInteger(body[field]),path);
  }
  if ('support' in body) check(typeof body.support==='boolean',path);
  for (const field of ['interactions','surfaces']) if (field in body)
    for (const value of list(body[field],128,path)) key(value,path);
  if ('anchors' in body) {
    check(body.anchors && typeof body.anchors==='object' && !Array.isArray(body.anchors),path);
    for (const name of list(Object.keys(body.anchors),48,path)) {
      key(name,path);
      vec(body.anchors[name],path);
    }
  }
}
// Only remove arithmetic noise at an exact frame boundary. Retain subframe cues.
function onClock(time, fps) {
  const nearest = Math.round(time * fps) / fps;
  return Math.abs(nearest - time) < 1e-10 ? nearest : time;
}
function timedWords(doc, added) {
  const words = list(doc.captions ?? [], 4096, 'captions');
  if (words.length) scalar(doc.duration, .25, 600, 'caption scene duration');
  let last = -1;
  doc.captions = words.map((word, i) => {
    const path = 'captions[' + i + ']';
    record(word, 'time text duration clip emphasis event react'+(doc.polish?' highlight':''), path);
    if ('highlight' in word) check(typeof word.highlight==='string' && /^[\p{L}\p{N}'-]{1,32}$/u.test(word.highlight),path+'.highlight');
    const { text, emphasis = false, clip, event, react } = word;
    check(typeof text === 'string' && text.trim() && text.length <= (doc.polish?240:48) &&
      !/[\x00-\x1f]/.test(text) && typeof emphasis === 'boolean', path);
    scalar(word.time, 0, doc.duration, path);
    let time = word.time, end = doc.duration;
    if (clip !== undefined) {
      check(Number.isInteger(clip) && clip >= 0 && clip < doc.audio.length, path + '.clip');
      const audio = doc.audio[clip];
      scalar(audio?.time, 0, doc.duration, path + '.clip time');
      check(['narration', 'dialogue'].includes(audio.kind ?? 'dialogue'), path + '.clip kind');
      time = onClock(time + audio.time, doc.fps);
      if (audio.duration !== undefined) {
        scalar(audio.duration, .001, doc.duration, path + '.clip duration');
        end = audio.time + audio.duration;
      }
    }
    check(time > last && time < end, path + '.order');
    last = time;
    const duration = word.duration ?? Math.min(.85, end - time);
    scalar(duration, .001, end - time + 1e-7, path + '.duration');
    if (event !== undefined) {
      record(event, eventKeys+(doc.polish?' anchor trace traceDuration bodyTurn headTurn':''), path + '.event');
      check(!('time' in event), path + '.event time');
      added.push({ ...event, time });
    }
    if (react !== undefined) {
      record(react, 'actor emotion delay hold fade', path + '.react');
      doc.reactions.push({ ...react, time });
    }
    return { time, text, duration, emphasis, ...(word.highlight?{highlight:word.highlight}:{}) };
  });
  for (let i = 1; i < words.length; i++) {
    const prev = doc.captions[i - 1];
    prev.duration = Math.min(prev.duration, doc.captions[i].time - prev.time);
    check(prev.duration >= .001, 'caption spacing');
  }
  if(doc.polish)doc.captions=doc.captions.flatMap(splitPhrases);
}
// Compile into ordinary cast and motion tracks so saved scenes remain editable.
function expandCrowds(doc, added) {
  doc.characters = list(doc.characters, 24, 'characters');
  doc.reactions = list(doc.reactions ?? [], 512, 'reactions');
  for (const c of list(doc.crowds ?? [], 24, 'crowds')) {
    record(c, 'id formation count at spacing time lookAt costume emotion response', 'crowd');
    if('response' in c)check(doc.polish && c.response==='surprise' && c.time!==undefined &&
      !['panicScatter','streetPedestrians'].includes(c.formation),'crowd.response');
    key(c.id, 'crowd id');
    check(R.formations.includes(c.formation), 'formation');
    check(Number.isInteger(c.count) && c.count > 0 && c.count + doc.characters.length <= 24, 'crowd count');
    vec(c.at, 'crowd origin');
    const [x, y, z] = c.at, d = c.spacing ?? 1.42, f = c.formation;
    scalar(d, .85, 20, 'crowd spacing');
    if (c.time !== undefined) scalar(c.time, 0, 600, 'crowd time');
    const cols = Math.ceil(Math.sqrt(c.count * 1.5));
    const panic = f === 'panicScatter', street = f === 'streetPedestrians';
    for (let i = 0; i < c.count; i++) {
      const actor = c.id + '_' + (i + 1), angle = i * Math.PI * 2 / c.count;
      const row = Math.floor(i / cols), sign = i % 2 ? -1 : 1;
      let dx = (i % cols) - (cols - 1) / 2, dz = -row;
      if (f === 'queueLine') { dx = i * .46; dz = -i; }
      if (f === 'marketCrowd') { dx += .17 * Math.sin(5 * i); dz += .27 * Math.cos(3 * i); }
      if (f === 'audienceRows') dx += .5 * (row % 2);
      if (f === 'groupReaction') dz -= .18 * dx * dx;
      if (f === 'surroundCharacter' || panic) {
        const radius = Math.max(1.45, c.count / 6);
        dx = radius * Math.cos(angle);
        dz = radius * Math.sin(angle);
      }
      if (street) { dx = Math.floor(i / 2) - c.count / 4; dz = sign * .65; }
      const at = [x + dx * d, y, z + dz * d];
      const model = R.characters[(doc.seed + i * 7) % 20];
      const costume = c.costume ?? (f === 'armyFormation' ? 'knight' :
        ['original', 'tshirt', 'jeans', 'hoodie', 'businessSuit'][i % 5]);
      const role=i%5;
      doc.characters.push({ id: actor, model, at, costume,
        ...(doc.polish?.characters==='hybrid'?{detail:'crowd'}:{}),
        ...(doc.polish?{temperament:['bold','quiet','steady'][(i+doc.seed)%3]}:{}) });
      const time = onClock((c.time ?? 0) + i * .065, doc.fps);
      added.push({ time: 0, actor, action: 'listen',
        ...(c.lookAt !== undefined ? { lookAt: c.lookAt } : { gaze: sign * .34 }) });
      if (c.time !== undefined || panic)
        doc.reactions.push({ time, actor, emotion: c.emotion ?? (panic ? 'scared' :
          ['shock', 'confused', 'surprised'][i % 3]) });
      if(c.response && time+.3<(doc.duration??Infinity)){
        const start=time+.12+role*.045;
        const action=['surprise','stepBack','listen','point','talk'][role];
        added.push({time:start,actor,action,duration:.77,
          ...(role===1?{move:[at[0],at[1],at[2]-.33]}:{}),
          ...(role===4?{lookAt:c.id+'_'+i,fade:.19}:{})});
        if(start+.8<(doc.duration??Infinity))added.push({time:start+.8,actor,action:'idle',
          ...(c.lookAt?{lookAt:c.lookAt,fade:.24}:{})});
      }
      if (panic || street) {
        const move = panic ? [at[0] + 4 * Math.cos(angle), y, at[2] + 4 * Math.sin(angle)]
          : [at[0] + sign * 5, y, at[2]];
        added.push({ actor, time: time + (panic ? .22 : .04), move, duration: panic ? 1.65 : 4,
          direction: move[0] < at[0] ? 'left' : 'right', action: panic ? 'run' : 'walk' });
      }
    }
  }
  delete doc.crowds;
}
const eventKeys =
  'time actor action target hand emotion direction phoneme camera focus cue phase state fade move duration effect physics value gaze lookAt into amount link nod blink talk tears sweat blush blend cut navigate approach handoff aperture exposure framing include reason motion';
export function validateScene(input, {assets}={}) {
  return resolveScene(input, assets).doc;
}

// A fresh lookup for every session. Executable recipes never enter the cloned document.
export function resolveScene(input, assets={}) {
  record(assets,'props worlds','assets');
  const local={props:new Map(),worlds:new Map()};
  const reserve=(id)=>{
    key(id,'assets id');
    check(!local.props.has(id)&&!local.worlds.has(id)&&
      ![R.props,R.vehicles,R.animals,R.characters,R.worlds].some(ids=>ids.includes(id)),'assets duplicate '+id);
  };
  for (const room of list(assets.worlds??[],12,'assets.worlds')){
    record(room,'id size entry draw','assets.worlds');
    reserve(room.id);
    vec(room.size,'assets room size');
    const [w,h,d]=room.size;
    check(w>=1&&d>=1&&h>=1&&Math.max(w,h,d)<=300,'assets room size');
    vec(room.entry,'assets entry');
    const [x,y,z]=room.entry;
    check(y===0&&Math.abs(x)<w/2&&Math.abs(z)<d/2,'assets entry outside floor');
    check(typeof room.draw==='function','assets room draw');
    local.worlds.set(room.id,room);
  }
  for (const recipe of list(assets.props??[],96,'assets.props')) {
    record(recipe,'id placement anchors phases draw','assets.props');
    const {id,placement,draw}=recipe;
    reserve(id);
    check(typeof draw==='function' && ['floor','hand','wall','ceiling','surface'].includes(placement),'assets recipe '+id);
    for(const field of ['anchors','phases']) if(field in recipe){
      const names=list(recipe[field],64,'assets.'+field);
      check(names.length>0&&new Set(names).size===names.length,'assets.'+field);
      for(const name of names)key(name,'assets.'+field);
    }
    local.props.set(id,recipe);
  }
  const phasesFor=type=>local.props.get(type)?.phases??phases[type];
  record(
    input,
    'version cameraPolicy stability polish actionMap title world dressing blueprint weather lighting duration fps seed characters props sequence audio locations connections quality continuousCamera preserveCharacters terrainBlending reactions stories crowds captions overlays exceptions',
    'scene',
  );
  const doc = {
    version: 1,
    world: input.locations?.[0] ?? 'highwayOak',
    weather: 'clear',
    lighting: 'morning',
    seed: 42,
    fps: 30,
    characters: [],
    props: [],
    sequence: [],
    audio: [],
    ...input,
  };
  check(doc.version === 1, 'version');
  if('polish' in doc){
    record(doc.polish,'version wind characters cutout','polish');
    if('cutout' in doc.polish)cutoutSettings(doc.polish.cutout,doc.polish.characters);
    if('characters' in doc.polish)check(['hybrid','classic'].includes(doc.polish.characters),'polish.characters');
    if('wind' in doc.polish)scalar(doc.polish.wind,0,1,'polish.wind');
    check(doc.polish.version===1 && doc.stability,'polish requires camera stability v1');
  }
  if ('cameraPolicy' in doc) check(doc.cameraPolicy === 'story', 'cameraPolicy');
  if ('stability' in doc) {
    record(doc.stability,'version maxJerk maxAngularAcceleration maxCorrection cutAngle cutSize poseSpeed safeArea captionSlots strict setBounds','stability');
    const settings=doc.stability;
    if ('setBounds' in settings) {
      const bounds=list(settings.setBounds,6,'setBounds');
      check(bounds.length===6,'setBounds');
      bounds.forEach((v,i)=>{scalar(v,-10000,10000,'setBounds');if(i>2)check(v>bounds[i-3],'setBounds');});
    }
    if ('strict' in settings) check(typeof settings.strict==='boolean','stability.strict');
    if ('safeArea' in settings) {
      record(settings.safeArea,'left right top bottom','safeArea');
      for(const k of ['left','top'])scalar(settings.safeArea[k],0,.32,'safeArea.'+k);
      for(const k of ['right','bottom'])scalar(settings.safeArea[k],.68,1,'safeArea.'+k);
    }
    if ('captionSlots' in settings) {
      const slots=list(settings.captionSlots,8,'captionSlots');
      const {top,bottom}=settings.safeArea??phoneFrame;
      check(slots.length && slots.length===new Set(slots).size,'captionSlots');
      for(const y of slots)scalar(y,top+.045,bottom-.045,'captionSlots');
    }
    check(doc.stability.version===1,'stability version');
    for(const [name,max] of Object.entries({maxJerk:5000,maxAngularAcceleration:5000,maxCorrection:20,cutAngle:90,cutSize:1,poseSpeed:60}))
      if(name in doc.stability)scalar(doc.stability[name],.001,max,'stability.'+name);
    doc.cameraPolicy='story';
  }
  if (doc.title !== undefined) check(typeof doc.title === 'string' && doc.title.length < 128, 'title');
  if (!local.worlds.has(doc.world)) choices(doc,{world:'worlds'},'scene');
  choices(doc, { weather: 'weather', lighting: 'lighting' }, 'scene');
  check([24, 25, 30, 48, 50, 60].includes(doc.fps), 'fps');
  scalar(doc.seed, 0, 2147483647, 'seed');
  check(Number.isInteger(doc.seed), 'seed');
  let route;
  if (doc.locations !== undefined) {
    route = planConnections(doc);
    check(doc.world === doc.locations[0], 'first location');
  } else
    for (const k of [
      'quality',
      'connections',
      'continuousCamera',
      'terrainBlending',
      'preserveCharacters',
    ])
      check(!(k in doc), k + ' requires locations');
  const added = [];
  if ('dressing' in doc) {
    check(!route && typeof doc.dressing === 'string', 'dressing');
    doc.props = [...dressRoom(doc.world,doc.dressing), ...list(doc.props,96,'props')];
    delete doc.dressing;
  }
  expandCrowds(doc, added);
  doc.audio = list(doc.audio, 128, 'audio');
  timedWords(doc, added);
  const ids = new Set(),
    cast = new Set(),
    objects = new Set();
  for (const group of ['characters', 'props']) {
    const human = group === 'characters';
    doc[group] = list(doc[group], human ? 24 : 96, group).map((item, i) => {
      const p = group + '[' + i + ']';
      record(item, objectKeys + (human ? ' model portrait costume accessories emotion temperament bodyShape detail' : ' type effect fill phase'), p);
      if('bodyShape' in item)check(doc.polish?.characters==='hybrid' && bodyShapes.includes(item.bodyShape),p+'.bodyShape');
      if('detail' in item)check(doc.polish?.characters==='hybrid' && ['hero','crowd'].includes(item.detail),p+'.detail');
      if('temperament' in item)check(doc.polish && ['quiet','steady','bold'].includes(item.temperament),p+'.temperament');
      const o = {
        at: human ? [i * 1.8, 0, 0] : [i * 1.44, 0, -1.5],
        scale: 1,
        yaw: 0,
        state: 'clean',
        ...item,
      };
      o.id ??= o.type;
      key(o.id, p + '.id');
      check(!ids.has(o.id), 'duplicate ' + o.id);
      ids.add(o.id);
      if (o.traveler !== undefined) {
        check(route && typeof o.traveler === 'boolean', p + '.traveler');
        if (o.traveler && !item.at) o.at = [0, 0, 0];
      }
      vec(o.at, p + '.at');
      if ('physical' in o) physical(o.physical,p+'.physical');
      if (o.physical?.surfaceRole !== undefined)
        check((human ? ['wade'] : ['watercraft','coast']).includes(o.physical.surfaceRole),p+'.physical.surfaceRole');
      if (human && o.physical?.kind)
        check(['kinematic','attached','carried'].includes(o.physical.kind),p+'.physical.kind');
      scalar(o.scale, 0.02, 12, p + '.scale');
      scalar(o.yaw, -100, 100, p + '.yaw');
      choices(o, { state: 'states', effect: 'effects', costume: 'costumes', emotion: 'emotions' }, p);
      if (human) {
        o.model ??= o.id;
        if (o.portrait !== undefined) check(R.portraits.includes(o.portrait), p + '.portrait');
        o.costume ??= 'original';
        o.accessories = list(o.accessories ?? [], 6, p + '.accessories');
        check(
          o.accessories.every((x) => R.accessories.includes(x)),
          p + '.accessories',
        );
        check(R.characters.includes(o.model), p + '.model');
        cast.add(o.id);
      } else {
        o.type ??= o.id;
        if (o.physical?.surfaceRole) check(local.props.has(o.type),p+'.physical.surfaceRole requires a local coast or hull');
        check(
          local.props.has(o.type) || [R.props, R.vehicles, R.animals].some((a) => a.includes(o.type)),
          p + '.type',
        );
        if ('phase' in o) check(phasesFor(o.type)?.includes(o.phase), p + '.phase');
        if ('fill' in o) {
          check(['pot','cup','bottle','drinks'].includes(o.type), p + '.fill');
          scalar(o.fill, 0, 1, p + '.fill');
        }
        objects.add(o.id);
      }
      return o;
    });
  }
  const vessels = new Map(doc.props.filter(o => 'fill' in o).map(o => [o.id, o]));
  const travelers = new Set(
    [...doc.characters, ...doc.props].filter((o) => o.traveler).map((o) => o.id),
  );
  const lead = doc.characters[0]?.id;
  const shots = ['openingHook', 'pullAndDrift', 'objectReveal', 'reactionShot', 'reveal', 'punchlineHold'];
  for (const cue of list(doc.stories ?? [], 64, 'stories')) {
    record(cue, 'actor target times', 'story');
    check(cast.has(cue.actor) && objects.has(cue.target), 'story subjects');
    check(list(cue.times, shots.length, 'story times').length === shots.length, 'story times');
    let earliest = 0;
    shots.forEach((camera, i) => {
      const time = cue.times[i];
      scalar(time, earliest, 600, 'story times');
      earliest = onClock(time + 1 / doc.fps, doc.fps);
      added.push({ time, camera, actor: cue.actor, focus: i % 2 ? cue.actor : cue.target, cut: time > 0 });
    });
  }
  delete doc.stories;
  let last = 0;
  if (added.length) {
    let prior = 0;
    for (const e of list(doc.sequence, 1024, 'sequence')) {
      scalar(e?.time, prior, 600, 'sequence order');
      prior = e.time;
    }
    doc.sequence = [...doc.sequence, ...added].sort((a, b) => a.time - b.time);
  }
  const collisions = new Set();
  doc.sequence = list(doc.sequence, 1024, 'sequence').map((row, i) => {
    const p = 'sequence[' + i + ']';
    record(row, eventKeys+(doc.polish?' anchor trace traceDuration bodyTurn headTurn':''), p);
    const e = { ...row };
    if('headTurn' in e){
      check(doc.polish?.characters==='hybrid' && cast.has(e.actor??lead),p+'.headTurn');
      scalar(e.headTurn,-1,1,p+'.headTurn');
    }
    if('bodyTurn' in e){
      check(doc.polish?.characters==='hybrid' && cast.has(e.actor??lead),p+'.bodyTurn');
      scalar(e.bodyTurn,-1,1,p+'.bodyTurn');
    }
    if('trace' in e || 'traceDuration' in e){
      check(e.anchor && typeof e.trace==='string' && /^#[\da-f]{6}$/i.test(e.trace) && e.duration>0,p+'.trace');
      if('traceDuration' in e)scalar(e.traceDuration,.05,600,p+'.traceDuration');
    }
    if('anchor' in e){
      key(e.anchor,p+'.anchor');
      check(e.action==='reach' && objects.has(e.target) && e.hand!=='both' && !e.approach,p+'.anchor requires one-handed reach');
    }
    if(connected(e.camera)&&doc.stability){
      validatePath(e,p+'.motion',{record,check,list,scalar,key});
    }
    const profile = Object.hasOwn(reelProfiles, e.camera) && reelProfiles[e.camera];
    if (profile && doc.stability) {
      if(profile.aerial) {
        const follow=e.camera==='droneFollow';
        const keys=follow?'deadzone response settle strength axes maxSpeed maxAcceleration anticipation hysteresis':'start duration easing';
        const passage=['verticalCrossSection','verticalCutawayDive','verticalCutawayRise','droneThroughWindow'].includes(e.camera);
        const spatial=passage||e.camera==='droneLocationTransition'?'':'anchor elevation distance yaw ';
        if('motion' in e)record(e.motion,'mode clearance '+spatial+keys+
          (e.camera==='droneOrbit'?' orbit':'')+(passage?' opening reverse':''),p+'.motion');
        const flight=e.motion??{};
        for(const [k,lo,hi] of [['elevation',0,89],['distance',.5,60],['yaw',-360,360],['orbit',-90,90],['clearance',.05,2]])
          if(k in flight)scalar(flight[k],lo,hi,p+'.motion.'+k);
        if('anchor' in flight)key(flight.anchor,p+'.motion.anchor');
        if('opening' in flight)key(flight.opening,p+'.motion.opening');
        if(e.camera.startsWith('verticalCutaway'))check(flight.opening && !('reverse' in flight), p+'.opening and fixed direction');
        if('reverse' in flight)check(typeof flight.reverse==='boolean',p+'.motion.reverse');
        if(e.camera==='droneLocationTransition')check(route,p+'.flight requires locations');
      } else if ('motion' in e)
        record(
          e.motion,
          profile.amount
            ? 'mode start duration amount easing'
            : profile.seconds
              ? 'mode start duration easing'
              : profile.mode === 'locked'
                ? 'mode'
                : 'mode deadzone response settle strength axes maxSpeed maxAcceleration anticipation hysteresis',
          p + '.motion',
        );
      e.framing ??= profile.framing;
      e.motion = { mode: profile.mode, ...e.motion };
      check(e.motion.mode === profile.mode, p + '.motion.mode');
      if (profile.seconds) {
        const m = e.motion;
        m.start ??= 0;
        m.duration ??= profile.seconds;
        m.easing ??= 'quintic';
        scalar(m.start, 0, 600, p + '.motion.start');
        scalar(m.duration, 0.15, 600, p + '.motion.duration');
        check(['quintic', 'cubic'].includes(m.easing), p + '.motion.easing');
        if (profile.amount) {
          m.amount ??= profile.amount;
          scalar(
            m.amount,
            profile.amount > 0 ? 0.05 : -0.6,
            profile.amount > 0 ? 0.6 : -0.05,
            p + '.motion.amount',
          );
        }
      }
    }
    if ('motion' in e) {
      check(doc.stability && e.camera, p+'.motion requires stability and camera');
      const m=e.motion;
      const tracking=['dampedFollow','actionTracking'].includes(m?.mode);
      const detail=m?.mode==='detailInsert';
      if (!profile && !connected(e.camera)) record(m,tracking?'mode deadzone response settle strength axes':detail?'mode anchor size coverage':'mode',p+'.motion');
      check(tracking || detail || ['locked','reaction','twoShotHold','slowPush','slowPullback','controlledPan',
        'gentleArc','reveal','impactShake'].includes(m.mode),p+'.motion.mode');
      for(const [k,min,max] of [['maxSpeed',.01,20],['maxAcceleration',.01,85],['anticipation',0,.5],['hysteresis',.05,.99]])
        if(k in m)scalar(m[k],min,max,p+'.'+k);
      if('axes' in m)check(['x','y','xy'].includes(m.axes),p+'.motion.axes');
      if('deadzone' in m){
        check(list(m.deadzone,2,p).length===2,p+'.deadzone');
        for(const v of m.deadzone)scalar(v,.005,.3,p+'.deadzone');
      }
      for(const [k,min,max] of [['response',.1,2],['settle',.1,3],['strength',.01,1],['coverage',.12,.72]])
        if(k in m)scalar(m[k],min,max,p+'.'+k);
      if(detail){
        key(m.anchor,p+'.anchor');
        if('size' in m){
         check(list(m.size,2,p).length===2,p+'.size');
         for(const v of m.size)scalar(v,.001,100,p+'.size');
        }
      }
    }
    scalar(e.time, last, 600, p + '.time');
    last = e.time;
    for (const field of ['cut', 'navigate', 'approach'])
      if (field in e) check(typeof e[field] === 'boolean', p + '.' + field);
    if (e.blend !== undefined) scalar(e.blend, 0.1, 15, p + '.blend');
    if (e.aperture !== undefined) scalar(e.aperture, 0, 4, p + '.aperture');
    if (e.exposure !== undefined) scalar(e.exposure, 0.6, 1.8, p + '.exposure');
    if (e.cut !== undefined || e.blend !== undefined || e.aperture !== undefined)
      check(!!e.camera, p + '.camera');
    if (e.navigate) check(!!e.move, p + '.move');
    e.actor ??= lead;
    if (e.actor !== undefined) check(ids.has(e.actor), p + '.actor');
    if (e.approach) check(!e.move && !!e.target && !!e.action, p + '.approach');
    if (e.handoff !== undefined)
      check(
        cast.has(e.handoff) && e.handoff !== e.actor && objects.has(e.target) && e.action === 'give',
        p + '.handoff',
      );
    if (e.target !== undefined) check(ids.has(e.target) && (e.target !== e.actor ||
      (!e.action && e.focus && e.focus !== e.target && !!e.camera)), p + '.target');
    if (Object.hasOwn(kitchenActions, e.action)) {
      const [tools, surfaces] = kitchenActions[e.action];
      const type = id => doc.props.find(o => o.id === id)?.type;
      check(tools.includes(type(e.target)) && surfaces.includes(type(e.link)) && e.hand !== 'both', p + '.tool');
    } else if ('link' in e)
      check(e.action === 'pullRope' && doc.props.some(o => o.id === e.target && o.type === 'rope')
        && objects.has(e.link) && e.target !== e.link, p + '.link');
    if (e.action === 'present' && e.target !== undefined) check(objects.has(e.target), p + '.target');
    if ('into' in e || 'amount' in e) {
      check(vessels.has(e.target) && (e.action === 'drink' ? !('into' in e) :
        e.action === 'pour' && vessels.has(e.into) && e.target !== e.into), p + '.liquid');
      scalar(e.amount ?? 1, .001, 1, p + '.amount');
    }
    if (e.focus !== undefined) check(ids.has(e.focus), p + '.focus');
    if ('framing' in e || 'include' in e || 'reason' in e) check(!!e.camera, p + '.camera');
    if ('include' in e) for (const id of list(e.include,16,p+'.include')) check(ids.has(id),p+'.include');
    if ('reason' in e) check(typeof e.reason === 'string' && e.reason.trim() && e.reason.length <= 240,p+'.reason');
    if ('framing' in e) check(['extreme','establishing','environment','dialogue','action','reaction','close'].includes(e.framing), p+'.framing');
    if ('lookAt' in e)
      check(cast.has(e.actor) && ids.has(e.lookAt) && e.lookAt !== e.actor && !('gaze' in e), p + '.lookAt');
    if (travelers.has(e.actor)) check(!e.move && !e.approach, p + '.traveler uses the route');
    if (e.camera && R.travelPresets.includes(e.camera)) check(!!route, p + '.camera needs locations');
    if (e.move !== undefined) vec(e.move, p + '.move');
    if (e.hand !== undefined) check(['L', 'R', 'both'].includes(e.hand), p + '.hand');
    if (e.duration !== undefined) scalar(e.duration, 0.01, 600, p + '.duration');
    if (e.fade !== undefined) scalar(e.fade, 0, 600, p + '.fade');
    for (const k of ['cue', 'value', 'blink', 'talk', 'tears', 'sweat', 'blush', 'gaze', 'nod'])
      if (k in e) scalar(e[k], ['gaze', 'nod'].includes(k) ? -1 : 0, 1, p + '.' + k);
    choices(
      e,
      {
        ...(R.travelPresets.includes(e.camera) ? {} : { camera: 'cameras' }),
        direction: 'directions',
        action: 'actions',
        emotion: 'emotions',
        phoneme: 'phonemes',
        state: 'states',
        effect: 'effects',
        physics: 'physics',
      },
      p,
    );
    if (
      [
        'action',
        'direction',
        'emotion',
        'phoneme',
        'blink',
        'talk',
        'tears',
        'blush',
        'sweat',
        'gaze',
        'bodyTurn',
        'headTurn',
        'nod',
      ].some((k) => k in e)
    )
      check(cast.has(e.actor), p + '.character');
    if ('phase' in e) {
      const subject = doc.props.find(item => item.id === e.actor);
      check(subject && phasesFor(subject.type)?.includes(e.phase), p + '.phase');
      subject.phase ??= phasesFor(subject.type)[0];
    }
    if (e.physics || e.value !== undefined) check(objects.has(e.actor), p + '.object');
    if (e.move || e.state || e.effect) check(ids.has(e.actor), p + '.actor');
    for (const k of [
      'action',
      'emotion',
      'camera',
      'phase',
      'state',
      'move',
      'physics',
      'cue',
      'exposure',
      'value',
      'phoneme',
      'headTurn',
    ]) {
      if (!(k in e)) continue;
      const token = [
        e.time,
        k,
        k === 'exposure' || k === 'camera' || k === 'cue' ? 'scene' : e.actor,
      ].join('/');
      check(!collisions.has(token), p + '.' + k + ' duplicate');
      collisions.add(token);
    }
    return e;
  });
  doc.duration ??= Math.max(route?.duration ?? 4, last + 2);
  scalar(doc.duration, 0.25, 600, 'duration');
  for (const item of [...doc.characters,...doc.props]) if ('place' in item) {
    const place = item.place;
    record(place,'relation target surface anchor offset alternatives','placement');
    check(['on','inside','behind','against','attached','seat'].includes(place.relation),'placement relation');
    if ('surface' in place) {
      key(place.surface,'surface');
      check(!('target' in place || 'anchor' in place || 'alternatives' in place) &&
        ['on','against'].includes(place.relation),'surface placement');
    } else for (const id of [place.target,...list(place.alternatives ?? [],12,'alternative supports')])
      check(id !== item.id && ids.has(id),'support '+id);
    if ('anchor' in place) key(place.anchor,'placement anchor');
    if (place.relation==='seat') check(cast.has(item.id),'seat requires a character');
    if (place.relation==='attached') check(objects.has(item.id),'attachment requires a prop');
    if ('offset' in place) vec(place.offset,'placement offset');
  }
  for (const e of list(doc.exceptions ?? [],128,'exceptions')) {
    record(e,'type id other start end reason','exception');
    check(ids.has(e.id) || e.id==='camera','exception subject');
    check(['impact','overlap','airborne','stretch','transition','occlusion','break'].includes(e.type),'exception type');
    if (['impact','overlap','occlusion'].includes(e.type))
      check((ids.has(e.other) || e.other==='scenery') && e.id!==e.other,'exception pair');
    scalar(e.start,0,doc.duration,'exception start');
    scalar(e.end,e.start,doc.duration,'exception end');
    check(typeof e.reason==='string' && e.reason.trim().length>0 && e.reason.length<=256,'exception reason');
  }
  check(last <= doc.duration, 'sequence time');
  const cameraCues = doc.sequence.filter(e => e.camera);
  for(const e of doc.sequence)if(e.anchor){
    const end=doc.sequence.find(k=>k.actor===e.actor && k.action && k.time>e.time)?.time??doc.duration;
    check((e.duration??end-e.time)>=.2 && e.time+(e.duration??0)<=end+1e-7,'reach duration must allow contact and recovery');
  }
  if(doc.stability) check(cameraCues[0]?.time===0,'stability needs a camera at zero');
  if (cameraCues.some(e => storyMoves.includes(e.camera) || e.framing || e.include)) doc.cameraPolicy = 'story';
  let closeStart;
  for (const [i, shot] of cameraCues.entries()) {
    const lead = shot.focus ?? shot.actor;
    if(doc.stability){
      const mode=shot.motion?.mode??'locked';
      if(connected(shot.camera)){
        const m=shot.motion, stop=(cameraCues[i+1]?.time??doc.duration)-shot.time-m.settle;
        check(stop-m.hold>=.15,'connected shot duration');
        if(m.panel)check(m.edit+m.window<stop,'wipe window exceeds travel');
      }
      const profile=reelProfiles[shot.camera];
      if (profile?.seconds) {
        if(profile.aerial){
          const room=(cameraCues[i+1]?.time??doc.duration)-shot.time-shot.motion.start;
          const specified=input.sequence?.find(k=>k.time===shot.time&&k.camera===shot.camera)?.motion?.duration;
          if(specified===undefined&&room>=profile.range[0]&&room<profile.seconds)shot.motion.duration=room;
        }
        const {start,duration}=shot.motion;
        check(start+duration<=(cameraCues[i+1]?.time??doc.duration)-shot.time+1e-7,'movement exceeds shot duration');
        check(duration<=profile.range[1] || shot.reason?.trim(),'extended movement requires reason');
        if (shot.camera==='subjectTransfer') check(lead && shot.target && lead!==shot.target,'subjectTransfer target');
        if (shot.camera==='gentleArc') check(lead,'arc focus');
      }
      check((cameraCues[i+1]?.time??doc.duration)-shot.time>=.001,'shot duration');
      check(!shot.cut || (i>0 && !shot.blend),'cut cannot start the scene or blend');
      if(mode==='twoShotHold')check(lead && (shot.include??[]).some(id=>id!==lead),'twoShotHold needs include');
      if(mode==='detailInsert')check(objects.has(shot.focus),'detailInsert needs prop focus');
      if(i>0 && (mode==='detailInsert'||cameraCues[i-1].motion?.mode==='detailInsert'))
        check(shot.cut,'detail insert requires a motivated cut');
      if(['dampedFollow','actionTracking'].includes(mode))
        check(lead && !['objectToCharacterReveal','causeAndEffectTracking'].includes(shot.camera),'tracking focus');
      if(['insert','objectReveal'].includes(shot.camera))check(mode==='detailInsert','insert needs detailInsert');
    }
    if (shot.camera === 'twoCharacterTracking')
      check(cast.has(lead) && [shot.target, ...(shot.include ?? [])].some(id => id !== lead && cast.has(id)),
        'twoCharacterTracking needs a character partner');
    if (['objectToCharacterReveal','causeAndEffectTracking'].includes(shot.camera)) {
      check(lead && shot.target && shot.target !== lead, shot.camera + ' needs a separate target');
      if (shot.camera === 'objectToCharacterReveal')
        check(objects.has(lead) && cast.has(shot.target), 'objectToCharacterReveal needs prop focus and character target');
    }
    if (shot.framing === 'close') {
      check(shot.reason, 'close framing needs a reason');
      closeStart ??= shot.time;
      check((cameraCues[i+1]?.time ?? doc.duration) - closeStart <= 1.5 + 1e-7, 'close framing exceeds 1.5 seconds');
    } else closeStart = undefined;
  }
  if ('blueprint' in doc) {
    const shotAt = cameraTrack(doc);
    for (const beat of list(doc.blueprint, 64, 'blueprint')) {
      record(beat,'time world camera lighting needs'+(doc.polish?' until clip line':''),'blueprint beat');
      scalar(beat.time,0,doc.duration,'blueprint time');
      if('until' in beat)scalar(beat.until,beat.time+.001,doc.duration,'blueprint end');
      if('clip' in beat)check(doc.audio.some(c=>c.id===beat.clip && ['dialogue','narration'].includes(c.kind??'dialogue')),'blueprint voice clip');
      if('line' in beat)check(typeof beat.line==='string' && beat.line.trim() && beat.line.length<=240,'blueprint line');
      const label = 'blueprint at ' + beat.time;
      for (const field of ['world','lighting'])
        if (field in beat) check(beat[field] === doc[field],label + ' ' + field);
      if ('camera' in beat) check(beat.camera === shotAt(beat.time).value,label + ' camera');
      const needs = list(beat.needs,96,label + ' needs');
      check(needs.length,label + ' empty needs');
      for (const need of needs) {
        record(need,'id type anchor phase state action heldBy inFrame'+(doc.polish?' part emotion touchBy hand':''),label);
        if('part' in need)check(typeof need.part==='string' && need.part.trim() && need.part.length<=96,label+' part');
        if('emotion' in need)check(cast.has(need.id) && R.emotions.includes(need.emotion),label+' emotion');
        if('touchBy' in need || 'hand' in need)
          check(cast.has(need.touchBy) && need.anchor && ['L','R'].includes(need.hand),label+' touchBy');
        key(need.id,label + ' id');
        const subject = [...doc.props,...doc.characters].find(o=>o.id===need.id);
        const path = label + ' ' + need.id;
        check(subject,path + ' missing');
        if ('type' in need) check(need.type === (subject.type ?? subject.model),path + ' type');
        if ('anchor' in need) {
          key(need.anchor,path + ' anchor');
          check(objects.has(need.id),path + ' anchor');
        }
        if ('inFrame' in need) check(typeof need.inFrame === 'boolean',path + ' inFrame');
        if ('heldBy' in need) check(cast.has(need.heldBy) && objects.has(need.id),path + ' heldBy');
        for (const field of ['phase','state','action']) if (field in need) {
          const planned = doc.sequence.findLast(e=>e.time<=beat.time && e.actor===need.id && field in e);
          const initial = field==='action' && cast.has(need.id) ? 'idle' : subject[field];
          check(typeof need[field] === 'string' && need[field] === (planned?.[field] ?? initial),path + ' ' + field);
        }
      }
    }
  }
  const overlays = [];
  for (const e of list(doc.overlays ?? [], 128, 'overlays')) {
    record(e, 'time duration type target include before other', 'overlay');
    scalar(e.time, 0, doc.duration, 'overlay time');
    scalar(e.duration, .01, doc.duration - e.time + 1e-7, 'overlay duration');
    check(R.overlays.includes(e.type) && ids.has(e.target), 'overlay target');
    if (e.type === 'reactionBubble') check(cast.has(e.target), 'reaction subject');
    if (e.type === 'splitScreen') check(ids.has(e.other) && e.other !== e.target, 'split subject');
    else check(!('other' in e), 'overlay other');
    if (e.type === 'beforeAfter') scalar(e.before, 0, e.time, 'comparison time');
    else check(!('before' in e), 'overlay before');
    const include = list(e.include ?? [], 24, 'overlay include');
    check(include.every(id => ids.has(id)), 'overlay include');
    const slot = ['reactionBubble','magnify'].includes(e.type) ? 'inset' :
      ['arrow','highlight'].includes(e.type) ? e.type : 'panel';
    check(!overlays.some(o => o.slot === slot && o.time < e.time + e.duration &&
      e.time < o.time + o.duration), 'overlapping ' + slot);
    overlays.push({ ...e, include, slot });
  }
  doc.overlays = overlays.map(({slot, ...e}) => e);
  const release = new Map();
  doc.reactions = list(doc.reactions, 512, 'reactions').sort((a,b) => a?.time - b?.time).map((r, i) => {
    const p = 'reactions[' + i + ']';
    record(r, 'time actor emotion delay hold fade', p);
    const cue = { delay: .16, hold: .7, fade: .18, ...r };
    check(cast.has(cue.actor) && R.emotions.includes(cue.emotion), p);
    scalar(cue.time, release.get(cue.actor) ?? 0, doc.duration, p + '.time');
    scalar(cue.delay, 0, 5, p + '.delay');
    scalar(cue.fade, .01, 5, p + '.fade');
    scalar(cue.hold, 0, 600, p + '.hold');
    release.set(cue.actor, cue.time + cue.delay + cue.hold + 2 * cue.fade);
    return cue;
  });
  doc.audio = list(doc.audio, 128, 'audio').map((o, i) => {
    const p = 'audio[' + i + ']';
    record(o, 'time id kind actor duration gain reverb phonemes', p);
    const clip = { gain: 1, reverb: 0, kind: 'dialogue', duration: doc.duration - o.time, ...o };
    key(clip.id, p + '.id');
    scalar(clip.time, 0, doc.duration, p + '.time');
    scalar(clip.duration, 0.001, doc.duration - clip.time + 1e-7, p + '.duration');
    scalar(clip.gain, 0, 2, p + '.gain');
    scalar(clip.reverb, 0, 1, p + '.reverb');
    choices(clip, { kind: 'audio' }, p);
    if (clip.actor !== undefined) check(ids.has(clip.actor), p + '.actor');
    let prior = -1;
    clip.phonemes = list(clip.phonemes ?? [], 2048, p + '.phonemes').map((pair) => {
      check(
        cast.has(clip.actor) && Array.isArray(pair) && pair.length === 2 && R.phonemes.includes(pair[1]),
        p + '.phonemes',
      );
      scalar(pair[0], 0, clip.duration, p + '.phoneme time');
      check(pair[0] > prior, p + '.phoneme order');
      prior = pair[0];
      return pair;
    });
    return clip;
  });
  check(
    doc.sequence.filter((e) => e.effect || e.physics).length +
      doc.props.filter((p) => p.effect).length <=
      96,
    'effect budget',
  );
  validateActionMap(doc.actionMap,doc.duration);
  return {doc:structuredClone(doc),local};
}
export function track(rows, key, end, initial) {
  const items = rows.filter((e) => e[key] !== undefined);
  return (t) => {
    let lo = 0,
      hi = items.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (items[mid].time <= t) lo = mid + 1;
      else hi = mid;
    }
    const i = lo - 1,
      event = items[i],
      start = event?.time ?? 0;
    const span = Math.max(0.001, event?.duration ?? (items[lo]?.time ?? end) - start);
    const elapsed = t - start;
    return {
      event,
      value: event?.[key] ?? initial,
      previous: items[i - 1]?.[key] ?? initial,
      previousTime: items[i - 1]?.time,
      start,
      elapsed,
      span,
      u: clamp(elapsed / span),
    };
  };
}
// Absolute-time keys. An interrupted gesture starts at its sampled value,
// including when the editor visits that time for the first time in reverse.
function gesture(events, key, followBody=false) {
  const keys=[];
  for(const e of events){
    const target=e[key] ?? (followBody ? e.bodyTurn : undefined);
    if(target===undefined)continue;
    const start=keys.at(-1)?.sample(e.time) ?? 0;
    const span=Math.max(.24,e.fade??.46);
    const delay=followBody?.14:0;
    const length=followBody?.49:1;
    keys.push({time:e.time,sample:t=>start+(target-start)*smooth(((t-e.time)/span-delay)/length)});
  }
  return t=>keys.findLast(k=>k.time<=t)?.sample(t);
}
export function sequenceFor(doc, item) {
  const events = doc.sequence.filter((e) => e.actor === item.id);
  const head=events.some(e=>e.headTurn!==undefined) && gesture(events,'headTurn',true);
  const nod=doc.polish?.cutout && doc.polish.cutout.enabled!==false && gesture(events,'nod');
  // A new turn picks up every channel from its current value, even on a
  // seek in the middle of an interrupted reaction.
  const turns=[];
  for(const e of events)if(e.bodyTurn!==undefined){
    const start=turns.at(-1)?.sample(e.time)??[0,0,0,0];
    const span=Math.max(.24,e.fade??.46);
    turns.push({time:e.time,sample(t){
      const u=(t-e.time)/span;
      return [0,.14,.29,.4].map((delay,i)=>start[i]+(e.bodyTurn-start[i])*smooth((u-delay)/[.24,.49,.71,.76][i]));
    }});
  }
  const tracks = Object.entries({
    action: 'idle',
    emotion: item.emotion,
    move: item.at,
    phase: item.phase,
    state: item.state,
    physics: undefined,
    value: 0,
    phoneme: undefined,
    direction: undefined,
    gaze: undefined,
    lookAt: undefined,
    nod: undefined,
    blink: undefined,
    talk: undefined,
    tears: 0,
    sweat: 0,
    blush: 0,
  }).map(([k, v]) => [k, track(events, k, doc.duration, v)]);
  // Preserve the sampled start of an interrupted move, including after a seek.
  let previous,
    meters = 0;
  const paths = [];
  const moveTrack = tracks.find(([k]) => k === 'move')[1];
  for (const e of events.filter((e) => e.move)) {
    const next = moveTrack(e.time);
    const origin = previous ? previous.at(e.time) : item.at;
    if (previous) meters += distance(previous.origin, origin);
    const at = (t) => mix(origin, e.move, smooth((t - e.time) / next.span));
    previous = { origin, at, time: e.time, meters };
    paths.push(previous);
  }
  return (t) => {
    const result = Object.fromEntries(tracks.map(([k, sample]) => [k, sample(t)]));
    const turn=turns.findLast(e=>e.time<=t);
    if(turn)result.turn=turn.sample(t);
    if(head)result.headTurn=head(t);
    if(nod && result.nod.event)result.nod.value=nod(t);
    const path = paths.findLast((p) => p.time <= t);
    result.position = path ? path.at(t) : item.at;
    result.distance = path ? path.meters + distance(path.origin, result.position) : 0;
    result.action.id = resolveAction(result.action.value);
    return result;
  };
}
function distance(a, b) {
  return Math.hypot(...a.map((v, i) => b[i] - v));
}
function mix(a, b, u) {
  return a.map((v, i) => v + (b[i] - v) * u);
}
// Each beat owns a duration. Local event times are converted to one
// continuous clock so cuts do not reset placement, wardrobe or faces.
export function storyboard(setup, beats) {
  record(
    setup,
    'title fps seed lighting weather world dressing characters props locations connections quality continuousCamera preserveCharacters terrainBlending crowds',
    'setup',
  );
  const sequence = [],
    audio = [];
  const captions = [], reactions = [], overlays = [], stories = [];
  let duration = 0;
  for (const [i, beat] of list(beats, 256, 'beats').entries()) {
    const key = 'beat ' + i;
    record(beat, 'duration camera focus events audio captions reactions overlays stories', key);
    scalar(beat.duration, 0.1, 600, key + '.duration');
    if (beat.camera)
      sequence.push({
        time: duration,
        camera: beat.camera,
        ...(beat.focus ? { focus: beat.focus } : {}),
        duration: beat.duration,
      });
    const firstClip = audio.length;
    const absolute = time => {
      scalar(time, 0, beat.duration, key + '.time');
      return onClock(duration + time, setup.fps ?? 30);
    };
    for (const cue of list(beat.stories ?? [], 64, key))
      stories.push({ ...cue, times:list(cue.times, 6, key).map(absolute) });
    for (const [source, dest] of [
      [beat.events, sequence],
      [beat.audio, audio],
      [beat.captions, captions],
      [beat.reactions, reactions],
      [beat.overlays, overlays],
    ]) {
      for (const e of list(source ?? [], 128, key)) {
        const time = e.time ?? 0;
        if (dest === captions && e.clip !== undefined) {
          check(Number.isInteger(e.clip) && e.clip >= 0 && firstClip + e.clip < audio.length, key + '.clip');
          dest.push({ ...e, time, clip: firstClip + e.clip });
        } else {
          const cue = { ...e, time: absolute(time) };
          if (dest === overlays && 'before' in e) cue.before = absolute(e.before);
          dest.push(cue);
        }
      }
    }
    duration = onClock(duration + beat.duration, setup.fps ?? 30);
  }
  return validateScene({
    ...setup,
    duration,
    sequence: sequence.sort((a, b) => a.time - b.time),
    audio,
    captions, reactions, overlays, stories,
  });
}
export function cameraTrack(doc) {
  const sample = track(
    doc.sequence,
    'camera',
    doc.duration,
    doc.characters.length && !doc.locations ? 'cinematicDrift' : 'worldRoute',
  );
  return (t) => {
    const shot = sample(t);
    shot.id = resolveCamera(shot.value);
    return shot;
  };
}
