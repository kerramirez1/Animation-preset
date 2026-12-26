import * as T from 'three';
const {CatmullRomCurve3,Vector3,Raycaster,MathUtils,PerspectiveCamera,Quaternion}=T;
// Standalone. Three.js lang ang dependency. Metro, segundo at degrees ang public API.

const {degToRad:rad,radToDeg:deg,clamp,lerp}=MathUtils;
const V=(a)=>new Vector3(...a);
function point(p){
  if(p?.isObject3D) return p.getWorldPosition(new Vector3());
  if(p?.isVector3) p=p.toArray();
  if(!Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)) throw TypeError('Expected [x,y,z], Vector3 or Object3D');
  return V(p);
}
function positive(x){if(!Number.isFinite(x)||x<=0)throw RangeError('Expected a positive value');return x}
function validLens(x){if(positive(x)>=178)throw RangeError('FOV must be less than 178 degrees');return x}
export const smooth=u=>{u=clamp(u,0,1);return u*u*u*(u*(u*6-15)+10)};
export function fitDistance(height,width,fov,aspect,margin=.1){
  if(margin<0||margin>=.5||!Number.isFinite(margin))throw RangeError('Invalid margin');
  return Math.max(positive(height),positive(width)/positive(aspect))/(2*(1-2*margin)*Math.tan(rad(validLens(fov))/2));
}
export function dollyFov(fov,initialDistance,distance){
  return deg(2*Math.atan(Math.tan(rad(validLens(fov))/2)*positive(initialDistance)/positive(distance)));
}
// C1 monotone Hermite. Iisa ang slope sa magkabilang dulo ng bawat dugtungan.
// Kapag nagpabalik ang direksiyon, dahan-dahang prumeno sa halip na lumampas.
export function curve(times,values){
  const t=[...times],v=[...values],n=t.length;
  if(n<2||v.length!==n||!v.every(Number.isFinite)||t.some((x,i)=>!Number.isFinite(x)||(i&&x<=t[i-1])))throw RangeError('Check keys and increasing times');
  const h=t.slice(1).map((x,i)=>x-t[i]),d=h.map((a,i)=>(v[i+1]-v[i])/a);
  const slopes=t.map((_,i)=>{
    if(!i||i===n-1||d[i-1]*d[i]<=0)return 0;
    const a=2*h[i]+h[i-1],b=h[i]+2*h[i-1];
    return (a+b)/(a/d[i-1]+b/d[i]);
  });
  return time=>{
    if(!Number.isFinite(time))throw TypeError('Invalid time');
    if(time<=t[0])return v[0];
    if(time>=t[n-1])return v[n-1];
    let i=0,hi=n-1;
    while(hi-i>1){
      const mid=(i+hi)>>1;
      if(t[mid]<time)i=mid;else hi=mid;
    }
    const u=(time-t[i])/h[i];
    return lerp(v[i],v[i+1],u*u*(3-2*u))+h[i]*u*(1-u)*((1-u)*slopes[i]-u*slopes[i+1]);
  };
}
export function lensPose({eye,target,fov=38,roll=0,focus,aperture=0}){
  eye=point(eye);target=point(target);
  const dist=eye.distanceTo(target);
  if(!Number.isFinite(roll)||!Number.isFinite(aperture)||aperture<0||dist<.001)throw RangeError('Invalid camera pose');
  const aim=new PerspectiveCamera();
  aim.position.copy(eye);
  aim.lookAt(target);
  aim.rotateZ(rad(roll));
  return {eye,rotation:aim.quaternion.clone(),fov:validLens(fov),focus:positive(focus??dist),aperture};
}
export function blendPoses(a,b,u){
  const k=smooth(u);
  return {eye:a.eye.clone().lerp(b.eye,k),rotation:new Quaternion().slerpQuaternions(a.rotation,b.rotation,k),
    fov:lerp(a.fov,b.fov,k),focus:lerp(a.focus,b.focus,k),aperture:lerp(a.aperture,b.aperture,k)};
}
// One point-to-point move with stationary handles. For intermediate keys
// in a continuous shot use createRig, which shares tangents between keys.
export function cinematicMove({from,to,duration,hold=0,settle=0}){
  if(![duration,hold,settle].every(Number.isFinite)||hold<0||settle<0||duration<=hold+settle)
    throw RangeError('Invalid movement duration or handles');
  const start=lensPose(from),end=lensPose(to);
  return {duration,sample(t){
    if(!Number.isFinite(t))throw RangeError('Invalid movement time');
    return blendPoses(start,end,(t-hold)/(duration-hold-settle));
  }};
}
export function applyPose(camera,p,aspect){
  if(!camera?.isPerspectiveCamera)throw TypeError('Use a perspective camera');
  camera.aspect=positive(aspect);camera.fov=validLens(p.fov);camera.zoom=1;
  camera.position.copy(p.eye);camera.quaternion.copy(p.rotation);
  camera.focus=p.focus;camera.userData.aperture=p.aperture;
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  return camera;
}
// Lahat ng key ay nasa iisang mode. Orbit o eye. Ang anchor ay world position.
// Ibigay ang posisyon ng gumagalaw na subject sa eksaktong oras ng render.
export function createRig(keys,{camera=new PerspectiveCamera(38,1,.04,240),shake=0,seed=0,portrait=0}={}){
  if(!Array.isArray(keys)||keys.length<2)throw RangeError('Provide two or more keys');
  if(![shake,seed,portrait].every(Number.isFinite)||shake<0||portrait<0)throw RangeError('Invalid rig option');
  const times=keys.map(k=>k.t),fromEye=keys[0].eye!=null;
  const axes=['x','y','z'];
  const track=fn=>curve(times,keys.map(fn));
  const vec=name=>{
    const c=axes.map(axis=>track(k=>point(k[name])[axis]));
    return t=>V(c.map(f=>f(t)));
  };
  if(keys.some(k=>(k.eye!=null)!==fromEye))throw Error('Do not mix eye and orbit keys');
  const targetAt=vec('target'),eyeAt=fromEye?vec('eye'):null;
  const distance=fromEye?null:track(k=>positive(k.distance));
  const yaw=track(k=>k.yaw??0),pitch=track(k=>k.pitch??0);
  if(!fromEye&&keys.some(k=>Math.abs(k.pitch??0)>=90))throw RangeError('Keep pitch inside ±90°');
  const lens=track(k=>validLens(k.fov??38)),roll=track(k=>k.roll??0),blur=track(k=>k.aperture??0);
  const focus=keys.some(k=>k.focus!=null)?track(k=>positive(k.focus)):null;
  function sample(t,aspect=16/9,anchor=[0,0,0]){
    const origin=point(anchor),a=positive(aspect);
    const target=targetAt(t);
    const y=rad(yaw(t)),p=rad(pitch(t));
    const delta=eyeAt?eyeAt(t).sub(target):V([Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p)]).multiplyScalar(distance(t));
    const stretch=Math.pow(Math.max(1,1/a),portrait);
    const eye=delta.multiplyScalar(stretch).add(target).add(origin);
    target.add(origin);
    if(shake){
      eye.x+=shake*(.76*Math.sin(5.41*t+seed)+.24*Math.sin(13*t));
      eye.y+=shake*(.68*Math.cos(4.1*t+seed)+.32*Math.sin(9*t));
    }
    return lensPose({eye,target,fov:lens(t),roll:roll(t),focus:focus ? focus(t)*stretch : undefined,aperture:blur(t)});
  }
  const at=(t,aspect,anchor)=>applyPose(camera,sample(t,aspect,anchor),aspect??16/9);
  function frame(index,fps,aspect,anchor){
    if(!Number.isInteger(index)||index<0)throw RangeError('Use a non-negative frame');
    return at(index/positive(fps),aspect,anchor);
  }
  return {sample,at,frame,camera,start:times[0],end:times.at(-1)};
}
// Ang dalawang shot ay dapat mag-overlap. Parehong world space ang pose sa blend.
// Zero overlap = sadyang cut. Gumamit lang kapag may malinaw na dahilan.
export function sequence(clips,camera=new PerspectiveCamera(38,1,.04,240)){
  if(!clips?.length)throw Error('Empty sequence');
  clips.forEach(({start,end,sample},i)=>{
    const last=clips[i-1];
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||typeof sample!=='function'||
      (i&&(start<=last.start||start>last.end||end<=last.end))||(i>1&&start<clips[i-2].end))
      throw RangeError('Invalid interval, gap or triple overlap');
  });
  function at(time,aspect){
    if(!Number.isFinite(time))throw TypeError('Invalid time');
    const t=clamp(time,clips[0].start,clips.at(-1).end);
    const i=clips.findLastIndex(c=>c.start<=t),b=clips[i],a=clips[i-1];
    const read=c=>c.sample(t-c.start,aspect,c.anchorAt?.(t));
    const pose=a&&t<a.end?blendPoses(read(a),read(b),(t-b.start)/(a.end-b.start)):read(b);
    return applyPose(camera,pose,aspect);
  }
  return {at,camera};
}

