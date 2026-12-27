import { buildLocalProp } from './local-assets.mjs';
import { disposeAerial, seekSections } from '../world/aerial.mjs';
import * as T from 'three';
import { lightFaces } from '../src/face-shading.mjs';
import { swimmingActions, createCharacter } from '../src/index.mjs';
import { planCamera } from './camera-plan.mjs';
import { protectShot, storyMoves, transitions, transfer, anchorOf, lensClearance } from './story-camera.mjs';
import { continuousCamera, clearSight } from './continuous.mjs';
import { movement } from '../Camera-Presets/Camera-Kit.mjs';
import { createConnectedScene } from '../world/connections.mjs';
import { createWorld } from '../world/engine.mjs';
import { course } from '../src/adventure.mjs';
import { seaLevel } from '../world/weather.mjs';
import { library } from '../world/kit.mjs';
import { viewAt } from '../world/routes.mjs';
import { fitFrame, visibleBox, turnParallax } from '../director/timeline.mjs';
import { registry, lights } from './registry.mjs';
import { validateScene, resolveScene, track, sequenceFor } from './plan.mjs';
import { vessel, transferTrack } from './liquid.mjs';
import { phaseProp } from './phases.mjs';
import { prop } from './props.mjs';
import { animal } from './animals.mjs';
import { vehicle } from './vehicles.mjs';
import { appearance, dress } from './appearance.mjs';
import { simulate, effect } from './effects.mjs';
import { partnerContacts, carryTracks, defaultTarget, poseActor, propCue, solveContacts, presentToCamera } from './acting.mjs';
import { planRoutes, performancePlan } from './navigation.mjs';
import { stageDetail } from './stage-detail.mjs';
import { smooth } from './rig.mjs';
import { subjectPoint } from './composition.mjs';
import { describe, placementPlan } from './spatial.mjs';
import { analyzeEnvironment } from './environment.mjs';
import { reconcile } from './contacts.mjs';
import { dynamics } from './dynamics.mjs';
export { registry, validateScene, createConnectedScene };
export { storyboard } from './plan.mjs';

