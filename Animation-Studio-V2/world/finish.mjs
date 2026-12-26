import { depthLens } from './lens.mjs';
import * as T from 'three';
import { lightCloud } from './sky.mjs';
import { UnrealBloomPass } from '../vendor/three/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from '../vendor/three/postprocessing/Pass.js';

export const bloomSettings = Object.freeze({ threshold: 0.9, strength: 0.31, radius: 0.4 });

// Share one small filtered panorama across the entire scene. Sample the
// actual sky above the horizon and give downward reflections a dim ground.
export function reflectionSky(profile) {
  const { map, horizon, zenith, direction, dark } = profile;
  const width = 256,
    height = 128,
    pixels = new Uint16Array(width * height * 4);
  const sky = map?.image,
    base = new T.Color(horizon),
    top = new T.Color(zenith);
  const ground = new T.Color(dark ? 0x151128 : 0x443c39),
    color = new T.Color();
  const half = T.DataUtils.toHalfFloat;
  for (let j = 0; j < height; j++) {
    const v = (j + 0.5) / height,
      y = Math.sin((v - 0.5) * Math.PI),
      span = Math.sqrt(1 - y * y);
    for (let i = 0; i < width; i++) {
      const u = (i + 0.5) / width,
        angle = (u - 0.5) * 2 * Math.PI;
      if (y < 0) color.copy(base).lerp(ground, T.MathUtils.smoothstep(-y, 0, 0.36));
      else if (sky) {
        const p = 4 * (Math.floor(v * sky.height) * sky.width + Math.floor((1 - u) * sky.width));
        color.setRGB(sky.data[p] / 255, sky.data[p + 1] / 255, sky.data[p + 2] / 255, T.SRGBColorSpace);
        lightCloud(color, profile.cloudGain);
      } else color.copy(base).lerp(top, T.MathUtils.smoothstep(y, 0, 0.75));
      const facing =
        direction.x * span * Math.cos(angle) + direction.z * span * Math.sin(angle) + direction.y * y;
      const glint = sky ? (dark ? 0.44 : 5) * Math.max(0, facing) ** 320 : 0;
      const k = 4 * (j * width + i);
      pixels[k] = half(color.r + glint);
      pixels[k + 1] = half(color.g + 0.93 * glint);
      pixels[k + 2] = half(color.b + 0.8 * glint);
      pixels[k + 3] = half(1);
    }
  }
  const texture = new T.DataTexture(pixels, width, height, T.RGBAFormat, T.HalfFloatType);
  texture.mapping = T.EquirectangularReflectionMapping;
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// A single linear target is reused for both shots in a transition. Resolve
// HDR and bloom before the Director mixes them. Only screen output gets sRGB.
export function worldFinish(renderer, { cinematic = false } = {}) {
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  // Three r186 redirects PCFSoftShadowMap to PCFShadowMap with a warning.
  if (renderer.shadowMap) renderer.shadowMap.type = T.PCFShadowMap;
  const hdr = !!(
    renderer.extensions?.has('EXT_color_buffer_float') ||
    renderer.extensions?.has('EXT_color_buffer_half_float')
  );
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType;
  // Some mobile GPUs expose float attachments without multisampled RGBA16F.
  const gl = renderer.getContext?.();
  const samples =
    hdr && gl && !gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)?.length ? 0 : 2;
  const target = new T.WebGLRenderTarget(1, 1, { type, samples });
  const supportsFour=cinematic && gl?.getInternalformatParameter?.(gl.RENDERBUFFER,
    hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES)?.includes(4);
  if (cinematic) target.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const sun = new T.Vector3();
  const { strength, radius, threshold } = bloomSettings;
  const bloom = hdr ? new UnrealBloomPass(new T.Vector2(32, 32), strength, radius, threshold) : null;
  if (bloom) {
    bloom.materialHighPassFilter.fragmentShader = `
      uniform sampler2D tDiffuse;
      uniform float luminosityThreshold;
      varying vec2 vUv;
      void main() {
        vec4 texel = texture2D(tDiffuse, vUv);
        float source = smoothstep(1.01, 1.45, texel.a);
        float peak = max(texel.r, max(texel.g, texel.b));
        float glow = smoothstep(luminosityThreshold * .65, luminosityThreshold, peak);
        gl_FragColor = vec4(min(texel.rgb, vec3(4.0)) * source * glow, 1.0);
      }`;
    // Preserve the mask used by the cinematic lens when adding blurred light.
    Object.assign(bloom.blendMaterial, {
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor,
      blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    });
  }
  const maps = new Map(),
    size = new T.Vector2(),
    clear = new T.Color();
  let generator;
  const output = new T.ShaderMaterial({
    toneMapped: false,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      source: { value: target.texture },
      depthSource: { value: target.depthTexture },
      lens: { value: new T.Vector4() },
      pixel: { value: new T.Vector2() },
      sunlight: { value: new T.Vector3() },
      polished: { value: false },
      toneMappingExposure: { value: 1.23 },
      vibrance: { value: 0 },
      applyGrade: { value: false },
      grade: { value: new T.Vector4(1, 1, 1, 0) },
      aerial: { value: 0 },
      passage: { value: -1 },
      immersion: { value: 0 },
    },
    vertexShader: `varying vec2 coords;
      void main(){coords=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    // Three skips automatic tone mapping on intermediate render targets.
    // Use its own ACES function for the canvas and Director buffers alike.
    fragmentShader: `#include <tonemapping_pars_fragment>
      varying vec2 coords;
      uniform sampler2D source;
      uniform float vibrance;
      uniform bool applyGrade;
      uniform vec4 grade;
      uniform float aerial;
 uniform float passage,immersion;
 ${cinematic ? depthLens : 'vec3 resolveLens(vec2 uv){return texture2D(source,uv).rgb;}'}
      // Restore colour separation on the ACES shoulder in an approximate
      // perceptual space. Keep greys, deep shadows and vivid paint stable.
      vec3 restoreMidtones(vec3 mapped){
        vec3 c=sqrt(mapped);
        float hi=max(c.r,max(c.g,c.b)), lo=min(c.r,min(c.g,c.b));
        float chroma=(hi-lo)/max(hi,.001);
        float amount=vibrance*smoothstep(.079,.29,chroma)*(1.-smoothstep(.49,.88,chroma));
        amount*=smoothstep(.25,.61,hi)*(1.-.66*smoothstep(.67,.92,lo));
        amount*=1.-.58*smoothstep(.012,.105,c.g-max(c.r,c.b));
        float pivot=mix(hi,dot(c,vec3(.21,.72,.07)),.32);
        vec3 adjusted=clamp(c+(c-pivot)*amount,0.,1.);
        return adjusted*adjusted;
      }
      // Shape the displayed midtones. Cap chroma at the available gamut
      // rather than clipping red and blue channels independently.
      vec3 storyColor(vec3 mapped, float paper, float distant) {
        vec3 c=sqrt(max(mapped,vec3(0.)));
        vec3 weights=vec3(.2126,.7152,.0722);
        float y=dot(c,weights);
        float mid=max(0.,(y-.44)*grade.y+.44)*grade.x;
        float excess=max(mid-.83,0.);
        mid=min(mid,.83)+excess/(1.+5.9*excess);
        float chroma=1.+(grade.z-1.)*smoothstep(.018,.12,length(c-y));
        vec3 hue=(c-y)*chroma;
        float cool=grade.w*(1.-smoothstep(.20,.72,y))*smoothstep(.02,.16,y);
        hue+=vec3(-.19,.01,.44)*cool;
        float hi=max(max(hue.r,hue.g),hue.b);
        float lo=min(min(hue.r,hue.g),hue.b);
        float amount=min(1.,min(mid/max(.001,-lo),(1.-mid)/max(.001,hi)));
        vec3 rgb=mid+amount*hue;
        rgb=mix(rgb,vec3(.52,.59,.78),distant*aerial);
        rgb=mix(rgb,c,paper);
        return rgb*rgb;
      }
      void main(){
        vec3 linear=resolveLens(coords);
        float peak=max(linear.r,max(linear.g,linear.b));
        // Roll off hot reflections without clipping individual colour channels.
        float excess=max(peak-1.05,0.);
        linear*=min(1.,(1.05+excess/(1.+.55*excess))/max(.001,peak));
        vec3 mapped=ACESFilmicToneMapping(linear);
        vec3 result=restoreMidtones(mapped);
        float paper=1.-smoothstep(.06,.22,abs(texture2D(source,coords).a-.5));
        float distant=0.;
        ${cinematic ? 'float depth=meters(coords); distant=smoothstep(max(9.,lens.z+1.),max(24.,lens.z+19.),depth)*(1.-smoothstep(60.,110.,depth));' : ''}
        if (applyGrade) result=storyColor(result,paper,distant);
 if(immersion>0.)result=mix(result,result*vec3(.56,.92,1.08)+vec3(.003,.037,.051),immersion);
 if(passage>0. && passage<1.){
  float offset=coords.x+1.06-3.12*passage;
  float edge=abs(offset);
  vec3 metal=vec3(.011,.019,.034)*(.83+.17*cos(37.*offset));
  metal+=vec3(.57,.31,.098)*exp(-460.*abs(edge-.907));
  result=mix(result,metal,1.-smoothstep(.91,1.05,edge));
 }
 gl_FragColor=vec4(result,1.);
        #include <colorspace_fragment>
      }`,
  });
  const quad = new FullScreenQuad(output);
  function clearMaps() {
    for (const map of maps.values()) map.dispose();
    maps.clear();
    generator?.dispose();
    generator = null;
  }
  function environment(profile) {
    if (!hdr) return null;
    if (!maps.has(profile.key)) {
      generator ??= new T.PMREMGenerator(renderer);
      const panorama = reflectionSky(profile);
      try {
        const map = generator.fromEquirectangular(panorama);
        maps.set(profile.key, map);
      } finally {
        panorama.dispose();
      }
      // Director holds at most two live sets. Bound cache memory on reseed.
      if (maps.size > 2) {
        const oldest = maps.keys().next().value;
        maps.get(oldest).dispose();
        maps.delete(oldest);
      }
    }
    return maps.get(profile.key).texture;
  }
  function render(scene, camera, profile, draw = () => renderer.render(scene, camera)) {
    if (!profile) return draw();
    profile.fitShadows?.(camera);
    const previous = renderer.getRenderTarget(),
      env = scene.environment,
      intensity = scene.environmentIntensity;
    const auto = renderer.autoClear,
      alpha = renderer.getClearAlpha?.(),
      xr = renderer.xr?.enabled;
    if (alpha !== undefined) renderer.getClearColor(clear);
    if (previous) size.set(previous.width, previous.height);
    else renderer.getDrawingBufferSize(size);
    if (size.x < 1 || size.y < 1) return;
    const count=profile.polish && supportsFour ? 4 : samples;
    if(target.samples!==count){target.dispose();target.samples=count}
    output.uniforms.polished.value=!!profile.polish;
    if (target.width !== size.x || target.height !== size.y) {
      target.setSize(size.x, size.y);
      bloom?.setSize(Math.max(32, size.x), Math.max(32, size.y));
    }
    if (cinematic) {
      const { lens, pixel, sunlight } = output.uniforms;
      lens.value.set(camera.near, camera.far, camera.focus, camera.userData.aperture ?? 0);
      pixel.value.set(1 / size.x, 1 / size.y);
      sunlight.value.set(0, 0, 0);
      if (!profile.dark && profile.direction && profile.rays) {
        sun.copy(profile.direction).normalize().applyQuaternion(camera.quaternion.clone().invert());
        if (sun.z < -0.25) {
          sun.applyMatrix4(camera.projectionMatrix);
          sunlight.value.set(
            0.5 + 0.5 * sun.x,
            0.5 + 0.5 * sun.y,
            1 - T.MathUtils.smoothstep(Math.max(Math.abs(sun.x), Math.abs(sun.y)), 0.87, 1.44),
          );
        }
      }
    }
    renderer.toneMappingExposure = profile.exposure;
    output.uniforms.toneMappingExposure.value = profile.exposure;
    output.uniforms.vibrance.value = profile.vibrance ?? 0;
    const grade = profile.grade;
    output.uniforms.applyGrade.value = !!grade;
    if (grade) output.uniforms.grade.value.set(grade.gain, grade.contrast, grade.chroma, grade.split);
    output.uniforms.aerial.value = grade?.air ?? 0;
    if (bloom) bloom.strength = strength * (grade?.bloom ?? 1);
    output.uniforms.passage.value = profile.passage ?? -1;
    output.uniforms.immersion.value = profile.immersion ?? 0;
    try {
      scene.environment = environment(profile);
      scene.environmentIntensity = profile.intensity;
      renderer.setRenderTarget(target);
      draw();
      bloom?.render(renderer, null, target, 0, false);
      renderer.setRenderTarget(previous);
      quad.render(renderer);
    } finally {
      scene.environment = env;
      scene.environmentIntensity = intensity;
      renderer.autoClear = auto;
      if (xr !== undefined) renderer.xr.enabled = xr;
      if (alpha !== undefined) renderer.setClearColor(clear, alpha);
      renderer.setRenderTarget(previous);
    }
  }
  function dispose() {
    clearMaps();
    target.dispose();
    bloom?.materialHighPassFilter.dispose();
    bloom?.dispose();
    quad.dispose();
    output.dispose();
  }
  return { render, type, dispose, clearMaps };
}