// Iikot ang buong shot sa anchor. Lokal na segundo ang t at degrees ang heading.
// Ang 0 ay orihinal na orientation. +90° ang pag-ikot mula +Z papuntang +X.
export function headingShot(shot,heading){
  if(typeof shot?.sample!=='function'||!(typeof heading==='function'||Number.isFinite(heading)))
    throw TypeError('Use a relative shot and a heading in degrees');
  const camera=new PerspectiveCamera(38,1,.04,240);
  function sample(t,aspect=16/9,anchor=[0,0,0]){
    const angle=typeof heading==='function'?heading(t):heading;
    if(!Number.isFinite(angle))throw RangeError('Invalid heading');
    const q=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),rad(angle));
    const p=shot.sample(t,aspect);
    p.eye.applyQuaternion(q).add(point(anchor));
    p.rotation.premultiply(q);
    return p;
  }
  return {sample,camera,at:(t,a=16/9,anchor)=>applyPose(camera,sample(t,a,anchor),a)};
}


// Default na metro para sa subject na ~1.8 m. Ang anchor ay nasa sahig sa pagitan ng paa.
// Ang galaw ay nakasentro sa +Z side maliban sa mga preset na sadyang umiikot.
const shots={};
function add(id,title,use,rows,options={}){
  shots[id]={title,use,options,keys:rows.map(([t,x,y,z,distance,yaw,pitch,fov,roll=0,aperture=0,focus])=>
    ({t,target:[x,y,z],distance,yaw,pitch,fov,roll,aperture,focus}))};
}
add('push','Dahan-dahang lapit','Pagbibigay-diin sa reaksiyon',[[0,0,1,0,6,-9,7,36],[1,0,1.4,0,2.45,4,3,31,0,.8]]);
add('pull','Paglayo','Mula sa mukha patungo sa buong lugar',[[0,0,1.38,0,2.35,5,2,34,0,.7],[1,0,1,0,8,-12,14,39]]);
add('zoom','Optical zoom','Fixed ang camera position. Lente lang ang nagbabago.',[[0,0,1.35,0,4,0,3,49],[1,0,1.35,0,4,0,3,18,0,.7]]);
add('punch','Mabilis na zoom','Isang biglang reaksyon na may maikling settle',[[0,0,1.38,0,4,0,4,42],[.37,0,1.38,0,4,0,4,39],[.57,0,1.38,0,4,0,4,16],[.76,0,1.38,0,4,0,4,18],[1,0,1.38,0,4,0,4,17]]);
add('dollyZoom','Dolly zoom','Pareho ang laki sa focal plane habang nagbabago ang perspective',[[0,0,1.08,0,3,0,0,49],[1,0,1.08,0,8,0,0,20]],{compensate:true});
add('arc','Orbit arc','Kurbadang reveal para sa isang tauhang 2.5D',[[0,0,1.09,0,4,-32,6,36],[.55,0,1.16,0,3.56,3,8,35],[1,0,1.1,0,4,32,6,36]]);
add('orbit','360° orbit','Paikot na kuha ng volumetric na produkto',[[0,0,.45,0,2.1,0,14,36],[.5,0,.41,0,1.85,180,21,34],[1,0,.45,0,2.1,360,14,36]]);
add('crane','Crane down','Mula sa establishing shot pababa sa subject',[[0,0,.8,0,10,-19,54,42],[1,0,1.18,0,3.5,9,4,35]]);
add('rise','Crane up','Mula sa tauhan hanggang tanaw ang buong lugar',[[0,0,1.2,0,3.1,-8,3,36],[1,0,.5,0,11,24,64,39]]);
add('follow','Side tracking','Sumabay sa naglalakad. Ibigay ang gumagalaw na anchor.',[[0,.34,1,0,4.35,-10,5,37],[1,.28,1.2,0,3.6,10,3,35]]);
add('chase','Chase','Sundan mula sa likod ang papalayong sasakyan sa −Z',[[0,0,.8,-.5,4.9,12,24,51],[1,0,.82,-.65,3.65,-15,18,46]]);
add('lead','Leading shot','Umatras kasabay ng papalapit na subject sa +Z',[[0,0,1.08,0,4.8,-6,4,36],[1,0,1.32,0,3,7,3,33]]);
add('low','Mababang anggulo','Pagpapakilala sa mahalagang tauhan',[[0,0,.9,0,4,-13,-10,37],[1,0,1.28,0,2.88,9,-14,34]]);
add('overhead','Top view','Plano ng mesa, mapa o bagay sa lapag',[[0,0,.32,0,3,-12,68,36],[1,0,.3,0,2.22,4,89.5,33]]);
add('insert','Close-up ng prop','I-anchor sa base ng prop na mga 0.7 m ang taas',[[0,0,.39,0,2.3,25,15,35,0,.65],[1,0,.44,0,1.36,-8,8,29,0,1]]);
add('handheld','Handheld','Banayad na pagkilos sa usapan',[[0,0,1.23,0,3.1,-9,5,35],[1,0,1.33,0,2.81,6,4,35]],{shake:.021});
add('roll','Dutch roll','Pagbabago ng balanse sa dramatikong eksena',[[0,0,1.14,0,4,5,4,35,0],[1,0,1.32,0,3,6,4,33,-12]]);
add('rack','Rack focus','Mula sa bagay na 1.8 m ang layo patungo sa tauhan sa 4.5 m',[[0,0,1,0,4.5,0,3,36,0,1.3,1.8],[.32,0,1,0,4.5,0,3,36,0,1.3,1.8],[.78,0,1,0,4.5,0,3,36,0,1.3,4.5],[1,0,1,0,4.5,0,3,36,0,1.3,4.5]]);
function path(id,title,use,rows){
  shots[id]={title,use,options:{},keys:rows.map(([t,eye,target,fov=38,aperture=0])=>({t,eye,target,fov,aperture}))};
}
path('pan','Pan','Pagtingin mula kaliwa pakanan',[[0,[0,1.55,5],[-2,1.1,0]],[1,[0,1.55,5],[2,1.1,0]]]);
path('tilt','Tilt up','Mula sa sapatos hanggang mukha',[[0,[0,1,2.8],[0,.38,0],28],[1,[0,1,2.8],[0,1.48,0],27]]);
path('truck','Truck','Pahalang na galaw na may parallax',[[0,[-2,1.4,4],[-2,1.08,0]],[1,[2,1.4,4],[2,1.08,0]]]);
path('pedestal','Pedestal','Itaas ang camera nang walang ikot',[[0,[0,.54,2.9],[0,.54,0],29],[1,[0,1.55,2.9],[0,1.55,0],29]]);
path('dialogue','Dalawang kausap','Ipasa ang atensiyon sa kabilang nagsasalita',[[0,[-.38,1.48,3.25],[-.83,1.31,0],30,.5],[.49,[0,1.59,4.2],[0,1.16,0],38],[1,[.38,1.48,3.25],[.83,1.31,0],30,.5]]);
path('shoulder','Over the shoulder','Mula sa balikat sa harap patungo sa kausap',[[0,[-.3,1.57,3.8],[.14,1.32,0],36,.8],[1,[-.07,1.51,3],[.25,1.38,0],28,1]]);
path('door','Pasok sa pinto','Dumaan sa gitna ng nakabukas na pinto sa z = 2.6',[[0,[.45,1.5,6.3],[0,1.14,0],46],[.54,[0,1.48,2.6],[0,1.28,0],44],[1,[.1,1.46,1.85],[0,1.4,0],39,.5]]);
path('reveal','Paglampas sa harang','Dumaan sa gilid ng poste bago ihayag ang subject',[[0,[-1.4,1.4,4],[0,1.25,0],36],[1,[1.15,1.54,3.24],[0,1.27,0],34,.45]]);
path('pov','POV','Mataas na kuha mula sa mata ng naglalakad',[[0,[-1,1.57,5],[-.8,1.43,0],56],[.6,[-.52,1.61,3],[0,1.4,0],52],[1,[.3,1.57,1.92],[0,1.41,0],49]]);
path('sweep','Whip pan','Mabilis na paglipat ng tingin sa pangalawang subject',[[0,[0,1.4,3.25],[-1.6,1.33,0],32],[.35,[0,1.4,3.25],[-1.4,1.33,0],32],[.62,[0,1.4,3.25],[1.53,1.33,0],32],[1,[0,1.4,3.25],[1.4,1.33,0],30]]);
// Story beats use normalized times so they can be retimed without changing the path.
add('cinematicDrift','Cinematic drift','Gentle lateral drift',[[0,-.06,1.12,0,4.6,-4,6,36],[1,.06,1.19,0,4.36,3,4,35]]);
add('pushAndDrift','Push and drift','Approach then drift past the subject',[[0,0,1,0,6,-8,8,38],[.4,0,1.32,0,3.17,3,5,32],[1,.06,1.39,0,2.96,8,4,31]]);
add('pullAndDrift','Pull and drift','Reveal then hold with a slow drift',[[0,0,1.39,0,2.7,6,2,32],[.48,0,1,0,6.2,-8,9,39],[1,.12,.97,0,6.6,-13,11,39]]);
add('extremePullOut','Extreme pull-out','Reveal the entire location',[[0,0,1.38,0,2.3,0,2,31],[.59,0,1.1,0,22,-22,14,42],[1,0,1,0,29,-27,16,44]]);
path('verticalFollow','Vertical follow','Track a drop from hand to floor',[[0,[.34,2.35,2.6],[0,2,0],33],[.68,[.13,.63,2.6],[0,.24,0],34],[1,[0,.59,2.48],[0,.17,0],33]]);
path('subjectSwitch','Subject switch','Pan and refocus between staggered subjects',[[0,[-.29,1.49,4],[-.81,1.32,.93],32,1],[.33,[-.25,1.48,4],[-.78,1.31,.89],32,1],[.71,[.28,1.46,4],[.77,1.31,0],30,1],[1,[.32,1.45,3.84],[.8,1.33,0],29,1]]);
add('focusAndPush','Focus and push','Foreground detail to face',[[0,0,1,0,5,-6,5,36,0,1.2,2],[.6,0,1.28,0,3.43,2,4,33,0,1,3.43],[1,0,1.4,0,2.83,4,3,31,0,.63,2.83]]);
path('windowThrough','Through a window','Cross the opening at z=3',[[0,[.83,1.1,8],[0,1.73,3],44],[.46,[0,1.72,3],[0,1.58,.5],41],[1,[.12,1.52,2.12],[0,1.39,0],36,.55]]);
path('undergroundReveal','Underground reveal','Lower into a cutaway',[[0,[.22,1.94,4],[0,1.26,0],42],[.58,[.18,-.62,4],[0,-.95,0],39],[1,[0,-1.52,3.7],[0,-1.65,0],36]]);
add('orbitPullOut','Orbit pull-out','Wide curved reveal',[[0,0,1.35,0,2.8,-22,4,32],[.58,0,1,0,6,6,19,38],[1,0,.7,0,10,34,34,42]]);
add('orbitPushIn','Orbit push-in','Descending curved approach',[[0,0,.72,0,10,-34,32,42],[.46,0,1.04,0,6,-5,15,37],[1,0,1.37,0,2.8,23,4,32]]);
path('aerialSweep','Aerial sweep','Elevated crossing shot',[[0,[-7,7,7],[-1,.2,0],46],[.52,[0,5,6],[0,.65,0],40],[1,[8,4,7],[1,1,0],41]]);
add('impactShake','Impact shake','Short impulse with a damped recovery',[[0,0,1.24,0,4,0,3,36],[.24,0,1.24,0,4,0,3,36],[.29,.045,1.19,0,3.76,0,4,34,-3],[.39,-.027,1.29,0,3.9,0,2,35,1.6],[.51,.015,1.22,0,3.85,0,3,35,-.7],[.72,0,1.24,0,3.86,0,3,35,.2],[1,0,1.24,0,3.86,0,3,35]]);
add('floatingCamera','Floating camera','A slow rocking cycle',[[0,0,1.17,0,4.6,-2,4,37,-3],[.25,0,1.32,0,4.51,0,6,37],[.5,0,1.17,0,4.6,2,4,37,3],[.75,0,1.05,0,4.69,0,2,37],[1,0,1.17,0,4.6,-2,4,37,-3]]);
add('snapZoomOut','Snap zoom out','Fast comic reveal and settle',[[0,0,1.39,0,3,0,3,24],[.3,0,1.39,0,3,0,3,24],[.54,0,1,0,6,0,3,48],[.69,0,1,0,5.82,0,3,43],[1,0,1,0,5.86,0,3,44]]);
add('reactionCutIn','Reaction cut-in','Snap to a reaction with a small overshoot',[[0,0,1.09,0,4.8,-6,4,36],[.15,0,1.09,0,4.8,-6,4,36],[.27,0,1.41,0,2.39,2,2,27],[.42,0,1.37,0,2.66,1,3,29],[1,0,1.39,0,2.58,2,3,29]]);
// Story coverage. The production rig supplies moving world anchors.
add('wideStoryFollow','Wide story follow','Sabayan ang lakad o trabaho, kita ang paa at daan.',[
  [0,.22,1.38,0,9.5,-12,6,41],[.52,.26,1.42,0,9,-4,5,40],[1,.12,1.4,0,9.2,6,6,40]]);
