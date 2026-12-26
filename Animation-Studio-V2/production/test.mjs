import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { createProduction, registry as R, validateScene } from './runtime.mjs';
import { inspectScene } from './inspect.mjs';
import { episode, direct } from '../Episode-Template/main.mjs';
import { findPath } from './navigation.mjs';
import { renderFrames, shutterSamples } from './render.mjs';
import { storyboard, sequenceFor } from './plan.mjs';
import { mouthLevel, activeCues } from './audio.mjs';
import { prop } from './props.mjs';
import { placeOnSurface } from './food.mjs';
import { vehicle } from './vehicles.mjs';
import { animal } from './animals.mjs';
import { effect, simulate } from './effects.mjs';
import { library } from '../world/kit.mjs';
import { createConnectedScene } from '../world/connections.mjs';
import { auditConnections } from '../world/connection-check.mjs';
import { planConnections } from '../world/connection-plan.mjs';
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const sample = (n) => JSON.parse(read('../Productions/Episode-00' + n + '/scene.json'));
const vec = (o) => o.getWorldPosition(new T.Vector3());
test('Lantern courtyard restores the broken seal when scrubbing back before the impact', async () => {
  const {episode,direct}=await import('../Episode-Lantern/main.mjs');
  const p=createProduction(episode,{direct});
  try {
    p.seek(.3);
    const stone=p.scene.getObjectByName('Seal segment 0');
    const first=vec(stone);
    p.seek(10.9);
    assert.ok(vec(stone).distanceTo(first)>.1);
    p.seek(4);
    assert.ok(vec(stone).distanceTo(first)<1e-5);
  } finally {p.dispose();}
});
test('Lantern impacts follow the clash and settle on reverse seeks', async () => {
  const {episode,direct}=await import('../Episode-Lantern/main.mjs');
  const p=createProduction(episode,{direct});
  try {
    const lightAt=t=>{
      p.seek(t);
      const light=p.scene.getObjectByName('Blade flash');
      assert.ok(light?.isPointLight);
      return light.intensity;
    };
    assert.equal(lightAt(2),0);
    const peak=lightAt(9.2);
    assert.ok(peak>lightAt(3));
    assert.equal(lightAt(11.8),0);
    assert.equal(lightAt(9.2),peak);
  } finally {p.dispose();}
});
test('Lantern benchmark preserves blade contact, cast identity and a stable reverse seek', async () => {
  const {episode,direct} = await import('../Episode-Lantern/main.mjs');
  const p = createProduction(episode,{direct});
  try {
    const blade=id=>p.items.get(id).asset.anchors;
    const point=id=>vec(blade(id).get('grip'));
    const first=blade('river');
    for (const t of [3,6,9.2,3]) {
      const f=p.seek(t,9/16);
      assert.deepEqual(f.warnings,[]);
      assert.equal(blade('river'),first);
      for(const [id,actor,side] of [['river','aya','right'],['flame','nico','left']]){
        assert.ok(point(id).distanceTo(vec(p.items.get(actor).actor[side].hand))<.002);
        const segment=new T.Line3(point(id),vec(blade(id).get('tip')));
        const closest=segment.closestPointToPoint(new T.Vector3(0,1.95,.43),true,new T.Vector3());
        assert.ok(closest.distanceTo(new T.Vector3(0,1.95,.43)) < .08);
      }
    }
  } finally {p.dispose();}
});
test('Lantern court keeps the sparring lane open and restores drifting petals on seek', () => {
  const p = createProduction({world:'lanternCourt', lighting:'sunset',duration:6});
  try {
    p.seek(.5);
    const petal = p.world.set.root.getObjectByName('Falling blossom 0');
    const first = vec(petal);
    assert.equal(p.world.blocked(0,0,0),false);
    p.seek(4);
    assert.ok(first.distanceTo(vec(petal))>.3);
    p.seek(.5);
    assert.ok(first.distanceTo(vec(petal))<1e-5);
  } finally {p.dispose();}
});
test('Lantern katana has a reachable grip, separate guard and trackable blade tip', () => {
  const p = createProduction({duration:2, characters:[{id:'aya',portrait:'jade'}],
    props:[{id:'blade',type:'katana'}],
    sequence:[{time:0,actor:'aya',action:'holdOneHand',hand:'R',target:'blade'}]});
  try {
    p.seek(1);
    const sword=p.items.get('blade').asset;
    const grip=vec(sword.anchors.get('grip'));
    assert.ok(grip.distanceTo(vec(p.items.get('aya').actor.right.hand)) < .02);
    assert.ok(grip.distanceTo(vec(sword.anchors.get('guard'))) > .1);
    assert.ok(grip.distanceTo(vec(sword.anchors.get('tip'))) > 1);
  } finally {p.dispose();}
});
test('Lantern portraits have thin face, hair and outfit layers with reversible poses', () => {
  const doc = { duration: 3, characters: [{ id:'aya', portrait:'jade' }, {id:'nico', portrait:'ember'}] };
  assert.throws(() => validateScene({characters:[{id:'aya',portrait:'unknown'}]}));
  const p = createProduction(doc);
  try {
    p.seek(.4);
    for (const {actor} of p.items.values()) {
      const eyes = [];
      actor.head.traverseVisible(o => { if (o.name === 'Eye socket') eyes.push(o); });
      assert.equal(eyes.length, 2);
      const face = actor.head.getObjectByName('Face surface');
      // Measure normal to the drawing plane, independent of the camera orbit.
      function depth(node){
        const inverse=node.matrixWorld.clone().invert();
        const box=new T.Box3();
        node.traverseVisible(part=>{
          if(!part.geometry)return;
          part.geometry.computeBoundingBox();
          const relative=new T.Matrix4().multiplyMatrices(inverse,part.matrixWorld);
          box.union(part.geometry.boundingBox.clone().applyMatrix4(relative));
        });
        return box.getSize(new T.Vector3()).z;
      }
      assert.ok(depth(face)<.05);
      assert.ok(depth(actor.headwear)<.24);
      assert.ok(depth(actor.torso)<.21);
      assert.equal(face.receiveShadow, false);
      const first = vec(eyes[0]);
      p.seek(2);
      p.seek(.4);
      assert.ok(first.distanceTo(vec(eyes[0])) < 1e-6);
    }
  } finally { p.dispose(); }
});
test('Reels lighting preserves color in a warm room and keeps submerged night distinct from caustics', () => {
  function grade(world, lighting) {
    const p = createProduction({ world, lighting, duration: 1 });
    try { return p.seek(.3).lighting.grade; }
    finally { p.dispose(); }
  }
  assert.ok(grade('office', 'softWarm').chroma > grade('office', 'morning').chroma);
  assert.ok(grade('underwater', 'submerged').chroma < grade('underwater', 'caustics').chroma);
  assert.ok(grade('farmland', 'night').gain > grade('farmland', 'morning').gain);
});
test('Reels lighting blends across connected locations and restores the grade on seek', () => {
  const w = createConnectedScene({locations: ['forest', 'farmland'], mood: 'morning'});
  try {
    function sample(u) {
      w.update(w.cameraAt(u).position, u * w.plan.duration, u);
      return { ...w.lighting.grade };
    }
    const first = sample(0), last = sample(1);
    const half = w.plan.links[0].mid / w.plan.length;
    const middle = sample(half);
    assert.ok(first.chroma < middle.chroma && middle.chroma < last.chroma);
    assert.ok(Math.abs(middle.chroma - (first.chroma + last.chroma) / 2) < .001);
    assert.deepEqual(sample(0), first);
    assert.deepEqual(sample(half), middle);
  } finally { w.dispose(); }
});
test('Reels Look Check requires a completed portrait review and blocks failed shots before output',async()=>{
  const {outputReview}=await import('./look-check.mjs');
  const doc={cameraPolicy:'story'};
  assert.equal(outputReview(doc,9/16,[]).ready,false);
  assert.equal(outputReview(doc,9/16,[{status:'PASS'},{status:'FAIL',index:12}]).ready,false);
  assert.equal(outputReview(doc,9/16,[{status:'PASS'}]).ready,true);
  assert.equal(outputReview(doc,9/16,[{status:'WARNING'}]).confirm,true);
  assert.equal(outputReview({},9/16,[]).confirm,true);
});
test('Reels Look Check separates image darkness, contrast and real shadow coverage', async () => {
  const {measureLook,gradeLook}=await import('./look-check.mjs');
  const {lookProfile}=await import('../world/lighting-profiles.mjs');
  const strips=new Uint8Array([51,51,51,255,153,153,153,255]);
  const m=measureLook(strips,new Uint8Array(8),2);
  assert.equal(m.darkArea,50);
  assert.equal(m.shadows,0);
  assert.ok(Math.abs(m.contrast-20)<.01);
  const indoors=lookProfile({lighting:'cinematicNight'}, {room:true,preset:'office'});
  const flat={...m,brightness:60,contrast:4,saturation:10,faceLight:87};
  assert.equal(gradeLook(flat,indoors).status,'FAIL');
  assert.ok(gradeLook(flat,indoors).issues.includes('contrast low'));
  assert.notDeepEqual(indoors.brightness,lookProfile({lighting:'night'},{snow:true}).brightness);
});
test('Reels lighting lets the face react to a nearby lamp without acquiring hard shadows', () => {
  const p=createProduction({world:'office',lighting:'cinematicNight',duration:3,characters:[{id:'nico'}],
    sequence:[{time:0,camera:'wideStoryFollow'}]});
  try {
    const sample=t=>{
      const {scene}=p.seek(t);
      const paper=scene.getObjectByName('Face surface');
      assert.equal(paper.receiveShadow,false);
      return paper.userData.lightGain;
    };
    const first=sample(.1);
    assert.ok(first>.25 && first<.85);
    const lamp=new T.PointLight(0xffbb66,15,5);
    p.scene.add(lamp);
    lamp.position.set(0,2.5,1);
    assert.ok(sample(1)>first+.04);
    lamp.position.set(0,2.5,10);
    assert.equal(sample(.1),first);
  } finally {p.dispose();}
});
test('Reels lighting supplies face adaptation and localized glow across environments', () => {
  function sample(world,lighting) {
    const p=createProduction({world,lighting,duration:1,characters:[{id:'nico'}]});
    try {
      const {lighting:light}=p.seek(.3);
      return light.grade;
    } finally {p.dispose();}
  }
  const day=sample('farmland','morning'), night=sample('office','cinematicNight');
  assert.ok(night.face < day.face && night.face > .25);
  assert.ok(night.bloom < day.bloom);
  assert.ok(sample('openSea','night').chroma > sample('shipKitchen','warmRoom').chroma);
  assert.ok(sample('cemetery','goldenHour').gain > sample('farmland','goldenHour').gain);
});
test('Reels lighting keeps night rooms local and leaves day fixtures available', () => {
  function room(lighting){
    const p=createProduction({world:'office',lighting,duration:2});
    try {
      p.seek(.4);
      const lamps=[];
      p.world.set.root.traverse(n=>{if(n.isPointLight) lamps.push(n.intensity);});
      return Math.max(...lamps);
    } finally {p.dispose();}
  }
  assert.ok(room('fluorescent')>15);
  assert.ok(room('cinematicNight')<4);
});
test('Reels keeps both speakers and captions away from the mobile controls at 9:16',async()=>{
  const {captionLayout}=await import('./composition.mjs');
  const p=createProduction({duration:2,characters:[{id:'nico',at:[-1.6,0,0]},{id:'rosa',at:[1.6,0,0]}],
    sequence:[{time:0,camera:'twoCharacterTracking',target:'rosa'}]});
  try {
    const f=p.seek(.75);
    assert.equal(f.camera.aspect,9/16);
    for(const id of ['nico','rosa']) {
      const a=p.items.get(id).actor;
      const edge=vec(a.head).add(new T.Vector3(id==='nico'?-.55:.55,.6,0)).project(f.camera);
      assert.ok(edge.x>=-.84 && edge.x<=.68 && edge.y<=.8, 'phone head margin');
      assert.ok(vec(a.left.foot).project(f.camera).y>=-.58);
    }
    const layout=captionLayout(p,{...f,caption:{text:'Ano ang nangyari?'}});
    assert.ok(layout.y + layout.height/2 <= .79 && layout.y-layout.height/2>=.1);
    assert.ok(layout.x+layout.width/2<=.84 && layout.x-layout.width/2>=.08);
  } finally {p.dispose();}
});
test('Story camera guide covers every preset, alias and travel ID with a technique cue', () => {
  const guide=read('../Camera-Presets/STORY-CAMERA.md').split('\n');
  for (const id of [...R.cameras,...R.travelPresets]) {
    const rows=guide.filter(line=>line.startsWith('| `'+id+'` |'));
    assert.equal(rows.length,1,id);
    assert.match(rows[0],/^\| `\w+` \| [^|]{13,} \|$/,id);
    assert.doesNotMatch(rows[0],/Ref-\d/,id);
  }
});
test('Natural rise keeps the bed anchor through sleep until both feet reach the floor', () => {
  const p=createProduction({duration:6,characters:[{id:'nico',at:[0,0,1.4]}],
    props:[{id:'bed',at:[0,0,0],yaw:-Math.PI/2}], sequence:[
      {time:0,camera:'wideStoryFollow'},{time:0,action:'lieOnBed',target:'bed',duration:1.7},
      {time:2,action:'sleep',target:'bed'},{time:3,action:'wakeUp',target:'bed',duration:3}]});
  try {
    const n=p.items.get('nico');
    const point=t=>{p.seek(t);return vec(n.root);};
    assert.ok(point(1.99).distanceTo(point(2))<.01);
    assert.ok(Math.abs(point(2).x-.96)<.01,'sleeping head follows pillow end');
    assert.ok(point(2.99).distanceTo(point(3))<.01);
    assert.ok(point(3.15).y>.7);
    for(let j=20;j<=53;j++){
      point(3+3*j/100);
      const surface=vec(p.items.get('bed').asset.anchors.get('seat'));
      for (const side of [n.actor.left,n.actor.right]){
        const sole=vec(side.foot).sub(surface);
        assert.ok(sole.y>=-.01 || sole.z>.69,'sole clears bedside before descending at '+j);
      }
    }
    assert.ok(point(4.65).distanceTo(point(6))<.01);
    point(4.74);
    const mattress=vec(p.items.get('bed').asset.anchors.get('seat'));
    assert.ok(Math.abs(vec(n.actor.right.hand).y-mattress.y)<.16,'wakeUp braces against mattress height');
    assert.ok(Math.abs(point(6).z-1.4)<.01);
  } finally {p.dispose();}
});
test('Natural rise plants the feet before the hips lift, then settles on replay', () => {
  for(const action of ['wakeUp','getUp','standUp']){
    const p=createProduction({duration:3,characters:[{id:'nico'}],
      sequence:[{time:0,action,duration:3},{time:0,camera:'wideStoryFollow'}]});
    try {
      const a=p.items.get('nico').actor;
      const pose=u=>{
        p.seek(3*u);
        return {head:vec(a.head),angle:a.body.rotation.z, hand:vec(a.right.hand),
          left:vec(a.left.foot),right:vec(a.right.foot)};
      };
      const sitting=pose(action==='standUp'?.3:.55), standing=pose(1);
      assert.ok(Math.abs(sitting.angle)<.02,action+' sits before the push');
      assert.ok(standing.head.y-sitting.head.y>.32,action+' pushes upward');
      assert.ok(sitting.left.distanceTo(standing.left)<.015 && sitting.right.distanceTo(standing.right)<.015,action+' feet planted');
      if(action!=='standUp') {
        assert.ok(Math.abs(pose(.09).angle)>1.52);
        assert.ok(sitting.hand.y<standing.hand.y-.42);
        if(action==='getUp') {
          const brace=pose(.47).hand;
          assert.ok(brace.y-vec(p.items.get('nico').root).y<.13,'palm supports the weight');
          assert.ok(brace.distanceTo(pose(.59).hand)<.02,'support hand stays planted');
        }
        for(let j=0;j<=40;j++){
          const f=pose(j/40);
          assert.ok(Math.min(f.left.y,f.right.y)>-.005,action+' sole below ground');
        }
      }
      assert.deepEqual(pose(action==='standUp'?.3:.55),sitting);
    } finally {p.dispose();}
  }
});
test('Story camera preflight stops a blocked eye line and a jump unless a cut is declared', async () => {
  const {checkStoryCamera}=await import('./inspect.mjs');
  const doc={duration:.5,cameraPolicy:'story',characters:[{id:'nico'}],world:'farmland',
    sequence:[{time:0,camera:'wideStoryFollow'}]};
  const direct=({camera,time})=>{
    camera.position.set(time<.25?0:3,1.5,9); camera.lookAt(0,1.5,0);
  };
  assert.throws(()=>checkStoryCamera(doc,direct),/camera change/i);
  checkStoryCamera({...doc,sequence:[...doc.sequence,{time:.25,camera:'wideStoryFollow',cut:true}]},direct);
  const wall = new T.Mesh(new T.BoxGeometry(6,5,.1),new T.MeshBasicMaterial());
  wall.position.set(0,2,2);
  try {
    assert.throws(()=>checkStoryCamera(doc,frame=>{
      if (!wall.parent) frame.scene.add(wall);
    }),/nico eyes obscured/);
  } finally {wall.geometry.dispose();wall.material.dispose();}
});
test('Story camera moves from the clue to the actual actor and holds a readable landing', () => {
  const p = createProduction({duration:4,cameraPolicy:'story',characters:[{id:'nico',at:[2,0,0]}],
    props:[{id:'bell',at:[-2,1,0]}],sequence:[{time:0,camera:'objectToCharacterReveal',focus:'bell',target:'nico'}]});
  try {
    const start=p.seek(0).camera.clone();
    assert.ok(Math.abs(vec(p.items.get('bell').root).project(start).x)<.15);
    const end=p.seek(4).camera;
    assert.ok(Math.abs(vec(p.items.get('nico').actor.head).project(end).x)<.15);
    assert.ok(end.position.x-start.position.x>3);
  } finally {p.dispose();}
});
test('Story camera rejects unmotivated close-ups, long holds, missing partners and unknown framing', () => {
  const doc = {cameraPolicy:'story',duration:3,characters:[{id:'nico'}]};
  const validate = (fields,duration=3) => validateScene({...doc,duration,sequence:[{time:0,camera:'push',...fields}]});
  assert.throws(()=>validate({framing:'close'},1),/reason/);
  assert.throws(()=>validate({framing:'close',reason:'tear'}),/1.5/);
  assert.throws(()=>validate({camera:'twoCharacterTracking'}),/partner/);
  assert.throws(()=>validate({framing:'face'}),/framing/);
  assert.throws(()=>validate({include:['ghost']}),/include/);
  validate({framing:'close',reason:'tear'},1);
});
test('Story camera protects both actors after a custom close push and reverse seeks', () => {
  const p = createProduction({cameraPolicy:'story',duration:3,
    characters:[{id:'nico',at:[-1.5,0,0]},{id:'rosa',at:[1.5,0,0]}],
    sequence:[{time:0,camera:'push',focus:'nico',include:['rosa'],framing:'dialogue'}]},
    {direct({camera}){camera.position.set(-1.5,2.3,1.5);camera.lookAt(-1.5,2.3,0);camera.fov=32;}});
  try {
    for (const aspect of [9/16,16/9,1,9/16]) {
      const sample=t=>p.seek(t,aspect).camera;
      const first=sample(1).position.clone();
      sample(2);
      const camera=sample(1);
      assert.ok(camera.position.distanceTo(first)<1e-6);
      for(const id of ['nico','rosa']){
        const actor=p.items.get(id).actor;
        const crown=vec(actor.head).add(new T.Vector3(0,.56,0)).project(camera);
        const base=vec(p.items.get(id).root).project(camera);
        assert.ok(Math.abs(crown.x)<.86 && crown.y<.9 && base.y>-.9);
        assert.ok(crown.y-base.y<=1.02 && crown.y>base.y);
      }
    }
  } finally {p.dispose();}
});
test('Story MVP chopped food stays in pieces after the knife lifts and phase rewinds', () => {
  const p = createProduction({duration:3,characters:[{id:'nico'}],
    props:[{id:'choppingBoard',at:[.37,.98,.62]},{id:'kitchenKnife'},{id:'carrot',phase:'whole'}],
    sequence:[{time:0,action:'chop',target:'kitchenKnife',link:'choppingBoard',duration:2},
      {time:1,actor:'carrot',phase:'sliced'},{time:2,action:'chew'}]},
    {direct({items}){placeOnSurface(items,'carrot','choppingBoard');}});
  try {
    const size = t => {
      p.seek(t);
      const box = new T.Box3();
      p.items.get('carrot').root.traverseVisible(n=>{if(n.isMesh) box.expandByObject(n);});
      return box.getSize(new T.Vector3()).x;
    };
    const whole = size(.2);
    assert.ok(size(2.4) > whole + .04);
    assert.equal(size(.2),whole);
  } finally {p.dispose();}
});
test('Story MVP Look Check includes phase changes and every requested blueprint frame', async () => {
  const {sampleFrames} = await import('./look-check.mjs');
  const indices = sampleFrames(300,30,[{time:.4,phase:'cooked'}],[{time:1.23},{time:9.999}]);
  for (const i of [11,12,37,299]) assert.ok(indices.includes(i));
});
test('Story MVP checks blueprint requirements against the actual directed shot', () => {
  const doc = {duration:2,world:'dirtyKitchen',lighting:'warmRoom',dressing:'clean',
    sequence:[{time:0,camera:'worldRoute'}],
    blueprint:[{time:1,world:'dirtyKitchen',camera:'worldRoute',lighting:'warmRoom',
      needs:[{id:'setRiceCooker',type:'riceCooker',anchor:'lid',inFrame:true}]}]};
  assert.throws(() => validateScene({...doc,dressing:undefined}));
  const missing = structuredClone(doc);
  missing.blueprint[0].needs[0].id = 'notOnSet';
  assert.throws(() => validateScene(missing),/notOnSet/);
  const p = createProduction(doc,{direct({time,items}) {
    if (time >= 1) items.get('setRiceCooker').root.position.x += 50;
  }});
  try {
    assert.ok(p.seek(1).warnings.some(note=>note.includes('setRiceCooker') && note.includes('frame')));
  } finally {p.dispose();}
  const result = inspectScene(doc,{stride:47,direct({items}){items.get('setRiceCooker').root.visible=false;}});
  assert.ok(result.notes.some(note=>note.message.includes('setRiceCooker')));
});
test('Story MVP reacts to cooking, burning and flood movement from absolute time', () => {
  const p = createProduction({world:'floodedBasement',duration:4,characters:[{id:'nico'}],
    props:[{id:'rawFish'}],sequence:[
      {time:0,actor:'nico',action:'walk',move:[.3,0,.14],duration:2},
      {time:.6,actor:'rawFish',phase:'cooking'}, {time:2.2,actor:'rawFish',phase:'burnt'}]});
  try {
    const active = t => {
      p.seek(t);
      return ['steam','smoke','ripples'].map(name=>p.scene.getObjectByName(name)?.visible ?? false);
    };
    assert.deepEqual(active(1.2),[true,false,true]);
    assert.deepEqual(active(3),[false,true,false]);
    assert.deepEqual(active(.2),[false,false,true]);
    assert.deepEqual(active(1.2),[true,false,true]);
  } finally {p.dispose();}
});
test('Story MVP dressing is deterministic, editable and expands once', () => {
  const doc = validateScene({duration:3,world:'dirtyKitchen',dressing:'messy'});
  assert.deepEqual(validateScene(doc).props, doc.props);
  assert.ok(doc.props.some(o => o.type==='kitchenSink' && o.state==='dirty'));
  assert.ok(doc.props.some(o => o.type==='riceCooker'));
  const p = createProduction({...doc,sequence:[{time:0,actor:'setRiceCooker',value:1,duration:1}]});
  try {
    p.seek(1);
    assert.ok(p.items.get('setRiceCooker').asset.anchors.has('lid'));
    assert.ok(p.items.get('setKettle').root.position.y > .9);
  } finally { p.dispose(); }
  assert.throws(() => validateScene({world:'dirtyKitchen',dressing:'bogus'}));
  assert.throws(() => validateScene({world:'openSea',dressing:'luxury'}));
});
test('Story MVP rooms provide a moving cockpit control and keep the cast aisle clear', () => {
  for (const world of ['cockpit','shipBridge','submarineInterior','controlRoom']) {
    const p = createProduction({world,duration:3,sequence:[{time:0,camera:'worldRoute'}]});
    try {
      p.seek(0);
      const control = p.world.set.root.getObjectByName('Control wheel');
      const start = control.quaternion.clone();
      p.seek(3);
      assert.ok(start.angleTo(control.quaternion) > .2);
      assert.equal(p.world.blocked(0,1,0),false);
      p.seek(0);
      assert.ok(start.angleTo(control.quaternion) < .001);
    } finally { p.dispose(); }
  }
});
test('Story MVP stirs a bowl with a ladle across a cut without losing hand contact', () => {
  const doc = {duration:3, characters:[{id:'nico'}], props:[{id:'ladle'}, {id:'bowl',at:[.36,1,.59]}],
    sequence:[{time:0,action:'stir',target:'ladle',link:'bowl',duration:3},
      {time:1.5,camera:'insert',focus:'bowl',cut:true}]};
  const p = createProduction(doc);
  try {
    const tool = p.items.get('ladle').asset.anchors;
    const sample = t => {
      p.seek(t);
      assert.ok(vec(tool.get('grip')).distanceTo(vec(p.items.get('nico').actor.right.hand)) < .002);
      const tip = vec(tool.get('tip'));
      assert.ok(tip.distanceTo(vec(p.items.get('bowl').asset.anchors.get('surface'))) < .17);
      return tip;
    };
    const before = sample(1.27);
    assert.ok(before.distanceTo(sample(1.64)) > .05);
    assert.ok(before.distanceTo(sample(1.27)) < .001);
  } finally { p.dispose(); }
  assert.throws(() => validateScene({...doc,sequence:[{...doc.sequence[0],target:'bowl',link:'ladle'}]}));
});
test('Story MVP supplies real kitchen, household, first aid and workshop objects with usable contacts', () => {
  const types = ['riceCooker','kettle','kitchenSink','gasTank','cake','rawChicken','egg','glass',
    'fan','washingMachine','key','banknote','umbrella','soap','ivStand','oxygenTank','heartMonitor',
    'stethoscope','medicineBottle','bandage','screwdriver','drill','generator','padlock','chain'];
  const p = createProduction({duration:2,props:types.map(id=>({id})),sequence:[
    {time:0,actor:'riceCooker',value:1,duration:1}, {time:1,actor:'egg',phase:'fried'},
    {time:1,actor:'rawChicken',phase:'cooked'}, {time:1,actor:'glass',phase:'spilled'}]});
  try {
    p.seek(0);
    const lid = p.items.get('riceCooker').asset.anchors.get('lid');
    const closed = vec(lid);
    p.seek(1.5);
    assert.ok(closed.distanceTo(vec(lid)) > .2);
    for (const id of types) assert.ok(vec(p.items.get(id).asset.anchors.get('grip')).toArray().every(Number.isFinite));
    p.seek(0);
    assert.ok(vec(lid).distanceTo(closed) < .001);
  } finally { p.dispose(); }
});
test('Story MVP keeps the same apple and grip through bites, a cut and reverse seek', () => {
  const doc = { duration:4, props:[{id:'apple',phase:'whole'}], sequence:[
    {time:0,camera:'worldRoute'}, {time:1,actor:'apple',phase:'bitten'},
    {time:2,camera:'insert',focus:'apple',cut:true}, {time:3,actor:'apple',phase:'core'}] };
  const p = createProduction(doc);
  try {
    const {root,asset} = p.items.get('apple'), grip = asset.anchors.get('grip');
    const visible = t => {
      p.seek(t);
      const box = new T.Box3();
      root.traverseVisible(node => { if (node.isMesh) box.expandByObject(node); });
      return box.getSize(new T.Vector3()).x;
    };
    const whole = visible(0), bitten = visible(1.8);
    assert.ok(whole > bitten && bitten > visible(3.4));
    assert.equal(visible(2.2), bitten);
    assert.equal(visible(0), whole);
    assert.equal(p.items.get('apple').root, root);
    assert.equal(asset.anchors.get('grip'), grip);
  } finally { p.dispose(); }
  assert.throws(() => validateScene({...doc,props:[{id:'apple',phase:'fried'}]}));
});
test('Standalone episode starts from main.mjs without a scene JSON or authoring controls', async () => {
  const { renderEpisode } = await import('../build-episode.mjs');
  const html = await renderEpisode('Episode-Flow');
  assert.ok(html.includes('import {episode, direct} from "episode/main.mjs"'));
  assert.ok(html.includes('boot(direct, episode)'));
  for (const token of ['id="examples"', 'id="open"', 'id="save"', 'id="builder"', 'id="example"'])
    assert.equal(html.includes(token), false, token);
  for (const control of ['view','play','check','audio','frames','movie'])
    assert.ok(html.includes('id="' + control + '"'), control);
  await assert.rejects(renderEpisode('../Episode-Flow'), /Episode-name/);
});
test('Boot outlines preserve the sole plane when both feet are planted', async () => {
  const { createCharacter } = await import('../src/index.mjs');
  const { dress } = await import('./appearance.mjs');
  const lib = library(42), actor = createCharacter('nico');
  const undress = dress(lib, actor, 'raincoat', []);
  try {
    for (const { foot } of [actor.left, actor.right]) {
      const boot = foot.getObjectByName('Boots');
      const rim = boot.getObjectByName('Clothing outline');
      const cloth = boot.getObjectByName('cushion');
      rim.computeBoundingBox();
      cloth.computeBoundingBox();
      assert.ok(Math.abs(rim.boundingBox.min.y - cloth.boundingBox.min.y) < 1e-6);
      assert.ok(rim.boundingBox.max.y > cloth.boundingBox.max.y);
    }
  } finally { undress(); actor.dispose(); lib.dispose(); }
});
test('Costume outlines surround the cloth in both directions and leave the front clear', async () => {
  const { createCharacter } = await import('../src/index.mjs');
  const { dress } = await import('./appearance.mjs');
  const lib = library(42), actor = createCharacter('nico');
  try {
    const ink = actor.head.getObjectByName('Face surface').parent.children[1].material;
    for (const costume of R.costumes.filter(id => id !== 'original')) {
      const undress = dress(lib, actor, costume, []);
      try {
        const suit = actor.torso.getObjectByName('Wardrobe');
        const cloth = new T.Box3();
        for (const part of suit.children) {
          if (part.name !== 'cushion') continue;
          part.computeBoundingBox();
          cloth.union(part.boundingBox);
        }
        for (const direction of ['right', 'left']) {
          actor.animate(.3, 'walk', { direction });
          const sample = x => {
            const point = suit.localToWorld(new T.Vector3(x, .45, 2));
            const ray = new T.Raycaster(point, new T.Vector3(0, 0, -1).transformDirection(suit.matrixWorld));
            return ray.intersectObject(suit)[0]?.object;
          };
          for (const sign of [-1, 1]) {
            const edge = sample(sign * (cloth.max.x + .012));
            assert.ok(edge && edge.material.color.equals(ink.color), costume + ' ' + direction);
            assert.ok(!edge.castShadow && !edge.receiveShadow);
            assert.notEqual(sample(sign * .1), edge);
            assert.equal(sample(sign * (cloth.max.x + .06)), undefined);
          }
        }
      } finally { undress(); }
    }
  } finally { actor.dispose(); lib.dispose(); }
});
test('Original clothes use the portrait ink and stroke radius for every cast member', async () => {
  const { createCharacter } = await import('../src/index.mjs');
  for (const model of R.characters) {
    const actor = createCharacter(model);
    try {
      const portrait = actor.head.getObjectByName('Face surface').parent.children[1];
      const borders = [];
      actor.torso.traverseVisible(mesh => {
        if (mesh.geometry?.type === 'TubeGeometry' && mesh.material === portrait.material &&
            mesh.geometry.parameters.closed) borders.push(mesh);
      });
      assert.ok(borders.some(border => border.geometry.parameters.radius ===
        portrait.geometry.parameters.radius && !border.castShadow), model);
    } finally { actor.dispose(); }
  }
});
test('Flow example packages the editable gesture and camera modules for offline playback', () => {
  const html = read('../Episode-Flow/index.html');
  const { imports } = JSON.parse(html.split('type="importmap">')[1].split('</script>')[0]);
  for (const name of ['main', 'environment', 'camera', 'choreography']) {
    const url = imports['episode/' + name + '.mjs'];
    assert.ok(url.startsWith('data:text/javascript;base64,'));
    const source = Buffer.from(url.split(',')[1], 'base64').toString();
    for (const [, dependency] of source.matchAll(/from ['"]([^'"]+)['"]/g))
      assert.ok(Object.hasOwn(imports, dependency), dependency);
  }
  assert.match(html, /boot\(direct, episode\)/);
});
test('Code-driven flow holds the same bell across smooth camera joins, rewinds and deliberate cuts', async () => {
  const flow = await import('../Episode-Flow/main.mjs');
  const scene = createProduction(flow.episode, { direct: flow.direct });
  try {
    const nico = scene.items.get('nico'), bell = scene.items.get('bell');
    const sample = t => {
      const { camera } = scene.seek(t);
      assert.equal(scene.items.get('bell'), bell);
      assert.ok(vec(bell.asset.anchors.get('grip')).distanceTo(vec(nico.actor.right.hand)) < .001);
      return { eye: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov,
        bell: bell.root.matrixWorld.clone(), hand: vec(nico.actor.right.hand) };
    };
    const start = sample(0), ring = sample(4.8);
    assert.ok(ring.hand.y - start.hand.y > .22);
    assert.ok(Math.abs(bell.root.rotation.z) > .1);
    const dt = .001;
    for (const cue of flow.episode.sequence.filter(e => e.camera && e.time > 0)) {
      const a = sample(cue.time - dt), b = sample(cue.time), c = sample(cue.time + dt);
      assert.ok(a.eye.distanceTo(c.eye) < .01);
      assert.ok(a.eye.lerp(c.eye, .5).distanceTo(b.eye) < .00002);
      assert.ok(a.q.slerp(c.q, .5).angleTo(b.q) < .00002);
      assert.ok(Math.abs((a.fov + c.fov) / 2 - b.fov) < .0001);
      assert.ok(a.hand.distanceTo(c.hand) < .01);
    }
    sample(8.8);
    assert.deepEqual(sample(4.8), ring);
    const sequence = [...flow.episode.sequence, { time: 4.8, camera: 'low', cut: true }]
      .sort((a, b) => a.time - b.time);
    const cut = createProduction({ ...flow.episode, sequence }, {
      direct(frame) {
        flow.direct(frame);
        if (frame.time >= 4.8) {
          frame.camera.position.x -= 2;
          frame.camera.lookAt(vec(frame.items.get('nico').actor.head));
        }
      },
    });
    try {
      const before = cut.seek(4.8 - dt).camera.position.clone();
      assert.ok(before.distanceTo(cut.seek(4.8).camera.position) > 1.9);
      assert.ok(cut.items.get('bell').root.matrixWorld.equals(ring.bell));
    } finally { cut.dispose(); }
  } finally { scene.dispose(); }
});
test('Approaching a vessel does not pour during the walk or transfer the amount twice', () => {
  const p = createProduction({duration:4, characters:[{id:'nico',at:[-1,0,0]}],
    props:[{id:'pot',fill:1,at:[.5,0,.4]},{id:'cup',fill:0,at:[.9,0,.4]}],
    sequence:[{time:0,action:'pour',approach:true,target:'pot',into:'cup',amount:.4,duration:4}]});
  try {
    p.seek(1.95);
    assert.equal(p.items.get('cup').fill,0);
    p.seek(3.99);
    assert.equal(p.items.get('cup').fill,.4);
  } finally { p.dispose(); }
});
test('Look Check distinguishes occluded face pixels from visible face paper at the same pose', async () => {
  const { animationCheck } = await import('./inspect.mjs');
  const p = createProduction({duration:.5, characters:[{id:'nico'}]});
  try {
    const audit = animationCheck(p);
    const mask = {width:90,height:160,pixels:new Uint8Array(90*160*4)};
    const missing = audit.read(p.frame(0),0,mask);
    assert.ok(missing.includes('nico face missing from visibility mask'));
    const frame = p.frame(1);
    const point = vec(p.items.get('nico').actor.head).project(frame.camera);
    const x = Math.floor((point.x+1)*45), y = Math.floor((point.y+1)*80);
    mask.pixels[4*(90*y+x)+2] = 255;
    assert.deepEqual(audit.read(frame,1,mask),[]);
    assert.equal(audit.summary().notes[0].frames,1);
  } finally { p.dispose(); }
});
test('Clock precision keeps word, cut and reaction together on the intended frame', () => {
  const doc = validateScene({duration:2,characters:[{id:'nico'}],
    audio:[{time:.1,id:'voice'}],
    captions:[{clip:0,time:.2,text:'Dito',event:{camera:'reactionShot',cut:true},
      react:{actor:'nico',emotion:'smile'}}]});
  assert.equal(doc.captions[0].time,9/30);
  assert.equal(doc.sequence[0].time,9/30);
  assert.equal(doc.reactions[0].time,9/30);
  assert.ok(shutterSamples(doc,9).every(s=>s.time>=9/30));
});
test('Storyboard carries local caption, shot and reaction times across beat and clip boundaries', () => {
  const doc = storyboard({characters:[{id:'nico'}], props:[{id:'bell'}]}, [
    {duration:2, audio:[{id:'opening',time:0,duration:1}]},
    {duration:6, stories:[{actor:'nico',target:'bell',times:[0,1,2,3,4,5]}],
      captions:[{time:.25,clip:0,text:'Oo'}, {time:1,text:'nga'}],
      audio:[{time:.2,id:'reply',duration:1}],
      overlays:[{time:2,type:'magnify',target:'bell',duration:.9}],
      reactions:[{time:3,actor:'nico',emotion:'smile'}]}
  ]);
  assert.deepEqual(doc.captions.map(c => c.time), [2.45,3]);
  assert.equal(doc.sequence.at(-1).time,7);
  assert.equal(doc.reactions[0].time,5);
  assert.equal(doc.overlays[0].time,4);
});
test('Switching targets keeps the previous eye line until the timed glance starts', () => {
  const p = createProduction({duration:3, characters:[{id:'nico'}],
    props:[{id:'cup',at:[-3,1,0]}, {id:'pot',at:[3,1,0]}],
    sequence:[{time:0,lookAt:'cup'}, {time:1,lookAt:'pot',fade:.3}]});
  try {
    function eye(t) {
      p.seek(t);
      return p.items.get('nico').actor.head.getObjectByName('Eye socket').position.x;
    }
    assert.ok(Math.abs(eye(.99999) - eye(1)) < .001);
    assert.ok(eye(1.4) - eye(1) > .06);
    assert.ok(Math.abs(eye(1.15) - (eye(1) + eye(1.3))/2) < .01);
  } finally {p.dispose();}
});
test('Wall reveal retains the main projection and clips foreground scenery only in its extra pass', async () => {
  const {renderPanel} = await import('./render.mjs');
  const p = createProduction({duration:1, characters:[{id:'nico'}],
    overlays:[{time:0,duration:1,type:'transparentWall',target:'nico'}]});
  try {
    const f = p.seek(.5);
    const near = f.camera.near;
    renderPanel(p,f,f.overlays[0],f.camera.aspect,cam=>{
      assert.ok(cam.position.equals(f.camera.position));
      assert.ok(cam.quaternion.equals(f.camera.quaternion));
      assert.ok(cam.near > near && cam.near < cam.position.distanceTo(vec(p.items.get('nico').actor.head)));
    });
    assert.equal(f.camera.near,near);
  } finally { p.dispose(); }
});
test('Mystery box demo keeps its lead readable across all output shapes', () => {
  const doc = JSON.parse(read('../Productions/Mystery-Box/scene.json'));
  for (const aspect of [9/16, 1, 16/9]) {
    const result = inspectScene(doc, { aspect });
    assert.equal(result.camera.cuts, 5);
    assert.deepEqual(result.notes, []);
  }
});
test('Animation check flags obscured eyes and caption conflicts in the sampled frames', () => {
  const doc = { duration:.5, fps:24, characters:[{id:'nico'}],
    props:[{id:'crate',at:[0,0,2],scale:4}], captions:[{time:0,text:'Hello'}] };
  const direct = ({camera}) => {
    camera.position.set(0, 1.9, 6);
    camera.lookAt(0,1.9,0);
    camera.fov = 30;
  };
  const check = inspectScene(doc, {stride:4, direct});
  assert.ok(check.notes.some(n => n.message.includes('eyes obscured')));
  const clean = inspectScene({...doc,props:[]}, {stride:4,direct});
  assert.ok(!clean.notes.some(n => n.message.includes('eyes obscured')));
  const tight = inspectScene({...doc,props:[]}, {stride:4,direct: ctx => {
    direct(ctx);
    const point = vec(ctx.items.get('nico').actor.head);
    ctx.camera.position.copy(point).z += .8;
    ctx.camera.lookAt(point);
  }});
  assert.ok(tight.notes.some(n => n.message.includes('Caption overlaps')));
});
test('Compositor draws a historical view, live view and crisp word on one exact clock', async () => {
  const {composeFrame} = await import('./render.mjs');
  const p = createProduction({duration:3, characters:[{id:'nico'}],
    sequence:[{time:0, move:[2,0,0],duration:2}],
    captions:[{time:2,text:'Ngayon'}],
    overlays:[{time:2,duration:1,type:'beforeAfter',before:0,target:'nico'}]});
  try {
    const ops = [];
    const ctx = {canvas:{width:540,height:960}, save(){}, restore(){}, beginPath(){}, rect(){},
      clip(){}, stroke(){}, strokeText(){}, clearRect(){},
      drawImage(image,x,y){ops.push([image,y]);}, fillText(text){ops.push(text);} };
    const frame = composeFrame(p, 2, 9/16, null, ctx, f => f.time);
    assert.deepEqual(ops, [[0,0],[2,480],'Ngayon']);
    assert.equal(frame.time,2);
    assert.equal(p.items.get('nico').root.position.x,2);
  } finally { p.dispose(); }
});
test('Cutaway panels frame the actual subjects and restore visibility after a failed render', async () => {
  const { renderPanel, captionLayout } = await import('./render.mjs');
  const doc = { duration: 3, characters:[{id:'nico'}], props:[{id:'bell',at:[0,-3,0]}],
    overlays:[{time:0,duration:1,type:'underground',target:'bell'},
      {time:0,duration:1,type:'reactionBubble',target:'nico'},
      {time:1,duration:2,type:'beforeAfter',target:'nico',before:0}],
    captions:[{time:0,text:'Kampana!'}] };
  const p = createProduction(doc);
  try {
    for (const ratio of [9/16, 1, 16/9]) {
      const frame = p.seek(.4, ratio);
      assert.equal(frame.overlays.length, 2);
      const layout = captionLayout(p, frame);
      assert.ok(layout.y > .1 && layout.y < .91);
      const nico = p.items.get('nico').root;
      const before = frame.scene.background;
      assert.throws(() => renderPanel(p, frame, frame.overlays[0], ratio, camera => {
        assert.ok(!nico.visible);
        const point = vec(p.items.get('bell').root).project(camera);
        assert.ok(Math.abs(point.x) < .5 && Math.abs(point.y) < .8);
        throw Error('Panel stopped');
      }), /Panel stopped/);
      assert.equal(nico.visible, true);
      assert.equal(frame.scene.background, before);
      assert.equal(p.seek(1,ratio).overlays[0].type,'beforeAfter');
    }
  } finally { p.dispose(); }
  assert.throws(() => validateScene({...doc, overlays:[{...doc.overlays[0],target:'no'}]}));
});
test('Narration words sync cuts and reactions to clip time, including gaps and seeks', () => {
  const scene = { duration:5, characters:[{id:'nico'}],
    audio:[{time:1,kind:'narration',id:'voice',duration:3}],
    captions:[{time:.2,clip:0,text:'May'}, {time:.7,clip:0,text:'tao!',emphasis:true,duration:.5,
      event:{ camera:'reactionShot', focus:'nico', cut:true }, react:{actor:'nico',emotion:'shock'} }] };
  const doc = validateScene(scene);
  assert.equal(doc.sequence[0].time,1.7);
  assert.equal(doc.reactions[0].time,1.7);
  assert.deepEqual(validateScene(doc),doc);
  const p = createProduction(doc);
  try {
    assert.equal(p.seek(1.7).caption.emphasis,true);
    assert.equal(p.seek(2.3).caption,undefined);
    assert.equal(p.seek(1.3).caption.text,'May');
    assert.equal(p.seek(1.1).caption,undefined);
  } finally { p.dispose(); }
  assert.throws(() => validateScene({...scene, captions:[{time:0,text:' ',clip:0}]}));
  assert.throws(() => validateScene({...scene, captions:[{time:3.5,text:'oops',clip:0}]}));
});
test('Rope pull drives its bell, then the certificate faces the final camera with its grip intact', () => {
  const p = createProduction({ duration:4, characters:[{id:'nico'}],
    props:[{id:'rope'}, {id:'bell',at:[.2,3,.6]}, {id:'certificate'}],
    sequence:[{time:0,action:'pullRope',target:'rope',link:'bell',duration:2},
      {time:2,action:'present',target:'certificate',camera:'orbit'}] });
  try {
    const bell = p.items.get('bell'), doc = p.items.get('certificate');
    p.seek(0);
    const start = bell.root.position.clone();
    p.seek(.8);
    assert.ok(bell.root.position.distanceTo(start) > .05);
    const {camera} = p.seek(3.6);
    assert.deepEqual(bell.root.position, start);
    const facing = new T.Vector3(0,0,1).transformDirection(doc.root.matrixWorld);
    assert.ok(facing.dot(camera.position.clone().sub(vec(doc.root)).normalize()) > .99);
    assert.ok(vec(doc.asset.anchors.get('grip')).distanceTo(vec(p.items.get('nico').actor.right.hand)) < .005);
  } finally { p.dispose(); }
});
test('Liquid transfer conserves fill, stops the stream and survives backwards seeks', () => {
  const doc = { duration: 5, characters: [{id:'nico'}],
    props: [{id:'pot', fill:.8}, {id:'cup', at:[.55,.35,.6], fill:.1}],
    sequence: [{time:0, action:'pour', target:'pot', into:'cup', amount:.6, duration:2},
      {time:2, action:'drink', target:'cup', amount:.4, duration:2}] };
  const p = createProduction(doc);
  try {
    const pot = p.items.get('pot'), cup = p.items.get('cup');
    const read = t => {
      p.seek(t);
      return [pot.fill, cup.fill, p.scene.getObjectByName('Pour stream').visible];
    };
    const mid = read(1);
    assert.ok(mid[2] && mid[0] < .8 && Math.abs(mid[0] + mid[1] - .9) < 1e-6);
    const end = read(4.5);
    assert.ok(!end[2] && Math.abs(end[1] - .3) < 1e-6);
    assert.deepEqual(read(1), mid);
  } finally { p.dispose(); }
  assert.throws(() => validateScene({...doc, props: [{id:'pot'}, {id:'box'}],
    sequence: [{...doc.sequence[0], into:'box'}]}));
});
test('Formations expand to individually timed, editable people within the cast budget', () => {
  const config = formation => ({ duration: 5, props: [{ id: 'bell' }],
    crowds: [{ id: 'guests', formation, count: 8, at: [0,0,-2], lookAt: 'bell', time: 1 }] });
  assert.equal(R.formations.length, 8);
  for (const formation of R.formations) {
    const doc = validateScene(config(formation));
    assert.equal(doc.characters.length, 8);
    assert.equal(new Set(doc.characters.map(c => c.at.join())).size, 8);
    assert.equal(new Set(doc.reactions.map(r => r.time)).size, 8);
    assert.deepEqual(validateScene(doc), doc);
    if (formation === 'panicScatter') assert.equal(doc.sequence.filter(e => e.move).length, 8);
  }
  const doc = config('queueLine');
  doc.crowds[0].count = 25;
  assert.throws(() => validateScene(doc));
});
test('Story cuts compile to six shots, preserve shutter boundaries and round trip', () => {
  const scene = { duration: 10, characters: [{id:'nico'}], props: [{id:'box'}],
    stories: [{ actor: 'nico', target: 'box', times: [0, 1, 3, 4, 6, 8] }] };
  const doc = validateScene(scene);
  assert.deepEqual(doc.sequence.map(e => e.focus), ['box','nico','box','nico','box','nico']);
  assert.deepEqual(doc.sequence.map(e => e.camera),
    ['openingHook','pullAndDrift','objectReveal','reactionShot','reveal','punchlineHold']);
  assert.ok(shutterSamples(doc, 120).every(tap => tap.time >= 4));
  assert.deepEqual(doc, validateScene(doc));
  assert.throws(() => validateScene({...scene, sequence:[{time:3,camera:'arc'}]}));
  assert.throws(() => validateScene({...scene, stories:[{...scene.stories[0],times:[0,2,3,2,4,5]}]}));
});
test('Reaction cues anticipate, delay, hold and release to the prior expression', () => {
  const doc = validateScene({ duration: 4, characters: [{ id: 'nico', emotion: 'smile' }],
    reactions: [{ time: 1, actor: 'nico', emotion: 'shock', delay: .25, hold: 1, fade: .15 }] });
  const p = createProduction(doc);
  try {
    const sample = t => { p.seek(t); return p.items.get('nico').options; };
    assert.equal(sample(1.1).expression, 'smile');
    assert.equal(sample(1.5).expression, 'shock');
    assert.equal(sample(2.3).expressionMix, 1);
    assert.equal(sample(2.7).expression, 'smile');
    assert.ok(Math.abs(sample(1.125).tilt) > .03);
    assert.deepEqual(validateScene(doc), doc);
  } finally { p.dispose(); }
});
test('Tracking follows a moving prop in mirrored head space and releases to manual gaze', () => {
  const doc = { duration: 3, characters: [{ id: 'nico' }], props: [{ id: 'ball', at: [-2, 0, 0] }],
    sequence: [{ time: 0, direction: 'left', lookAt: 'ball' },
      { time: 0, actor: 'ball', move: [2, 0, 0], duration: 2 }, { time: 2.5, gaze: 0 }] };
  const scene = createProduction(doc, { direct({camera}) {
    camera.position.set(0, 2, 6); camera.lookAt(0, 1, 0);
  }});
  try {
    const eye = scene.items.get('nico').actor.head.getObjectByName('Eye socket');
    const at = t => { scene.seek(t); return eye.position.clone(); };
    const left = at(.25), right = at(2), center = at(2.6);
    assert.ok(left.x > center.x && right.x < center.x && left.y < center.y);
    assert.deepEqual(at(.25), left);
  } finally { scene.dispose(); }
  assert.throws(() => validateScene({ ...doc, sequence: [{ time: 0, lookAt: 'nico' }] }));
});
test('Final camera keeps mirrored cast facing forward through an orbit without sliding hands or feet', () => {
  let angle = 0;
  const scene = createProduction({
    world: 'city', duration: 3,
    characters: [{ id: 'nico', yaw: 1.8, costume: 'student', accessories: ['backpack'] }],
    sequence: [{ time: 0, actor: 'nico', direction: 'backLeft', action: 'walkAway' }],
  }, { direct({ camera }) {
    camera.position.set(5 * Math.sin(angle), 2.7, 5 * Math.cos(angle));
    camera.lookAt(0, 1, 0);
  } });
  try {
    const { actor } = scene.items.get('nico');
    let start, contacts;
    for (angle of [0, Math.PI, -Math.PI / 2, Math.PI / 2, 0]) {
      const { camera } = scene.seek(1);
      const normal = new T.Vector3(0, 0, 1).transformDirection(actor.head.matrixWorld);
      assert.ok(normal.dot(camera.position.clone().sub(vec(actor.head)).normalize()) > .97);
      const pose = [actor.left.foot, actor.right.foot, actor.left.hand, actor.right.hand].map(translate);
      contacts ??= pose;
      assert.deepEqual(pose, contacts);
      assert.ok(actor.head.localToWorld(new T.Vector3(...actor.headSocket)).distanceTo(vec(actor.neck)) < 1e-6);
      if (angle === 0) {
        start ??= actor.head.matrixWorld.clone();
        assert.ok(start.equals(actor.head.matrixWorld));
      }
    }
  } finally { scene.dispose(); }
});
test('Look Check restores the live scene even if GPU readback fails', async () => {
  const { createLookMask } = await import('./look-check.mjs');
  const scene = new T.Scene(), camera = new T.PerspectiveCamera();
  const wall = new T.Mesh(), paper = new T.Mesh(), mist = new T.Mesh();
    const rim = new T.Mesh();
    rim.name = 'Clothing outline';
  paper.name = 'Face surface';
  mist.material.depthWrite = false;
    scene.add(wall, paper, mist, rim);
  const original = scene.children.map((item) => item.material);
  const sky = scene.background = new T.Color(0x143962);
  let current = null, drawn = false;
  const renderer = {
    shadowMap: { autoUpdate: true },
    getRenderTarget: () => current, setRenderTarget: (target) => { current = target; },
    render() {
      drawn = true;
      assert.ok(wall.material.isShadowMaterial);
      assert.ok(!mist.visible);
        assert.ok(!rim.visible);
      assert.equal(paper.material.color.getHex(), 0x0000ff);
      assert.equal(this.shadowMap.autoUpdate, false);
    },
    readRenderTargetPixels() { throw Error('Readback failed'); },
  };
  const mask = createLookMask(renderer, 180, 320);
  try {
    assert.throws(() => mask.read(scene, camera), /Readback failed/);
      assert.ok(drawn && renderer.shadowMap.autoUpdate && mist.visible && rim.visible);
    assert.equal(current, null);
    assert.equal(scene.background, sky);
    scene.children.forEach((item, i) => assert.equal(item.material, original[i]));
  } finally {
    mask.dispose();
    for (const item of scene.children) { item.material.dispose(); item.geometry.dispose(); }
  }
});
test('Sunset shadows cover the whole visible checkpoint and survive seeks across formats', () => {
  const scene = createProduction({ world: 'harvestCheckpoint', seed: 42, lighting: 'sunset' });
  try {
    const sun = scene.world.root.children.find((o) => o.isDirectionalLight);
    function sample(t, aspect) {
      const { camera, lighting } = scene.seek(t, aspect);
      lighting.fitShadows(camera);
      scene.scene.updateMatrixWorld(true);
      sun.shadow.updateMatrices(sun);
      for (const depth of [camera.near, 31.44, scene.scene.fog.far])
        for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) {
          const p = new T.Vector3(x, y, 0).applyMatrix4(camera.projectionMatrixInverse);
          p.multiplyScalar(-depth / p.z).applyMatrix4(camera.matrixWorld).project(sun.shadow.camera);
          assert.ok(p.toArray().every((v) => Math.abs(v) <= 1), 'visible point outside shadow map');
        }
      return sun.shadow.matrix.toArray();
    }
    const initial = sample(0, 9 / 16);
    sample(0, 16 / 9);
    sample(1, 1);
    assert.deepEqual(sample(0, 9 / 16), initial);
  } finally {
    scene.dispose();
  }
});
test('Look Check samples cuts and endpoints and respects intentional darkness', async () => {
  const { sampleFrames, gradeLook } = await import('./look-check.mjs');
  const { lookProfile } = await import('../world/lighting-profiles.mjs');
  const frames = sampleFrames(300, 30, [{ time: 1.1, cut: true }, { time: 5.3, camera: 'push' }]);
  assert.equal(new Set(frames).size, 20);
  assert.deepEqual([frames[0], frames.at(-1)], [0, 299]);
  for (const i of [32, 33, 159]) assert.ok(frames.includes(i));
  assert.deepEqual(sampleFrames(3, 30, []), [0, 1, 2]);
  for (const lighting of R.lighting) assert.ok(lookProfile({ lighting }).name);
  const day = lookProfile({ lighting: 'morning' });
  const image = { brightness: 62, saturation: 45, shadows: 23, clipped: 0, highlights: 0, faceLight: null };
  assert.equal(gradeLook(image, day).status, 'PASS');
  assert.equal(gradeLook({ ...image, shadows: 5 }, day).status, 'WARNING');
  assert.equal(gradeLook({ ...image, clipped: 8 }, day).status, 'FAIL');
  assert.equal(gradeLook({ ...image, lowerShade: 10, centerShade: 53 }, day).status, 'WARNING');
  const dark = { ...image, brightness: 26, shadows: 3 };
  assert.equal(gradeLook(dark, day).status, 'FAIL');
  assert.equal(gradeLook(dark, lookProfile({ lighting: 'night' })).status, 'PASS');
  assert.equal(lookProfile({ lighting: 'morning' }, { sub: true }).name, 'Underwater');
});
test('Look Check measures displayed pixels, directional shadows and clipping separately', async () => {
  const { measureLook } = await import('./look-check.mjs');
  const image = new Uint8ClampedArray([
    0, 0, 0, 255, 255, 255, 255, 255, 200, 100, 100, 255, 200, 100, 100, 255,
  ]);
  const mask = new Uint8Array(16);
  mask[8] = 255;
  mask[13] = 255;
  const result = measureLook(image, mask, 2);
  assert.equal(result.shadows, 25);
  assert.equal(result.lowerShade, 0);
  assert.equal(result.clipped, 25);
  assert.equal(result.highlights, 25);
  assert.equal(result.saturation, 25);
  assert.ok(Math.abs(result.brightness - 48.78) < 0.02);
  assert.throws(() => measureLook(image, mask.subarray(0, 4), 2));
  assert.throws(() => gradeLook({ ...result, brightness: NaN }, { brightness: [10, 50] }));
});
const translate = (o) =>
  vec(o)
    .toArray()
    .map((v) => v.toFixed(6));
