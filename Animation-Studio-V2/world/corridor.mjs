import * as T from 'three';
import { smooth, random, hash } from './land.mjs';
import { surface, batch } from './kit.mjs';
import { sailboat, lighthouseBase } from './coast.mjs';
import { plant, reef, outcrop, field } from './flora.mjs';
import { fern, lamp, cable } from './props.mjs';
import { building } from './exteriors.mjs';
import { createModularBuilding } from './architecture.mjs';

const { sin, cos, abs, PI } = Math;
const sides = [-1, 1],
  ink = 0x2b3a4c,
  white = 0xffecd0,
  gold = 0xf5af43,
  teal = 0x146875,
  oak = 0x875030;
const towns = [
  'city',
  'downtown',
  'residentialArea',
  'slums',
  'futuristicCity',
  'ruinedCity',
  'floodedTown',
  'oldVillage',
  'village',
  'philippineProvince',
  'coastalVillage',
  'medievalTown',
  'ancientCivilization',
  'enchantedKingdom',
];
const finish = (n) =>
  n.water
    ? 'seabed'
    : n.w.desert || n.w.marine
      ? 'sand'
      : n.w.snow
        ? 'powder'
        : n.w.underground
          ? 'rock'
          : n.street
            ? 'concrete'
            : n.w.lava
              ? 'basalt'
              : 'grass';