add('environmentalPullback','Environmental pullback','Mula sa ginagawa, ilantad ang panganib sa paligid.',[
  [0,0,1.42,0,8,7,6,40],[.62,.35,1.7,0,12,1,12,42],[1,.65,2,0,17,-7,18,44]]);
add('twoCharacterTracking','Two-character tracking','Sabayan ang dalawa. Ilagay ang kausap sa target.',[
  [0,-.16,1.38,0,9.4,-11,5,42],[.5,0,1.45,0,9,0,5,42],[1,.18,1.4,0,9.5,10,6,42]]);
add('objectToCharacterReveal','Object to character','Mula sa bagay sa focus, dumulas sa taong target.',[
  [0,0,1,0,3.2,-8,13,39],[.42,0,1.16,0,5.8,0,9,40],[1,0,1.4,0,8.6,10,6,41]]);
add('causeAndEffectTracking','Cause and effect','Sundan ang sanhi sa focus hanggang sa epekto sa target.',[
  [0,0,1.2,0,7,-14,8,42],[.45,0,1.12,0,7.5,0,14,43],[1,0,1.36,0,8,8,8,42]]);
add('windowToInteriorReveal','Window to interior','Itapat ang daan sa bukas na bintana bago lumapit.',[
  [0,0,1.76,0,16,0,3,42],[.55,0,1.56,0,11,0,1,42],[1,0,1.4,0,8,0,3,41]]);
