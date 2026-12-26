import * as T from 'three';

// The linear HDR buffer is opaque. Its spare alpha channel carries source
// coverage above 1, so bright paint never triggers the bloom filter.
export function markEmitter(material) {
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  const condition = material.isMeshStandardMaterial
    ? 'if (dot(totalEmissiveRadiance, vec3(1.0)) > 0.01) ' : '';
  material.customProgramCacheKey = () => key + '/emitter';
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      '#include <opaque_fragment>\n' + condition + 'gl_FragColor.a = 2.0;',
    );
  };
}

// Additive particles must leave the underlying coverage alone unless luminous.
export function additiveParticles(material, luminous) {
  material.blending = T.CustomBlending;
  material.blendSrc = T.SrcAlphaFactor;
  material.blendDst = T.OneFactor;
  material.blendSrcAlpha = luminous ? T.OneFactor : T.ZeroFactor;
  material.blendDstAlpha = T.OneFactor;
}

// Paint the lit side and the silhouette in the existing opaque pass. Use
// the live key in view space so reflected edges move with the camera.
export function sceneryTint(mood, world) {
  const color = world?.sub ? 0x7bfff4
    : world?.space || world?.underground || mood === 'night' ? 0x92beff
    : mood === 'candlelight' || mood === 'sunset' ? 0xffab69
    : mood === 'goldenHour' ? 0xffcf89
    : mood === 'fluorescent' || world?.snow ? 0xc6efff
    : 0xffe8ba;
  return new T.Color(color);
}

export function finishScenery(material, tint) {
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '/scenery';
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.uniforms.sceneryTint = { value: tint };
    shader.fragmentShader = 'uniform vec3 sceneryTint;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    #if NUM_DIR_LIGHTS > 0
      vec3 keyDir = directionalLights[0].direction;
      float keySide = smoothstep(-.38,.63,dot(normal,keyDir));
      float grazing = 1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      float silhouette = grazing*grazing*(1.-smoothstep(8.,34.,length(vViewPosition)));
      vec3 bounce = mix(vec3(.84,.91,1.07),vec3(1.)+.13*sceneryTint,keySide);
      outgoingLight *= bounce;
      // Bound rim brightness by the local illumination, including in shadow.
      float energy = dot(outgoingLight,vec3(.213,.715,.072));
      outgoingLight += silhouette*(energy/(.15+energy))*(.28-.15*roughnessFactor)
        *mix(vec3(.36,.53,.94),sceneryTint,keySide);
    #endif
    #include <opaque_fragment>
      `,
    );
  };
}

// Face-relative bevel lines. Reuse the instance draw and antialias in screen
// space so edges fade away before a distant facade turns into a dark grid.
export function inkEdges(material) {
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '/ink';
  material.onBeforeCompile = (shader) => {
    compile.call(material, shader);
    const vary = 'varying vec2 seamUv;\nvarying vec2 seamSize;\n';
    const axis = shader.vertexShader.includes('attribute vec3 boxFace;')
      ? ''
      : 'attribute vec3 boxFace;\n';
    shader.vertexShader =
      axis +
      vary +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    seamUv=uv;
    seamSize=vec2(1.);
    #ifdef USE_INSTANCING
      vec3 edgeScale=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      seamSize=abs(boxFace.x)>.5?edgeScale.zy:(abs(boxFace.y)>.5?edgeScale.xz:edgeScale.xy);
    #endif
   `,
      );
    shader.fragmentShader =
      vary +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    vec2 spanPx=max(fwidth(seamUv),vec2(.00001));
    vec2 edgePx=min(seamUv,1.-seamUv)/spanPx;
    float widthPx=clamp(.009*min(seamSize.x/spanPx.x,seamSize.y/spanPx.y),.55,1.28);
    float edgeInk=(1.-smoothstep(0.,widthPx,min(edgePx.x,edgePx.y)))*(1.-smoothstep(.045,.19,max(spanPx.x,spanPx.y)));
    outgoingLight*=1.-edgeInk*vec3(.39,.36,.30);
    #if NUM_DIR_LIGHTS > 0
      // A narrow, light-facing lip inside the ink. Fade subpixel trim.
      vec2 edgeDir=(dFdx(seamUv)*directionalLights[0].direction.x
        +dFdy(seamUv)*directionalLights[0].direction.y)/spanPx;
      vec2 lip=(1.-smoothstep(vec2(.45),vec2(2.1),abs(edgePx-1.45)))
        *max(vec2(0.),sign(seamUv-.5)*edgeDir);
      float catchLight=max(lip.x,lip.y)*(1.-smoothstep(.03,.12,max(spanPx.x,spanPx.y)));
      outgoingLight+=catchLight*(.50-.28*roughnessFactor)*min(outgoingLight,vec3(.65));
    #endif
    #include <opaque_fragment>
   `,
      );
  };
}

// All offsets use the world clock. Scrubbing does not require a particle simulation.
const motions = {
  smoke: 'vec3(.22*sin(phase),2.9*fract(.31*fxTime+seedPhase),-3.3*fract(.31*fxTime+seedPhase))',
  school: 'vec3(.82*sin(phase),.115*sin(phase*2.),.19*cos(phase))',
  pollen: 'vec3(.22*sin(phase),.24*cos(phase*.8),.16*sin(phase*.7))',
  spray: 'vec3(.18*cos(phase),.47*sin(phase*2.),.21*sin(phase))',
  ember: 'vec3(.26*sin(phase),1.8*fract(.24*fxTime+seedPhase),.27*cos(phase))',
};
export function effectMaterial(kind, elapsed) {
  const shaft = kind === 'shaft',
    school = kind === 'school';
  const material = school
    ? new T.MeshStandardMaterial({ roughness: 0.39 })
    : new T.MeshBasicMaterial({
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: kind === 'smoke' ? 0.17 : shaft ? 0.081 : kind === 'spray' ? 0.41 : 0.92,
        color: new T.Color().multiplyScalar(kind === 'smoke' || shaft || kind === 'spray' ? 1 : 2.83),
      });
  if (!school) additiveParticles(material, kind === 'ember');
  material.customProgramCacheKey = () => kind;
  material.onBeforeCompile = (shader) => {
    if (shaft) {
      shader.vertexShader =
        'varying vec2 beamUv;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbeamUv=uv;');
      shader.fragmentShader =
        'varying vec2 beamUv;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
     diffuseColor.a*=smoothstep(.0,.26,min(beamUv.x,1.-beamUv.x))*smoothstep(.0,.21,beamUv.y);
     #include <opaque_fragment>`,
        );
      return;
    }
    shader.uniforms.fxTime = elapsed;
    shader.vertexShader =
      'uniform float fxTime;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
    float seedPhase=dot(instanceMatrix[3].xz,vec2(.31,.71));
    float phase=fxTime*${kind === 'spray' ? '2.13' : '1.04'}+seedPhase;
    ${kind === 'smoke' ? 'transformed*=13.*sin(3.14159*fract(.31*fxTime+seedPhase));' : ''}
    ${kind === 'ember' ? 'transformed*=sin(3.14159*fract(.24*fxTime+seedPhase));' : ''}
    #include <project_vertex>
    mvPosition.xyz+=mat3(modelViewMatrix)*${motions[kind]};
    gl_Position=projectionMatrix*mvPosition;
  `,
      );
  };
  return material;
}
export const isEffect = (kind) => kind === 'shaft' || Object.hasOwn(motions, kind);
