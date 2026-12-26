import * as T from 'three';
import { SIZE, TRACK_GAP, random, hash } from './land.mjs';
import { surface } from './kit.mjs';
import { highway } from './industry.mjs';
import { checkpoint } from './checkpoint.mjs';

const { sin, cos, PI, abs, min, max } = Math;
const ground = 1.2,
  deck = ground + 0.048,
  cropStart = TRACK_GAP + 6.4;
const cut = 0xe4bf67,
  gold = 0xf8bf2a,
  green = 0x53873a;
const strips = [
  [-Infinity, -5, 'stubble', cut, 3.2],
  [-5, -3.6, 'rock', 0xbba48b, 1.65],
  [-3.6, 3.6, 'asphalt', 0x777682, 3.6],
  [3.6, 4.4, 'rock', 0xbca481, 1.65],
  [4.4, TRACK_GAP - 3.6, 'grass', green, 2.6],
  [TRACK_GAP - 3.6, TRACK_GAP + 3.6, 'haulRoad', 0xbea180, 7.2],
  [TRACK_GAP + 3.6, cropStart, 'grass', green, 2.6],
  [cropStart, Infinity, 'wheat', gold, 2],
];
function eachStrip(x0, x1, visit) {
  for (const [a, b, ...rest] of strips) {
    const left = max(a, x0),
      right = min(b, x1);
    if (left < right) visit(left, right, ...rest);
  }
}

// A repeating distant windbreak follows the existing field rows. The outer
// copies wrap beyond the fog limit, so individual trees stay fixed as the
// camera advances. A single shared mesh keeps this layer off the tile budget.
export function fieldTrees(seed) {
  const geometry = new T.IcosahedronGeometry(0.5, 1);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i),
      taper = 1 - 0.52 * y;
    pos.setXYZ(i, pos.getX(i) * taper, y, pos.getZ(i) * taper);
  }
  const material = new T.MeshStandardMaterial({ roughness: 0.89 });
  const period = 64,
    rows = 6,
    count = 26;
  const trees = new T.InstancedMesh(geometry, material, rows * count * 2);
  trees.name = 'Field treeline';
  const pose = new T.Object3D(),
    c = new T.Color();
  let index = 0;
  for (const side of [-1, 1]) {
    const r = random(side, 23, seed);
    for (let k = 0; k < count; k++) {
      const x = side * (78 + 6 * r()),
        z = (period * (k + 0.68 * r())) / count;
      const h = 4.9 + 3 * r(),
        width = 2.03 + 1.88 * r();
      pose.rotation.set(0.081 * sin(k), 6 * r(), 0.088 * cos(k));
      pose.scale.set(width, h, width * (0.8 + 0.35 * r()));
      c.set([0x29695d, 0x456e54, 0x337867, 0x376e4e][k % 4]);
      for (let row = -rows / 2; row < rows / 2; row++) {
        pose.position.set(x, 0.4 * h, z + row * period);
        pose.updateMatrix();
        trees.setMatrixAt(index, pose.matrix);
        trees.setColorAt(index++, c);
      }
    }
  }
  trees.computeBoundingSphere();
  return trees;
}

// Continue both roads all the way to the haze, even on a one-tile budget.
// The low poly skirt sits just under the streamed surface, never collides,
// and stays aligned with the highway in world X.
export function harvestHorizon() {
  const p = [],
    rgb = [],
    uv = [],
    index = [],
    color = new T.Color();
  eachStrip(-180, 180, (a, b, kind, tint) => {
    color.set(tint).multiplyScalar(0.85);
    for (let j = 0; j <= 32; j++) {
      const z = (j - 16) * 10,
        k = p.length / 3;
      for (const x of [a, b]) {
        p.push(x, 0, z);
        rgb.push(color.r, color.g, color.b);
        uv.push(0, 0);
      }
      if (j) index.push(k - 2, k, k - 1, k - 1, k, k + 1);
    }
  });
  // Keep the distant ridge at a fixed elevation so the horizon moves
  // down naturally as the camera cranes up from the fields.
  for (let k = 0; k <= 128; k++) {
    const a = (k * PI) / 64,
      v = sin(7 * a) + 0.4 * sin(15 * a);
    for (const [r, h, tint] of [
      [115, -4, 0x709f81],
      [115, 4 + v, 0x52956f],
      [119, 4 + v, 0x68a76b],
      [124, 10 + v + sin(a * 3), 0x92c971],
    ]) {
      p.push(r * cos(a), h, r * sin(a));
      color.set(tint);
      rgb.push(color.r, color.g, color.b);
      uv.push(0, 0);
    }
    if (k)
      for (let n = p.length / 3 - 4; n < p.length / 3 - 1; n++)
        index.push(n - 4, n - 3, n, n, n - 3, n + 1);
  }
  const geo = new T.BufferGeometry();
  for (const [key, data, size] of [
    ['position', p, 3],
    ['color', rgb, 3],
    ['uv', uv, 2],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(data, size));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.88 }),
  );
  mesh.name = 'Distant fields';
  return mesh;
}