add('wideCinematicOrbit','Wide cinematic orbit','Ipakita ang pagitan ng bida at paligid sa mababaw na arko.',[
  [0,0,1.45,0,10,-17,7,42],[.5,.14,1.55,0,9.6,0,9,42],[1,0,1.48,0,10,17,7,42]]);
add('reactionPullback','Reaction pullback','Bigyan ng sandali ang mukha bago ipakita ang pinanggalingan.',[
  [0,0,1.78,0,6.9,5,4,39],[.23,0,1.75,0,6.9,5,4,39],[1,.2,1.45,0,11,-7,8,42]]);
// Reels timing is in seconds. Amount is signed projected scale change.
function profile(mode, seconds, range, amount, scaleRange, framing, use, avoid) {
  return { mode, seconds, range, amount, scaleRange, framing, use, avoid };
}
// Distances are baseline metres prior to fitting the measured subject.
// Positive pitch here means elevation above the target.
function aerial(
  seconds,
  range,
  pitch,
  distance,
  yaw,
  use,
  avoid,
  fallback,
  terms,
  capability = 'open flight corridor',
  mode = 'reveal',
) {
  return {
    ...profile(
      mode,
      seconds,
      range,
      0,
      null,
      mode === 'actionTracking' ? 'action' : 'environment',
      use,
      avoid,
    ),
    aerial: true,
    pitch,
    distance,
    yaw,
    capability,
    fallback,
    terms,
    clearance: 0.16,
  };
}
export const aerialProfiles = Object.freeze({
  droneEstablishing: aerial(
    1.6,
    [1.2, 2],
    [38, 32],
    [14, 12],
    [-5, 5],
    'Introduce the location',
    'Incomplete roofs',
    'wideStoryFollow',
    'drone shot aerial view mula sa itaas kuha mula sa taas kuha sa ibabaw ng lungsod',
  ),
  droneDive: aerial(
    1.35,
    [0.8, 1.5],
    [39, 10],
    [13, 9.7],
    [0, 0],
    'Descend to a readable subject',
    'Blind roof crossings',
    'storyPush',
    'pababang camera dive lapit',
  ),
  droneRise: aerial(
    1.45,
    [0.9, 1.6],
    [10, 37],
    [9.7, 13],
    [0, 0],
    'Reveal the surroundings',
    'Exposed ground edges',
    'quickPullback',
    'paakyat na camera crowd taas',
  ),
  droneFollow: aerial(
    null,
    null,
    [32, 32],
    [11, 11],
    [0, 0],
    'Follow a vehicle or runner',
    'Tracking the head',
    'actionTracking',
    'drone na sumusunod sasakyan kotse tracking',
    'clear moving route',
    'actionTracking',
  ),
  droneOrbit: aerial(
    1.9,
    [1.2, 2.2],
    [31, 31],
    [11, 11],
    [-12, 12],
    'Orbit a measured pivot',
    'Unfinished rear walls',
    'gentleArc',
    'paikot barko orbit',
  ),
  droneFlyover: aerial(
    1.7,
    [1, 2],
    [40, 30],
    [14, 10],
    [0, 0],
    'Advance along a clear lane',
    'Trees and bridges',
    'aerialSweep',
    'lumipad ibabaw kalsada flyover',
  ),
  dronePullAway: aerial(
    1.45,
    [0.8, 1.5],
    [14, 37],
    [9.6, 14],
    [0, 0],
    'Reveal a ship or the scale of an event',
    'An unbuilt horizon',
    'cinematicReveal',
    'aerial view ng barko ocean paglayo',
  ),
  birdEyeReveal: aerial(
    1.1,
    [0.6, 1.2],
    [69, 86],
    [6, 5],
    [0, 0],
    'Read a layout from overhead',
    'Face-led dialogue',
    'detailReveal',
    'top view overhead shot mapa mesa',
    'clear overhead volume',
  ),
  droneDescentReveal: aerial(
    1.65,
    [1, 1.8],
    [42, 17],
    [14, 10],
    [-9, 0],
    'Land on a destination',
    'Obstructed approach',
    'droneDive',
    'pababa landing destination',
  ),
  verticalCrossSection: aerial(
    1.65,
    [1, 1.8],
    [5, 5],
    [9, 9],
    [0, 0],
    'Connect stacked levels',
    'Unmeasured floor openings',
    'stableHold',
    'mula sa ilalim ng lupa papunta sa loob ng barko underground hatch',
    'authored section or open hatch',
  ),
  verticalCutawayDive: aerial(
    1.65,
    [1, 1.8],
    [5, 5],
    [9, 9],
    [0, 0],
    'Descend through a surveyed section',
    'Unmeasured floor openings',
    'stableHold',
    'baba lusong section dive',
    'authored section or open hatch',
  ),
  verticalCutawayRise: aerial(
    1.65,
    [1, 1.8],
    [5, 5],
    [9, 9],
    [0, 0],
    'Rise through a surveyed section',
    'Unmeasured floor openings',
    'stableHold',
    'taas angat section rise',
    'authored section or open hatch',
  ),
  droneThroughWindow: aerial(
    1.7,
    [1, 1.8],
    [0, 0],
    [9, 4],
    [0, 0],
    'Enter a room through an opening',
    'Closed glass or a narrow opening',
    'stableHold',
    'papasok sa bintana pintuan window doorway',
    'open framed window or door',
  ),
  droneLocationTransition: aerial(
    2.3,
    [1.5, 2.5],
    [12, 12],
    [11, 11],
    [0, 0],
    'Connect adjacent locations',
    'Unconnected geography',
    'droneTransition',
    'paglipat lugar city village transition',
    'connected outdoor route',
  ),
});