const tones = {
  seabed: 0x64af9d,
  sand: 0xeac17b,
  powder: 0xeaf7ff,
  rock: 0x70575a,
  concrete: 0x999b99,
  basalt: 0x5b4b50,
  grass: 0x738d48,
};
const roadKind = (n) => (n.indoor ? 'tile' : n.street ? 'asphalt' : n.w.snow ? 'powder' : 'trail');
const roadTone = (n) => (n.indoor ? 0xc5c9bd : n.street ? 0x616974 : n.w.snow ? 0xe7edff : 0xae977c);
function slope(n) {
  if (n.placed || n.street) return 0;
  return n.w.desert ? 2.32 : n.id === 'mountains' ? 8 : n.w.snow ? 2.6 : n.w.marine ? 0.37 : 1.13;
}
export function terrainHeight(p, x) {
  const { link, mix, u, half, water, s } = p,
    { a, b } = link;
  const d = abs(x - p.x),
    edge = smooth(half + 0.1, half + 6, d);
  const hill =
    sin(0.37 * x + 0.14 * s) + 0.54 * cos(0.37 * s - 0.54 * x) + 0.26 * sin(1.12 * x + 0.33 * s);
  const base = (slope(a) * (1 - mix) + slope(b) * mix) * hill;
  const ridge = p.mountain ? Math.sin(PI * u) ** 2 * 10 * (0.79 + 0.23 * hill) : 0;
  const channel = p.bridge ? 4.2 * smooth(0, 0.23, u) * smooth(1, 0.77, u) : 0;
  const voidDepth =
    p.link.lift && abs(p.s - p.link.mid) < 2.6
      ? abs(p.link.rise) + 1
      : p.link.stairs && p.u > 0 && p.u < 1
        ? 0.28
        : 0;
  return p.y - 0.067 - voidDepth + edge * (base + ridge) * (1 - water) - water * 6.1 - channel;
}
function mixedSurface(root, lib, name, kind, end, vertices, indices, colors, uv, blend) {
  const mesh = surface(
    root,
    lib,
    kind,
    vertices,
    indices,
    colors,
    uv,
    name === 'Lane' ? 'trail' : name === 'Landscape' ? 'grass' : kind,
  );
  mesh.name = name;

  if (name === 'Water') lib.waterSurface(mesh.material);
  if (kind === end) return mesh;
  mesh.geometry.setAttribute('transition', new T.Float32BufferAttribute(blend, 1));
  const material = mesh.material,
    hook = material.onBeforeCompile,
    second = lib.paint(end);
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-route-' + kind + '-' + end;
  material.onBeforeCompile = (shader) => {
    hook.call(material, shader);
    shader.uniforms.nextGround = { value: second.map };
    shader.uniforms.finishRoughness = { value: second.roughness };
    shader.uniforms.finishBump = { value: second.bumpScale };
    const relief = T.ShaderChunk.bumpmap_pars_fragment
      .replace(
        'uniform float bumpScale;',
        'uniform float bumpScale; uniform float finishBump; float mixRelief(vec2 coord){return mix(bumpScale*texture2D(bumpMap,coord).x,finishBump*texture2D(nextGround,coord).x,edgeMix);}',
      )
      .replace(/bumpScale \* texture2D\( bumpMap, ([^)]+) \)\.x/g, 'mixRelief($1)');
    shader.vertexShader =
      'attribute float transition; varying float edgeMix;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nedgeMix=transition;',
      );
    shader.fragmentShader =
      'varying float edgeMix; uniform sampler2D nextGround; uniform float finishRoughness;\n' +
      shader.fragmentShader
        .replace('#include <bumpmap_pars_fragment>', relief)
        .replace(
          '#include <map_fragment>',
          'diffuseColor *= mix(texture2D(map,vMapUv),texture2D(nextGround,vMapUv),edgeMix);',
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,finishRoughness,edgeMix);',
        );
  };
  return mesh;
}
// Shared edge vertices and world-space UVs keep streamed segments continuous.
function skin(plan, link, root, lib, mode) {
  const { a, b } = link,
    road = mode === 'Lane',
    water = mode === 'Water';
  const kind = water ? 'water' : road ? roadKind : finish;
  const tint = (n) => new T.Color(water ? 0x2296b2 : road ? roadTone(n) : tones[finish(n)]);
  const from = tint(a),
    to = tint(b),
    color = new T.Color();
  const vertices = [],
    indices = [],
    colors = [],
    uv = [],
    blend = [];
  const start = a.i === 0 && (!road || !a.indoor) ? -42 : a.s,
    end = b.s === plan.length && (!road || !b.indoor) ? b.s + 42 : b.s;
  const offsets = road
    ? [-1, 0, 1]
    : [
        -68, -48, -36, -27, -20, -15, -11, -8, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 8, 11, 15,
        20, 27, 36, 48, 68,
      ];
  const rows = Math.ceil((end - start) * 2),
    cols = offsets.length;
  for (let row = 0; row <= rows; row++) {
    const s = start + ((end - start) * row) / rows,
      p = plan.profile(s);
    const mix = smooth(link.start, link.end, s);
    const height = water ? p.y - (p.bridge ? 2.05 : 0.12) : p.y;
    const inBuilding =
      (a.indoor && a.terminal && s < a.s + a.pad - 0.4) ||
      (b.indoor && b.terminal && s > b.s - b.pad + 0.4);
    for (let j = 0; j < cols; j++) {
      const dx = offsets[j] * (road ? p.half : 1),
        x = p.x + dx;
      const y = water
        ? height
        : road
          ? height - (inBuilding ? 0.028 : 0) - smooth(0.04, 0.52, p.water) * 6.22
          : terrainHeight(p, x);
      vertices.push(x, y, -s);
      uv.push(x * 0.23, -s * 0.23);
      const shade = water
        ? 1
        : 1 +
          0.048 * sin(x * 0.78 + s * 0.54) +
          0.039 * cos(s * 0.25 - x * 0.29) +
          0.062 * (hash(Math.round(x * 8), Math.round(s * 8), plan.seed) - 0.5);
      color.copy(from).lerp(to, mix).multiplyScalar(shade);
      colors.push(color.r, color.g, color.b);
      blend.push(mix);
      if (row && j) {
        const k = row * cols + j;
        if (road && (link.stairs || link.lift) && s > link.start && s <= link.end) continue;
        if (water && ((p.bridge && !(p.u > 0.09 && p.u < 0.94)) || (!p.bridge && p.water < 0.003)))
          continue;
        indices.push(k - cols - 1, k - cols, k - 1, k - 1, k - cols, k);
      }
    }
  }
  if (!indices.length) return;
  const mesh = mixedSurface(
    root,
    lib,
    mode,
    water ? kind : kind(a),
    water ? kind : kind(b),
    vertices,
    indices,
    colors,
    uv,
    blend,
  );
  mesh.userData.ringSize = cols;
  return mesh;
}
export function solid(walls, x, y, z, w, h, d) {
  const box = new T.Box3().setFromCenterAndSize(
    new T.Vector3(x, y + h * 0.5, z),
    new T.Vector3(w, h, d),
  );
  walls.push(box);
  return box;
}
function landscape(plan, link, b, walls, detail, lots) {
  const { a, b: end } = link;
  const begin = a.i ? a.s : -24,
    last = end.s === plan.length ? end.s + 24 : end.s;
  for (const side of sides)
    for (let i = 0; i < last - begin; i++) {
      const r = random(i, side * 127, plan.seed + a.i * 424);
      const s = begin + i + 0.5,
        p = plan.profile(s),
        z = -s;
      const { mix, near } = p,
        n = r() < mix ? end : a;
      const dist = Math.min(abs(s - a.s) - a.pad, abs(s - end.s) - end.pad);
      const outside = dist > 0 || !near.placed;
      if (near.placed && side === -1 && abs(s - near.s) < near.pad && i % 5 === 0) {
        const X = -31 + r() * 3;
        plant(b, 'forest', X, terrainHeight(p, X), z, 8 + 5 * r(), r);
        if (near.street) {
          const h = 5 + r() * 10;
          b.box(i % 2 ? 0x6c7884 : 0xbe8b64, X + 5, h / 2, z, 4.99, h, 4.82, 'concrete');
          for (let k = 1; k < h - 1; k += 1.96)
            b.box(0x50859b, X + 7.51, k, z, 0.09, 1.12, 3.76, 'glass');
        }
      }
      if (!outside && side === -1) continue;
      if (near.indoor && dist < 1) continue;
      if (p.bridge && p.u > 0 && p.u < 1) continue;
      if (p.water > 0.25) {
        if (p.sub > 0.05 && i % 9 === 0) {
          // Match the studio shoal shader. Body and tail share an animation phase in world space.
          const h = p.y - 2.05 - 1.6 * p.sub;
          b.part(
            'ray',
            0x90fffc,
            side * (2.8 + r() * 3),
            p.y - 3.3,
            z,
            1.5 + r(),
            6,
            1,
            'shaft',
            -0.36,
            0.29,
          );
          for (let j = 0; j < 8; j++) {
            const X = p.x + side * (0.38 + 2.5 * r()),
              Y = h + 1.1 * (r() - 0.5),
              Z = z - r() * 2.8;
            const tint = j % 3 ? 0xffb32a : 0x42dddd;
            b.part('ball', tint, X, Y, Z, 0.512, 0.206, 0.125, 'school');
            b.part('tail', tint, X, Y, Z, 0.292, 0.254, 0.067, 'school', 0, PI / 2);
          }
        }
        if (p.sub > 0.05 && detail === 0 && i % 2 === 0) {
          const x = side * (1.92 + r() * 4.2),
            bottom = terrainHeight(p, x);
          reef(b, x, bottom, z, r);
          outcrop(b, side * (7 + r() * 4), bottom, z, 3.4 + r() * 3, 0x25606e, r);
          for (let j = 0; j < 4; j++) {
            const dx = side * (1.7 + r() * 1.3),
              h = 0.72 + r() * 1.23;
            b.part(
              'ball',
              0x309a77,
              dx,
              bottom + h * 0.38,
              z + 0.25 * j,
              0.12,
              h,
              0.12,
              'leaf',
              i,
              0.3 * cos(i + j),
            );
          }
        }
        continue;
      }
      if ((link.hall || link.lift || link.stairs) && dist >= 0) continue;
      if (
        p.u > 0 &&
        p.u < 1 &&
        ['doorConnector', 'gateConnector'].includes(link.type) &&
        Math.abs(s - (link.type === 'gateConnector' ? link.mid : a.indoor ? link.start : link.end)) < 4
      )
        continue;
      const urban = towns.includes(n.id);
      if (
        urban &&
        Math.round(s) % 10 === 5 &&
        (!near.placed || dist > 0) &&
        !(p.mountain && p.u > 0 && p.u < 1)
      ) {
        const x = p.x + side * 8.4,
          base = terrainHeight(p, x);
        const design = createModularBuilding(n.id, { column: side, row: Math.round(s) }, plan.seed);
        const min = Math.min(
          base,
          ...sides.flatMap((dx) =>
            sides.map((dz) => terrainHeight(plan.profile(s + dz * 2.8), x + dx * 2.8)),
          ),
        );
        building(b, design, { x, z, base, min }, side, (X, Z) => terrainHeight(plan.profile(-Z), X));
        const bounds = solid(walls, x, base, z, 5.56, design.levels * design.height + 2, 6.14);
        lots.push({ bounds, x, z, base, min, id: n.id });
      }
      if ((n.id === 'farmland' || n.id === 'riceFields') && i % 8 === 4) {
        const x = side * 8;
        field(b, x, terrainHeight(p, x), z, n.id);
      }
      const density = n.w.desert ? 0.04 : n.w.urban ? 0.19 : n.w.snow ? 0.39 : n.placed ? 0.17 : 0.58;
      if (r() < density && (!detail || i % 2 === 0)) {
        const x = p.x + side * ((urban ? 12 : 5) + r() * 9),
          y = terrainHeight(p, x);
        const height = 3.1 + 5 * r();
        plant(b, n.group === 'Philippines' ? 'philippineProvince' : n.id, x, y, z, height, r);
        solid(walls, x, y, z, 0.51, height * 0.59, 0.51);
      }
      if ((n.w.desert || p.mountain || n.w.underground || n.w.lava) && i % 2 === 0) {
        const x = p.x + side * (5.8 + r() * 8);
        outcrop(b, x, terrainHeight(p, x) - 0.22, z, 1.8 + 4 * r(), n.w.desert ? 0xab6743 : 0x79646a, r);
      }
      if (n.w.space || n.id === 'floatingIslands') {
        const x = side * (7 + r() * 13),
          y = 4 + r() * 10;
        b.part('stone', 0x67536e, x, y, z, 3, 3.7, 4, 'rock', r() * 6);
        if (!n.w.space) b.part('ball', 0x659438, x, y + 1.41, z, 3.4, 0.72, 4, 'grass');
      }
      if (detail || n.street || n.indoor) continue;
      for (let k = 0; k < 8; k++) {
        const X = p.x + side * (p.half + 0.26 + r() * 2.3),
          Z = z + r() - 0.5,
          Y = terrainHeight(plan.profile(-Z), X);
        if (k % 4 === 0 || n.w.desert || n.w.snow)
          b.part(
            'pebble',
            n.w.snow ? 0xf4f6ff : 0x8c7f68,
            X,
            Y + 0.033,
            Z,
            0.12 + r() * 0.18,
            0.123,
            0.18,
            'rock',
            r() * 5,
          );
        else
          b.part(
            'ball',
            k % 2 ? 0x819439 : 0x506d31,
            X,
            Y + 0.082,
            Z,
            0.058,
            0.13 + r() * 0.28,
            0.08,
            'leaf',
            r() * 3,
            r() - 0.5,
          );
      }
      if (i % 7 === 3 && !n.w.desert && !n.w.snow) {
        const X = p.x + side * (p.half + 0.84);
        fern(b, X, terrainHeight(p, X), z, 0.91);
      }
    }
}
// Frame the vanishing point beyond the last playable metre.
function horizon(plan, b) {
  const stop = plan.stops.at(-1);
  if (stop.indoor || stop.w.underground || stop.w.space) return;
  const r = random(stop.i, 147, plan.seed);
  for (let i = -6; i <= 6; i++) {
    const x = i * 5.6 + r() * 1.2,
      z = -stop.s - 34 - r() * 5;
    if (stop.w.urban || stop.id === 'futuristicCity') {
      const h = 5 + Math.floor(11 * r()) * 1.55;
      b.box(i % 2 ? 0x688099 : 0x8996a1, x, stop.y + h / 2 - 1, z, 5.35, h + 2, 5, 'concrete');
      for (let j = 2; j < h - 0.5; j += 1.55)
        b.box(0x4d7284, x, stop.y + j, z + 2.52, 4.74, 0.9, 0.12, 'glass');
      b.box(ink, x, stop.y + h, z, 5.54, 0.21, 5.42, 'patina');
      if (i % 3 === 0) b.box(0x758395, x + 1, stop.y + h + 0.72, z, 2.42, 1.44, 3.15, 'concrete');
    } else if (stop.w.sub) {
      outcrop(b, x, stop.y - 6.45, z + 9, 4 + r() * 3, 0x206477, r);
    } else if (!stop.water && !stop.w.marine) {
      const stone = stop.w.desert || stop.w.lava;
      b.part(
        'ball',
        stone ? 0xa97958 : stop.w.snow ? 0xd0e6f1 : 0x547e69,
        x,
        stop.y - 3,
        z,
        16 + 12 * r(),
        8 + r() * 12,
        12,
        stone ? 'rock' : 'matte',
      );
    }
  }
}
function lane(plan, l, b, walls) {
  const { a, b: end } = l;
  for (let i = 0; i < Math.ceil(end.s - a.s) + (end.terminal && !end.indoor ? 30 : 0); i++) {
    const s = a.s + i + 0.5;
    if (s > end.s && !end.terminal) break;
    const p = plan.profile(s),
      { x, y, half, u, near } = p,
      z = -s;
    if (p.water > 0.01 || ((l.lift || l.stairs || l.hall) && u > 0 && u < 1)) continue;
    if (near.indoor && abs(s - near.s) < near.pad) continue;
    const paved = near.street && !near.indoor,
      span = l.type === 'bridgeConnector' && u > 0 && u < 1;
    const lo = plan.profile(s - 0.51),
      hi = plan.profile(s + 0.51);
    for (const side of sides) {
      const X = x + side * half;
      b.beam(
        paved ? 0xe6e3cc : span ? oak : 0xb5a28b,
        [lo.x + side * (lo.half - 0.074), lo.y + 0.018, z + 0.51],
        [hi.x + side * (hi.half - 0.074), hi.y + 0.018, z - 0.51],
        paved ? 0.08 : 0.055,
        paved ? 'matte' : 'trail',
        'box',
      );
      if (span) {
        b.box(ink, X, y - 0.32, z, 0.28, 0.63, 1.04, 'wornSteel');
        if (i % 2 === 0) {
          b.box(teal, X, y + 0.61, z, 0.15, 1.23, 0.15, 'patina');
          b.box(gold, X, y + 1.23, z, 0.2, 0.09, 0.2, 'lamp');
        }
        if (i % 7 === 0) b.box(0x858180, X, y - 1.91, z, 0.54, 3.76, 0.58, 'concrete');
        for (const h of [0.43, 1.08])
          b.beam(
            white,
            [lo.x + side * lo.half, lo.y + h, z + 0.51],
            [hi.x + side * hi.half, hi.y + h, z - 0.51],
            0.072,
            'patina',
          );
        solid(walls, X, y, z, 0.18, 1.13, 1.01);
      } else if (paved) {
        b.box(
          0xa0a19d,
          X + side * 0.17,
          y + 0.041,
          z,
          0.32,
          0.18,
          1.026,
          'concrete',
          -Math.atan(hi.x - lo.x),
        );
        if (i % 9 === 3 && !(near.placed && Math.abs(near.s - s) < 11 && side === -1)) {
          b.box(ink, X + side * 0.54, y + 1.82, z, 0.094, 3.69, 0.091, 'patina');
          b.beam(ink, [X + side * 0.54, y + 3.67, z], [X - side * 0.41, y + 3.95, z], 0.07);
          b.box(white, X - side * 0.41, y + 3.91, z, 0.48, 0.12, 0.32, 'lamp');
        }
      }
    }
    if (paved && i % 4 < 2)
      b.box(gold, x, y + 0.022, z, 0.083, 0.022, 1.02, 'matte', -Math.atan(hi.x - lo.x), 0, hi.y - lo.y);
  }
}
export function corridor(plan, link, lib, detail) {
  const root = new T.Group(),
    walls = [],
    lots = [],
    b = batch(lib, detail);
  root.name = link.type;
  skin(plan, link, root, lib, 'Landscape');
  skin(plan, link, root, lib, 'Lane');
  if (link.a.water || link.b.water || link.type === 'bridgeConnector')
    skin(plan, link, root, lib, 'Water');
  if (link.b.terminal) horizon(plan, b);
  lane(plan, link, b, walls);
  landscape(plan, link, b, walls, detail, lots);
  for (const n of [link.a, link.b]) {
    if (n.id !== 'openSea' || (n === link.a && n.i > 0)) continue;
    const shore = new T.Group(),
      m = batch(lib, detail),
      r = random(n.i, 82, plan.seed);
    shore.name = 'Beacon cove';
    shore.position.set(0, n.y - 0.12, -n.s);
    root.add(shore);
    sailboat(m, shore, lib, 4.9, -2.7);
    sailboat(m, shore, lib, 13, -13);
    const x = -10,
      z = -6;
    lighthouseBase({ height: () => 0 }, m, x, z, r);
    m.part('ball', 0x846954, x, -1.27, z, 13.2, 5.3, 12.5, 'rock');
    m.part('pole', ink, x, 1.49, z, 5.1, 0.86, 5.1, 'brick');
    for (let i = 0; i < 6; i++)
      m.part(
        'pole',
        i % 2 ? 0xc54231 : white,
        x,
        2.53 + 1.39 * i,
        z,
        4.15 - 0.35 * i,
        1.4,
        4.15 - 0.35 * i,
        'brick',
      );
    m.part('pole', ink, x, 10.29, z, 3.55, 0.24, 3.55, 'patina');
    m.part('pole', 0xffc955, x, 11.14, z, 2.14, 1.57, 2.14, 'lamp');
    for (let j = 0; j < 8; j++)
      m.box(ink, x + 1.07 * cos((j * PI) / 4), 11.14, z + 1.07 * sin((j * PI) / 4), 0.074, 1.58, 0.073);
    m.part('cone', 0x963426, x, 12.61, z, 3.42, 1.51, 3.42, 'patina');
    m.finish(shore);
    solid(walls, x, n.y, -n.s + z, 5, 12.9, 5);
  }
  const tick = structure(link, root, lib, b, walls);
  b.finish(root);
  return { root, walls, tick, lots, link };
}

