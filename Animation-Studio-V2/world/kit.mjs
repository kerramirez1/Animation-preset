import * as T from 'three';
import { inkEdges, effectMaterial, isEffect, markEmitter, finishScenery, sceneryTint } from './accents.mjs';
import { wet } from './weather.mjs';
import { enrich } from '../src/palette.mjs';
import { details, contactMap, harvestShapes } from './geometry.mjs';
import { pigments, finishMaterial } from './materials.mjs';

// Keep vegetation, ground and masonry quieter than paint and story props.
const matte = new Set([
  'matte',
  'grass',
  'leaf',
  'foliage',
  'wheat',
  'stubble',
  'rolledHay',
  'trail',
  'haulRoad',
  'sand',
  'rock',
  'asphalt',
  'concrete',
  'bark',
  'birch',
  'powder',
  'strata',
  'basalt',
  'seabed',
  'thatch',
  'sawali',
  'plaster',
  'brick',
]);
function sceneChroma(model, mood) {
  const weight = model?.checkpoint
    ? 0.31
    : model?.snow
      ? 0.23
      : model?.interior
        ? 0.31
        : model?.sub || model?.space
          ? 0.34
          : model?.underground || model?.urban
            ? 0.42
            : 0.56;
  return weight * (mood === 'night' ? 0.62 : 1);
}
export function library(seed, mood = 'morning', model) {
  const strength =
    sceneChroma(model, mood) * (model && wet(model) ? 0.78 : mood === 'candlelight' ? 0.72 : 1);
  const gust = model?.weather === 'storm' ? 2.85 : model?.weather === 'wind' ? 2.12 : 1;
  const colors = new Map(),
    natural = new Map();
  const chroma = (kind) => (matte.has(kind) ? strength * 0.1 : strength);
  function pigment(value, kind) {
    const cache = matte.has(kind) ? natural : colors;
    if (!cache.has(value)) cache.set(value, enrich(new T.Color(value), chroma(kind)));
    return cache.get(value);
  }
  const shapes = {
    ...details(),
    ...(model?.harvest ? harvestShapes() : {}),
    box: new T.BoxGeometry(),
    ...(model?.sub || (model?.location === 'connectedRoute' && model.water)
      ? { tail: new T.ConeGeometry(0.5, 1, 5).translate(0, 1.087, 0) }
      : {}),
    hoop: new T.TorusGeometry(0.46, 0.039, 5, 24),
    disk: new T.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2),
    ray: new T.PlaneGeometry(),
    arch: new T.TorusGeometry(0.45, 0.05, 6, 21, Math.PI),
    pebble: new T.IcosahedronGeometry(0.5, 1),
    ball: new T.SphereGeometry(0.5, 10, 7),
    ...(model?.space
      ? {
          globe: new T.SphereGeometry(0.5, 56, 32),
          orbit: new T.RingGeometry(0.415, 0.46, 108),
        }
      : {}),
    stone: new T.IcosahedronGeometry(0.55, 0),
    cone: new T.ConeGeometry(0.5, 1, 9),
    pole: new T.CylinderGeometry(0.5, 0.5, 1, 9),
    trunk: new T.CylinderGeometry(0.36, 0.5, 1, 8),
    ring: new T.TorusGeometry(0.43, 0.07, 5, 20),
  };
  shapes.box.setAttribute('boxFace', shapes.box.attributes.normal);
  const maps = new Map([['shade', contactMap()]]),
    paints = new Map();
  const map = pigments(seed);
  const elapsed = { value: 0 };
  const tint = sceneryTint(mood, model);
  // Share the wind clock with the shadow pass. Project the displacement
  // in local space and keep the root of each blade or frond pinned.
  function wind(mesh, shape) {
    const palm = shape === 'palm' || shape === 'distantPalm';
    const grain = shape === 'grain' || shape === 'sparseGrain';
    if (!palm && !grain && shape !== 'tuft') return;
    const id = palm ? 'frond' : grain ? 'grain' : 'grass';
    function moving(material, depth) {
      const key = id + (depth ? '/depth' : '/leaf');
      if (!paints.has(key)) {
        const m = depth ? new T.MeshDepthMaterial({ side: T.DoubleSide }) : material.clone();
        m.customProgramCacheKey = () => key;
        m.onBeforeCompile = (shader) => {
          shader.uniforms.windTime = elapsed;
          shader.uniforms.gust = { value: gust };
          shader.vertexShader =
            'uniform float gust,windTime;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `
            #include <begin_vertex>
            vec2 locationXZ = instanceMatrix[3].xz;
            float phase = dot(locationXZ, vec2(.64,.43));
            float breeze = sin(1.87*windTime+phase) + .38*sin(3.19*windTime+.67*phase);
            breeze*=gust;
            ${palm ? 'transformed.y += .076*breeze*position.x*position.x;' : grain ? 'transformed.x += .031*breeze*max(0.,position.y);' : 'transformed.x += .124*breeze*max(0.,position.y);'}
          `,
            );
        };
        if (!depth) finishScenery(m, tint);
        paints.set(key, m);
      }
      return paints.get(key);
    }
    mesh.material = moving(mesh.material, false);
    if (mesh.castShadow) mesh.customDepthMaterial = moving(null, true);
  }
  function waterSurface(m) {
    m.customProgramCacheKey = () => 'water-sky';
    m.onBeforeCompile = (shader) => {
      shader.uniforms.elapsed = elapsed;
      shader.uniforms.amplitude = { value: model?.amplitude ?? 0 };
      shader.vertexShader =
        'uniform float amplitude,elapsed;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
 #include <begin_vertex>
 vec2 seaXZ=position.xz;
 transformed.y+=amplitude*(.71*sin(dot(seaXZ,vec2(.48,.66))-1.54*elapsed)+.29*sin(dot(seaXZ,vec2(.91,-.41))-1.96*elapsed));
 `,
        );
      shader.uniforms.skyTint = {
        value: new T.Color(mood === 'night' ? 0x363660 : mood === 'sunset' ? 0xffb674 : 0x98ddf4),
      };
      shader.fragmentShader =
        'uniform float elapsed;\nuniform vec3 skyTint;\n' +
        shader.fragmentShader
          .replace(
            '#include <normal_fragment_maps>',
            `
          #include <normal_fragment_maps>
          vec2 eddy = vec2(vMapUv.y, -vMapUv.x)*1.63 + elapsed*vec2(-.041,.063);
          vec2 ripple = texture2D(map,eddy).rg - texture2D(map,eddy + .011).rg;
          // World UVs keep phase continuous across streamed tile boundaries.
          vec2 sea = vMapUv * vec2(10.,6.);
          float swell = dot(sea,vec2(.91,3.83))-elapsed*1.71+.87*sin(sea.x*1.41+elapsed);
          float chop = sin(dot(sea,vec2(2.36,-1.4))+elapsed*.83);
          float edge = 1.-smoothstep(.28,1.12,fwidth(swell));
          float froth = smoothstep(.92,.996,sin(swell+.36*chop)) * smoothstep(.47,.93,chop+2.*ripple.x)*edge;
          vec3 wave = vec3(.044*chop,0.,.091*cos(swell))*edge;
          normal = normalize(normal + mat3(viewMatrix)*wave + vec3(ripple.x*.24,ripple.y*.31,0.));
        `,
          )
          .replace(
            '#include <opaque_fragment>',
            `
          float fresnel = pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.), 3.);
          outgoingLight = mix(outgoingLight,skyTint,.017+.19*fresnel);
          outgoingLight = mix(outgoingLight, skyTint*.74+vec3(.65),froth*.91);
          #include <opaque_fragment>
        `,
          );
    };
    finishScenery(m, tint);
  }
  function paint(kind = 'plain', box = false, tinted = false) {
    const painted = !isEffect(kind) && !['plain', 'light', 'shade', 'matte', 'lamp'].includes(kind);
    const edgedBox = box && (painted || kind === 'plain');
    const key = kind + (edgedBox ? '/box' : tinted ? '/tinted' : '');
    if (!paints.has(key)) {
      let material;
      if (isEffect(kind)) material = effectMaterial(kind, elapsed);
      else if (painted) {
        if (!maps.has(kind)) maps.set(kind, map(kind));
        material = finishMaterial(maps.get(kind), box, mood);
      } else if (kind === 'lamp') {
        // Glass retains environmental reflections over the coloured light.
        material = new T.MeshStandardMaterial({
          roughness: 0.24,
          side: T.DoubleSide,
          emissive: 0xffffff,
          emissiveIntensity:
            mood === 'night' || mood === 'candlelight' ? 2.65 : mood === 'sunset' ? 1.92 : 1.12,
        });
        material.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            `
            #include <emissivemap_fragment>
            totalEmissiveRadiance *= diffuseColor.rgb;
            diffuseColor.rgb *= .22;
          `,
          );
        };
      } else if (kind === 'plain' || kind === 'matte')
        material = new T.MeshStandardMaterial({
          side: T.DoubleSide,
          roughness: kind === 'plain' ? 0.42 : 0.86,
        });
      else
        material = new T.MeshBasicMaterial({
          side: T.DoubleSide,
          color: new T.Color(0xffffff).multiplyScalar(kind === 'light' ? 1.15 : 1),
          transparent: kind === 'shade',
          map: kind === 'shade' ? maps.get('shade') : null,
          opacity: kind === 'shade' ? 0.52 : 1,
          depthWrite: kind !== 'shade',
        });
      if (kind === 'glass' && (mood === 'night' || mood === 'candlelight') && model?.location) {
        material.emissive.set(0xff9837);
        material.emissiveIntensity = model.room ? .16 : model.snow ? .6 : .98;
        markEmitter(material);
      }
      if (kind === 'lamp' || kind === 'light') markEmitter(material);
      if (edgedBox) inkEdges(material);
      material.vertexColors = tinted;
      if (
        model &&
        wet(model) &&
        ['asphalt', 'concrete', 'haulRoad', 'trail', 'slate', 'brick'].includes(kind)
      ) {
        material.roughness = kind === 'trail' ? 0.44 : 0.24;
        material.color.multiplyScalar(0.65);
        material.envMapIntensity = 1.55;
      }
      if (
        model?.weather === 'snow' &&
        !model.room &&
        [
          'slate',
          'concrete',
          'wood',
          'bark',
          'leaf',
          'foliage',
          'asphalt',
          'brick',
          'rock',
          'thatch',
        ].includes(kind)
      ) {
        const apply = material.onBeforeCompile;
        const key = material.customProgramCacheKey();
        material.customProgramCacheKey = () => key + '/snow';
        material.onBeforeCompile = function (shader, renderer) {
          apply.call(this, shader, renderer);
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <lights_physical_fragment>',
            `
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.79,.88,1.),.89*smoothstep(.34,.91,inverseTransformDirection(normal, viewMatrix).y));
 #include <lights_physical_fragment>
 `,
          );
        };
      }
      if (material.isMeshStandardMaterial && !isEffect(kind) &&
          !['glass', 'windscreen', 'lamp', 'planet', 'cascade', 'water'].includes(kind))
        finishScenery(material, tint);
      material.name = kind;
      paints.set(key, material);
    }
    return paints.get(key);
  }
  function animate(t) {
    elapsed.value = t;
    maps.get('cascade')?.offset.set(0.013 * t, 0.51 * t);
    maps.get('water')?.offset.set(0.036 * t, 0.013 * t);
  }
  function dispose() {
    colors.clear();
    natural.clear();
    for (const r of [...maps.values(), ...paints.values(), ...Object.values(shapes)]) r.dispose();
  }
  return {
    shapes,
    paint,
    animate,
    dispose,
    waterSurface,
    tint,
    mood,
    wind,
    strength,
    chroma,
    pigment,
    elapsed,
  };
}