function landStrip(w, group, lib, left, right, z0, kind, tint, repeat) {
  const p = [],
    uv = [],
    rgb = [],
    indices = [],
    c = new T.Color(tint);
  const road = kind === 'asphalt' || kind === 'haulRoad',
    wheat = kind === 'wheat';
  const steps = Math.ceil((right - left) / 2);
  for (let j = 0; j <= 16; j++) {
    const z = z0 + 2 * j;
    for (let k = 0; k <= steps; k++) {
      const x = left + ((right - left) * k) / steps,
        n = p.length / 3;
      const value = 0.94 + 0.075 * sin(x * 1.6 + cos(z * 0.62)) + 0.055 * sin(z * 0.71 + x * 0.38);
      const verge = kind === 'grass' || kind === 'stubble';
      const y = road
        ? deck
        : ground +
          (wheat
            ? 0.44 + 0.045 * sin(z * 1.4 + x * 0.7)
            : verge
              ? 0.018 * sin(0.44 * x) * cos(0.51 * z)
              : 0);
      p.push(x + w.highway, y, z);
      uv.push(
        kind === 'haulRoad' ? (x - TRACK_GAP + 3.6) / 7.2 : x / repeat,
        z / (kind === 'haulRoad' ? 10 : repeat),
      );
      const patch = sin(0.13 * x + 0.24 * z) * cos(0.34 * x - 0.09 * z);
      const v = road ? 0.98 + 0.034 * patch : value + 0.097 * patch;
      rgb.push(c.r * v, c.g * v, c.b * v);
      if (j && k) indices.push(n - steps - 2, n - 1, n - steps - 1, n - steps - 1, n - 1, n);
    }
  }
  const mesh = surface(group, lib, kind, p, indices, rgb, uv);
  mesh.name = kind;
}

function fieldEdge(b, left, right, z0, origin) {
  const start = max(left, cropStart);
  if (right <= start) return;
  if (start === cropStart)
    b.box(0xfbb62b, origin + start, ground + 0.217, z0 + 16, 0.065, 0.46, 32, 'wheat');
  if (b.detail === 2) return;
  const cols = Math.ceil((right - start) / 2),
    width = (right - start) / cols;
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < 16; j++) {
      const x = start + (i + 0.5) * width,
        z = z0 + 2 * j + 1;
      if (b.detail && x > cropStart + 12) continue;
      const dense = !b.detail || x < cropStart + 4;
      b.part(
        dense ? 'grain' : 'sparseGrain',
        j % 3 === 0 ? 0xffd344 : 0xffca30,
        origin + x,
        ground,
        z,
        width,
        0.82 + 0.094 * sin(0.74 * x + z),
        2,
      );
    }
}

