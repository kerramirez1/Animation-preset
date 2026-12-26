import * as T from 'three';
import { worldFinish } from '../world/finish.mjs';
import { createLens } from '../Camera-Presets/Camera-Kit.mjs';
import { transitions } from './timeline.mjs';

export function compositor(renderer) {
  const finish = worldFinish(renderer);
  const lens = createLens(renderer, finish.type);
  const buffers = [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { samples: 2 }));
  const quadScene = new T.Scene(),
    view = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const uniforms = {
    a: { value: buffers[0].texture },
    b: { value: buffers[1].texture },
    p: { value: 1 },
    mode: { value: 0 },
    vignette: { value: 0 },
    ratio: { value: 1 },
    night: { value: 0 },
  };
  const shader = new T.ShaderMaterial({
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: `varying vec2 at;
    void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 at;
    uniform sampler2D a,b;
    uniform float p,vignette,ratio,night;
    uniform int mode;
    vec3 sampleFrame(vec2 uv,float w){
      vec2 d=uv-.5;
      if(mode==2)return mix(texture2D(a,.5+d/(1.+p*1.7)).rgb,texture2D(b,.5+d*(.65+.35*p)).rgb,p);
      if(mode==3){
        float edge=uv.x+uv.y*.12;
        float s=p*1.32-.1;
        vec3 result=mix(texture2D(a,uv).rgb,texture2D(b,uv).rgb,smoothstep(edge-.01,edge+.01,s));
        return mix(result,vec3(.025,.043,.057),1.-smoothstep(.054,.086,abs(edge-s)));
      }
      if(mode==4||mode==6||mode==7){
        vec2 shift=mode==4?vec2(.17,0.):vec2(0.);
        vec3 sum=vec3(0.);
        for(int i=0;i<17;i++){
          float j=float(i)-8.;
          vec2 delta=vec2(j*.009,0.);
          if(mode==6)delta=vec2(cos(j*2.4)/ratio,sin(j*2.4))*.006*sqrt(float(i));
          sum+=mix(texture2D(a,uv+delta*w+p*shift).rgb,texture2D(b,uv+delta*w-(1.-p)*shift).rgb,p);
        }
        return sum/17.;
      }
      vec3 col=mix(texture2D(a,uv).rgb,texture2D(b,uv).rgb,p);
      if(mode==8)col=mix(col,vec3(1.,.92,.79),w*w);
      return col;
    }
    void main(){
      vec3 color=sampleFrame(at,4.*p*(1.-p));
      color=mix(color,color*vec3(.15,.25,.59)+vec3(.004,.009,.034),night);
      color*=1.-vignette*smoothstep(.13,.71,length(at-.5));
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), shader);
  quadScene.add(quad);
  const size = new T.Vector2();
  function draw({ incoming, outgoing, mix }, stage) {
    const previous = renderer.getRenderTarget();
    if (previous) size.set(previous.width, previous.height);
    else renderer.getDrawingBufferSize(size);
    const ratio = size.x / size.y;
    const pass = (frame, i) => {
      const { scene, camera, lighting } = stage(frame, ratio);
      buffers[i].setSize(size.x, size.y);
      renderer.setRenderTarget(buffers[i]);
      finish.render(scene, camera, lighting, () => lens.render(scene, camera));
    };
    try {
      if (outgoing) pass(outgoing, 0);
      pass(incoming, 1);
    } finally {
      renderer.setRenderTarget(previous);
    }
    const clip = incoming.clip,
      from = outgoing?.clip ?? clip;
    uniforms.a.value = buffers[outgoing ? 0 : 1].texture;
    uniforms.mode.value = outgoing ? transitions.indexOf(clip.transition) : 0;
    uniforms.p.value = mix;
    uniforms.ratio.value = ratio;
    uniforms.vignette.value = T.MathUtils.lerp(from.vignette, clip.vignette, mix);
    const night = (c) => Number(c.world === 'station' && (c.night || c.transition === 'dayToNight'));
    uniforms.night.value = T.MathUtils.lerp(night(from), night(clip), mix);
    renderer.render(quadScene, view);
  }
  function dispose() {
    finish.dispose();
    lens.dispose();
    quad.geometry.dispose();
    shader.dispose();
    for (const b of buffers) b.dispose();
  }
  return { draw, dispose };
}