export const reelProfiles = Object.freeze({
  ...aerialProfiles,
  quickPush: profile(
    'slowPush',
    0.6,
    [0.45, 0.75],
    0.16,
    [0.12, 0.2],
    'action',
    'Fast realization',
    'Small idle gestures',
  ),
  reactionPunch: profile(
    'slowPush',
    0.45,
    [0.3, 0.55],
    0.22,
    [0.18, 0.28],
    'reaction',
    'Sudden surprise',
    'Repeated punches in dialogue',
  ),
  storyPush: profile(
    'slowPush',
    0.9,
    [0.7, 1.2],
    0.18,
    [0.15, 0.25],
    'action',
    'Growing tension',
    'Filling an entire narration line',
  ),
  detailReveal: profile(
    'slowPush',
    0.8,
    [0.6, 1],
    0.27,
    [0.2, 0.35],
    'reaction',
    'Reveal a visible clue',
    'Hidden sockets or unreadable tiny details',
  ),
  quickPullback: profile(
    'slowPullback',
    0.7,
    [0.5, 0.9],
    -0.25,
    [-0.35, -0.2],
    'environment',
    'Unexpected context',
    'Unfinished set edges',
  ),
  cinematicReveal: profile(
    'slowPullback',
    1.6,
    [1.2, 2],
    -0.3,
    [-0.45, -0.25],
    'environment',
    'Final revelation',
    'Confined rooms without clearance',
  ),
  subjectTransfer: profile(
    'controlledPan',
    0.85,
    [0.5, 1],
    0,
    null,
    'dialogue',
    'Hand focus to another speaker',
    'Switching at every word',
  ),
  stableHold: profile(
    'locked',
    null,
    null,
    0,
    [0, 0],
    'dialogue',
    'Hold a readable expression',
    'Travel beyond the safe area',
  ),
  actionTracking: profile(
    'actionTracking',
    null,
    null,
    0,
    null,
    'action',
    'Track purposeful travel',
    'Chasing head bob',
  ),
  gentleArc: profile(
    'gentleArc',
    1.2,
    [0.8, 1.6],
    0,
    null,
    'environment',
    'Reveal depth with parallax',
    'Walls or obstructed faces',
  ),
});
export function reelProgress(time, motion) {
  const u = clamp((time - motion.start) / motion.duration, 0, 1);
  return motion.easing === 'cubic' ? u * u * (3 - 2 * u) : smooth(u);
}
for (const [id, p] of Object.entries(reelProfiles)) {
  const title = id.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());
  if(p.aerial){
    const keys=[0,1].map(i=>[i,0,1.4,0,p.distance[i],p.yaw[i],p.pitch[i],44]);
    if(id==='verticalCrossSection'||id==='verticalCutawayRise') keys[0][2]-=4;
    if(id==='verticalCutawayDive') keys[1][2]-=4;
    if(id==='droneLocationTransition') keys.splice(1,0,[.5,0,1.4,0,14,4,40,44]);
    add(id,title,p.use,keys);
    continue;
  }
  const end = dollyFov(42, 1, 1 + p.amount);
  add(id, title, p.use, [
    [0, 0, 1.4, 0, 10, 0, 3, 42],
    [1, id === 'subjectTransfer' ? 1.5 : 0, 1.4, 0, 10, id === 'gentleArc' ? 9 : 0, 3, end],
  ]);
}

