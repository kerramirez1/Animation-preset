import * as T from 'three';
import { hash, clamp } from './land.mjs';

const { sin, cos, abs, floor, PI } = Math;
// Metres per repeat, microrelief in scene units, and surface roughness.
const finishes = {
  moss: [1.7, 0.034, 0.88],
  wood: [2.4, 0.012, 0.56],
  bark: [1.6, 0.036, 0.9],
  sawali: [1.25, 0.012, 0.86],
  linen: [0.8, 0.003, 0.96],
  plaster: [2.8, 0.008, 0.88],
  tile: [2, 0.009, 0.31],
  brick: [3, 0.028, 0.87],
  slate: [3, 0.023, 0.44],
  rock: [3, 0.071, 0.89],
  powder: [4, 0.016, 0.79],
  ice: [5, 0.012, 0.25],
  strata: [5, 0.05, 0.89],
  basalt: [4, 0.064, 0.85],
  seabed: [4, 0.022, 0.81],
  concrete: [4, 0.013, 0.84],
  patina: [2, 0.027, 0.41],
  planet: [6, 0.023, 0.76],
  leaf: [1, 0.009, 0.84],
  sand: [5, 0.031, 0.9],
  grass: [5, 0.057, 0.89],
  trail: [4, 0.035, 0.89],
  asphalt: [4, 0.017, 0.87],
  cascade: [3, 0.047, 0.31],
  glass: [2, 0.002, 0.2],
  windscreen: [2, 0.001, 0.23],
  water: [5, 0.056, 0.23],
  thatch: [2, 0.038, 0.89],
  wheat: [2, 0.023, 0.88],
  stubble: [3.2, 0.026, 0.88],
  haulRoad: [7.2, 0.024, 0.88],
  birch: [1.5, 0.021, 0.82],
  foliage: [1, 0.014, 0.82],
  rolledHay: [1, 0.024, 0.89],
  wornSteel: [1.8, 0.013, 0.34],
};