export const ink = 0x263445;
const edged = new Set(['plain', 'patina', 'wornSteel', 'wood', 'tile', 'glass', 'windscreen', 'lamp']);
export function batch(lib, detail, strict = false) {
  const buckets = new Map(),
    matrix = new T.Matrix4(),
    q = new T.Quaternion(),
    e = new T.Euler(),
    p = new T.Vector3(),
    s = new T.Vector3();
  const dir = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  function put(shape, color, x, y, z, w, h, d, kind, rotation) {
    if (strict && (![x,y,z,w,h,d,rotation.x,rotation.y,rotation.z,rotation.w].every(Number.isFinite)
        || Math.min(w,h,d) <= 0)) throw RangeError('Invalid geometry dimensions or position for ' + shape);
    if (shape === 'grain' || shape === 'sparseGrain') kind = 'matte';
    if (detail === 2 && isEffect(kind)) return;
    if (
      detail === 2 &&
      kind !== 'glass' &&
      kind !== 'windscreen' &&
      kind !== 'light' &&
      kind !== 'lamp' &&
      kind !== 'shade'
    )
      kind = matte.has(kind) ? 'matte' : 'plain';
    // Reserve rounded silhouettes for visible close-up props and trim.
    // The same instanced geometry goes through both colour and shadow passes.
    if (!detail && shape === 'box' && edged.has(kind)) {
      const small = Math.min(w, h, d);
      if (small >= 0.046 && Math.max(w, h, d) <= small * 12) shape = 'panel';
    }
    const key = shape + '/' + kind;
    if (!buckets.has(key)) buckets.set(key, { shape, kind, matrices: [], colors: [] });
    const b = buckets.get(key);
    matrix.compose(p.set(x, y, z), rotation, s.set(w, h, d));
    matrix.toArray(b.matrices, b.matrices.length);
    b.colors.push(color);
  }
  function part(shape, color, x, y, z, w, h, d, kind = 'plain', yaw = 0, roll = 0, tilt = 0) {
    put(shape, color, x, y, z, w, h, d, kind, q.setFromEuler(e.set(tilt, yaw, roll, 'YXZ')));
  }
  function box(...args) {
    part('box', ...args);
  }
  function beam(c, from, to, width, kind = 'plain', shape = 'pole') {
    const [x, y, z] = from,
      [a, b, d] = to;
    dir.set(a - x, b - y, d - z);
    const length = dir.length();
    if (strict && length < 1e-6) throw RangeError('Invalid beam dimensions');
    if (length < 1e-6) return;
    put(
      shape,
      c,
      (x + a) / 2,
      (y + b) / 2,
      (z + d) / 2,
      width,
      length,
      width,
      kind,
      q.setFromUnitVectors(up, dir.normalize()),
    );
  }
  function shadow(x, y, z, w, d) {
    if (detail < 2) part('shadow', 0x1b2440, x, y + 0.008, z, w, 1, d, 'shade');
  }
  function finish(parent) {
    for (const b of buckets.values()) {
      const mesh = new T.InstancedMesh(
        lib.shapes[b.shape],
        lib.paint(
          b.kind,
          b.shape === 'box' || b.shape === 'panel',
          !!lib.shapes[b.shape].attributes.color,
        ),
        b.colors.length,
      );
      mesh.name = b.shape;
      mesh.instanceMatrix.array.set(b.matrices);
      b.colors.forEach((v, i) => mesh.setColorAt(i, lib.pigment(v, b.kind)));
      // Keep structural geometry in the shadow pass on the outer tile ring.
      const structural = ['box', 'panel', 'trunk', 'distantPalm', 'cone', 'pole'].includes(b.shape);
      mesh.castShadow =
        (detail < 2 || structural) &&
        !isEffect(b.kind) &&
        b.kind !== 'shade' &&
        b.kind !== 'light' &&
        b.kind !== 'lamp' &&
        b.shape !== 'litter' &&
        b.shape !== 'rut';
      mesh.receiveShadow = (detail < 2 || structural) && b.kind !== 'shade';
      if (detail < 2) lib.wind(mesh, b.shape);
      mesh.computeBoundingSphere();
      if (isEffect(b.kind)) mesh.boundingSphere.radius += 2;
      if (mesh.customDepthMaterial) mesh.boundingSphere.radius += 0.32;
      parent.add(mesh);
    }
    buckets.clear();
  }
  return { part, box, beam, shadow, finish, detail, mood: lib.mood };
}

// Unique terrain geometry is disposed with the tile. Mesh materials and
// instanced primitive geometries are owned by the world library.
export function surface(group, lib, kind, vertices, indices, colors, uv, colorFamily = kind) {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  let mat = lib.paint(kind);
  if (colors) {
    const color = new T.Color();
    for (let i = 0; i < colors.length; i += 3)
      enrich(color.fromArray(colors, i), lib.chroma(colorFamily)).toArray(colors, i);
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    const template = mat;
    mat = template.clone();
    mat.onBeforeCompile = template.onBeforeCompile;
    mat.customProgramCacheKey = template.customProgramCacheKey;
    mat.vertexColors = true;
  }
  const mesh = new T.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.userData.ownMaterial = !!colors;
  group.add(mesh);
  return mesh;
}
export function freeTile(tile) {
  tile.removeFromParent();
  tile.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    else if (o.isMesh) o.geometry.dispose();
    if (o.userData.ownMaterial) o.material.dispose();
  });
}
