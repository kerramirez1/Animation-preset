import {actionCheck,requireActions} from './action-check.mjs';
import { connected } from './connected-camera.mjs';
import { aerialProfiles } from '../Camera-Presets/Camera-Kit.mjs';
import * as T from 'three';
import { auditConnections } from '../world/connection-check.mjs';
import { createProduction } from './runtime.mjs';
import { captionLayout } from './composition.mjs';
import { stabilityCheck, cameraLimits } from './stability-check.mjs';
import { polishCheck } from './polish-check.mjs';
import { physicsCheck, requirePhysics } from './physics-check.mjs';
import { allowed } from './contacts.mjs';

function checkFace(session, item, camera, issue, mask, panel) {
  const cover=new Set();
  panel?.traverseVisible(node=>{if(node.isMesh)cover.add(node)});
  let covered=false;
  const { head } = item.actor, id = item.desc.id;
  const center = head.getWorldPosition(new T.Vector3());
  const normal = new T.Vector3(0,0,1).transformDirection(head.matrixWorld);
  if (normal.dot(camera.position.clone().sub(center).normalize()) < .65) issue(id + ' face turned away');
  const eyes = [];
  head.traverseVisible(node => { if (node.name === 'Eye socket') eyes.push(node); });
  if (eyes.length !== 2) return issue(id + ' missing eye sockets');
  const meshes = [];
  if (session.doc.cameraPolicy) {
    session.scene.traverseVisible(m => {
      if (!m.isMesh || m.userData.cutoutInk || !m.material.visible || !m.material.depthWrite || m.material.opacity < .5) return;
      for (let n=m; n; n=n.parent) if (n===item.root) return;
      meshes.push(m);
    });
  } else for (const other of session.items.values()) {
    if (other === item) continue;
    other.root.traverseVisible(m => {
      if (m.isMesh && !m.userData.cutoutInk && m.material.depthWrite && m.material.visible) meshes.push(m);
    });
  }
  const ray = new T.Raycaster();
  for (const eye of eyes) {
    const point = eye.getWorldPosition(new T.Vector3());
    const screen = point.clone().project(camera);
    if (Math.max(Math.abs(screen.x), Math.abs(screen.y), Math.abs(screen.z)) > 1) {
      issue(id + ' eyes outside frame');
      break;
    }
    const delta = point.sub(camera.position);
    ray.far = delta.length() - .01;
    ray.set(camera.position, delta.normalize());
    const hits=ray.intersectObjects(meshes,false);
    if(cover.has(hits[0]?.object))covered=true;
    if (hits.some(hit=>!cover.has(hit.object))) {
      issue(id + ' eyes obscured');
      break;
    }
  }
  if (mask) {
    const {pixels, width, height} = mask;
    const point = center.project(camera);
    const x = Math.floor((point.x+1)*width/2), y = Math.floor((point.y+1)*height/2);
    let visible = false;
    for (let j=Math.max(0,y-4);j<=Math.min(height-1,y+4);j++)
      for (let i=Math.max(0,x-4);i<=Math.min(width-1,x+4);i++)
        if (pixels[4*(j*width+i)+2] > 127) visible = true;
    if (!visible && !covered) issue(id + ' face missing from visibility mask');
  }
  if (item.eyeTarget && (session.doc.polish ? item.eyeWeight>=1 :
      item.sample.lookAt.elapsed > (item.sample.lookAt.event?.fade ?? .14))) {
    const goal = head.worldToLocal(item.eyeTarget.clone());
    const gaze = (eyes[0].position.x + eyes[1].position.x) / 2;
    if (Math.abs(goal.x) > .18 && goal.x * gaze < -.002) issue(id + ' gaze misses target');
  }
}

// Audit only the supplied scene. No files, URLs or scripts from the scene
// are executed. Reports use the same sampler as the interactive player.
export function inspectScene(doc, { stride = 1, aspect = 9 / 16, direct, assets } = {}) {
  if (!Number.isInteger(stride) || stride < 1 || stride > 120) throw RangeError('Invalid sample stride');
  const p = createProduction(doc, { shadows: false, direct, assets });
  try {
    const audit = animationCheck(p);
    const route = p.world.plan ? auditConnections(p.world) : undefined;
    const samples = new Set();
    for (let i = 0; i < p.count; i += stride) samples.add(i);
    for (const beat of p.doc.blueprint ?? [])
      samples.add(Math.min(p.count-1,Math.ceil(beat.time*p.doc.fps-1e-7)));
    for (const cue of p.doc.sequence) if (cue.cut) {
      const next=Math.ceil(cue.time*p.doc.fps);
      if (next>0) samples.add(next-1);
      if (next<p.count) samples.add(next);
    }
    for (const i of [...samples].sort((a,b)=>a-b)) audit.read(p.frame(i, aspect), i);
    for (const t of extraSamples(p)) audit.checkPoint(p.seek(t,aspect),t);
    return { ...audit.summary(), ...(route ? { route } : {}) };
  } finally {
    p.dispose();
  }
}