// Periodic value noise. Neighbour samples wrap at every octave, even for
// close-up relief where a discontinuity would show as a lit line.
function grainField(seed, n) {
  const values = new Float32Array(n * n);
  for (let period = 4; period <= 128; period *= 2) {
    const step = n / period,
      mask = period - 1;
    const lattice = Float32Array.from(
      { length: period * period },
      (_, i) => hash(i & mask, (i / period) | 0, seed + period) - 0.5,
    );
    for (let y = 0; y < n; y++) {
      const v = y / step,
        j = floor(v),
        dy = v - j,
        b = dy * dy * (3 - 2 * dy),
        lo = j * period,
        hi = ((j + 1) & mask) * period;
      for (let x = 0; x < n; x++) {
        const u = x / step,
          i = floor(u),
          h = (i + 1) & mask,
          dx = u - i,
          a = dx * dx * (3 - 2 * dx);
        const top = lattice[lo + i] * (1 - a) + lattice[lo + h] * a;
        const bottom = lattice[hi + i] * (1 - a) + lattice[hi + h] * a;
        values[y * n + x] += ((top * (1 - b) + bottom * b) * 2) / Math.sqrt(period);
      }
    }
  }
  return values;
}
export function pigments(seed) {
  const n = 256,
    field = grainField(seed, n);
  const noise = Float32Array.from({ length: n * n }, (_, k) => hash(k % n, (k / n) | 0, seed) - 0.5);
  const phase = Float32Array.from({ length: n }, (_, i) => (i * PI * 2) / n);
  function map(kind) {
    const pixels = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = phase[x],
          v = phase[y],
          k = y * n + x,
          a = field[k],
          f = noise[k];
        const row = y >> 5,
          tx = (x + row * 32) % 64,
          ty = y % 32;
        let value = 0.918 + 0.046 * f + 0.062 * a,
          tint = 0.018 * a;
        switch (kind) {
          case 'moss': {
            const fringe = sin(23 * u + 6 * a + cos(17 * v));
            value += 0.21 * a + 0.18 * f + 0.054 * fringe - 0.12 * clamp(0.4 - 2 * a);
            tint = 0.061 * a + 0.022 * fringe;
            break;
          }
          case 'wheat':
          case 'stubble': {
            const cut = kind === 'stubble';
            const line = sin((cut ? 12 : 16) * u + 0.7 * a + 0.36 * sin(2 * v + 0.8 * sin(3 * u)));
            value += 0.16 * a + 0.19 * f + (cut ? 0.038 : 0.031) * line + 0.049 * sin(96 * u + 5 * a);
            if (cut && line < -0.82) value -= 0.073 * clamp(0.85 + 0.8 * a + f);
            tint = 0.045 + 0.023 * a;
            break;
          }
          case 'rolledHay': {
            const distance = Math.hypot(x - 128, y - 128);
            value +=
              0.11 * f +
              0.06 * a +
              0.068 * sin(0.73 * distance + a * 1.7) +
              0.059 * sin(distance * 2.82);
            value -= 0.26 * Math.exp(-distance * 0.09);
            break;
          }
          case 'wornSteel': {
            // Localised oxide blooms and pitted edges on a neutral base.
            const chip = clamp(13 * (a + 0.1 * f - 0.45));
            const scale = 0.953 + 0.114 * f + 0.091 * a;
            pixels.set(
              [
                255 * clamp(scale - 0.084 * chip),
                255 * clamp(scale - 0.55 * chip),
                255 * clamp(scale - 0.78 * chip),
                255,
              ],
              4 * k,
            );
            continue;
          }
          case 'birch': {
            const scar = sin(27 * v + 0.41 * sin(4 * u) + 0.78 * a) + 1.05 * a;
            value += 0.085 * f + 0.097 * a;
            if (scar > 1.18 || (scar > 0.64 && f > 0.43)) value *= 0.21;
            break;
          }
          case 'foliage': {
            const lobe = sin(43 * u + 2 * cos(6 * v) + 6 * a) * cos(24 * v + 7 * a);
            value += 0.34 * a + 0.19 * lobe + 0.08 * f - 0.07;
            tint = 0.086 * lobe + 0.14 * a;
            break;
          }
          case 'haulRoad': {
            // One repeat spans both wheel lanes. Break the ruts and
            // imprint chevrons at a fixed interval down the road.
            const lane = abs(x - 128 + 0.8 * sin(v * 3) + 3 * a);
            const wheel = abs(lane - 41);
            const wear = Math.exp(-0.0039 * wheel * wheel);
            const tread = cos(48 * v + 0.42 * wheel + 0.87 * a);
            value += 0.065 * a + 0.096 * f - 0.204 * wear;
            if (wheel < 10 && tread > 0.03) value -= 0.096 * (0.88 + a);
            if (lane < 23 && f > 0.29) value -= 0.088;
            if (lane < 23 + 10 * a) tint -= 0.066;
            tint += 0.042 * wear;
            break;
          }
          case 'wood': {
            const plank = (x + row * 49) % 128;
            const swirl = sin(2 * u + sin(v * 2)) * sin(3 * v) + 0.75 * a;
            const knot = Math.hypot((plank - 55) * 0.37, ty - 18);
            const rings = Math.exp(-0.018 * knot * knot);
            value +=
              0.042 * sin(40 * v + 3 * swirl + 9 * rings) +
              0.02 * sin(97 * v + 4 * swirl) +
              0.12 * (hash(row, ((x + row * 49) >> 7) % 2, seed) - 0.5);
            value -= rings * (0.18 + 0.115 * cos(2 * knot));
            if (!ty || !plank) value *= 0.49;
            else if (ty === 1 || plank === 1) value += 0.1;
            tint = 0.07 * (a + f * 0.3);
            break;
          }
          case 'bark':
            value += 0.095 * sin(25 * u + 2 * sin(v * 2) + a * 6) + 0.162 * a + 0.12 * f;
            break;
          case 'sawali': {
            const i = (x + y) % 16,
              j = (x - y + n) % 16;
            const strand = (((x + y) >> 4) ^ ((x - y + n) >> 4)) & 1 ? i : j;
            value += 0.13 * sin(strand * 0.21) + 0.043 * sin(strand * 3.14 * 0.75) - 0.1;
            if (strand === 0) value *= 0.49;
            break;
          }
          case 'thatch':
            value += 0.13 * sin(75 * u + sin(v * 3) + 3 * a) + 0.145 * f - 0.12 * (ty / 32);
            break;
          case 'linen':
            value += 0.088 * cos(64 * u) * cos(64 * v) + 0.06 * sin(96 * v) + 0.077 * f;
            break;
          case 'plaster':
            value += 0.089 * f + 0.08 * a + 0.025 * sin(22 * v + 3 * a + cos(u * 2));
            break;
          case 'brick':
          case 'tile':
          case 'slate': {
            const tiled = kind === 'tile',
              i = tiled ? x % 64 : tx,
              j = tiled ? y % 64 : ty;
            const seam = tiled ? 2 : 3;
            value +=
              0.13 *
              (hash(floor((x + (tiled ? 0 : row * 32)) / 64) % 4, tiled ? y >> 6 : row, seed) - 0.5);
            if (i < seam || j < seam) value *= tiled ? 0.73 : 0.58;
            else if (i === seam || j === seam) value += 0.075;
            if (kind === 'slate') value += 0.056 * cos(16 * u) - (0.11 * j) / 32;
            break;
          }
          case 'powder': {
            const drift = sin(5 * v + 1.6 * cos(2 * u) + 2 * a);
            value = 0.965 + 0.064 * a + 0.064 * f + 0.032 * drift;
            tint = -0.043 * (1 - drift) * 0.5;
            if (f > 0.465) value = 1;
            break;
          }
          case 'ice': {
            const seam = Math.min(
              abs(sin(3 * u + 1.7 * cos(2 * v) + a)),
              abs(cos(v * 4 + sin(u * 5) + a)),
            );
            value = 0.856 + 0.139 * a + 0.051 * f + 0.17 * Math.exp(-seam * 25);
            tint = -0.076 + 0.06 * a;
            break;
          }
          case 'strata': {
            const band = 13 * v + 2.2 * sin(2 * u + cos(v)) + 2.8 * a;
            value += 0.18 * a + 0.087 * f + 0.077 * sin(band) + 0.038 * sin(4 * band);
            if (cos(band) > 0.88) value -= 0.108;
            tint = 0.069 * sin(3 * v + a);
            break;
          }
          case 'basalt': {
            const fissure = abs(sin(3 * u + sin(v * 4) + 2.9 * a));
            value += 0.24 * a + 0.18 * f - 0.22 * Math.exp(-fissure * 24);
            tint = 0.04 * a;
            break;
          }
          case 'seabed': {
            const swell = 9 * v + 1.72 * cos(2 * u) + a;
            value += 0.042 * sin(swell) + 0.081 * a + 0.06 * f;
            const light = sin(6 * u + 2 * sin(3 * v) + a) + cos(swell + sin(4 * u));
            value += 0.093 * Math.exp(-light * light * 9);
            tint = -0.041;
            break;
          }
          case 'concrete':
            value += 0.112 * a + 0.102 * f;
            if (x % 128 === 0 || y % 128 === 0) value *= 0.61;
            if (x % 128 === 1 || y % 128 === 1) value += 0.064;
            if (f < -0.48) value -= 0.123;
            break;
          case 'patina':
            value += 0.146 * a + 0.106 * f + 0.071 * sin(48 * u);
            tint = 0.086 * a;
            if (x % 64 < 2) value -= 0.153;
            break;
          case 'planet':
            value += 0.146 * a + 0.093 * f + 0.103 * sin(11 * v + 2 * sin(u + 2 * v) + a * 4);
            tint = 0.137 * sin(5 * v + a);
            break;
          case 'rock':
            value += 0.23 * a + 0.11 * f + 0.042 * sin(9 * v + sin(4 * u) + a * 5);
            break;
          case 'leaf':
            value +=
              0.14 * a +
              0.064 * sin(24 * u + 3 * cos(v * 2)) +
              0.04 * cos(4 * v) +
              0.044 * cos(42 * v + 24 * u);
            tint = 0.05 * a;
            break;
          case 'sand':
            value += 0.097 * a + 0.09 * f + 0.067 * sin(11 * v + 2 * sin(3 * u + cos(2 * v)));
            break;
          case 'grass':
            value += 0.22 * a + 0.145 * f + 0.074 * sin(67 * u + sin(7 * v) + a * 4);
            tint = 0.1 * a;
            break;
          case 'trail':
          case 'asphalt': {
            value += 0.143 * f + 0.108 * a;
            if (f > 0.47) value -= 0.17;
            if (kind === 'trail') {
              const rut = abs(cos(u + 0.09 * a + 0.045 * sin(2 * v)) + 0.23);
              value -= 0.125 * Math.exp(-rut * rut * 46);
              tint = 0.057 * a;
            }
            break;
          }
          case 'windscreen':
          case 'glass': {
            value = 0.64 + (0.32 * y) / n + 0.034 * sin(v + 2 * u) + 0.027 * a;
            if (x + y * 0.64 > 126 && x + y * 0.64 < 162) value += 0.09;
            tint = -0.03;
            break;
          }
          case 'cascade': {
            value =
              0.837 + 0.08 * sin(18 * u + sin(v * 2) + 2 * a) + 0.09 * sin(63 * u + 5 * a) + 0.11 * a;
            tint = -0.048;
            break;
          }
          case 'water': {
            const waves =
              sin(9 * v + 2 * sin(2 * u) + sin(5 * u - 2 * v) + 2 * a) + cos(3 * u + 5 * v + sin(3 * v));
            value =
              0.84 +
              0.058 * waves +
              0.045 * sin(22 * v + sin(4 * u) + 5 * a) +
              0.06 * a +
              0.13 * clamp((waves - 1.33) * 2);
            tint = -0.04;
            break;
          }
        }
        pixels[4 * k] = Math.round(255 * clamp(value + tint));
        pixels[4 * k + 1] = Math.round(255 * clamp(value));
        pixels[4 * k + 2] = Math.round(255 * clamp(value - tint));
        pixels[4 * k + 3] = 255;
      }
    const texture = new T.DataTexture(pixels, n, n);
    texture.name = kind;
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.colorSpace = T.SRGBColorSpace;
    texture.magFilter = T.LinearFilter;
    texture.minFilter = T.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
  }
  return map;
}

