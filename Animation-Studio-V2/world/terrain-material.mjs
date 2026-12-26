import { finishScenery } from './accents.mjs';

// Project rock onto both vertical axes so the side of a cliff has the same
// texel density as a horizontal surface. All inputs use shared world space.
export function projectTerrain(material, library, journey, cliffFinish = 'rock') {
  const cliff = library.paint(cliffFinish).map;
  const sand = journey ? library.paint('sand').map : null;
  const dunes = material.name === 'sand';
  const submerged = material.name === 'seabed';
  material.customProgramCacheKey = () =>
    journey ? 'terrain-coast' : dunes ? 'terrain-dunes' : submerged ? 'terrain-reef' : 'terrain';
  material.onBeforeCompile = (shader) => {
    const varyings = 'varying vec3 terrainPos;\nvarying vec3 axisWeight;\n';
    shader.vertexShader =
      'attribute float relief;\n' +
      varyings +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      transformed.y+=relief;
      terrainPos=transformed;
      axisWeight=pow(abs(normal),vec3(4.));
    `,
      );
    if (submerged) shader.uniforms.reefTime = library.elapsed;
    shader.uniforms.cliffMap = { value: cliff };
    if (journey) shader.uniforms.beachMap = { value: sand };
    shader.fragmentShader =
      varyings +
      (submerged ? 'uniform float reefTime;\n' : '') +
      'uniform sampler2D cliffMap;\n' +
      (journey ? 'uniform sampler2D beachMap;\n' : '') +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec3 weights=axisWeight/max(.0001,dot(axisWeight,vec3(1.)));
        // Blend two rotated, incommensurate scales before deriving bump normals.
        vec2 secondary=mat2(.69,-.48,.48,.69)*vMapUv;
        float coverage=.32+.13*sin(terrainPos.x*.46+sin(terrainPos.z*.72));
        vec3 flatColor=mix(texture2D(map,vMapUv).rgb,texture2D(map,secondary).rgb,coverage);
        ${journey ? 'flatColor=mix(flatColor,texture2D(beachMap,vMapUv).rgb,smoothstep(96.,111.,-terrainPos.z));' : ''}
        vec3 grain=flatColor*weights.y
          +texture2D(cliffMap,terrainPos.zy*.225).rgb*weights.x
          +texture2D(cliffMap,terrainPos.xy*.225).rgb*weights.z;
        ${
          dunes
            ? `
        float dunePhase=dot(terrainPos.xz,vec2(6.2,17.1))+1.74*sin(terrainPos.x*.79+terrainPos.z*.41);
        float crest=pow(.5+.5*cos(dunePhase),4.);
        grain*=1.+(.054-.196*crest)*(1.-smoothstep(.52,2.15,fwidth(dunePhase)));
        `
            : ''
        }
        diffuseColor.rgb*=grain;
        ${
          submerged
            ? `
        // Interference from two swells, continuous across tiles and reversible on seeks.
        vec2 sea=terrainPos.xz*2.6;
        vec2 wave=sin(sea+1.2*sin(sea.yx*.82+reefTime*.58)+reefTime*.33);
        vec2 waveB=cos(sea.yx*1.32+wave*.86-reefTime*.5);
        float ridge=abs(dot(wave,waveB));
        float caustic=1.-smoothstep(.016,.089+fwidth(ridge),ridge);
        diffuseColor.rgb*=vec3(.92,.94,.97)+vec3(.24,.32,.31)*caustic;
        `
            : ''
        }
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
        vec2 gradient=vec2(dFdx(grain.r),dFdy(grain.r));
        normal=perturbNormalArb(-vViewPosition,normal,bumpScale*gradient,faceDirection);
      `,
        );
  };
  finishScenery(material, library.tint);
}