function hay(b, x, z, angle, solids) {
  const y = ground + 0.67;
  b.shadow(x, ground, z, 2.8, 2.1);
  b.part('drum', 0xffcc43, x, y, z, 1.35, 1.51, 1.35, 'thatch', angle, PI / 2);
  for (const s of [-1, 1]) {
    const along = s * 0.759;
    b.part(
      'pool',
      0xecaf38,
      x + cos(angle) * along,
      y,
      z - sin(angle) * along,
      1.33,
      1,
      1.33,
      'rolledHay',
      angle,
      PI / 2,
    );
    const offset = s * 0.46;
    b.part(
      'drum',
      0xd09125,
      x + cos(angle) * offset,
      y,
      z - sin(angle) * offset,
      1.36,
      0.022,
      1.36,
      'plain',
      angle,
      PI / 2,
    );
  }
  solids.push({ kind: 'bale', x, z, hx: 0.9, hz: 0.9, min: ground, max: ground + 1.35 });
}
function birch(b, x, z, h, solids) {
  const base = ground,
    phase = x + z,
    lean = 0.035 * h * sin(phase * 0.72);
  solids.push({ kind: 'birch', x, z, hx: 0.16, hz: 0.16, min: base, max: base + h * 0.74 });
  b.beam(0xfff7ea, [x, base, z], [x + lean, base + h * 0.68, z], 0.33, 'birch', 'trunk');
  b.shadow(x, base, z, 2.7, 2.2);
  for (let k = 0; k < (b.detail === 2 ? 5 : 8); k++) {
    const a = phase + k * 2.4,
      r = k === 0 ? 0 : h * (0.086 + 0.047 * (k % 3));
    const X = x + lean + cos(a) * r,
      Z = z + sin(a) * r,
      Y = base + h * (k === 0 ? 0.91 : 0.62 + 0.064 * (k % 4));
    if (k && b.detail !== 2)
      b.beam(0xc2b79f, [x + 0.6 * lean, base + h * 0.41, z], [X, Y, Z], 0.11, 'birch', 'trunk');
    const d = h * (b.detail === 2 ? 0.38 : 0.35) * (1 + 0.11 * sin(a));
    b.part(
      b.detail === 2 ? 'canopy' : b.detail && k % 2 ? 'cluster' : 'broadleaf',
      [sin(phase) > 0 ? 0x92b94c : 0x86b84e, 0x58943d, 0x396f34, 0x729f40][k % 4],
      X,
      Y,
      Z,
      d,
      d * 1.46,
      d,
      'foliage',
      a,
      0.15 * sin(phase),
    );
    if (b.detail !== 2 && k) {
      for (let t = 0; t < (b.detail ? 2 : 5); t++) {
        const v = a + 2.4 * t;
        b.part(
          'canopy',
          t % 2 ? 0x578d39 : 0x396c35,
          X + 0.46 * d * cos(v),
          Y - d * 0.34,
          Z + 0.46 * d * sin(v),
          d * 0.32,
          d * 0.73,
          d * 0.35,
          'foliage',
          v,
          0.13,
        );
      }
    }
  }
}

function utility(b, x, z0, solids) {
  for (let j = 0; j < 2; j++) {
    const z = z0 + 16 * j,
      y = ground + 6.6;
    b.part('trunk', 0x693e30, x, y - 3.03, z, 0.19, 7.14, 0.19, 'wood');
    b.box(0x422e2c, x, y, z, 2.02, 0.095, 0.112);
    if (!b.detail) {
      b.shadow(x, ground, z, 0.71, 0.61);
      for (const dy of [0.21, 1.4, 6.17])
        b.part('pole', 0x655e56, x, ground + dy, z, 0.204, 0.082, 0.204, 'wornSteel');
      b.box(0xffbe4a, x, ground + 1.26, z, 0.216, 0.121, 0.21);
    }
    solids.push({ kind: 'power lines', x, z: z + 8, hx: 0.92, hz: 8, min: y - 0.64, max: y + 0.18 });
    solids.push({ kind: 'utility pole', x, z, hx: 0.105, hz: 0.105, min: ground, max: y + 0.54 });
    // The shared pole straddles a tile seam. Keep the far half collidable too.
    if (j === 1)
      solids.push({
        kind: 'utility pole',
        x,
        z: z0 + SIZE,
        hx: 0.105,
        hz: 0.105,
        min: ground,
        max: y + 0.54,
      });
    for (const side of [-1, 1]) {
      b.beam(0x634738, [x, y - 0.56, z], [x + 0.71 * side, y, z], 0.045);
      for (const dx of [0.46, 0.86]) {
        const X = x + dx * side;
        b.part('pole', 0x262b3d, X, y + 0.087, z, 0.091, 0.19, 0.091);
        const cable = (t) => [X, y + 0.18 - 2.98 * t * (1 - t), z + 16 * t];
        const steps = b.detail === 2 ? 3 : 8;
        for (let k = 0; k < steps; k++)
          b.beam(0x19172b, cable(k / steps), cable((k + 1) / steps), 0.021, 'plain', 'box');
      }
    }
  }
}