// A lab path illustrates the lens. The episode supplies measured world coordinates.
export const connectedStudies = Object.freeze({
  connectedCraneReveal: [
    'Itaas at ilayo para makita ang daungan',
    'crane geography daungan',
    'Shorten the climb at a set edge',
    [-1, 1.5, 5],
    [-1, 3, 7],
  ],
  deepParallaxTruck: [
    'Dumausdos nang pahalang sa magkakaibang lalim',
    'parallax pahalang patong',
    'Shorten the truck if a face is crowded',
    [-1, 1.5, 6],
    [1, 1.5, 6],
  ],
  foregroundPass: [
    'Lampasan ang gilid ng poste para ihayag ang susunod na tao',
    'edge harang poste',
    'Arc outside the obstruction',
    [-1.6, 1.5, 5],
    [0.2, 1.5, 5],
  ],
  speedRampTravel: [
    'Bilisan sa gitna ng paglipat sa susunod na palatandaan',
    'speed ramp mabilis biyahe',
    'Split an overlong transfer',
    [-1, 1.4, 7],
    [1, 1.4, 5],
  ],
  lowAltitudeRush: [
    'Dumaan sa mababang bukas na daan',
    'low flight mababa daan',
    'Raise the route above obstacles',
    [0, 0.85, 7],
    [0.6, 1, 5],
  ],
  occlusionWipe: [
    'Itago ang edit sa likod ng solidong poste',
    'hidden edit takip harang',
    'Use an explicit cut if any edge leaks',
    [-1.5, 1.5, 5],
    [1.5, 1.5, 5],
  ],
  timeShiftWipe: [
    'Palitan ang oras habang natatakpan ng poste',
    'day night gabi umaga',
    'Use a time cut if lighting spills',
    [1.5, 1.5, 5],
    [-1.5, 1.5, 5],
  ],
  objectRelativeTrack: [
    'Sundan ang socket ng bagay habang umiikot ito',
    'track spin sundan bagay',
    'Widen the follow if spin moves the anchor',
    [-0.3, 0.2, 1.3],
    [0, 0.2, 1.3],
  ],
  macroClueReveal: [
    'Ipakita ang tanda at ang pinagmulan nito',
    'macro clue palatandaan',
    'Use a detail insert if the approach is blocked',
    [0, 0.05, 0.8],
    [0, 0.15, 1.3],
  ],
  explodedViewReveal: [
    'Umatras habang bumubukas ang mekanismo',
    'exploded mechanism loob piyesa',
    'Use a static section for sealed assets',
    [0, 0.15, 1.3],
    [0.2, 0.45, 2],
  ],
});
for (const [id, [use, , , a, b]] of Object.entries(connectedStudies)) {
  const center =
    id === 'objectRelativeTrack' || id.endsWith('ClueReveal') || id === 'explodedViewReveal'
      ? [0, 0, 0]
      : [0, 1, 0];
  path(
    id,
    id.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()),
    use,
    [
      [0, a, center, 44],
      [1, b, center, 44],
    ],
  );
}
export const presets=shots;
export function reverseMovement(id,options={}){
  return movement(id,{...options,reverse:!options.reverse});
}
export function movement(id,{duration=reelProfiles[id]?.seconds??5,scale=1,portrait=0,seed=12,camera,reverse=false,ramp}={}){
  if(!Object.hasOwn(shots,id))throw RangeError('Unknown movement '+id);
  if(!Number.isFinite(duration)||duration<=0||!Number.isFinite(scale)||scale<=0)throw RangeError('Invalid duration or scale');
  if(typeof reverse!=='boolean')throw TypeError('Use a boolean reverse flag');
  let retime;
  if(ramp!=null){
    if(!Array.isArray(ramp)||ramp.length<2||ramp.some((pair,i)=>
      !Array.isArray(pair)||pair.length!==2||[...pair].some(x=>!Number.isFinite(x)||x<0||x>1)||
      (i&&pair[1]<ramp[i-1][1]))||ramp[0].some(x=>x!==0)||ramp.at(-1).some(x=>x!==1))
      throw RangeError('Expected normalized, increasing [time, progress] keys from 0 to 1');
    retime=curve(ramp.map(k=>k[0]),ramp.map(k=>k[1]));
  }
  const {keys,options}=shots[id];
  const mul=a=>a?.map(x=>x*scale);
  const rig=createRig(keys.map(k=>({...k,t:k.t*duration,target:mul(k.target),eye:mul(k.eye),
    distance:k.distance==null?undefined:k.distance*scale,focus:k.focus==null?undefined:k.focus*scale})),
    {camera,portrait,seed,shake:(options.shake??0)*scale});
  function sample(t,a,anchor){
    if(!Number.isFinite(t))throw TypeError('Invalid shot time');
    let time=clamp(t,0,duration);
    if(reverse)time=duration-time;
    if(retime)time=duration*retime(time/duration);
    const p=rig.sample(time,a,anchor);
    const profile = reelProfiles[id];
    if (profile?.amount) p.fov = dollyFov(keys[0].fov,1,1+profile.amount*smooth(time/duration));
    if(options.compensate)p.fov=dollyFov(keys[0].fov,rig.sample(0,a,anchor).focus,p.focus);
    return p;
  }
  const at=(t,a=16/9,anchor)=>applyPose(rig.camera,sample(t,a,anchor),a);
  function frame(index,fps,aspect,anchor){
    if(!Number.isInteger(index)||index<0||!Number.isFinite(fps)||fps<=0)throw RangeError('Invalid frame or fps');
    return at(index/fps,aspect,anchor);
  }
  return {at,frame,sample,camera:rig.camera,duration};
}



