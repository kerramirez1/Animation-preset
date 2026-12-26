// Mga marker lang para makita ang framing, focus, lalim at pag-ikot sa Camera Lab.
import * as T from 'three';
import {smooth} from '../Camera-Kit.mjs';
export function makeMarkers(){
  const scene=new T.Scene();
  const amber=0xff753f,cyan=0x47dcca,white=0xfff3d4,gray=0x475d77;
  // Mga guhit sa y=0. Transparent ang pagitan at walang isinusulat sa depth buffer.
  const grid=new T.Mesh(new T.PlaneGeometry(34,34),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 ref;
      void main(){ref=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 ref;
      void main(){
        vec2 p=ref*2.,dd=max(fwidth(p),vec2(.00001));
        vec2 dist=abs(fract(p+.5)-.5)/dd;
        float lines=1.-smoothstep(.1,1.,min(dist.x,dist.y));
        float fade=(1.-smoothstep(.20,1.6,max(dd.x,dd.y)))*(1.-smoothstep(6.,16.,length(ref)));
        float mainAxis=1.-smoothstep(.1,1.3,min(abs(p.x)/dd.x,abs(p.y)/dd.y));
        gl_FragColor=vec4(vec3(.115,.27,.32),(.32*lines+.30*mainAxis)*fade);
        #include <colorspace_fragment>
      }`
  }));
  grid.rotation.x=-Math.PI/2;scene.add(grid);
  const key=new T.DirectionalLight(0xfff2db,2.35);
  key.position.set(3,6,5);
  scene.add(key,new T.HemisphereLight(0xecf9ff,0xc1cdfa,1.46));
  function group(){
    const g=new T.Group();scene.add(g);return g;
  }
  function mesh(g,geometry,color,x,y,z){
    const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.54}));
    m.position.set(x,y,z);g.add(m);return m;
  }
  function bar(g,color,x,y,z,w,h,d){
    return mesh(g,new T.BoxGeometry(w,h,d),color,x,y,z);
  }
  function target(color){
    const g=group();
    mesh(g,new T.CylinderGeometry(.25,.16,1.15,48),color,0,.621,0);
    mesh(g,new T.SphereGeometry(.257,42,30),color,0,1.496,0);
    mesh(g,new T.CylinderGeometry(.228,.228,.055,48),white,0,.798,0);
    mesh(g,new T.CylinderGeometry(.286,.286,.045,48),white,0,.023,0);
    bar(g,white,0,1.499,.252,.19,.033,.013);
    bar(g,white,0,1.499,.254,.033,.19,.013);
    return g;
  }
  const a=target(amber),b=target(cyan),frame=group(),edge=group();
  for(const sign of [-1,1]){
    bar(frame,cyan,sign*.91,1.35,2.6,.065,2.7,.065);
    bar(frame,white,sign*.91,1.35,2.6,.07,.12,.07);
  }
  bar(frame,cyan,0,2.7,2.6,1.885,.065,.065);
  bar(edge,gray,-.67,1.9,2.11,.58,3.8,.52);
  bar(edge,cyan,-.42,1.9,2.38,.036,3.8,.028);
  const mid=group();
  mesh(mid,new T.TorusGeometry(.20,.028,16,60),white,0,1.14,-1.25);
  const near=group();
  mesh(near,new T.TorusGeometry(.16,.036,16,60),cyan,-.248,1.08,2.7);
  bar(near,white,-.248,1.08,2.7,.176,.018,.02);
  bar(near,white,-.248,1.08,2.7,.018,.176,.02);
  const small=group();
  bar(small,amber,0,.35,0,.76,.7,.53);
  bar(small,white,-.157,.355,0,.062,.716,.55);
  bar(small,cyan,.203,.427,.268,.14,.14,.012);
  function update(id,t,duration){
    const u=smooth(t/duration);
    small.visible=['insert','overhead','orbit','chase'].includes(id);
    small.position.z=id==='chase'?2-4*u:0;
    frame.visible=['door','windowThrough'].includes(id);
    frame.position.set(0,id==='windowThrough'?.37:0,id==='windowThrough'?.4:0);
    edge.visible=id==='reveal';near.visible=['rack','focusAndPush'].includes(id);
    const two=['dialogue','subjectTransfer','subjectSwitch','pan','truck','sweep','twoCharacterTracking'].includes(id);
    mid.visible=['pan','truck','sweep'].includes(id);
    const h=['dialogue','subjectSwitch','twoCharacterTracking'].includes(id)?.83:id==='sweep'?1.46:1.7;
    a.visible=!small.visible;b.visible=two||id==='shoulder';
    b.position.set(two?h:-.55,0,two?0:1.94);
    a.position.set(two?-h:id==='follow'?4*u-2:id==='shoulder'?.24:id==='rack'?.20:0,0,id==='lead'?3*u-1:0);
    if(id==='subjectTransfer'){a.position.x=0;b.position.x=1.5}
    if((id==='actionTracking'||id==='droneFollow'))a.position.x=4*u-2;
    if(id==='subjectSwitch')a.position.z=.93;
    if(id==='verticalFollow')a.position.y=.99-1.83*smooth(t/(duration*.68));
    if(id==='undergroundReveal'){b.visible=true;b.position.set(0,-2.55,0)}
    if (id==='wideStoryFollow') a.position.x=4*u-2;
    if (id==='twoCharacterTracking') {
      a.position.x+=3*u-1.5;
      b.position.x+=3*u-1.5;
    }
    if (['causeAndEffectTracking','objectToCharacterReveal'].includes(id)) {
      small.visible=true;
      a.visible=true;
      a.position.x=2;
    }
    scene.updateMatrixWorld(true);
    if (id==='twoCharacterTracking') return [3*u-1.5,0,0];
    if (['causeAndEffectTracking','objectToCharacterReveal'].includes(id))
      return [2*smooth((t/duration-.12)/.72),0,0];
    if ((id==='actionTracking'||id==='droneFollow')) return [3.2*smooth((u-.16)/.82)-1.6,0,0];
    if (id==='wideStoryFollow') return a;
    return id==='chase'?small:['lead','follow'].includes(id)?a:[0,0,0];
  }
  return {scene,update,grid};
}