function wireFence(b, x, z0, solids) {
  const fence = x - 5.52;
  for (let n = 0; n < 8; n++) {
    const z = z0 + 4 * n;
    b.box(0x866241, fence, ground + 0.52, z, 0.119, 1.04, 0.125, 'wood');
    if (!b.detail) {
      b.box(0xc39f73, fence, ground + 1.045, z, 0.14, 0.041, 0.14, 'wood');
      b.shadow(fence, ground, z, 0.48, 0.42);
    }
    for (const height of [0.29, 0.58, 0.9])
      b.box(0x494049, fence, ground + height, z + 2, 0.029, 0.027, 4);
  }
  solids.push({
    kind: 'fence',
    x: fence,
    z: z0 + 16,
    hx: 0.066,
    hz: 16,
    min: ground,
    max: ground + 1.04,
  });
}
function shoulder(b, x, z0, r) {
  for (const s of [-1, 1]) {
    b.box(0xfffcf4, x + 3.47 * s, deck + 0.003, z0 + 16, 0.114, 0.006, 32);
    b.box(0x927966, x + 3.59 * s, ground + 0.023, z0 + 16, 0.02, 0.047, 32);
  }
  for (const dx of [-0.102, 0.102])
    for (let n = 0; n < 4; n++)
      b.box(0xffda1a, x + dx, deck + 0.004, z0 + 4 + 8 * n, 0.103, 0.008, 3.86);
  if (b.detail === 2) return;
  for (let j = 0; j < (b.detail ? 74 : 208); j++) {
    const z = z0 + 32 * r(),
      X = x - 3.68 - r() * 1.63;
    const d = 0.024 + r() * 0.083;
    b.part('stone', j % 3 === 0 ? 0xffddab : 0x8c7c72, X, ground + 0.012, z, d, d * 0.58, d, 'plain', j);
    if (j % 2 === 0)
      b.part(
        'tuft',
        j % 4 ? 0x8eae47 : 0xd2ac3d,
        X - 1.4,
        ground,
        z,
        0.4,
        0.08 + r() * 0.3,
        0.39,
        'leaf',
        j,
      );
  }
}

function dirt(b, x, z0, r, solids) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = z0 + 4 + i * 10,
        X = x + 3.88 * s;
      if (abs(z + 9) < 4) continue;
      b.box(0xfff8da, X, ground + 0.34, z, 0.133, 0.69, 0.128);
      b.box(0x242438, X, ground + 0.62, z, 0.138, 0.19, 0.132);
      b.box(0xffc340, X, ground + 0.725, z, 0.146, 0.049, 0.139);
      solids.push({ kind: 'marker', x: X, z, hx: 0.08, hz: 0.08, min: ground, max: ground + 0.76 });
    }
  }
  if (b.detail === 2) return;
  for (let n = 0; n < 14; n++) {
    const X = x + (n % 2 ? 1 : -1) * (1 + r() * 0.53),
      Z = z0 + 1 + n * 2.25;
    const d = 0.32 + 0.61 * r();
    const angle = 0.18 * sin(Z) + (n % 2) * Math.PI;
    const width = d * (0.67 + 0.19 * cos(Z));
    b.part('rut', 0x8c7865, X, deck + 0.003, Z, width, 1, d * 1.72, 'rock', angle);
    b.part(
      'rut',
      n % 3 ? 0xaa9c86 : 0xa2947c,
      X,
      deck + 0.006,
      Z,
      width * 0.78,
      1,
      d * 1.48,
      'water',
      angle,
    );
  }
  for (let j = 0; j < (b.detail ? 185 : 522); j++) {
    const z = z0 + 32 * r(),
      dx = (r() - 0.5) * 7;
    const d = 0.038 + r() ** 3 * 0.137;
    if (abs(abs(dx) - 1.12) > 0.31)
      b.part(
        'stone',
        [0x95929a, 0xfdf1d4, 0xbaafa6][j % 3],
        x + dx,
        deck + 0.012,
        z,
        d,
        d * 0.75,
        d * 0.9,
        'rock',
        j,
      );
    if (abs(dx) < 0.78) b.part('tuft', 0x94a22c, x + dx, deck, z, 0.28, r() * 0.083, 0.31, 'leaf', j);
  }
}