function finite(root) {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    assert.ok(o.matrixWorld.elements.every(Number.isFinite), o.name);
    if (o.isInstancedMesh) {
      assert.ok(o.instanceMatrix.array.every(Number.isFinite));
      if (o.instanceColor) assert.ok(o.instanceColor.array.every(Number.isFinite));
    }
  });
}
test('Food tracks a moving scale on the ship deck across seeks', () => {
  const p = createProduction({
    world: 'sinkingShipInterior', duration: 4,
    props: [{ id: 'scale', type: 'weighingScale' }, { id: 'fruit', type: 'mango', scale: .8 }],
    sequence: [{ time: 0, camera: 'worldRoute' }, { time: 0, actor: 'scale', value: 1, duration: 2 }],
  }, { direct({ items }) { placeOnSurface(items, 'fruit', 'scale'); } });
  try {
    const scale = p.items.get('scale'), fruit = p.items.get('fruit');
    const surface = scale.asset.anchors.get('surface');
    const sample = t => {
      p.seek(t);
      const bottom = fruit.root.localToWorld(new T.Vector3(0, fruit.asset.bounds.min.y, 0));
      assert.ok(bottom.distanceTo(vec(surface)) < 1e-6);
      return scale.root.worldToLocal(bottom).y;
    };
    const initial = sample(0);
    assert.ok(Math.abs(initial - sample(2) - .045) < 1e-6);
    assert.ok(Math.abs(sample(0) - initial) < 1e-6);
    assert.throws(() => placeOnSurface(p.items, 'scale', 'fruit'), RangeError);
  } finally { p.dispose(); }
});
test('A meal stays flat against a tilted tray with local offsets', () => {
  const p = createProduction({
    duration: 3, props: [{ id: 'servingTray', scale: 1.2 }, { id: 'silog', yaw: .3 }],
    sequence: [{ time: 0, camera: 'worldRoute' }],
  }, { direct({ items }) {
    items.get('servingTray').root.rotation.z = .21;
    placeOnSurface(items, 'silog', 'servingTray', .11, 0);
  } });
  try {
    for (const t of [0, 2, 0]) {
      p.seek(t);
      const meal = p.items.get('silog'), surface = p.items.get('servingTray').asset.anchors.get('surface');
      const base = meal.root.localToWorld(new T.Vector3(0, meal.asset.bounds.min.y, 0));
      assert.ok(surface.worldToLocal(base).distanceTo(new T.Vector3(.11, 0, 0)) < 1e-6);
      const up = o => new T.Vector3(0, 1, 0).transformDirection(o.matrixWorld);
      assert.ok(up(meal.root).distanceTo(up(surface)) < 1e-6);
    }
  } finally { p.dispose(); }
});
test('catalog is executable across every object, vehicle, species, effect and physics preset', () => {
  const lib = library(42);
  try {
    for (const [ids, make] of [
      [R.props, prop],
      [R.animals, animal],
      [R.vehicles, vehicle],
    ]) {
      for (const id of ids) {
        const item = make(lib, id);
        assert.ok(!item.bounds.isEmpty(), id);
        assert.ok(item.anchors.has('grip'), id);
        if (['valveWheel', 'watertightDoor', 'lifeRing', 'lifeJacket'].includes(id))
          assert.ok(item.anchors.has('support'), id);
        if (id === 'watertightDoor' || id === 'valveWheel') {
          const grip = item.anchors.get('grip');
          const start = vec(grip);
          item.at(1, 0.4);
          assert.ok(vec(grip).distanceTo(start) > 0.2);
          item.at(0, 0);
          assert.ok(vec(grip).distanceTo(start) < 1e-6);
        }
        for (const u of [0, 0.54, 1]) {
          item.at(3 * u, u, 5 * u);
          finite(item.root);
        }
        item.dispose();
      }
    }
    for (const id of R.effects) {
      const fx = effect(id, 42);
      fx.at(0.32, 2);
      finite(fx.root);
      fx.at(4, 2);
      assert.equal(fx.root.visible, false);
      fx.dispose();
    }
    for (const id of R.physics) {
      const o = new T.Group();
      o.position.y = 2;
      simulate(o, id, 0.4, 0.6, 0);
      finite(o);
    }
  } finally {
    lib.dispose();
  }
});
test('every action, face, garment and camera can be sampled on one timeline', () => {
  const sequence = R.actions.map((action, i) => ({
    time: i,
    action,
    ...(['stir', 'scoop'].includes(action) ? { target: 'ladle', link: 'bowl' } : {}),
    ...(action === 'chop' ? { target: 'kitchenKnife', link: 'choppingBoard' } : {}),
    emotion: R.emotions[i % R.emotions.length],
  }));
  for (const [i,e] of sequence.entries()) {
    const camera = R.cameras[i % R.cameras.length];
    const shot = {time:i,camera};
    if (camera==='twoCharacterTracking') shot.target='rosa';
    if (['objectToCharacterReveal','causeAndEffectTracking'].includes(camera))
      Object.assign(shot,{focus:'bowl',target:'nico'});
    e.shot=shot;
  }
  const p = createProduction({
    world: 'office',
    duration: sequence.length,
    characters: [{ id: 'nico' },{id:'rosa',at:[2,0,0]}],
    props: ['ladle', 'bowl', 'kitchenKnife', 'choppingBoard'].map(id => ({ id })),
    sequence:sequence.flatMap(({shot,...action})=>[action,shot]),
  });
  try {
    for (const e of sequence) {
      const frame = p.seek(e.time + 0.12);
      assert.ok(frame.camera.matrixWorld.elements.every(Number.isFinite), e.shot.camera);
      finite(p.items.get('nico').root);
    }
  } finally {
    p.dispose();
  }
  for (let i = 0; i < R.costumes.length; i += 13) {
    const characters = R.costumes.slice(i, i + 13).map((costume, j) => ({
      id: 'a' + j,
      model: R.characters[i + j],
      costume,
      accessories: [R.accessories[j % R.accessories.length]],
      state: R.states[j],
    }));
    const p = createProduction({ characters, world: 'office' });
    try {
      p.seek(1);
      for (const row of p.items.values()) finite(row.root);
    } finally {
      p.dispose();
    }
  }
});
test('full demo timelines have finite shots, clear contacts and reversible seeks', () => {
  for (const n of [1, 2, 3]) {
    const p = createProduction(sample(n));
    try {
      for (let i = 0; i < p.count; i++) {
        const f = p.frame(i);
        assert.ok(f.camera.position.y > 0, n + ' ' + i);
        assert.ok(f.camera.projectionMatrix.elements.every(Number.isFinite));
        assert.deepEqual(f.warnings, [], n + ' ' + i + ' ' + f.warnings.join(','));
      }
      const snapshot = () => {
        const f = p.seek(3.38);
        return [
          f.camera.matrixWorld.toArray(),
          ...[...p.items.values()].map((o) => translate(o.actor?.right.hand ?? o.root)),
        ];
      };
      const a = snapshot();
      p.seek(p.doc.duration);
      p.seek(0.05);
      assert.deepEqual(snapshot(), a);
      assert.throws(() => p.frame(-1));
      assert.throws(() => p.frame(p.count));
    } finally {
      p.dispose();
      p.dispose();
    }
    assert.throws(() => p.seek(0));
  }
});
test('scene audit checks framing and reports contacts without modifying its input', () => {
  const scene = {
    world: 'office',
    duration: 0.5,
    characters: [{ id: 'nico' }],
    props: [{ id: 'table', at: [0, 0, 0] }],
  };
  const copy = structuredClone(scene);
  const report = inspectScene(scene);
  assert.ok(report.notes.some((n) => n.message.includes('overlaps table')));
  assert.equal(report.sampledFrames, 15);
  assert.deepEqual(copy, scene);
});
test('handshake shares contact and the medical kit follows the two hands', () => {
  const p = createProduction(sample(2)),
    q = createProduction(sample(3));
  try {
    p.seek(3.26);
    assert.ok(
      vec(p.items.get('king').actor.right.hand).distanceTo(vec(p.items.get('guest').actor.left.hand)) <
        0.002,
    );
    q.seek(8.4);
    const a = q.items.get('vera').actor;
    const middle = vec(a.left.hand).lerp(vec(a.right.hand), 0.5);
    assert.ok(middle.distanceTo(vec(q.items.get('kit').asset.anchors.get('grip'))) < 0.002);
  } finally {
    p.dispose();
    q.dispose();
  }
});
test('bad input fails before asset creation and interrupted motion stays continuous', () => {
  const lead = { id: 'nico' };
  for (const invalid of [
    { version: 2 },
    { props: [{ type: '__proto__' }] },
    { title: 9 },
    { characters: [lead, lead] },
    { characters: [{ id: 'nico', at: [1, NaN, 2] }] },
    { duration: Infinity },
    { audio: [{ id: '../escape', time: 0 }] },
    { props: new Array(100) },
    JSON.parse('{"__proto__":1}'),
  ])
    assert.throws(() => validateScene(invalid));
  for (const e of [
    { action: 'constructor' },
    { hand: 'right' },
    { target: 'missing' },
    { camera: 'missing' },
    { move: [0, 2] },
    { physics: 'bounce' },
    { emotion: 'bad' },
    { duration: 0 },
  ])
    assert.throws(() => validateScene({ characters: [lead], sequence: [{ time: 0, ...e }] }));
  const doc = validateScene({
    characters: [lead],
    sequence: [
      { time: 0, move: [3, 0, 0], duration: 3 },
      { time: 1, move: [2, 0, 0] },
    ],
  });
  const sample = sequenceFor(doc, doc.characters[0]);
  assert.ok(Math.abs(sample(1).position[0] - sample(0.999999).position[0]) < 0.0001);
  assert.equal(sample(1).distance, sample(1).position[0]);
});
test('dialogue ducks ambience, resolves phonemes and respects silence', () => {
  const p = createProduction({
    world: 'attic',
    characters: [{ id: 'nico' }],
    audio: [
      { time: 0, id: 'room', kind: 'ambience' },
      {
        time: 1,
        id: 'line',
        actor: 'nico',
        duration: 1,
        phonemes: [
          [0, 'AA'],
          [0.5, 'MBP'],
        ],
      },
    ],
  });
  try {
    assert.equal(activeCues(p.doc, 0.7)[0].volume, 1);
    assert.ok(activeCues(p.doc, 1.2)[0].volume < 1);
    p.seek(1.6);
    assert.equal(p.items.get('nico').options.phoneme, 'MBP');
    p.seek(2);
    assert.equal(p.items.get('nico').options.phoneme, undefined);
    assert.equal(activeCues(p.doc, 2)[0].volume, 1);
  } finally {
    p.dispose();
  }
});
test('storyboard holds props across cuts and resets on release and reverse seek', () => {
  const doc = storyboard(
    { world: 'office', characters: [{ id: 'nico' }], props: [{ id: 'book', at: [0.45, 0.95, 0.35] }] },
    [
      { duration: 1, camera: 'push', events: [{ action: 'grab', target: 'book' }] },
      { duration: 1, camera: 'arc', events: [{ action: 'talk' }] },
      { duration: 1, camera: 'pull', events: [{ action: 'putDown', target: 'book' }] },
    ],
  );
  const p = createProduction(doc);
  try {
    const a = p.items.get('nico').actor,
      grip = p.items.get('book').asset.anchors.get('grip');
    p.seek(1.35);
    assert.ok(vec(grip).distanceTo(vec(a.right.hand)) < 1e-4);
    p.seek(3);
    assert.ok(vec(grip).distanceTo(vec(a.right.hand)) > 0.05);
    p.seek(1.35);
    assert.ok(vec(grip).distanceTo(vec(a.right.hand)) < 1e-4);
  } finally {
    p.dispose();
  }
});
test('fallback speech envelopes preserve silence and clamp loud speech', () => {
  const signal = new Float32Array(1000);
  signal.fill(0.48, 400, 800);
  const buffer = { duration: 1, sampleRate: 1000, getChannelData: () => signal };
  assert.equal(mouthLevel(buffer, 0.11), 0);
  assert.equal(mouthLevel(buffer, 0.53), 1);
  assert.equal(mouthLevel(buffer, 1), 0);
});
test('frame writer respects backpressure and cancellation', async () => {
  const c = new AbortController(),
    times = [];
  const p = createProduction({ world: 'office', duration: 0.25, fps: 24 });
  try {
    await renderFrames(p, 1, async (_, i, t) => {
      await Promise.resolve();
      assert.equal(i, times.length);
      times.push(t);
    });
    assert.equal(times.length, 6);
    assert.equal(times[5], 5 / 24);
    c.abort();
    await assert.rejects(renderFrames(p, 1, () => {}, c.signal));
  } finally {
    p.dispose();
  }
});
test('offline program imports only packaged dependencies and lists matching presets', async () => {
  const { toolPages } = await import('../build-demo.mjs');
  const html = toolPages()['Production.html'];
  const data = (id) => JSON.parse(html.split(id + '>')[1].split('</script>')[0]);
  const map = data('type="importmap"').imports;
  assert.deepEqual(JSON.parse(read('presets.json')), R);
  const episodes = data('id="examples"');
  assert.equal(episodes.length, 9);
  assert.deepEqual(episodes.at(-2), validateScene(JSON.parse(read('../Productions/Second-Look/scene.json'))));
  assert.deepEqual(episodes.at(-1), validateScene(JSON.parse(read('../Productions/Mystery-Box/scene.json'))));
  for (const doc of episodes) validateScene(doc);
  for (const [id, url] of Object.entries(map)) {
    if (!id.startsWith('production/')) continue;
    const code = Buffer.from(url.split(',')[1], 'base64').toString();
    for (const [, other] of code.matchAll(/from ['"]([^'"]+)['"]/g))
      assert.ok(Object.hasOwn(map, other), id + ' ' + other);
    if (id === 'production/player.mjs')
      for (const [, k] of code.matchAll(/\$\('([^']+)'\)/g))
        assert.ok(html.includes('id="' + k + '"'), k);
  }
});

test('shared camera stays continuous through demo cues and isolates deliberate cuts', () => {
  for (const n of [1, 2, 3]) {
    const p = createProduction(sample(n));
    try {
      for (const e of p.doc.sequence.filter((e) => e.camera && e.time > 0)) {
        const old = p.seek(e.time - 1e-6).camera,
          before = old.clone(),
          after = p.seek(e.time).camera;
        assert.equal(old, after);
        assert.ok(before.position.distanceTo(after.position) < 0.0001);
        assert.ok(before.quaternion.angleTo(after.quaternion) < 0.0001);
        assert.ok(Math.abs(before.fov - after.fov) < 0.001);
        assert.ok(Math.abs(before.focus - after.focus) < 0.001);
      }
    } finally {
      p.dispose();
    }
  }
  const doc = {
    duration: 2,
    world: 'classroom',
    characters: [{ id: 'nico' }],
    sequence: [
      { time: 0, camera: 'worldRoute' },
      { time: 1, camera: 'reactionShot', cut: true },
    ],
  };
  const p = createProduction(doc);
  try {
    const prev = p.seek(0.999999).camera.clone(),
      next = p.seek(1).camera;
    assert.ok(prev.position.distanceTo(next.position) > 0.1);
    const expected = next.matrixWorld.toArray();
    p.seek(0.6, 16 / 9);
    assert.deepEqual(p.seek(1).camera.matrixWorld.toArray(), expected);
  } finally {
    p.dispose();
  }
});
test('fixed shutter is centered, bounded by cuts and deterministic at 30 and 60 fps', () => {
  for (const fps of [30, 60]) {
    const doc = validateScene({
      fps,
      duration: 3,
      sequence: [{ time: 1, camera: 'worldRoute', cut: true }],
    });
    const samples = shutterSamples(doc, fps);
    assert.ok(samples.every((s) => s.time >= 1));
    assert.ok(shutterSamples(doc, fps - 1).every((s) => s.time < 1));
    assert.deepEqual(samples, shutterSamples(doc, fps));
    for (const axis of ['x', 'y'])
      assert.ok(Math.abs(samples.reduce((sum, s) => sum + s[axis], 0)) < 1e-8);
    assert.deepEqual(shutterSamples(doc, 0, 1), [{ time: 0, x: 0, y: 0 }]);
    assert.throws(() => shutterSamples(doc, 0, 17));
  }
});
test('navigation detours around props and preserves upper landing during reverse seeking', () => {
  assert.throws(() => findPath([0, 0, 0], [45, 0, 0], () => true), /40 m/);
  assert.throws(() => findPath([0, 0, 0], [1, 0, 0], () => false), /endpoint/);
  const doc = {
    world: 'palengke',
    duration: 5,
    characters: [{ id: 'nico', at: [-2, 0, 0] }],
    props: [{ id: 'crate', at: [0, 0, 0] }],
    sequence: [{ time: 0, action: 'walk', navigate: true, move: [2, 0, 0] }],
  };
  const p = createProduction(doc);
  try {
    for (let i = 0; i <= 20; i++) assert.deepEqual(p.seek(i / 4).warnings, []);
    p.seek(2.5);
    assert.ok(Math.abs(p.items.get('nico').root.position.z) > 0.5);
  } finally {
    p.dispose();
  }
  const q = createProduction({
    world: 'staircases',
    duration: 10,
    characters: [{ id: 'nico', at: [4, 0, 8.42] }],
    sequence: [
      { time: 0, action: 'walkUpstairs', navigate: true, move: [4, 0, 1.52] },
      { time: 5, action: 'walkDownstairs', navigate: true, move: [4, 0, 8.42] },
    ],
  });
  try {
    const y = (t) => {
      q.seek(t);
      return q.items.get('nico').root.position.y;
    };
    assert.ok(y(5) > 5);
    assert.equal(y(10), y(0));
    assert.ok(y(5) > 5);
  } finally {
    q.dispose();
  }
});
test('handoff changes owner at contact and rewinds without double attachment', () => {
  const p = createProduction({
    world: 'palengke',
    characters: [
      { id: 'nico', at: [-0.45, 0, 0] },
      { id: 'vera', at: [0.45, 0, 0] },
    ],
    props: [{ id: 'apple', at: [0, 1, 0.4] }],
    sequence: [{ time: 0, action: 'give', target: 'apple', handoff: 'vera', duration: 2 }],
  });
  try {
    const position = (t) => {
      p.seek(t);
      return vec(p.items.get('apple').asset.anchors.get('grip'));
    };
    const before = position(1.199999),
      after = position(1.2);
    assert.ok(before.distanceTo(after) < 0.001);
    assert.equal(p.items.get('nico').held, null);
    assert.ok(after.distanceTo(vec(p.items.get('vera').actor.left.hand)) < 0.002);
    assert.deepEqual(position(1.199999), before);
    assert.equal(p.items.get('nico').held.object, p.items.get('apple'));
  } finally {
    p.dispose();
  }
});
test('template runs a complete approach and pickup with stable framing', async () => {
  const result = inspectScene(episode, { direct });
  assert.equal(result.camera.cuts, 0);
  assert.equal(result.sampledFrames, 315);
  assert.deepEqual(result.notes, []);
  const { renderEpisode } = await import('../build-episode.mjs');
  const html = await renderEpisode('Episode-Template');
  const { imports } = JSON.parse(html.split('type="importmap">')[1].split('</script>')[0]);
  assert.ok(imports['episode/main.mjs']);
  assert.match(html, /boot\(direct, episode\)/);
  for (const invalid of [
    { cut: true },
    { aperture: 1 },
    { camera: 'worldRoute', blend: -1 },
    { navigate: true },
    { approach: true },
    { exposure: 5 },
    { action: 'give', handoff: 'nico' },
  ]) {
    assert.throws(
      () => validateScene({ characters: [{ id: 'nico' }], sequence: [{ time: 0, ...invalid }] }),
      RangeError,
    );
  }
});

test('an interrupted transfer cannot take a prop back from another actor', () => {
  const p = createProduction({
    world: 'palengke',
    characters: [{ id: 'nico' }, { id: 'vera' }, { id: 'mina' }],
    props: [{ id: 'apple' }],
    sequence: [
      { time: 0, actor: 'nico', action: 'give', target: 'apple', handoff: 'vera', duration: 3 },
      { time: 1, actor: 'mina', action: 'holdOneHand', target: 'apple' },
    ],
  });
  try {
    p.seek(2);
    assert.equal(p.items.get('mina').held.object, p.items.get('apple'));
    assert.ok(!p.items.get('vera').held);
    assert.ok(!p.items.get('nico').held);
    p.seek(0.5);
    assert.equal(p.items.get('nico').held.object, p.items.get('apple'));
  } finally {
    p.dispose();
  }
});
test('two-handed tools follow moving grip and support points on repeat seeks', () => {
  for (const [action, id] of [
    ['dig', 'shovel'],
    ['pullRope', 'rope'],
  ]) {
    const p = createProduction({
      world: 'palengke',
      characters: [{ id: 'nico' }],
      props: [{ id, at: [0.21, 0, 0.53] }],
      duration: 3,
      sequence: [{ time: 0, action, target: id }],
    });
    try {
      const actor = p.items.get('nico').actor,
        anchors = p.items.get(id).asset.anchors;
      p.seek(1.5);
      assert.ok(vec(actor.right.hand).distanceTo(vec(anchors.get('grip'))) < 0.015);
      assert.ok(vec(actor.left.hand).distanceTo(vec(anchors.get('support'))) < 0.015);
      const pose = translate(actor.right.hand);
      p.seek(0.71);
      p.seek(1.5);
      assert.deepEqual(translate(actor.right.hand), pose);
    } finally {
      p.dispose();
    }
  }
});

const routeDemo = (id) => JSON.parse(read('../Productions/' + id + '/scene.json'));
test('route plans validate locations, per-leg options and traveler ownership', () => {
  const locations = ['forest', 'city'];
  assert.ok(R.connectors.length >= 14);
  assert.equal(new Set(R.connectors).size, R.connectors.length);
  assert.equal(R.travelPresets.length, 9);
  assert.equal(planConnections({ locations }).links[0].type, 'forestTrailConnector');
  for (const override of [
    { locations: ['forest'] },
    { locations: ['forest', 'unknown'] },
    { locations: Array(17).fill('forest') },
    { connections: [] },
    { world: 'village' },
    { seed: -1 },
    { continuousCamera: false },
    { quality: 'ultra' },
  ]) {
    assert.throws(() => validateScene({ locations, ...override }));
  }
  for (const entry of [
    'unknown',
    { length: 8.3 },
    { length: 82 },
    { travel: 'cut' },
    { rise: 8 },
    { type: 'elevatorConnector', rise: 0 },
    { unrecognized: true },
  ]) {
    assert.throws(() => planConnections({ locations, connections: [entry] }));
  }
  const doc = routeDemo('Crossing');
  doc.sequence[1].move = [1, 0, 0];
  assert.throws(() => validateScene(doc), /traveler/);
});
test('all connectors stream and all travel lenses give finite transforms, including lift transit', () => {
  const locations = Array.from({ length: R.connectors.length + 1 }, (_, i) =>
    i % 2 ? 'village' : 'forest',
  );
  const w = createConnectedScene({ locations, connections: R.connectors, quality: 'standard' });
  try {
    assert.ok(w.tiles.size < w.plan.links.length);
    for (const link of w.plan.links) {
      const u = link.mid / w.plan.length;
      const cam = w.cameraAt(u);
      w.update(cam.position, u * w.plan.duration, u);
      finite(w.root);
      assert.equal(w.position.link.type, link.type);
      for (const style of R.travelPresets) finite(w.cameraAt(u, 9 / 16, style, true));
      if (link.lift) {
        const pos = (k) => w.plan.pose((link.start + link.length * k) / w.plan.length);
        assert.equal(pos(0.4).s, pos(0.6).s);
        assert.ok(pos(0.4).y < pos(0.6).y);
        assert.equal(w.ground(0, -link.mid), w.position.y);
      }
    }
    w.update(w.cameraAt(0).position, 0, 0);
    assert.equal(w.position.s, 0);
  } finally {
    w.dispose();
    w.dispose();
  }
  assert.throws(() => w.update({ x: 0, z: 0 }));
});
test('checker detects a real lane seam, material mismatch and blocked entrance', () => {
  // Keep both chunks resident at the same LOD while injecting defects.
  const w = createConnectedScene({
    locations: ['forest', 'village', 'city'],
    connections: [{ length: 8 }, { length: 8 }],
  });
  try {
    const report = auditConnections(w);
    assert.equal(report.seams, 1);
    assert.deepEqual(report.issues, []);
    w.prepareRoute(w.plan.stops[1].s);
    const part = [...w.tiles.values()].find((p) => p.link === w.plan.links[1]);
    const lane = part.root.getObjectByName('Lane');
    const shader = { ...T.ShaderLib.standard, uniforms: {} };
    lane.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader, /mixRelief/);
    assert.ok(shader.uniforms.nextGround);
    lane.geometry.attributes.position.array[0] += 1;
    lane.geometry.attributes.uv.array[1] += 0.25;
    w.set.walls.push(new T.Box3(new T.Vector3(-2, -1, -24), new T.Vector3(2, 3, -20)));
    const errors = auditConnections(w).issues.map((e) => e.message);
    assert.ok(errors.includes('Lane gap'), JSON.stringify(errors));
    assert.ok(errors.includes('Lane material mismatch'));
    assert.ok(errors.includes('Blocked route or entrance'));
  } finally {
    w.dispose();
  }
});
test('lantern, traveler and camera survive a reverse seek across streamed locations', () => {
  const p = createProduction(routeDemo('Crossing'));
  try {
    const actor = p.items.get('nico');
    function shot() {
      const f = p.seek(17);
      assert.equal(p.items.get('nico'), actor);
      assert.equal(actor.held.object, p.items.get('lantern'));
      return [f.camera.matrixWorld.toArray(), translate(actor.root), translate(actor.held.object.root)];
    }
    const before = shot();
    p.seek(p.doc.duration);
    assert.deepEqual(shot(), before);
  } finally {
    p.dispose();
  }
});
test('connected demo journeys pass route checks and avoid cuts', () => {
  for (const id of ['Route', 'Crossing', 'Jeepney', 'Blue-Depths']) {
    const doc = routeDemo(id),
      report = inspectScene(doc, { stride: 10 });
    assert.equal(report.route.seams, doc.locations.length - 2);
    assert.deepEqual(report.route.issues, [], id);
    assert.equal(report.camera.cuts, 0, id);
  }
});