// Check the same final transforms as playback, including custom direct() changes.
export function checkStoryCamera(doc, direct, assets) {
  const result = inspectScene({...doc,cameraPolicy:'story'},{direct,assets});
  return requireDelivery(result);
}
export function extraSamples(p) {
  const times=new Set();
  const shots=p.doc.sequence.filter(e=>e.camera);
  for(const [i,k] of shots.entries())if(p.doc.stability&&(connected(k.camera)||k.camera.startsWith('verticalCutaway'))){
    const m=k.motion,end=shots[i+1]?.time??p.doc.duration;
    const start=k.time+(m.hold??m.start),stop=m.duration?start+m.duration:end-m.settle;
    for(const at of [k.time,start,(start+stop)/2,stop,end])for(const dt of [-1e-6,0,1e-6])
      if(at+dt>=0&&at+dt<p.doc.duration)times.add(at+dt);
    for(let j=Math.floor(start*p.doc.fps);j<stop*p.doc.fps;j++)times.add((j+.5)/p.doc.fps);
    if(m.panel){
      const edit=k.time+m.edit;
      for(const dt of [-m.window,-.5/p.doc.fps,-1e-7,0,1e-7,.5/p.doc.fps,m.window])times.add(edit+dt);
    }
  }
  for(const {time,cut} of p.doc.sequence) if (cut && time>0) {
    times.add(Math.max(0,time-1e-7));
    times.add(time);
  }
  for(const beat of p.doc.blueprint??[]){
    times.add(beat.time);
    if(beat.until!==undefined)times.add(beat.until-1e-7);
  }
  if(p.doc.polish)for(const e of p.doc.sequence)if(e.anchor){
    const next=p.doc.sequence.find(k=>k.actor===e.actor && k.action && k.time>e.time);
    const span=e.duration??(next?.time??p.doc.duration)-e.time;
    times.add(e.time+span*.45);
  }
  return [...times].sort((a,b)=>a-b);
}
export function requireDelivery(result) {
  if(result.unplannedConnected)throw Error('Connected camera delivery requires stability version 1 and a measured path.');
  if(result.unplannedFlight)throw Error('Aerial delivery requires stability version 1 and full camera clearance checks.');
  if (!result.physics.complete) throw Error('Full-frame Physics Check required for delivery.');
  const story=result.polish?.findings.filter(f=>f.severity==='CRITICAL')??[];
  if(story.length)throw Error('Story checks blocked delivery\n'+story.slice(0,12)
    .map(f=>'Frame '+f.frame+' '+f.code+' '+f.id+' '+f.repair).join('\n'));
  const critical=result.stability?.findings.filter(f=>f.severity==='CRITICAL')??[];
  if(critical.length)throw Error('Camera stability blocked delivery\n'+critical.slice(0,12)
    .map(f=>'Frame '+f.frame+' '+f.code+' '+(f.subject??'camera')+' '+f.repair).join('\n'));
  const failures = result.notes.filter(n =>
    /camera change|Camera intersects|eyes obscured|eyes outside|head outside|face turned away|missing eye sockets|outside frame|Caption overlaps|required subject|abrupt acceleration/i.test(n.message));
  if (failures.length)
    throw Error('Camera preflight failed\n'+failures.slice(0,12).map(n=>
      'Frame '+n.firstFrame+' ('+(n.firstFrame/result.fps).toFixed(3)+'s) '+n.message).join('\n'));
  requirePhysics(result.physics);
  requireActions(result.actions);
  if (result.route?.issues.length)
    throw Error('Connected route failed — '+result.route.issues[0].message);
  return result.camera;
}