function lighting(scene, id, model) {
  const config = Object.hasOwn(lights, id) ? lights[id] : null;
  if (!config) return () => {};
  const [, color, base, position, fill] = config;
  const key = new T.PointLight(color, base, 11);
  key.position.fromArray(position);
  // In open fields the sun already lights the whole road. Keep the extra
  // midday key subtle so pale surfaces retain their colour.
  if (model.preset === 'farmland' && id === 'midday') key.intensity *= .27;
  if (model.room && id === 'flashlight') key.distance = 5;
  if (model.room && id === 'flickeringBulb') key.distance = 6;
  if (model.room && id === 'cinematicNight') {
    key.color.set(0xff9b58);
    key.position.set(-2.4,1.65,-2);
    key.intensity = 8;
    key.distance = 4.6;
  }
  scene.add(key);
  if (fill)
    for (const x of [-1, 1]) {
      const secondary = new T.PointLight(fill, base * 0.53, 9);
      secondary.position.set(2 * x, 3, -x);
      scene.add(secondary);
    }
  return (t) => {
    if (id === 'emergency') {
      key.color.set(Math.sin(3 * t) > 0 ? 0xe83329 : color);
      key.intensity = base * (0.65 + 0.35 * Math.sin(t * 6));
    }
    if (['flickeringBulb', 'fireIllumination', 'torchlight', 'fireplace', 'caustics'].includes(id))
      key.intensity = base * (1 + 0.17 * Math.sin(9 * t) + 0.08 * Math.cos(16 * t));
  };
}
function travelTrack(plan, desc, doc, base) {
  const point = (p) => [p.x + desc.at[0], desc.at[1], -p.s + desc.at[2]];
  const leg = {
    start: 0,
    end: doc.duration,
    byDistance: (d) => point(plan.profile(d)),
    at: (t) => {
      const p = plan.pose(t / doc.duration);
      return { total: plan.length, point: point(p), x: p.s };
    },
  };
  return (t) => {
    const sample = base(t),
      p = plan.pose(t / doc.duration);
    sample.position = point(p);
    sample.floor = p.y;
    sample.distance = p.s;
    sample.leg = leg;
    return sample;
  };
}
function makeItem(lib, world, desc, doc, parent, recipe) {
  const model = desc.model;
  const actor = model ? createCharacter(model, { portrait: desc.portrait, style:doc.polish?.characters,
    cutout:doc.polish?.cutout,
    costume:desc.costume, bodyShape:desc.bodyShape, detail:desc.detail }) : null;
  const asset = actor
    ? null
    : recipe ? buildLocalProp(lib,recipe)
    : registry.vehicles.includes(desc.type)
      ? vehicle(lib, desc.type, world.model)
      : registry.animals.includes(desc.type)
        ? animal(lib, desc.type)
        : desc.phase ? phaseProp(lib, desc.type) : desc.fill !== undefined ? vessel(desc.type) : prop(lib, desc.type);
  const root = (actor ?? asset).root;
  root.name = desc.id;
  root.userData.physicalId = desc.id;
  parent.add(root);
  const undress = actor ? dress(lib, actor, desc.costume, desc.accessories) : null;
  const trackEvents = doc.sequence.filter((e) => e.actor === desc.id);
  const immersion =
    actor && (world.model.water || world.model.sub)
      ? trackEvents
          .filter((e) => swimmingActions.includes(e.action))
          .map((e) => {
            const next = trackEvents.find((other) => other.time > e.time && other.action);
            return { start: e.time, end: next?.time ?? doc.duration };
          })
      : [];
  const look =
    desc.state !== 'clean' || immersion.length || trackEvents.some((e) => e.state)
      ? appearance(root,doc.polish && !actor?doc.seed+desc.id.length:undefined)
      : null;
  const baseSample = sequenceFor(doc, desc);
  const sampleAt = desc.traveler ? travelTrack(world.plan, desc, doc, baseSample) : baseSample;
  return {
    root,
    desc,
    actor,
    asset,
    sampleAt,
    attention: doc.polish && actor ? trackEvents.filter(e=>e.anchor).map(e=>({...e,
      end:Math.min(e.time+(e.duration??doc.duration),trackEvents.find(next=>next.action && next.time>e.time)?.time??doc.duration)})) : [],
    performance:doc.polish && actor ? {
      energy:({quiet:.65,steady:1,bold:1.32})[desc.temperament??'steady'],
      phase:[...desc.id].reduce((n,c)=>(n*31+c.charCodeAt(0))%997,doc.seed)*.19,
      gestures:trackEvents.filter(e=>['reach','pickUp','lift','throw','surprise','give','wave','jump'].includes(e.action)),
      hair:actor.head.getObjectByName('backHair'),
    }:null,
    links: [],
    update(t) {
      const s = (this.sample = this.sampleAt(t)),
        [x, y, z] = s.position;
      const floor = s.floor ?? world.ground(x, z);
      s.floorAtStart = floor;
      this.support = null;
      this.dynamicState = undefined;
      this.broken = false;
      root.userData.edgeContact=undefined;
      const base = desc.physical?.base || desc.physical?.size
        ? -this.physical.base.y*desc.scale
        : asset && !registry.vehicles.includes(desc.type) ? -asset.bounds.min.y * desc.scale : 0;
      root.visible = true;
      root.position.set(x, y + floor + base, z);
      root.rotation.set(0, desc.yaw, 0);
      if (desc.traveler && registry.vehicles.includes(desc.type)) {
        const a = world.plan.profile(s.distance - 0.8),
          b = world.plan.profile(s.distance + 0.8);
        root.rotation.order = 'YXZ';
        root.rotation.y += Math.atan2(b.x - a.x, -1.6);
        root.rotation.x = -Math.atan2(b.y - a.y, 1.6);
      }
      root.scale.setScalar(desc.scale);
      const immersed = immersion.findLast((e) => e.start <= t);
      if (immersed && swimmingActions.includes(s.action.value)) {
        const height = world.plan
          ? floor - 0.12 - 3 * world.position.sub
          : world.model.sub
            ? -2.5
            : seaLevel(x, z, t, world.model.amplitude);
        root.position.y = height + y - course(actor.profile).water * actor.profile.height * desc.scale;
      }
      if (look) {
        const state = s.state;
        const k = state.event?.fade ? smooth(state.elapsed / state.event.fade) : 1;
        if (immersed && t < immersed.end + 8 && (!state.event || state.start < immersed.start))
          look.apply('wet', t, 1 - smooth((t - immersed.end) / 8));
        else if (k < 1 && ['clean', 'dry', 'new'].includes(state.value))
          look.apply(state.previous, t, 1 - k);
        else look.apply(state.value, t, k);
      }
      if (asset) {
        asset.phase?.(s.phase.value);
        asset.at(t, propCue(this, t), s.distance);
        if (s.physics.value)
          simulate(
            root,
            s.physics.value,
            Math.min(s.physics.elapsed, s.physics.span),
            s.physics.u,
            floor + base,
          );
      }
      root.updateWorldMatrix(true, true);
    },
    dispose() {
      look?.dispose();
      undress?.();
      actor?.dispose();
      asset?.dispose();
      root.removeFromParent();
    },
  };
}
function cameraRig(doc, world, items) {
  const ride = doc.props.find((o) => o.traveler && registry.vehicles.includes(o.type));
  const follow = ride
    ? (items.get(ride.id).asset.bounds.getSize(new T.Vector3()).z * ride.scale) / 2
    : doc.characters.some((o) => o.traveler) || doc.props.some((o) => o.traveler);
  const moves = new Map(),
    route = new T.PerspectiveCamera();
  return (shot, aspect) => {
    if (world.plan && (shot.id === 'worldRoute' || registry.travelPresets.includes(shot.id))) {
      const cam = world.cameraAt(
        shot.time / doc.duration,
        aspect,
        shot.id === 'worldRoute' ? undefined : shot.id,
        follow,
      );
      if (shot.event.aperture !== undefined) cam.userData.aperture = shot.event.aperture;
      return cam;
    }
    if (shot.id === 'worldRoute') {
      const camera = viewAt(world.model, shot.u, aspect, route);
      camera.userData.aperture = shot.event.aperture ?? 0;
      return camera;
    }
    const target =
      items.get(shot.event?.focus ?? shot.event?.actor ?? doc.characters[0]?.id) ??
      items.values().next().value;
    const anchor = new T.Vector3();
    const story = storyMoves.includes(shot.id);
    if (story && target) {
      anchor.copy(anchorOf(target));
      if (transitions.includes(shot.id))
        anchor.lerp(anchorOf(items.get(shot.event.target)),transfer(shot.u));
      if (shot.id === 'twoCharacterTracking') {
        const partner = [shot.event.target, ...(shot.event.include ?? [])]
          .map(id => items.get(id)).find(row => row?.actor && row !== target);
        anchor.lerp(anchorOf(partner),.5);
      }
    } else if (target?.actor) target.actor.body.getWorldPosition(anchor);
    else if (target) target.root.getWorldPosition(anchor).y -= 1;
    const index = shot.start;
    if (!moves.has(index))
      moves.set(index, movement(shot.id, { duration: shot.span, portrait: story ? .08 : .42, seed: doc.seed }));
    const elapsed = shot.event.camera === 'punchlineHold' ? shot.span : Math.min(shot.span, shot.elapsed);
    const camera = moves.get(index).at(elapsed, aspect, anchor);
    if (story || (doc.cameraPolicy && target?.actor)) {
      if (shot.event.aperture !== undefined) camera.userData.aperture = shot.event.aperture;
      return camera;
    }
    const close = [
      'push',
      'punch',
      'zoom',
      'shoulder',
      'reactionCutIn',
      'focusAndPush',
      'rack',
    ].includes(shot.id);
    if (target?.actor) {
      if (shot.id === 'cinematicDrift') {
        const { action, direction } = target.sample;
        const turning = action.id === 'turnAround' || action.id === 'walkAway';
        turnParallax(camera, action.id, direction.value, turning ? action.u : direction.u);
      }
      target.actor.faceCamera(camera);
      const box = visibleBox(close ? target.actor.head : target.root);
      if (close) {
        const center = box.getCenter(new T.Vector3());
        const dir = camera.position.clone().sub(anchor);
        dir.y *= 0.13;
        camera.position.copy(center).add(dir.normalize().multiplyScalar(2.7));
        camera.lookAt(center);
        camera.updateMatrixWorld(true);
      }
      if (shot.id === 'dialogue' && items.get(shot.event?.target)?.actor) {
        box.union(visibleBox(items.get(shot.event.target).root));
        camera.lookAt(box.getCenter(new T.Vector3()));
        camera.updateMatrixWorld(true);
      }
      fitFrame(camera, box, close && doc.captions.length ? .14 : .045);
    } else if (target?.asset) {
      const box = target.asset.bounds.clone().applyMatrix4(target.root.matrixWorld);
      if (shot.id === 'reveal' && items.get(shot.event.actor)?.actor)
        box.union(visibleBox(items.get(shot.event.actor).root));
      const focus = box.getCenter(new T.Vector3());
      camera.position.y = Math.max(camera.position.y, focus.y + 0.46);
      camera.lookAt(focus);
      camera.updateMatrixWorld(true);
      fitFrame(camera, box, doc.captions.length ? .16 : .065);
    }
    if (target) {
      const center = target.actor
        ? target.actor.head.getWorldPosition(new T.Vector3())
        : target.root.getWorldPosition(new T.Vector3());
      const boxes = [];
      for (const other of items.values())
        if (other !== target && other.asset && other.root.visible && other.asset.bounds.max.y > 1.15) {
          boxes.push(
            other.asset.bounds.clone().applyMatrix4(other.root.matrixWorld).expandByScalar(0.1),
          );
        }
      if (world.set) {
        for (const box of world.set.walls)
          boxes.push(world.model.belowDeck ? box.clone().applyMatrix4(world.set.root.matrixWorld) : box);
      } else {
        // Stream the anchor's neighbourhood on first seek as well as replay.
        world.update(center, shot.time, shot.time / doc.duration);
        for (const tile of world.tiles.values())
          for (const b of tile.userData.solids) {
            if (b.max - b.min < 0.32) continue;
            boxes.push(
              new T.Box3(
                new T.Vector3(b.x - b.hx, b.min, b.z - b.hz),
                new T.Vector3(b.x + b.hx, b.max, b.z + b.hz),
              ),
            );
          }
      }
      if (!doc.cameraPolicy) clearSight(camera, center, boxes);
      camera.focus = Math.max(0.1, camera.position.distanceTo(center));
    }
    if (shot.event.aperture !== undefined) camera.userData.aperture = shot.event.aperture;
    return camera;
  };
}
export function createProduction(input, { radius = 1, shadows = true, direct, assets } = {}) {
  const {doc,local} = resolveScene(input,assets),
    performance = performancePlan(doc),
    scene = new T.Scene();
  const mood = Object.hasOwn(lights, doc.lighting) ? lights[doc.lighting][0] : doc.lighting;
  const world = (doc.locations ? createConnectedScene : createWorld)({
    ...(doc.locations ? doc : {}),
    preset: doc.world,
    localRoom:local.worlds.get(doc.world),
    weather: doc.weather === 'heavyRain' ? 'rain' : doc.weather,
    seed: doc.seed,
    radius,
    shadows,
    mood,
  });
  scene.add(world.root);
  scene.fog = world.fog;
  scene.background = world.fog.color;
  const lib = library(doc.seed, mood, world.model),
    mount = world.set?.mount ?? scene;
  const items = new Map(),
    fx = [],
    people = [],
    warnings = new Set();
  world.aerialLibrary=lib;
  const illuminate = lighting(scene, doc.lighting, world.model);
  let released = false, liquids, plan, detail;
  function dispose() {
    if (released) return;
    released = true;
    plan = undefined;
    liquids?.dispose();
    detail?.dispose();
    for (const f of fx) f.dispose();
    for (const row of items.values()) row.dispose();
    items.clear();
    disposeAerial(world);
    lib.dispose();
    world.dispose();
    scene.clear();
  }
  function spawn(id, subject, start, span, active) {
    const f = effect(id, doc.seed + fx.length);
    scene.add(f.root);
    f.root.userData.visualOnly = true;
    fx.push({
      dispose: f.dispose,
      update(t) {
        const o = items.get(subject);
        const source =
          o.actor && ['sweat', 'blush', 'tears', 'reaction'].includes(id)
            ? o.actor.head
            : (o.asset?.anchors.get('inside') ?? o.root);
        source.getWorldPosition(f.root.position);
        if (active && !active(o,t,f.root)) {
          f.root.visible = false;
          return;
        }
        f.at(t - start, span);
      },
    });
  }
  try {
    for (const item of [...doc.characters, ...doc.props]) {
      const row = makeItem(lib, world, item, performance, mount,local.props.get(item.type));
      row.physical = describe(row,registry.vehicles.includes(item.type));
      items.set(item.id, row);
      if (row.actor) people.push(row);
      // Allocate once per subject. Repeated seeks toggle a bounded set of effects.
      if (item.phase && ['rawChicken','rawMeat','rawFish'].includes(item.type)) {
        for (const [phase,id] of [['cooking','steam'],['burnt','smoke']]) {
          if (item.phase !== phase && !performance.sequence.some(e=>e.actor===item.id && e.phase===phase)) continue;
          spawn(id,item.id,0,doc.duration+.01,(o,t,root)=>{
            root.position.y += o.asset.bounds.max.y * item.scale;
            return o.sample.phase.value === phase;
          });
        }
      }
      if (row.actor && ['floodedBasement','sinkingShipInterior'].includes(doc.world)) {
        const water = world.set.root.getObjectByName('Rising water');
        spawn('ripples',item.id,0,doc.duration+.01,(o,t,root)=>{
          const leg = o.sample.move;
          if (!leg.event || leg.elapsed >= leg.span) return false;
          const floor = root.position.y;
          root.position.y = water ? water.getWorldPosition(new T.Vector3()).y + .017 :
            seaLevel(root.position.x,root.position.z,t,world.model.amplitude);
          root.scale.setScalar(.38);
          return root.position.y >= floor;
        });
      }
      if (item.effect) spawn(item.effect, item.id, 0, doc.duration + 0.01);
    }
    for (const e of performance.sequence) {
      if (e.action) {
        const target = defaultTarget(e, items);
        if(e.anchor && !target?.asset?.anchors.has(e.anchor))throw RangeError('Missing reach anchor '+e.anchor+' on '+e.target);
        if(e.trace){
          const local=target.root.worldToLocal(target.asset.anchors.get(e.anchor).getWorldPosition(new T.Vector3()));
          if(target.asset.bounds.distanceToPoint(local)>.035)throw RangeError('Paint anchor outside prop bounds');
        }
        if (target?.physical.interactions && !target.physical.interactions.includes(e.action) && e.target)
          throw RangeError('Unsupported interaction '+e.action+' with '+target.desc.id);
        if (target) target.links.push(e);
      }
      if (e.effect) spawn(e.effect, e.target ?? e.actor, e.time, e.duration ?? 1.2);
      if (registry.effects.includes(e.physics)) spawn(e.physics, e.actor, e.time, e.duration ?? 1.5);
    }
    carryTracks(performance, items);
    const environment = analyzeEnvironment(world,scene,items);
    if(doc.polish)detail=stageDetail(doc,world,mount,items);
    const place = placementPlan(items,environment);
    const simulation = dynamics(doc,items,world,mount,people);
    liquids = transferTrack(performance, items, scene);
    planRoutes(doc, items, world);
    const setDoors = doc.sequence.filter(
      (e) => !e.target && ['openDoor', 'closeDoor', 'openWindow', 'closeWindow'].includes(e.action),
    );
    const cueAt = track(doc.sequence, 'cue', doc.duration, 0),
      exposure = track(doc.sequence, 'exposure', doc.duration, world.lighting.exposure);
    const makeCamera = () => continuousCamera(doc, cameraRig(doc, world, items), stage);
    let selectCamera = makeCamera();
    const count = Math.ceil(doc.duration * doc.fps);
    function stage(t, speech) {
      if (released) throw Error('Production disposed');
      if (!Number.isFinite(t) || t < 0 || t > doc.duration) throw RangeError('Invalid sample');
      const cue = cueAt(t),
        u = t / doc.duration;
      const door = setDoors.findLast((e) => e.time <= t);
      const doorMotion = door ? smooth((t - door.time) / (door.duration ?? 1.35)) : 0;
      const implicit = door
        ? door.action.startsWith('close')
          ? 1 - doorMotion
          : doorMotion
        : undefined;
      const control = cue.event
        ? cue.previous + (cue.value - cue.previous) * smooth(cue.elapsed / (cue.event.duration ?? 0.64))
        : implicit;
      warnings.clear();
      world.set?.seek?.(t, u, control);
      for (const row of items.values()) row.update(t);
      place(people,t);
      for (const row of people) poseActor(row, t, doc, items, speech, world);
      solveContacts(people, world, warnings);
      if(doc.actionMap)partnerContacts(doc,items,t,warnings);
      place(people,t,true);
      simulation.apply(t);
      liquids.seek(t, warnings);
      return { u, control };
    }
    let planning=false;
    const dirty=new Set();
    let revision=0;
    function sampleFrame(t, aspect, speech, capture=false, collect) {
      if (released) throw Error('Production disposed');
      if (!Number.isFinite(t) || t < 0 || t > doc.duration || !Number.isFinite(aspect) || aspect <= 0)
        throw RangeError('Invalid sample');
      // The spline reads up to two future control poses at 8 Hz. Prepare
      // their physics as well, before any camera pose enters the cache.
      if (!capture) simulation.prepare(Math.min(doc.duration,t+.25),stage,
        time=>sampleFrame(time,aspect,undefined,true));
      const camera = capture
        ? continuousCamera(doc,cameraRig(doc,world,items),stage)(t,aspect)
        : selectCamera(t, aspect);
      const { u, control } = stage(t, speech);
      if (direct) {
        direct({ camera, time: t, items, scene, world, aspect, environment });
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld(true);
        if (
          !camera.matrixWorld.elements.every(Number.isFinite) ||
          !camera.projectionMatrix.elements.every(Number.isFinite)
        )
          throw RangeError('Invalid episode camera');
      }
      if (direct) place(people,t,true,true);
      const repairs = reconcile(items,people,world,mount,doc,t);
      let stability;
      if (doc.cameraPolicy) {
        if (!(camera.fov > 0 && camera.fov < 178 && camera.zoom > 0 && camera.near > 0 && camera.far > camera.near))
          throw RangeError('Invalid story camera lens at '+t);
        if (collect) return collect(camera);
        if (plan && !capture) stability=plan.apply(camera,t);
        else protectShot(doc, items, camera, t);
        lensClearance(camera,world,repairs);
        if(stability) plan.finish(camera,t,stability);
      }
      illuminate(t);
      for (const f of fx) f.update(t);
      if(stability?.flight)camera.userData.aerial=true;
      else delete camera.userData.aerial;
      seekSections(world,stability?.flight,t);
      world.update(camera.position, t, u, control);
      detail?.update(t);
      for (const row of people) {
        row.actor.faceCamera(camera);
        presentToCamera(row, camera);
      }
      for (const row of people) {
        const { lookAt, gaze } = row.sample;
        row.eyeTarget = null;
        row.eyeWeight=0;
        const touch=row.attention.findLast(e=>e.time<=t+.18);
        if(touch && t<touch.end+.12 &&
            (!lookAt.event || lookAt.start<touch.time) && (!gaze.event || gaze.start<touch.time)){
          const node=items.get(touch.target).asset.anchors.get(touch.anchor);
          if(!node)throw RangeError('Missing reach anchor '+touch.anchor+' on '+touch.target);
          row.eyeTarget=node.getWorldPosition(new T.Vector3());
          row.eyeWeight=smooth((t-touch.time+.18)/.15)*smooth((touch.end+.12-t)/.12);
          row.actor.aimEyes(row.eyeTarget,row.eyeWeight);
          continue;
        }
        if (!lookAt.event || (gaze.event && gaze.start >= lookAt.start)) continue;
        const point = subjectPoint(items.get(lookAt.value));
        const weight = smooth(lookAt.elapsed / Math.max(.001, lookAt.event.fade ?? .14));
        const previous = weight < 1 && lookAt.previousTime > (gaze.event?.time ?? -1)
          ? subjectPoint(items.get(lookAt.previous)) : undefined;
        row.eyeTarget = point;
        row.eyeWeight=weight;
        row.actor.aimEyes(point, weight, previous);
      }
      if (world.plan) {
        const shot = doc.sequence.findLast((e) => e.camera && e.time <= t);
        if (shot?.camera === 'hiddenTransition')
          world.lighting.passage = smooth((world.position.s - world.position.link.mid + 2) / 4);
      }
      scene.updateMatrixWorld(true);
      lightFaces(scene, people, world.lighting.grade);
      for (const beat of doc.blueprint ?? []) {
        const sample = Math.min(count-1, Math.ceil(beat.time*doc.fps-1e-7));
        if (Math.abs(beat.time-t) > 1e-7 && Math.abs(sample-t*doc.fps) > 1e-7) continue;
        for (const need of beat.needs) {
          const item = items.get(need.id);
          const label = 'Blueprint ' + need.id;
          if (need.anchor && !item.asset?.anchors.has(need.anchor))
            warnings.add(label + ' missing anchor ' + need.anchor);
          if (need.heldBy) {
            const owner = items.get(need.heldBy);
            if (owner.held?.object !== item || !item.asset.anchors.has('grip')) warnings.add(label + ' not held by ' + need.heldBy);
            else {
              const point = (owner.held.hand === 'L' ? owner.actor.left : owner.actor.right).hand.getWorldPosition(new T.Vector3());
              if (owner.held.hand === 'both') point.lerp(owner.actor.left.hand.getWorldPosition(new T.Vector3()),.5);
              if (point.distanceTo(item.asset.anchors.get('grip').getWorldPosition(new T.Vector3())) > .14)
                warnings.add(label + ' lost contact with ' + need.heldBy);
            }
          }
          if (need.inFrame) {
            const point = (item.asset?.anchors.get(need.anchor)?.getWorldPosition(new T.Vector3()) ??
              subjectPoint(item)).project(camera);
            if (!item.root.visible || !point.toArray().every(x=>Math.abs(x)<=1))
              warnings.add(label + ' outside frame or hidden');
          }
        }
      }
      for (const row of people) {
        const p = row.actor.body.getWorldPosition(new T.Vector3());
        for (const other of items.values()) {
          if (!other.asset || !other.root.visible || other === row.target || other === row.held?.object)
            continue;
          const local = other.root.worldToLocal(p.clone());
          const bounds = other.asset.bounds;
          if (
            local.x > bounds.min.x &&
            local.x < bounds.max.x &&
            local.z > bounds.min.z &&
            local.z < bounds.max.z &&
            local.y < bounds.max.y &&
            local.y + 1.8 / other.desc.scale > bounds.min.y
          )
            warnings.add(row.desc.id + ' overlaps ' + other.desc.id + '. Check the blocking.');
        }
        // Below-deck collision boxes follow the local floor, even when it lists.
        const floorPoint = world.model.belowDeck ? world.set.mount.worldToLocal(p.clone()) : p;
        if (
          (!world.model.location || world.model.districtName || world.model.belowDeck) &&
          Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 25 &&
          world.blocked(floorPoint.x, floorPoint.y + 0.1, floorPoint.z)
        )
          warnings.add(row.desc.id + ' overlaps scenery');
      }
      const light = exposure(t);
      const ev =
        light.previous +
        (light.value - light.previous) * smooth(light.elapsed / (light.event?.fade || 0.8));
      const caption = doc.captions.findLast(c => t >= c.time && t < c.time + c.duration);
      const overlays = doc.overlays.filter(e => t >= e.time && t < e.time + e.duration);
      return { scene, camera, caption, overlays, repairs, time: t, stability,
        lighting: { ...world.lighting, exposure: ev, polish: !!doc.polish }, warnings: [...warnings] };
    }
    function seek(time,aspect=9/16,speech){
      if(planning) throw Error('Recursive camera planning');
      if(released) throw Error('Production disposed');
      if(!Number.isFinite(time)||time<0||time>doc.duration||!Number.isFinite(aspect)||aspect<=0)
        throw RangeError('Invalid sample');
      if(doc.stability && (plan?.aspect!==aspect || dirty.size)){
        planning=true;
        try{
          const reuse=plan?.aspect===aspect?plan.excluding(dirty):[];
          plan=planCamera(doc,items,aspect,(t,collect)=>sampleFrame(t,aspect,undefined,false,collect),reuse,world);
          dirty.clear();
        }finally{planning=false}
      }
      return sampleFrame(time,aspect,speech);
    }
    function frame(i, aspect) {
      if (!Number.isInteger(i) || i < 0 || i >= count) throw RangeError('Invalid frame');
      return seek(i / doc.fps, aspect);
    }
    function invalidateCameraPlan(time){
      if(planning)throw Error('Cannot invalidate while planning');
      if(time===undefined){selectCamera=makeCamera();plan=undefined;dirty.clear();revision++;return}
      if(!Number.isFinite(time)||time<0||time>doc.duration)throw RangeError('Invalid edit time');
      revision++;
      selectCamera=makeCamera();
      if(plan)dirty.add(doc.sequence.findLast(e=>e.cut && e.time<=time)?.time??0);
    }
    return { doc, scene, world, items, seek, frame, count, dispose, environment, invalidateCameraPlan,
      get cameraRevision(){return revision} };
  } catch (error) {
    dispose();
    throw error;
  }
}