// Para sa malayang flight, hallway at drone. Ang getPointAt ay gumagamit ng arc length.
export function railShot({points,aim,duration,fov=40,ease=true,closed=false,aperture=0}){
  if(!Array.isArray(points)||points.length<2||!Number.isFinite(duration)||duration<=0)
    throw RangeError('Supply a positive duration and at least two points');
  function vector(a){
    if(a?.isVector3)a=a.toArray();
    if(!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite))throw RangeError('Use XYZ coordinates');
    return new Vector3(...a);
  }
  const route=new CatmullRomCurve3(points.map(vector),closed,'centripetal');
  route.arcLengthDivisions=Math.max(500,points.length*100);
  const length=route.getLength();
  if(length<.001)throw RangeError('Route too short');
  const camera=new PerspectiveCamera(40,1,.04,600);
  function sample(time,aspect){
    if(!Number.isFinite(time))throw TypeError('Invalid time');
    const t=MathUtils.clamp(time,0,duration);
    const u=ease?smooth(t/duration):t/duration;
    const eye=route.getPointAt(u);
    const target=aim==null?eye.clone().addScaledVector(route.getTangentAt(u),3):
      typeof aim==='function'?aim(t,u,aspect):aim;
    const lens=typeof fov==='function'?fov(t,u,aspect):fov;
    return lensPose({eye,target,fov:lens,aperture});
  }
  return {camera,length,duration,sample,at:(t,a=16/9)=>applyPose(camera,sample(t,a),a)};
}

