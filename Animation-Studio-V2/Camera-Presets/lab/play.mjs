import * as T from 'three';
import {presets,movement,createLens,reelProfiles} from 'camera-kit';
import guide from 'camera-guide';
import {makeMarkers} from 'calibration';
const $=s=>document.getElementById(s);
function start(){
 const w=makeMarkers(),r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
 r.setClearColor(0x000000,0);
 const fx=createLens(r),mat=$('mat'),move=$('move'),ids=Object.keys(presets);
 mat.appendChild(r.domElement);
 for(const [id,{title}] of Object.entries(presets))move.add(new Option(title,id));
 let previousId,shot,duration=5,t=0,playing=false,last;
 const format=()=>({wide:[1920,1080],tall:[1080,1920],square:[1080,1080]})[$('aspect').value];
 function draw(){
   const [width,height]=format(),id=move.value;
   const anchor=w.update(id,t,duration);
   const cam=shot.at(t,width/height,anchor);
   fx.render(w.scene,cam);
   $('read').textContent=t.toFixed(2)+' s · '+cam.fov.toFixed(1)+'° · '+cam.focus.toFixed(2)+' m';
   $('slider').value=t/duration;
 }
 function resize(){
   const [width,height]=format(),s=Math.min(mat.clientWidth/width,mat.clientHeight/height);
   if(s<=0)return;
   $('safe').hidden=width>=height || !w.grid.visible;
   $('safeNote').hidden=width>=height;
   $('safe').style.width=Math.floor(s*width)+'px';
   $('safe').style.height=Math.floor(s*height)+'px';
   r.setPixelRatio(Math.min(2,devicePixelRatio));r.setSize(Math.floor(s*width),Math.floor(s*height));draw();
 }
 function play(value){playing=value;last=undefined;$('play').textContent=value?'Ⅱ Pause':'▶ Simulan'}
 function choose(){
   play(false);t=0;
   const id=move.value;
   if (id!==previousId && (reelProfiles[id] || reelProfiles[previousId]))
     $('duration').value=reelProfiles[id]?.seconds??5;
   previousId=id;
   duration=Math.min(60,Math.max(.15,Number($('duration').value)||5));
   $('duration').value=duration;
   const story=reelProfiles[id] || ['wideStoryFollow','environmentalPullback','twoCharacterTracking','objectToCharacterReveal',
     'causeAndEffectTracking','windowToInteriorReveal','wideCinematicOrbit','reactionPullback'].includes(id);
   const portrait=story?.08:['rack','door','zoom','punch','dollyZoom','pan','tilt','sweep','pedestal'].includes(id)?0:.49;
   const reverse=$('reverse').checked,ramp=$('ramp').checked?[[0,0],[.32,.09],[.68,.91],[1,1]]:undefined;
   shot=movement(id,{duration,portrait,reverse,ramp});
   $('count').textContent=(move.selectedIndex+1)+' / '+ids.length;
   $('preset-id').textContent=id;
   $('note').textContent=guide[id] ?? presets[id].use;

   const useLens=presets[id].keys.some(k=>k.aperture>0);
   $('code').textContent=`import {movement${useLens?',createLens':''}} from './Camera-Kit.mjs';
const shot=movement('${id}',{duration:${duration},portrait:${portrait},reverse:${reverse},ramp:${JSON.stringify(ramp)}});
${useLens?'const fx=createLens(renderer);\n':''}// I-update muna ang subject.
// anchor = XYZ o subject root
function draw(frame,fps,aspect,anchor=[0,0,0]){
  const cam=shot.frame(frame,fps,aspect,anchor);
  ${useLens?'fx':'renderer'}.render(scene,cam);
}`;
   $('copy').textContent='Kopyahin ang code';resize();
 }
 $('copy').onclick=async()=>{
   try{await navigator.clipboard.writeText($('code').textContent);$('copy').textContent='Nakopya na'}
   catch{const range=document.createRange();range.selectNodeContents($('code'));const sel=getSelection();sel.removeAllRanges();sel.addRange(range);$('copy').textContent='Pindutin ang Ctrl+C o ⌘C'}
 };
 for(const [key,dir] of [['prev',-1],['next',1]])$(key).onclick=()=>{move.selectedIndex=(move.selectedIndex+dir+ids.length)%ids.length;choose()};
 $('reverse').onchange=$('ramp').onchange=move.onchange=$('duration').onchange=choose;
 $('aspect').onchange=resize;$('grid').onclick=()=>{
    w.grid.visible=!w.grid.visible;
    $('grid').textContent=w.grid.visible?'Grid · On':'Grid · Off';
    $('grid').setAttribute('aria-pressed',String(w.grid.visible));resize()
 };
 $('play').onclick=()=>{if(t>=duration)t=0;play(!playing)};
 $('reset').onclick=()=>{play(false);t=0;draw()};
 $('slider').oninput=e=>{play(false);t=Number(e.target.value)*duration;draw()};
 $('save').onclick=()=>{
   play(false);
   try{r.setPixelRatio(1);r.setSize(...format(),false);draw();
     const a=document.createElement('a');a.href=r.domElement.toDataURL('image/png');a.download=move.value+'-'+t.toFixed(3)+'.png';a.click()}
   finally{resize()}
 };
 const requested=location.hash.slice(1);
 move.value=ids.includes(requested)?requested:'wideStoryFollow';
 choose();new ResizeObserver(resize).observe(mat);
 document.addEventListener('visibilitychange',()=>{last=undefined});
 r.setAnimationLoop(ms=>{
   if(playing&&!document.hidden&&last!=null){t=Math.min(duration,t+(ms-last)*.001);draw();if(t>=duration)play(false)}
   last=ms;
 });
 $('status').textContent='';
}
try{start()}catch(e){$('status').textContent='Kailangan ang WebGL 2. '+e.message;console.error(e)}