// Broken swaths of cut stems, independent of the seed stream for hay and poles.
function stubble(b, left, right, z0, origin, seed) {
  const edge = min(right, -5.1);
  if (left >= edge || b.detail === 2) return;
  const r = random(Math.round(left * 10), z0, seed + 523);
  const n = Math.ceil((edge - left) * (b.detail ? 2 : 9));
  for (let k = 0; k < n; k++) {
    const x = left + (edge - left) * r(),
      z = z0 + SIZE * r();
    const y = ground + 0.018 * sin(0.44 * x) * cos(0.51 * z);
    const scale = 0.38 + 0.65 * r();
    b.part(
      'tuft',
      k % 4 ? 0xd6ab44 : 0xb6a15c,
      x + origin,
      y,
      z,
      0.53 * scale,
      0.14 * scale,
      0.69 * scale,
      'leaf',
      r() * 0.4,
    );
    if (!b.detail && k % 2 === 0)
      b.part(
        'litter',
        0xe7ba56,
        x + origin + 0.08,
        y + 0.012,
        z,
        0.33 * scale,
        0.054,
        0.052,
        'matte',
        r() * PI,
      );
  }
}
function flowers(b, x, z0, r, median) {
  if (b.detail === 2) return;
  for (let k = 0; k < (b.detail ? 83 : 188); k++) {
    const z = z0 + 32 * r(),
      X = x + 2.24 * (r() - 0.5),
      h = 0.19 + 0.26 * r();
    if (median && z > -14 && z < 5.12) continue;
    b.part('tuft', k % 2 ? 0x619140 : 0x90ab43, X, ground, z, 0.93, h, 0.9, 'leaf', k);
    if (k % 3 === 0) {
      b.part('pole', 0x438321, X, ground + h * 0.51, z, 0.017, h, 0.017);
      b.part(
        'crown',
        [0xff3124, 0xfff9e4, 0x416eff, 0xfffff2][k % 4],
        X,
        ground + h,
        z,
        0.118,
        0.084,
        0.116,
        'light',
        k,
      );
    }
  }
}

export function harvestTile(w, group, lib, b, i, j, solids) {
  const x = w.highway,
    left = i * SIZE - 16 - x,
    right = left + SIZE,
    z0 = j * SIZE - 16;
  const contains = (relative) => relative >= left && relative < right;
  eachStrip(left, right, (a, b, kind, color, size) =>
    landStrip(w, group, lib, a, b, z0, kind, color, size),
  );
  fieldEdge(b, left, right, z0, x);
  stubble(b, left, right, z0, x, w.seed);
  if (contains(0)) {
    highway(b, x, ground, z0 + 16, j);
    shoulder(b, x, z0, random(1, j, w.seed));
    dirt(b, x + TRACK_GAP, z0, random(2, j, w.seed), solids);
    if (!j) checkpoint(b, x, deck, solids, w.seed, w.preset !== 'gravelRun');
  }
  if (contains(-5.52)) wireFence(b, x, z0, solids);
  if (contains(17.24)) utility(b, x + 17.24, z0, solids);
  for (const dx of [-7, 6.22, 16.75]) {
    if (contains(dx)) flowers(b, x + dx, z0, random(Math.floor(dx), j, w.seed), dx === 6.22);
  }
  for (const dx of [-9, -13, -20, -34]) {
    if (!contains(dx)) continue;
    const r = random(dx, j, w.seed);
    for (let n = 0; n < 2; n++) hay(b, x + dx, z0 + 3 + 16 * n + 10 * r(), r() * PI, solids);
  }
  for (const dx of [24, -26]) {
    if (!contains(dx)) continue;
    const r = random(dx, j, w.seed);
    for (const at of [6, 22, 26]) birch(b, x + dx + r() * 3, z0 + at + r(), 5.6 + 2.4 * r(), solids);
    for (let k = 0; k < 6; k++)
      b.part(
        b.detail ? 'canopy' : 'broadleaf',
        k % 2 ? 0x60913b : 0x427431,
        x + dx + r() * 3,
        ground + 0.62,
        z0 + 21 + r() * 7,
        2.5,
        1.9,
        2.4,
        'foliage',
        k,
      );
  }
  for (const dx of [-43, 43]) {
    if (!contains(dx)) continue;
    for (let k = 0; k < 16; k++) {
      const f = hash(k, j, w.seed),
        z = z0 + 1 + 2 * k;
      b.part(
        'canopy',
        k % 3 ? 0x37886a : 0x377650,
        x + dx + f,
        ground + 2.23,
        z,
        2.45,
        4.88 + f * 2,
        2.45,
        'foliage',
        k,
      );
    }
  }
}
