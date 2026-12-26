import { Color, Vector3 } from 'three';

// Apply soft incident light to the paper only. Keep black ink independent.
export function lightFaces(scene, people, grade) {
  if (!people.length || !grade) return;
  const lamps = [];
  scene.traverseVisible(light => {
    if (light.isPointLight && light.intensity > 0)
      lamps.push({light, point:light.getWorldPosition(new Vector3())});
  });
  for (const row of people) {
    const surface = row.actor.head.getObjectByName('Face surface');
    if (!surface) continue;
    const center = surface.getWorldPosition(new Vector3());
    const spill = new Color(0);
    let total = 0;
    for (const {light,point} of lamps) {
      const d = point.distanceTo(center);
      const cutoff = light.distance ? Math.max(0, 1-(d/light.distance)**4)**2 : 1;
      const weight = cutoff*light.intensity / (2+d**light.decay);
      total += weight;
      spill.add(light.color.clone().multiplyScalar(weight));
    }
    const strength = total/(total+5);
    surface.userData.lightGain = grade.face + (.98-Math.min(.98,grade.face))*.67*strength;
    const tint = surface.userData.paperTint;
    const night = Math.max(0, Math.min(1, (.6 - grade.face) / .12));
    tint.setRGB(1 - .14 * night, 1 - .10 * night, 1);
    if (total) tint.lerp(spill.multiplyScalar(1/total),.2*strength);
  }
}

// Keep the authored flat outline and features. Only the paper inside the
// outline gets a virtual curved normal. Both axes include the rig's mirror.
export function shadeFace(surface, style) {
  surface.name = 'Face surface';
  surface.receiveShadow = false;
  const material = surface.material.clone();
  surface.material = material;
  material.name = 'Portrait paper';
  const offscreen = { value: false };
  const gain = {value: 1};
  surface.userData.paperTint = new Color(0xffffff);
  surface.onBeforeRender = (renderer) => {
    offscreen.value = !!renderer.getRenderTarget();
    gain.value = surface.userData.lightGain ?? 1;
  };
  material.customProgramCacheKey = () => style ? 'portrait-painted' : 'portrait-paper';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.portraitBuffer = offscreen;
    shader.uniforms.portraitGain = gain;
    shader.uniforms.portraitTint = {value:surface.userData.paperTint};
    const vary = 'varying vec2 facePlane;\n';
    shader.vertexShader = vary + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec2 localFace = position.xy / vec2(.489, .414);
      facePlane = normalize(modelViewMatrix[0].xyz).xy * localFace.x
                + normalize(modelViewMatrix[1].xyz).xy * localFace.y;
    `);
    shader.fragmentShader = vary + 'uniform bool portraitBuffer; uniform float portraitGain; uniform vec3 portraitTint;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec2 key = vec2(-.35, .6);
        #if NUM_DIR_LIGHTS > 0
          key = directionalLights[0].direction.xy;
        #endif
        float radial = clamp(dot(facePlane, facePlane), 0., 1.);
        float curve = 1. - sqrt(max(0., 1. - radial));
        float edge = smoothstep(.025, .95, curve - .36 * dot(facePlane, key)
          + .16 * max(-facePlane.y, 0.));
        vec3 paper = diffuseColor.rgb + totalEmissiveRadiance;
        outgoingLight = mix(paper, outgoingLight, .10) * mix(vec3(1.06), vec3(.72,.69,.66), edge);
        ${style ? `
        // Paint a soft warm key and a cool reflection onto the flat paper.
        float lit=smoothstep(-.53,.69,dot(facePlane,normalize(key+vec2(.001)))+.12-.18*curve);
        vec3 base=mix(vec3(.179,.104,.171),vec3(1.15,.57,.41),lit);
        vec2 cheek=(abs(facePlane-vec2(0.,-.14))-vec2(.51,0.))*vec2(4.5,7.7);
        base=mix(base,vec3(.99,.19,.19),.36*exp(-dot(cheek,cheek)));
        base*=1.-.35*smoothstep(.45,.82,facePlane.y);
        vec3 rim=mix(vec3(.04,.62,1.26),vec3(1.28,.43,.22),smoothstep(-.3,.51,facePlane.x));
        outgoingLight=base+rim*smoothstep(.81,.983,radial)*(.77-.44*facePlane.y);
        ` : ''}
        outgoingLight *= portraitGain * portraitTint;
        #include <opaque_fragment>
        // Preserve full opacity in standalone transparent character PNGs.
        if (portraitBuffer) gl_FragColor.a = .5;
      `);
  };
}