// Time-based smoothing para sa recorded subject positions. Hiwalay sa render loop
// kaya pareho ang resulta sa pag-seek, anuman ang fps.
export function subjectTrack(keys,{radius=0,lookAhead=0}={}){
  if(!Array.isArray(keys)||!Number.isFinite(radius)||radius<0||!Number.isFinite(lookAhead))
    throw RangeError('Invalid tracking options');
  const times=keys.map(k=>k.t);
  const curves=[0,1,2].map(i=>curve(times,keys.map(k=>k.position[i])));
  return time=>{
    const result=new Vector3();
    let total=0;
    for(let i=-4;i<=4;i++){
      const w=5-Math.abs(i);
      const t=time+lookAhead+i*radius/4;
      const xyz=curves.map(channel=>channel(t));
      result.addScaledVector(new Vector3(...xyz),w);
      total+=w;
    }
    return result.divideScalar(total);
  };
}

// Ang harang ay mga napiling solid mesh lang. Huwag isama ang mismong tauhan.
// Diagnostic ang ray na ito. Ayusin ang control points sa magkabilang tabi ng sagabal.
export function obstruction(camera,subject,obstacles,margin=.02){
  const eye=camera.getWorldPosition(new Vector3());
  const end=subject?.isObject3D?subject.getWorldPosition(new Vector3()):
    subject?.isVector3?subject.clone():new Vector3(...subject);
  const delta=end.sub(eye),far=delta.length()-margin;
  if(far<=camera.near)return null;
  const ray=new Raycaster(eye,delta.normalize(),camera.near,far);
  return ray.intersectObjects(obstacles,true).find(hit=>{
    for(let p=hit.object;p;p=p.parent)if(!p.visible)return false;
    return true;
  })??null;
}


// Opsyonal na lens blur para sa rack focus. Hindi nito binabago ang laman ng user scene.
export function createLens(renderer, type=T.UnsignedByteType){
  const buffer=new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)});
  // Keep highlights in linear light until the Director's bloom and ACES pass.
  buffer.texture.colorSpace=type===T.HalfFloatType?T.LinearSRGBColorSpace:T.SRGBColorSpace;
  const size=new T.Vector2(),layer=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,2);
  const u={image:{value:buffer.texture},depthMap:{value:buffer.depthTexture},px:{value:new T.Vector2()},
    planes:{value:new T.Vector2()},focus:{value:1},amount:{value:0}};
  const mat=new T.ShaderMaterial({
    uniforms:u,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 v;
      void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`varying vec2 v;
      uniform sampler2D image,depthMap;
      uniform vec2 px,planes;
      uniform float focus,amount;
      void main(){
        float z=texture2D(depthMap,v).x;
        float d=planes.x*planes.y/(planes.y-z*(planes.y-planes.x));
        float radius=amount*smoothstep(.03,.70,abs(d-focus)/max(d,.01))*clamp(.009/px.y,1.,16.);
        vec4 col=texture2D(image,v);
        if(radius>.1){
          for(int i=0;i<20;i++){
            float a=2.39996*float(i), r=radius*sqrt((float(i)+.5)/20.);
            col+=texture2D(image,v+px*r*vec2(cos(a),sin(a)));
          }
          col/=21.;
        }
        gl_FragColor=col;
        #include <colorspace_fragment>
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat);
  layer.add(quad);
  function render(scene,camera,options={}){
    const aperture=options.aperture??camera.userData.aperture??0;
    if(!camera.isPerspectiveCamera||aperture<=0||options.enabled===false)
      return renderer.render(scene,camera);
    const old=renderer.getRenderTarget();
    if(old)size.set(old.width,old.height);else renderer.getDrawingBufferSize(size);
    buffer.setSize(size.x,size.y);
    u.px.value.set(1/size.x,1/size.y);
    u.planes.value.set(camera.near,camera.far);
    u.focus.value=options.focus??camera.focus;
    u.amount.value=aperture;
    try{renderer.setRenderTarget(buffer);renderer.render(scene,camera)}
    finally{renderer.setRenderTarget(old)}
    renderer.render(layer,ortho);
  }
  return {render,dispose(){mat.dispose();quad.geometry.dispose();buffer.dispose()}};
}
// Alias para sa lumang camera snippets. Focus at aperture lang ang kinokontrol.
export const createFinish=createLens;
