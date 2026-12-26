import * as T from 'three';
import { additiveParticles } from '../world/accents.mjs';
import { random } from '../world/land.mjs';
import { clamp, PI, sin, cos } from './rig.mjs';

const styles = {
  flame: [0xff6a18, 'fire'],
  candle: [0xffba32, 'fire', 0.17],
  fireplace: [0xff6923, 'fire', 1.3],
  burningWood: [0xff500f, 'fire'],
  steam: [0xf2fbff, 'smoke', .286],
  smoke: [0x878595, 'smoke'],
  chimneySmoke: [0xc2c3cb, 'smoke'],
  exhaust: [0x766d62, 'smoke', 0.5],
  dust: [0xbc9471, 'smoke', 0.8],
  splash: [0x95dfff, 'burst'],
  ripples: [0x9ddfff, 'ring'],
  bubbles: [0xb6fff9, 'float'],
  underwaterParticles: [0x95dcef, 'float'],
  heavyRain: [0xbbdeff, 'rain'],
  fog: [0xafc4cc, 'smoke', 2.6],
  lightning: [0xcacfff, 'bolt'],
  snowstorm: [0xffffff, 'snow'],
  footstepDust: [0xb9956b, 'smoke', 0.3],
  debris: [0x84634f, 'shards'],
  sand: [0xdabc81, 'burst'],
  goldenGlow: [0xffb629, 'float'],
  portal: [0xb35aff, 'ring'],
  energy: [0x6defeb, 'float'],
  sparks: [0xff9924, 'burst'],
  shockwave: [0xfff2c1, 'ring'],
  shatteredGlass: [0xaed4ef, 'shards'],
  lightRays: [0xffe0a0, 'rays'],
  pollen: [0xffdf78, 'float'],
  volumetricHaze: [0xfbd89b, 'rays', 2],
  speedLines: [0xf0ffff, 'lines'],
  motionStreaks: [0xd9d0bc, 'lines', 0.4],
  tears: [0x9be7ff, 'rain', 0.07],
  sweat: [0xb9faff, 'rain', 0.09],
  blush: [0xff8080, 'float', 0.09],
  reaction: [0xffb427, 'burst', 0.24],
  breakGlass: [0x8acde2, 'shards'],
  collapseWall: [0xb47459, 'shards', 2],
  breakFurniture: [0x835433, 'shards'],
  digging: [0x72432a, 'shards', 0.49],
};
export const effectIds = Object.keys(styles);
export function effect(id, seed) {
  const [color, mode, size = 1] = styles[id],
    r = random(7, 15, seed);
  const count = mode === 'ring' ? 4 : mode === 'bolt' ? 9 : mode === 'rays' ? 7 : 52;
  const geo =
    mode === 'ring'
      ? new T.TorusGeometry(0.96, 0.024, 5, 48)
      : ['smoke', 'fire', 'float', 'snow'].includes(mode)
        ? new T.IcosahedronGeometry(0.5, 1)
        : new T.BoxGeometry();
  const glow = ['bolt', 'fire', 'rays', 'ring', 'float'].includes(mode);
  const mat = new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: mode === 'smoke' ? 0.16 : mode === 'rays' ? 0.068 : 0.85,
    depthWrite: false,
  });
  if (glow) additiveParticles(mat, mode === 'fire' || mode === 'bolt');
  const root = new T.Group(),
    particles = new T.InstancedMesh(geo, mat, count),
    obj = new T.Object3D();
  root.add(particles);
  root.name = id;
  particles.frustumCulled = false;
  root.scale.setScalar(size);
  const points = Array.from({ length: count }, () => [r(), r() * PI * 2, 0.26 + r(), r()]);
  const light = glow && mode !== 'rays' ? new T.PointLight(color, 3, 5) : null;
  if (light) {
    root.add(light);
    light.position.y = 0.52;
  }
  return {
    root,
    at(t, span) {
      root.visible = t >= 0 && t < span;
      if (!root.visible) return;
      const age = t / span;
      if (light)
        light.intensity = (mode === 'bolt' ? 24 * Math.exp(-10 * t) : 3.4 + 0.51 * sin(13 * t)) * size;
      for (let i = 0; i < count; i++) {
        const [p, a, q, h] = points[i],
          u = (p + t * (mode === 'rain' ? 2 : mode === 'fire' ? 1.41 : 0.43)) % 1,
          f = sin(u * PI),
          x = cos(a),
          z = sin(a);
        obj.rotation.set(0, a, 0);
        obj.position.set(x * q, u * 1.73, z * q);
        obj.scale.setScalar(0.061 * f);
        switch (mode) {
          case 'float':
            obj.position.set(0.59 * cos(a + t) * q, u * 1.31, 0.59 * sin(a + t) * q);
            break;
          case 'fire':
            obj.position.set((x * q * 0.43 + 0.057 * sin(9 * t)) * (1 - u), u * q, 0.26 * z * (1 - u));
            obj.scale.set(0.23 * f, 0.6 * f, 0.23 * f);
            break;
          case 'smoke':
            obj.position.set(x * q * 0.29 + u * 0.74, 2.65 * u, z * q * 0.38);
            obj.scale.setScalar((0.3 + u) * f);
            break;
          case 'burst':
          case 'shards': {
            const b = Math.min(t, 1.8),
              y = 0.16 + q * 5 * b - 4.905 * b * b;
            obj.position.set(x * b * 1.26, Math.max(0.066, y), z * b * 1.26);
            obj.rotation.set(b * q * 5, a, b * 6);
            obj.scale.setScalar((mode === 'burst' ? 0.087 : 0.29) * h * (1 - age));
            break;
          }
          case 'ring':
            obj.scale.setScalar(id === 'portal' ? 1.1 + 0.09 * f : 2.36 * u);
            obj.rotation.set(id === 'portal' ? 0 : PI / 2, 0, a);
            obj.position.set(0, id === 'portal' ? 1.19 : 0.021 + i * 0.01, 0);
            break;
          case 'bolt':
            obj.position.set(0.14 * (i % 2), i * 0.41, 0);
            obj.scale.set(0.056, 0.449, 0.059);
            obj.rotation.set(0, 0, i % 2 ? 0.33 : -0.33);
            mat.opacity = Math.exp(-8 * t);
            break;
          case 'rain':
          case 'snow':
            obj.position.set(x * q, 2 * (1 - u), z * q);
            obj.scale.set(0.018, mode === 'rain' ? 0.24 : 0.034, 0.018);
            break;
          case 'rays':
            obj.position.set(x * q, 2, z);
            obj.scale.set(0.28, 4.88, 0.016);
            obj.rotation.z = 0.42;
            break;
          case 'lines':
            obj.position.set(x * q, z * q, u * 4 - 2);
            obj.rotation.set(0, 0, 0);
            obj.scale.set(0.014, 0.014, f * 1.35);
            break;
        }
        obj.updateMatrix();
        particles.setMatrixAt(i, obj.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      root.removeFromParent();
      particles.dispose();
      geo.dispose();
      mat.dispose();
    },
  };
}

// Bounded, closed-form rigid motion. All inputs are absolute, including the
// contact time, so a seek never depends on previous simulation frames.
export const physicsIds = [
  'fall',
  'bounce',
  'tumble',
  'slide',
  'impact',
  'swing',
  'pull',
  'tension',
  'float',
  'sink',
  'dig',
  'bury',
  'rotate',
  'cloth',
  'breakGlass',
  'collapseWall',
  'breakFurniture',
];
export function simulate(root, mode, t, u, floor) {
  const height = Math.max(0, root.position.y - floor);
  const drop = 4.905 * t * t;
  switch (mode) {
    case 'fall':
    case 'impact':
    case 'tumble':
    case 'bounce': {
      const hit = Math.sqrt(height / 4.905);
      let y = height - drop;
      if (mode === 'bounce' && t > hit) {
        let rem = t - hit,
          velocity = hit * 9.81 * 0.54;
        y = 0;
        for (let i = 0; i < 7; i++) {
          const span = (2 * velocity) / 9.81;
          if (rem < span) {
            y = rem * (velocity - 4.905 * rem);
            break;
          }
          rem -= span;
          velocity *= 0.54;
        }
      }
      root.position.y = floor + Math.max(0, y);
      if (mode === 'tumble') root.rotation.z = PI * 2 * clamp(t / Math.max(0.01, hit));
      if (mode === 'impact') root.scale.y *= 1 - 0.21 * Math.exp(-100 * (t - hit) ** 2);
      break;
    }
    case 'slide':
      root.position.x += 1 - (1 - u) ** 3;
      break;
    case 'swing':
    case 'tension': {
      const a = (mode === 'tension' ? 0.09 : 0.76) * cos(t * 2.21) * Math.exp(-0.22 * t);
      root.rotation.z = a;
      root.position.x += 2 * sin(a);
      root.position.y += 2 * (1 - cos(a));
      break;
    }
    case 'float':
      root.position.y += 0.1 * sin(2 * t);
      root.rotation.z = 0.09 * sin(t * 1.84);
      break;
    case 'pull':
      root.position.z += u;
      break;
    case 'dig':
      root.position.y += 0.75 * u;
      break;
    case 'bury':
    case 'sink':
      root.position.y -= u * 2;
      break;
    case 'rotate':
      root.rotation.y += u * 2 * PI;
      break;
    case 'cloth':
      root.rotation.z = 0.085 * sin(4 * t);
      break;
    case 'breakGlass':
    case 'breakFurniture':
      root.visible = false;
      break;
    case 'collapseWall':
      root.rotation.x = PI * 0.5 * u;
      root.visible = u < 1;
      break;
  }
}