export function animationCheck(p) {
  const physics = physicsCheck(p);
  const actions = actionCheck(p);
  const stability=p.doc.stability?stabilityCheck(p):undefined;
  const polish=p.doc.polish?polishCheck(p):undefined;
  const notes = new Map();
  const feet = new Map(),
    metrics = { peakSpeed: 0, peakPan: 0, peakZoom: 0, peakAcceleration: 0, cuts: 0 };
  const actors = [...p.items.values()].filter((item) => item.actor);
  const cuts = p.doc.sequence.filter((e) => e.cut);
  let previous,
    frames = 0;
  const report = (message, i) => {
    const entry = notes.get(message) ?? { message, firstFrame: i, lastFrame: i, frames: 0 };
    entry.lastFrame = i;
    entry.frames++;
    notes.set(message, entry);
  };
  const route = p.world.plan;
  const transforms = new Map();
  let previousLight, priorIndex;
  return {
    checkPoint(frame,t) {
      const i=Math.min(p.count-1,Math.floor(t*p.doc.fps));
      physics.read(frame,i,true);
      stability?.read(frame,i,captionLayout(p,frame),true);
      polish?.read(frame,i,captionLayout(p,frame),true);
    },
    read(frame, i, mask) {
      physics.read(frame,i);
      const stride = priorIndex == null ? 1 : i - priorIndex;
      priorIndex = i;
      frames++;
      const layout = captionLayout(p, frame);
      actions.read(frame,i,layout);
      stability?.read(frame,i,layout);
      polish?.read(frame,i,layout);
      if (layout?.conflicts.length) report('Caption overlaps ' + layout.conflicts.join(', '), i);
      for (const message of frame.warnings) report(message, i);
      if (!frame.camera.matrixWorld.elements.every(Number.isFinite))
        throw Error('Invalid camera on frame ' + i);
      const shot = p.doc.sequence.findLast((e) => e.camera && e.time <= i / p.doc.fps);
      const { camera } = frame,
        time = i / p.doc.fps;
      const eye = camera.position.clone(),
        rotation = camera.quaternion.clone();
      const cut = previous && cuts.some((e) => e.time > previous.time && e.time <= time);
      let velocity;
      if (cut) metrics.cuts++;
      if (previous && !cut) {
        const dt = time - previous.time;
        velocity = eye.clone().sub(previous.eye).divideScalar(dt);
        const speed = velocity.length(),
          pan = (rotation.angleTo(previous.rotation) * 180) / Math.PI / dt,
          zoom = Math.abs(camera.getEffectiveFOV() - previous.fov) / dt;
        metrics.peakSpeed = Math.max(metrics.peakSpeed, speed);
        metrics.peakZoom = Math.max(metrics.peakZoom, zoom);
        metrics.peakPan = Math.max(metrics.peakPan, pan);
        if (previous.velocity)
          metrics.peakAcceleration = Math.max(
            metrics.peakAcceleration,
            velocity.distanceTo(previous.velocity) / dt,
          );
        if (p.doc.cameraPolicy && previous.velocity && velocity.distanceTo(previous.velocity)/dt > cameraLimits.acceleration)
          report('Camera abrupt acceleration',i);
        if (speed > cameraLimits.speed || pan > cameraLimits.pan || zoom > cameraLimits.lens) report('Fast camera change', i);
      }
      previous = { eye, rotation, fov: camera.getEffectiveFOV(), velocity, time };
      const localEye=p.world.set?.root?.worldToLocal(eye.clone()) ?? eye;
      if (p.world.blocked(localEye.x, localEye.y - 0.07, localEye.z, 0.08, 0.14))
        report('Camera intersects scenery', i);
      for (let a = 0; a < actors.length; a++)
        for (const b of actors.slice(a + 1)) {
          const first = actors[a];
          if (first.target === b || b.target === first) continue;
          if (first.root.position.distanceTo(b.root.position) < 0.33 * (first.desc.scale + b.desc.scale))
            report(first.desc.id + ' overlaps ' + b.desc.id, i);
        }
      if (
        route &&
        previousLight !== undefined &&
        !cut &&
        Math.abs(frame.lighting.exposure - previousLight) > 0.12 * stride
      )
        report('Abrupt exposure change', i);
      previousLight = frame.lighting.exposure;
      const required = camera.userData.story?.required;
      for (const id of required ?? [])
        if (!p.items.get(id)?.root.visible) report(id+' missing required subject',i);
      for (const [id, item] of p.items) {
        if (route || item.actor) {
          const point = item.root.getWorldPosition(new T.Vector3()),
            prior = transforms.get(id);
          if (prior && !cut && point.distanceTo(prior) > Math.max(0.65, (16 * stride) / p.doc.fps))
            report(id + ' position jump', i);
          if (route && item.asset && !item.root.visible) report(id + ' missing from route', i);
          transforms.set(id, point);
        }
        if (!item.root.matrixWorld.elements.every(Number.isFinite))
          throw Error('Invalid transform on ' + id + ' at ' + i);
        if (item.asset) {
          const bbox = item.asset.bounds.clone().applyMatrix4(item.root.matrixWorld);
          if (bbox.containsPoint(eye)) report('Camera intersects ' + id, i);
          if ((required ? required.includes(id) : shot?.focus === id) &&
            !(frame.stability?.detail && shot.focus===id)) {
            const v = bbox.getCenter(new T.Vector3()).project(camera);
            if (Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) > 1)
              report(id + ' center outside frame', i);
          }
        }
        if (item.actor) {
          const held = item.held;
          if (held?.object?.asset?.anchors.has('grip') && item.sample.action.u > 0.55 && item.sample.action.value !== 'throw') {
            const hand = held.hand === 'L' ? item.actor.left.hand : item.actor.right.hand;
            const point = hand.getWorldPosition(new T.Vector3());
            if (held.hand === 'both')
              point.lerp(item.actor.left.hand.getWorldPosition(new T.Vector3()), 0.5);
            if (
              point.distanceTo(held.object.asset.anchors.get('grip').getWorldPosition(new T.Vector3())) >
              0.14
            )
              report(id + ' lost contact with ' + held.object.desc.id, i);
          }
          for (const side of ['left', 'right']) {
            const key = id + '/' + side,
              foot = item.actor[side].foot,
              point = foot.getWorldPosition(new T.Vector3());
            p.world.set?.mount.worldToLocal(point);
            const last = feet.get(key);
            if (item.sample.leg && foot.position.y < 0.006 && time <= item.sample.leg.end) {
              if (
                last &&
                last.step === item.sample.plantedStep &&
                Math.hypot(last.x - point.x, last.z - point.z) > (0.44 * stride) / p.doc.fps + 0.007
              )
                report(id + ' ' + side + ' foot sliding', i);
              feet.set(key, { x: point.x, z: point.z, step: item.sample.plantedStep });
            } else feet.delete(key);
          }
        }
        if (item.actor && (required ? required.includes(id) : (shot?.focus ?? shot?.actor ?? p.doc.characters[0].id) === id)) {
          if (required) for (const limb of [item.actor.left,item.actor.right]) {
            const base=limb.foot.getWorldPosition(new T.Vector3()).project(camera);
            if (Math.max(Math.abs(base.x),Math.abs(base.y),Math.abs(base.z))>1)
              report(id+' foot outside frame',i);
          }
          const head = item.actor.head
            .getWorldPosition(frame.camera.position.clone())
            .project(frame.camera);
          if (head.z > 1 || head.z < -1 || Math.abs(head.x) > 1 || Math.abs(head.y) > 1)
            report(id + ' head outside frame', i);
          else checkFace(p, item, camera, msg => {
            if (msg.endsWith('eyes obscured') && allowed(p.doc,time,'occlusion','camera',id)) return;
            report(msg,i);
          }, mask, shot?.motion?.panel && shot.focus===id &&
            Math.abs(time-shot.time-shot.motion.edit)<=shot.motion.window
              ? p.world.aerial?.anchors.get(shot.motion.panel) : undefined);
        }
      }
      return [...notes.values()].filter(note => note.lastFrame === i).map(n => n.message);
    },
    summary() {
      return {
        duration: p.doc.duration, fps: p.doc.fps, totalFrames: p.count, sampledFrames: frames,
        ...(!stability&&p.doc.sequence.some(s=>connected(s.camera))?{unplannedConnected:true}:{}),
        ...(!stability&&p.doc.sequence.some(s=>Object.hasOwn(aerialProfiles,s.camera))?{unplannedFlight:true}:{}),
        camera: metrics, notes: [...notes.values()], physics: physics.summary(), actions: actions.summary(),
        ...(stability?{stability:stability.result(metrics,frames===p.count)}:{}),
        ...(polish?{polish:polish.summary()}:{}),
      };
    },
  };
}
