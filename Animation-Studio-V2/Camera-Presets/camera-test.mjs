import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {presets,movement,sequence,curve,createRig,fitDistance,railShot,subjectTrack,obstruction,headingShot} from './Camera-Kit.mjs';
import {readFileSync as read} from 'node:fs';
const readFileSync=(file,...args)=>read(new URL(file,import.meta.url),...args);
const near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b);
test('Hermite channels share velocity across keys and stay inside each range',()=>{
 const c=curve([0,1,2,3],[0,1,3,-2]);
 for(const t of [1,2]) near((c(t)-c(t-.00001))/.00001,(c(t+.00001)-c(t))/.00001,.0003);
 for(let i=0;i<=300;i++)assert.ok(c(i/100)>=-2&&c(i/100)<=3);
 assert.throws(()=>curve([0,0],[1,2]));
 assert.throws(()=>movement('missing'));
 assert.throws(()=>createRig([{t:0,target:[0,0,0],distance:0},{t:1,target:[0,1,0],distance:1}]));
 assert.throws(()=>fitDistance(1,1,38,1,.5));
});
test('Every preset is deterministic on seeks and produces finite transforms in three formats',()=>{
 assert.ok(Object.keys(presets).length >= 52);
 for(const id of Object.keys(presets)){
   const m=movement(id,{duration:5,portrait:.49});
   const anchor=new T.Object3D();anchor.position.set(2,3,1);
   for(const a of [9/16,16/9,1]){
     const snapshot=m.frame(105,60,a,anchor).matrixWorld.clone();
     for(let f=0;f<=300;f++){
       const c=m.frame(f,60,a,anchor);
       assert.ok(c.matrixWorld.elements.every(Number.isFinite)&&c.projectionMatrix.elements.every(Number.isFinite),id);
       assert.ok(c.focus>c.near&&c.focus<c.far);
     }
     assert.ok(snapshot.equals(m.at(1.75,a,[2,3,1]).matrixWorld));
   }
 }
});
test('Optical zoom holds eye, dolly zoom holds plane size and rack moves focus',()=>{
 const m=movement('zoom'),d=movement('dollyZoom'),r=movement('rack');
 const initial=m.at(0).position.clone();
 for(let i=0;i<=100;i++){
   const t=i*.05;near(m.at(t).position.distanceTo(initial),0);
   const c=d.at(t);near(c.focus*Math.tan(c.fov*Math.PI/360),3*Math.tan(49*Math.PI/360));
 }
 near(r.at(0).focus,1.8);near(r.at(5).focus,4.5);
});
test('Overlap blends space and lens. Invalid timing gaps fail',()=>{
 const a=movement('push'),b=movement('arc');
 const track=sequence([{start:0,end:5,sample:a.sample},{start:3,end:8,sample:b.sample}]);
 const previous=track.at(0,1).position.clone();
 for(let i=1;i<=480;i++){
   const c=track.at(i/60,1);assert.ok(c.position.distanceTo(previous)<.12);previous.copy(c.position);
 }
 assert.throws(()=>sequence([{start:0,end:3,sample:a.sample},{start:4,end:7,sample:b.sample}]));
});
test('Rail, lead and obstacle ray in a straight corridor',()=>{
 const path=railShot({points:[[0,2,10],[0,2,5],[0,2,0]],duration:10,ease:false});
 near(path.length,10);const c=path.at(5);near(c.position.z,5,.001);
 const p=subjectTrack([{t:0,position:[0,0,0]},{t:5,position:[5,0,0]}],{radius:.2,lookAhead:.5});
 near(p(2).x,2.5);
 const wall=new T.Mesh(new T.BoxGeometry(2,4,.12),new T.MeshBasicMaterial());wall.position.set(0,2,2);wall.updateMatrixWorld();
 assert.equal(obstruction(c,[0,2,0],[wall]).object,wall);
 wall.position.x=4;wall.updateMatrixWorld();assert.equal(obstruction(c,[0,2,0],[wall]),null);
});
import {walkAndReact,faceToProp,turningChase,hallway} from './examples/camera.mjs';

test('Reusable scenes keep finite smooth motion and rotate around a world anchor',()=>{
 const m=movement('chase'),turned=headingShot(m,-90);
 const q=m.at(0).position.clone();
 const eye=turned.at(0,1,[5,0,2]).position;
 near(eye.x,5-q.z);near(eye.z,2+q.x);
 for(const [rig,duration] of [[walkAndReact().shot,12],[faceToProp(),7.6],[turningChase(),7],[hallway(),6]]){
   for(const a of [1,9/16,16/9]){
     let last=rig.at(0,a).position.clone();
     for(let i=1;i<=duration*60;i++){
       const c=rig.at(i/60,a);
       assert.ok(c.matrixWorld.elements.every(Number.isFinite));
       assert.ok(c.position.distanceTo(last)<.26);
       last.copy(c.position);
     }
   }
 }
});
import {makeMarkers} from './lab/markers.mjs';
test('Marker rig tracks the requested anchor and grid does not affect framing',()=>{
  const demo=makeMarkers();
  for(const id of Object.keys(presets)){
    const m=movement(id);
    for(const t of [0,2.5,5]){
      const anchor=demo.update(id,t,5);
      const before=m.at(t,1,anchor).matrixWorld.clone();
      demo.grid.visible=!demo.grid.visible;
      assert.ok(m.at(t,1,demo.update(id,t,5)).matrixWorld.equals(before));
      if(['follow','lead','chase'].includes(id))assert.ok(anchor.isObject3D);
    }
  }
});
test('Offline lab contains Three.js, camera module, the current shot guide and calibration markers',()=>{
  const html=readFileSync('Camera-Lab.html','utf8');
  const imports=JSON.parse(html.split('<script type="importmap">')[1].split('</script>')[0]).imports;
  assert.deepEqual(Object.keys(imports).sort(),['calibration','camera-guide','camera-kit','three','three-core']);
  const decode=id=>Buffer.from(imports[id].split(',')[1],'base64').toString();
  const guide=JSON.parse(decode('camera-guide').slice('export default '.length));
  for (const id of Object.keys(presets)) {
    assert.ok(guide[id]?.length > 12, id);
    assert.doesNotMatch(guide[id], /Ref-\d/);
  }
  assert.equal(decode('camera-kit'),readFileSync('Camera-Kit.mjs','utf8'));
  assert.equal(decode('calibration'),readFileSync('lab/markers.mjs','utf8').replace("'../Camera-Kit.mjs'","'camera-kit'"));
  const script=html.split('<script type="module">')[1].split('</script>')[0];
  assert.equal(script,readFileSync('lab/play.mjs','utf8'));
  for(const id of script.matchAll(/\$\('([\w-]+)'\)/g))assert.ok(html.includes('id="'+id[1]+'"'),id[1]);
  for(const name in imports)for(const match of decode(name).matchAll(/from ['"]([^'"]+)['"]/g)){
    if(match[1].startsWith('.')||match[1].startsWith('three'))assert.ok(imports[match[1]],match[1]);
  }
});