// Instanced boxes share one unit cube. Project the face dimensions before
// applying its UVs so the joints of a table and a wall have the same scale.
export function finishMaterial(texture, box, mood = 'morning') {
  const [size, bumpScale, roughness] = finishes[texture.name];
  const m = new T.MeshStandardMaterial({
    map: texture,
    bumpMap: texture,
    bumpScale,
    roughness,
    metalness: texture.name === 'wornSteel' ? 0.62 : texture.name === 'patina' ? 0.34 : 0,
    side: T.DoubleSide,
  });
  if (texture.name === 'windscreen') {
    m.emissive.set(0x537cb4);
    m.emissiveIntensity = 0.13;
  }
  if (texture.name === 'glass') {
    m.emissive.set(0x5884a3);
    m.emissiveIntensity = 0.095;
  }
  if (texture.name === 'cascade') {
    m.emissive.set(0x7de4fc);
    m.emissiveIntensity = 0.17;
  }
  if (texture.name === 'planet') {
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        float limb=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
        outgoingLight+=limb*vec3(.25,.46,.71);
        #include <opaque_fragment>
      `,
      );
    };
  }
  if (!box) return m;
  m.userData.repeatSize = size;
  const glass = texture.name === 'windscreen' || texture.name === 'glass';
  m.customProgramCacheKey = () => (glass ? 'box-glass' : 'box-uv');
  m.onBeforeCompile = (shader) => {
    if (glass) {
      shader.uniforms.skyRim = {
        value: new T.Color(mood === 'night' ? 0x4f5189 : mood === 'sunset' ? 0xffbd99 : 0x98c8f4),
      };
      shader.fragmentShader =
        'uniform vec3 skyRim;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        vec3 sight = normalize(vViewPosition);
        vec3 skyRay = transformDirectionByInverseViewMatrix(reflect(-sight, normal),viewMatrix);
        float fresnel = pow(1.-clamp(dot(sight,normal),0.,1.),3.);
        float horizon = smoothstep(-.07,.14,skyRay.y+.035*sin(17.*skyRay.z));
        // The filtered environment supplies the sun glint. Only tint the glass rim.
        outgoingLight += (.029+.13*fresnel)*horizon*skyRim;
        #include <opaque_fragment>
      `,
        );
    }
    shader.uniforms.repeatSize = { value: size };
    shader.vertexShader =
      'attribute vec3 boxFace;\nuniform float repeatSize;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec3 span = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 faceSize = abs(boxFace.x) > .5 ? span.zy : (abs(boxFace.y) > .5 ? span.xz : span.xy);
        vec2 start = fract(instanceMatrix[3].xz * vec2(.137,.219));
        vMapUv = start + (faceSize.y > 2. * faceSize.x ? (uv * faceSize).yx : uv * faceSize) / repeatSize;
        vBumpMapUv = vMapUv;
      #endif
    `,
      );
  };
  return m;
}