// Architecture is in metres. Animated assemblies own only their instancing
// buffers, keeping geometry and paints in the same library as the stops.
function structure(l, root, lib, b, walls) {
  const { a, start, end, mid, length: L, rise, type } = l,
    y = a.y;
  const ticks = [];
  function moving(name, draw, pose) {
    const group = new T.Group(),
      m = batch(lib, 0);
    group.name = name;
    draw(m);
    m.finish(group);
    root.add(group);
    ticks.push((t, p) => pose(group, t, p));
  }
  function arch(s, h, w, c = teal) {
    for (const k of sides) {
      b.box(c, k * w, h + 1.73, -s, 0.23, 3.46, 0.32, 'patina');
      solid(walls, k * w, h, -s, 0.23, 3.46, 0.32);
      for (const dh of [0.21, 2.97]) b.box(gold, k * w, h + dh, -s, 0.32, 0.11, 0.37, 'patina');
      lamp(b, k * (w - 0.17), h + 2.38, -s + 0.21, 0xffc565, 0.69);
    }
    b.box(c, 0, h + 3.48, -s, 2 * w + 0.52, 0.31, 0.41, 'wood');
    b.box(gold, 0, h + 3.26, -s, 2 * w, 0.053, 0.14, 'lamp');
  }
  if (l.hall || l.lift || l.stairs) {
    const low = Math.min(y, y + rise),
      H = Math.abs(rise) + 4;
    for (const k of sides) {
      b.box(0xacc5c9, k * 1.82, low + H / 2, -mid, 0.19, H, L, 'plaster');
      solid(walls, k * 1.82, low, -mid, 0.19, H, L);
      for (let j = 0; j < L; j += 2) {
        const s = start + j + 0.5;
        b.box(ink, k * 1.69, low + H / 2, -s, 0.076, H, 0.086, 'patina');
        if (!l.lift) {
          b.box(0x487383, k * 1.702, low + H * 0.53, -s, 0.074, H * 0.46, 1.63, 'glass');
          b.box(teal, k * 1.64, low + 0.71, -s, 0.072, 0.11, 1.94);
        }
      }
    }
    b.box(white, 0, low + H, -mid, 3.74, 0.18, L, 'tile');
    for (let i = 1; i < L; i += 2)
      b.box(0xd4ffff, 0, low + H - 0.13, -start - i, 1.6, 0.076, 0.31, 'lamp');
  }
  if (l.stairs) {
    const count = Math.ceil(abs(rise) / 0.19),
      run = L / count;
    for (let j = 0; j <= count; j++) {
      const h = y + (rise * j) / count,
        s = start + run * j + (j === 0 ? 0.25 : j === count ? -0.25 : 0) * run,
        d = (j === 0 || j === count ? 0.5 : 1) * run;
      b.box(0xc0c7bf, 0, h - 0.174, -s, 3.4, 0.348, d, 'tile');
      b.box(gold, 0, h + 0.006, -s + Math.sign(rise) * (d * 0.5 - 0.027), 3.36, 0.012, 0.048);
    }
    for (const k of sides)
      b.beam(oak, [k * 1.5, y + 0.98, -start], [k * 1.5, y + rise + 0.98, -end], 0.095, 'wood');
  }
  if (l.lift) {
    for (const k of sides) {
      const z = -mid + k * (L / 4 + 0.98);
      b.box(0x778e9c, 0, (k > 0 ? y : y + rise) - 0.104, z, 3.44, 0.208, L / 2 - 1.96, 'tile');
      arch(mid + k * 2, k < 0 ? y : y + rise, 1.58);
    }
    moving(
      'Lift cabin',
      (m) => {
        m.box(0x959ba2, 0, -0.102, 0, 3.26, 0.204, 3.92, 'wornSteel');
        m.box(ink, 0, 3.14, 0, 3.26, 0.14, 3.92, 'patina');
        for (const k of sides) {
          m.box(0x496779, k * 1.59, 1.56, 0, 0.09, 3.17, 3.92, 'patina');
          for (const h of [0.94, 2.87])
            m.box(h < 1 ? gold : white, k * 1.5, h, 0, 0.074, 0.07, 3.86, h < 1 ? 'patina' : 'lamp');
          for (let j = 0; j < 6; j++)
            m.part(
              'ball',
              j === 3 ? gold : teal,
              k * 1.5,
              1.25 + j * 0.117,
              -0.46,
              0.086,
              0.08,
              0.08,
              'lamp',
            );
        }
      },
      (g, t, p) => g.position.set(0, p.s <= start ? y : p.s >= end ? y + rise : p.y, -mid),
    );
  }
  if (type === 'tunnelConnector' || type === 'caveEntranceConnector') {
    const cave = type === 'caveEntranceConnector';
    for (let j = 0; j <= Math.ceil(L); j++) {
      const f = j / Math.ceil(L),
        s = start + f * L,
        h = y + rise * smooth(0, 1, f);
      for (const k of sides) {
        const x = k * 3.72;
        if (cave) {
          for (let q = 0; q < 3; q++)
            b.part(
              'pebble',
              q === 2 ? 0x776054 : 0x6b6560,
              x,
              h + 0.62 + 1.73 * q,
              -s,
              2.1,
              2.68,
              2.5,
              'strata',
              j * 0.43,
            );
          if (j % 3 === 1)
            b.part('stone', 0x36dace, k * 2.5, h + 0.45, -s, 0.37, 1.24, 0.41, 'lamp', 0, 0.21 * k);
        } else b.box(0x657686, x, h + 2.3, -s, 0.52, 4.8, 1.02, 'concrete');
        solid(walls, x, h, -s, cave ? 2 : 0.52, 4.8, 1.01);
      }
      b.box(0x584f4d, 0, h + 4.73, -s, 7.91, 0.56, 1.1, cave ? 'rock' : 'concrete');
      if (j % 4 === 0) {
        arch(s, h, 2.54, cave ? oak : ink);
        b.box(white, 0, h + 3.87, -s, 1.19, 0.091, 0.67, 'lamp');
      }
    }
  }
  if (type === 'gateConnector' || type === 'doorConnector') {
    const gate = type === 'gateConnector',
      s = gate ? mid : a.indoor ? start : end;
    const h = y + rise * (gate ? 0.5 : a.indoor ? 0 : 1),
      width = gate ? 2.74 : 1.53;
    const cx = gate ? (a.i % 2 ? -1 : 1) * Math.min(1.45, 0.069 * L) : 0;
    for (const k of sides) {
      const x = cx + k * (width + 2.44);
      b.box(gate ? 0xaa8064 : 0xdadcd1, x, h + 1.81, -s, 4.88, 3.62, 0.39, gate ? 'brick' : 'plaster');
      solid(walls, x, h, -s, 4.88, 3.62, 0.39);
      b.box(ink, x, h + 0.27, -s, 4.88, 0.54, 0.54, 'rock');
      b.box(gate ? oak : teal, cx + k * width, h + 1.78, -s, 0.18, 3.57, 0.55, 'wood');
      for (const dir of sides) {
        lamp(b, cx + k * (width + 0.51), h + 2.03, -s + dir * 0.34, 0xffcb72, 0.94);
        if (!gate) b.box(0x478da4, x, h + 1.79, -s + dir * 0.22, 2.77, 1.85, 0.05, 'glass');
      }
      if (gate) {
        b.box(0xb39376, x, h + 3.97, -s, 2.23, 3, 2.23, 'brick');
        b.part('cone', 0x355467, x, h + 6.73, -s, 3.52, 3.2, 3.52, 'slate');
      }
      moving(
        'Sliding entry',
        (m) => {
          m.box(gate ? oak : teal, 0, 1.57, 0, width, 3.16, 0.13, gate ? 'wood' : 'patina');
          for (const H of [0.58, 1.99])
            m.box(
              gate ? 0xb87946 : 0x6ca7bd,
              0,
              H,
              0,
              width - 0.22,
              H < 1 ? 0.7 : 1.79,
              0.17,
              gate ? 'wood' : 'glass',
            );
          m.box(gold, -k * (width * 0.5 - 0.18), 1.29, 0.12, 0.058, 0.67, 0.069, 'patina');
        },
        (g, t, p) => g.position.set(cx + k * (width * 0.5 + width * smooth(8, 4, abs(p.s - s))), h, -s),
      );
    }
    b.box(ink, cx, h + 3.42, -s, 2 * width + 0.5, 0.47, 0.51, 'wood');
    b.box(gold, cx, h + 3.21, -s + 0.28, 2 * width, 0.06, 0.092, 'lamp');
  }
  if (type === 'bridgeConnector') {
    for (const k of sides) {
      const x = k * 2.72;
      for (const s of [start + 2, end - 2]) {
        b.box(0x9a3e31, x, y + 3.19, -s, 0.43, 8.71, 0.47, 'wornSteel');
        b.part('pole', gold, x, y + 7.63, -s, 0.48, 0.21, 0.48, 'lamp');
      }
      cable(b, [x, y + 7.5, -start - 2], [x, y + 7.5, -end + 2], 4.6, 0.086, ink);
      for (let j = 0; j < L - 4; j += 2) {
        const v = j / (L - 4);
        b.beam(
          ink,
          [x, y + 7.5 - 18.4 * v * (1 - v), -start - 2 - j],
          [x, y - 0.14, -start - 2 - j],
          0.038,
        );
      }
    }
  }
  if (type === 'shorelineConnector' || type === 'underwaterConnector') {
    for (const k of sides)
      for (let i = 0; i < 13; i++) {
        const x = k * (4.8 + sin(i * 0.91) * 1.16),
          s = start + (L * i) / 12;
        if (type === 'underwaterConnector' && i > 4) continue;
        b.part('pebble', 0x906e56, x, y - 1.15, -s, 2.01, 2.6, 1.99, 'rock', i);
        if (i % 3 === 0) lamp(b, x, y + 0.15, -s, 0xffb535, 0.68);
      }
  }
  if (l.travel === 'hiddenTransition') {
    // A short, roofed passage occludes the distant skyline during the change.
    for (let j = -3; j <= 3; j++) arch(mid + j, y + rise * 0.5, 3.32, ink);
    b.box(ink, 0, y + rise * 0.5 + 3.8, -mid, 7, 0.58, 7, 'wornSteel');
    for (const k of sides) b.box(ink, k * 3.42, y + rise * 0.5 + 1.78, -mid, 0.27, 3.69, 7, 'wornSteel');
  }
  return (time, pos) => {
    for (const tick of ticks) tick(time, pos);
  };
}
