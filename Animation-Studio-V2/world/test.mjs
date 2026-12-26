import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { characterPigment, enrich } from '../src/palette.mjs';
import { cast } from '../src/profiles.mjs';
import { dye } from '../src/ink.mjs';
import {
  catalog,
  names,
  categories,
  houses,
  land,
  SIZE,
  checkpoints,
  TRACK_GAP,
  haulPose,
} from './land.mjs';
import { locations } from './locations.mjs';
import { moods, weathers, seaLevel } from './weather.mjs';
import { createWorld } from './engine.mjs';
import { worldFinish, reflectionSky, bloomSettings } from './finish.mjs';
import { batch, freeTile, library } from './kit.mjs';
import { createModularBuilding } from './architecture.mjs';
import { building } from './exteriors.mjs';
import { placement, createTile } from './tiles.mjs';
import { groundContacts } from './terrain.mjs';
import { lightCloud } from './sky.mjs';
import { floorLevel } from './interiors.mjs';
import { viewAt, houseStops, checkpointTours } from './routes.mjs';
import { timeline } from '../director/timeline.mjs';
import { createStage } from '../director/stage.mjs';

const at = (x, z) => new T.Vector3(x, 0, z);
const near = (n, expected) => assert.ok(Math.abs(n - expected) < 1e-5, n + ' vs ' + expected);

function checkScenery(root, preset) {
  let found = false;
  root.traverse(({ material }) => {
    if (!material?.isMeshStandardMaterial || !material.name || found) return;
    const shader = { ...T.ShaderLib.standard, uniforms: {} };
    material.onBeforeCompile(shader);
    found = !!shader.uniforms.sceneryTint;
  });
  assert.ok(found, preset + ' has no finished scenery');
}

test('Scenery responds to the time of day without recolouring lamps, shadows or particles', () => {
  function program(mood) {
    const lib = library(12, mood, { preset: 'palengke', weather: 'clear' });
    try {
      const sample = (kind) => {
        const material = lib.paint(kind, true);
        const shader = { ...(material.isMeshBasicMaterial ? T.ShaderLib.basic : T.ShaderLib.standard), uniforms: {} };
        material.onBeforeCompile(shader);
        return shader;
      };
      for (const kind of ['lamp', 'light', 'shade', 'smoke', 'ember', 'shaft'])
        assert.equal(sample(kind).uniforms.sceneryTint, undefined);
      for (const kind of ['plain', 'wood', 'brick', 'wornSteel', 'leaf', 'rock']) {
        const shader = sample(kind);
        assert.ok(shader.uniforms.sceneryTint, kind);
        assert.match(shader.fragmentShader, /edgeInk/);
        assert.match(shader.fragmentShader, /directionalLights\[0\]/);
        assert.doesNotMatch(shader.fragmentShader, /gl_FragColor.a = 2.0/);
      }
      return sample('wood').uniforms.sceneryTint.value;
    } finally {
      lib.dispose();
    }
  }
  const sunset = program('sunset'), moon = program('night');
  assert.ok(sunset.r > sunset.b && moon.r < moon.b);
});

test('Every terrain preset and the featured journey generate finite, unobstructed preview cameras', () => {
  assert.ok(names.length >= 56);
  assert.equal(new Set(names).size, names.length);
  assert.ok(Object.keys(categories).length >= 13);
  for (const preset of catalog) {
    const world = createWorld({ preset, radius: 1 });
    const camera = new T.PerspectiveCamera();
    for (let k = 0; k <= 60; k++) {
      const p = viewAt(world.model, k / 60, k % 2 ? 9 / 16 : 16 / 9, camera).position;
      world.update(p, k / 5);
      assert.equal(world.tiles.size, 9);
      assert.ok(camera.matrixWorld.elements.every(Number.isFinite), preset);
      assert.ok(camera.projectionMatrix.elements.every(Number.isFinite), preset);
      assert.ok(p.y > world.ground(p.x, p.z), preset + ' ground ' + k);
      assert.ok(!world.blocked(p.x, p.y - 0.12, p.z, 0.12, 0.24), preset + ' contact ' + k);
    }
    checkScenery(world.root, preset);
    world.root.traverse((o) => {
      if (!o.isMesh) return;
      assert.ok(o.geometry.attributes.position.array.every(Number.isFinite), preset);
      if (o.isInstancedMesh) assert.ok(o.instanceMatrix.array.every(Number.isFinite), preset);
    });
    world.dispose();
  }
});

test('Route continues over the door, bridge and pass to open water across streamed tile boundaries', () => {
  for (const seed of [0, 42, 2147483647]) {
    const world = createWorld({ seed, shadows: true });
    const camera = new T.PerspectiveCamera();
    let previous;
    for (let i = 0; i <= 1200; i++) {
      const p = viewAt(world.model, i / 1200, 9 / 16, camera).position;
      world.update(p, i / 40);
      assert.equal(world.tiles.size, 25);
      assert.ok(!world.blocked(p.x, p.y - 0.2, p.z, 0.2, 0.4));
      assert.ok(p.y > world.ground(p.x, p.z) + 1);
      if (previous) {
        assert.ok(previous.z >= p.z);
        assert.ok(previous.distanceTo(p) < 0.35);
      }
      previous = p.clone();
    }
    assert.equal(previous.z, -161);
    world.dispose();
  }
});

test('Streaming evicts, releases and deterministically rebuilds tiles at different LODs', () => {
  const world = createWorld({ preset: 'forest', seed: 123 });
  world.update(at(0, 0));
  const center = () => world.tiles.get('0,0');
  const original = center(),
    solids = structuredClone(original.userData.solids);
  const positions = original.getObjectByName('Ground').geometry.attributes.position.array.slice();
  let released = false;
  original.getObjectByName('Ground').geometry.addEventListener('dispose', () => (released = true));
  for (let n = 0; n < 30; n++) world.prepare(at(SIZE, 0));
  assert.equal(center(), original);
  assert.equal(world.tiles.size, 25);
  world.update(at(SIZE, 0));
  assert.equal(original.parent, null);
  assert.ok(released);
  assert.equal(center().userData.detail, 1);
  assert.deepEqual(center().userData.solids, solids);
  world.update(at(2 * SIZE, 0));
  assert.equal(center().userData.detail, 2);
  assert.deepEqual(center().userData.solids, solids);
  world.prepare(at(3 * SIZE, 0));
  world.update(at(-1050, 2222));
  assert.equal(center(), undefined);
  world.update(at(0, 0));
  assert.deepEqual(center().userData.solids, solids);
  assert.deepEqual(center().getObjectByName('Ground').geometry.attributes.position.array, positions);
  assert.notEqual(land('forest', 124).height(15, 5), world.model.height(15, 5));
  world.dispose();
  world.dispose();
  assert.equal(world.tiles.size, 0);
  assert.equal(world.root.children.length, 0);
  assert.throws(() => world.update(at(0, 0)));
});

test('Coarse and fine terrain share positions, normals, UVs and colour along seams', () => {
  const world = createWorld({ preset: 'sandDunes' });
  world.update(at(0, 0));
  function seam(i, j, axis, edge) {
    const { attributes: a } = world.tiles.get(i + ',' + j).getObjectByName('Ground').geometry;
    const points = [];
    for (let k = 0; k < a.position.count; k++) {
      if (a.position.getComponent(k, axis) !== edge) continue;
      points.push(
        ['position', 'normal', 'uv', 'color', 'relief'].flatMap((id) => [
          ...a[id].array.slice(k * a[id].itemSize, (k + 1) * a[id].itemSize),
        ]),
      );
    }
    assert.equal(points.length, SIZE + 1);
    return points.sort((a, b) => a[2 - axis] - b[2 - axis]);
  }
  assert.deepEqual(seam(0, 0, 0, 16), seam(1, 0, 0, 16));
  assert.deepEqual(seam(-1, 0, 0, -48), seam(-2, 0, 0, -48));
  assert.deepEqual(seam(0, 1, 2, 48), seam(0, 2, 2, 48));
  world.dispose();
});

test('Walk respects walls, doorway, both stair directions and bridge rails', () => {
  const world = createWorld();
  world.update(at(0, 0));
  const start = new T.Vector3(0, 1.235, 9);
  near(world.walk(start, 0, -14).z, -5);
  assert.ok(world.walk(new T.Vector3(-2, 1.235, 9), 0, -14).z > 6);
  const top = world.walk(new T.Vector3(4, 1.235, 9), 0, -8);
  near(top.y, 5.035);
  near(top.z, 1);
  near(world.walk(top, 0, 8).y, 1.235);
  world.root.updateMatrixWorld(true);
  const ray = new T.Raycaster(new T.Vector3(0.54, 2.9, 5), new T.Vector3(0, -1, 0));
  near(ray.intersectObject(world.root)[0].point.y, world.ground(0.54, 5));
  const x = world.model.center(-38),
    y = world.ground(x, -38);
  assert.ok(y > 1 && world.model.height(x, -38) < 0);
  world.update(at(x, -38));
  assert.ok(world.walk(new T.Vector3(x, y, -38), 4, 0).x < x + 1.9);
  world.dispose();
});

test('Placement excludes occupied sites, steep terrain, water and road footprints', () => {
  const world = createWorld({ preset: 'downtown' });
  world.update(at(0, 0));
  const houses = world.tiles.get('0,0').userData.solids.filter((b) => b.kind === 'building');
  assert.ok(houses.length >= 6);
  for (const h of houses) {
    assert.equal(world.site(h.x, h.z), null);
    assert.ok(world.blocked(h.x, h.base, h.z));
  }
  assert.equal(world.site(0, 5), null);
  world.dispose();
  for (const preset of ['openSea', 'canyon']) {
    const w = createWorld({ preset });
    w.update(at(0, 0));
    assert.equal(w.site(preset === 'canyon' ? 7 : 0, 0, 2), null);
    w.dispose();
  }
});

const builtPresets = [
  'city',
  'downtown',
  'futuristicCity',
  'ruinedCity',
  'residentialArea',
  'slums',
  'village',
  'philippineProvince',
  'oldVillage',
  'coastalVillage',
  'floodedTown',
  'medievalTown',
  'enchantedKingdom',
  'ancientCivilization',
];
test('Modular neighbours have distinct archetypes, roof styles and walls in every direction', () => {
  for (const biome of builtPresets)
    for (const seed of [0, 42, 2147483647]) {
      const lots = new Map(),
        types = new Set(),
        colors = new Set(),
        heights = new Set();
      for (let row = -8; row <= 8; row++)
        for (let column = -6; column <= 6; column++) {
          const lot = createModularBuilding(biome, { row, column }, seed);
          assert.deepEqual(lot, createModularBuilding(biome, { row, column }, seed));
          if (!column) assert.deepEqual(lot, createModularBuilding(biome, row, seed));
          for (const [dx, dz] of [
            [-1, 0],
            [-1, -1],
            [0, -1],
            [1, -1],
          ]) {
            const neighbor = lots.get([column + dx, row + dz].join());
            if (neighbor)
              for (const key of ['archetype', 'roof', 'wall'])
                assert.notEqual(lot[key], neighbor[key], biome + ' ' + key);
          }
          types.add(lot.archetype);
          colors.add(lot.wall);
          heights.add(lot.levels);
          lots.set([column, row].join(), lot);
        }
      assert.equal(types.size, 5);
      assert.equal(colors.size, 6);
      assert.ok(heights.size > 1);
    }
  for (const args of [
    ['city', Infinity],
    ['city', {}],
    ['city', 1, -1],
    ['forest', 0],
    ['unknown', 1],
  ])
    assert.throws(() => createModularBuilding(...args), RangeError);
});

test('Street plans survive tile eviction, changes in detail and reversed tile order', () => {
  const w = land('downtown', 17),
    lib = library(17, 'morning', w);
  const plans = (j, detail) => {
    const tile = createTile(w, lib, 0, j, detail);
    const result = tile.userData.buildings;
    freeTile(tile);
    return result;
  };
  const left = plans(-1, 0),
    right = plans(0, 1);
  assert.deepEqual(plans(0, 0), right);
  assert.deepEqual(plans(-1, 2), left);
  assert.equal(left.length, 12);
  for (const a of left.filter((v) => v.z === -24)) {
    const next = right.find((v) => v.x === a.x && v.z === -8);
    for (const key of ['archetype', 'roof', 'wall']) assert.notEqual(a.design[key], next.design[key]);
  }
  lib.dispose();
});

test('Building parts stay inside their lot, off roads and supported by the terrain or another part', () => {
  const lib = library(42),
    matrix = new T.Matrix4();
  assert.equal(lib.paint('glass', true).roughness, 0.2);
  for (const preset of builtPresets) {
    const w = land(preset, 42),
      rows = w.grid ? [-8, 0, 8] : [-11.85, -3.95, 3.95, 11.85];
    for (const [column, x] of [-12.77, -6.34, 6.34, 12.77].entries())
      for (const [row, z] of rows.entries()) {
        const site = placement(w, x, z, 3.21, [], 1.1);
        if (!site) continue;
        const p = createModularBuilding(preset, { column, row }, 42),
          b = batch(lib, 0),
          tile = new T.Group();
        building(b, p, site, Math.sign(x), w.height);
        b.finish(tile);
        const supported = [],
          loose = new Set();
        for (const mesh of tile.children) {
          if (mesh.name === 'shadow') continue;
          const g = mesh.geometry;
          if (!g.boundingBox) g.computeBoundingBox();
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, matrix);
            const box = g.boundingBox.clone().applyMatrix4(matrix);
            for (const X of [box.min.x, box.max.x])
              for (const Z of [box.min.z, box.max.z]) {
                assert.ok(Math.abs(X - x) <= site.hx && Math.abs(Z - z) <= site.hz, p.archetype);
                assert.ok(w.lane(X, Z) > w.halfWidth, preset);
              }
            // Bounds are conservative for tilted parts. Allow a small seam tolerance.
            box.expandByScalar(0.007);
            if (box.min.y <= site.base + 0.02) supported.push(box);
            else loose.add(box);
          }
        }
        for (const anchor of supported) {
          for (const box of loose)
            if (anchor.intersectsBox(box)) {
              loose.delete(box);
              supported.push(box);
            }
          if (!loose.size) break;
        }
        assert.equal(loose.size, 0, preset + ' ' + p.archetype);
        freeTile(tile);
      }
  }
  lib.dispose();
});

test('World and sequence settings reject invalid data before rendering', () => {
  for (const seed of [-1, 1.5, '3', Infinity, 2147483648]) {
    assert.throws(() => createWorld({ seed }));
    assert.throws(() => timeline([{ seed }]));
  }
  for (const opts of [
    { preset: '__proto__' },
    { radius: 0 },
    { radius: 1.1 },
    { radius: 5 },
    { mood: 'x' },
    { shadows: 2 },
  ]) {
    assert.throws(() => createWorld(opts));
  }
  assert.throws(() => timeline([{ camera: 'worldRoute' }]));
  assert.throws(() => timeline([{ world: 'constructor' }]));
  const w = createWorld();
  assert.throws(() => w.update(at(Infinity, 0)));
  assert.throws(() => w.update(at(0, 0), NaN));
  assert.throws(() => w.site(0, 0));
  assert.throws(() => w.walk(at(0, 0), 50, 0));
  w.dispose();
});

test('Director reuses two sets during transitions and restores station, props and cast', () => {
  const stage = createStage(),
    seq = timeline([
      { world: 'journey', camera: 'worldRoute', reverse: true, ramp: 'burst' },
      { world: 'openSea', action: 'swimForward' },
      { world: 'forest', actor: 'aya', partner: 'nico' },
      { action: 'read' },
    ]);
  const sample = (t) => stage.stage(seq.at(t).incoming, 9 / 16);
  const first = sample(0),
    scene = first.scene;
  assert.equal(first.actor, null);
  near(first.camera.position.z, -161);
  const reference = sample(1).camera.matrixWorld.clone();
  const overlap = seq.at(2.8);
  assert.ok(overlap.outgoing);
  const original = scene.getObjectByName('Connected World');
  for (let k = 0; k < 3; k++) {
    stage.stage(overlap.incoming, 1);
    assert.equal(scene.getObjectByName('Adventure scenery').visible, false);
    stage.stage(overlap.outgoing, 1);
    assert.equal(scene.getObjectByName('Connected World'), original);
  }
  const forest = sample(6);
  assert.ok(forest.partner && forest.actor);
  assert.ok(scene.fog);
  assert.ok(sample(9).actor.propTarget);
  assert.equal(scene.fog, null);
  assert.equal(scene.getObjectByName('Connected World'), undefined);
  assert.ok(sample(1).camera.matrixWorld.equals(reference));
  stage.dispose();
  assert.equal(scene.children.length, 0);
});

test('Furnished houses connect the garden to the bedroom and keep walls and furniture solid', () => {
  for (const preset of houses) {
    const world = createWorld({ preset, shadows: true });
    world.update(at(0, 0));
    const Y = floorLevel(preset);
    const start = new T.Vector3(0, world.ground(0, -11), -11);
    const end = world.walk(start, 0, 20);
    near(end.z, 9);
    near(end.y, Y);
    near(world.walk(end, 0, -20).distanceTo(start), 0);
    assert.ok(world.blocked(3, Y, 4.92), preset + ' sofa');
    assert.ok(world.blocked(-3, Y, 2.62), preset + ' table');
    assert.ok(world.blocked(2, Y, 8.6), preset + ' bed');
    assert.ok(world.blocked(5, Y, 2.8), preset + ' window');
    assert.ok(world.blocked(3.5, 1.21, -6.1), preset + ' garden fence');
    assert.ok(!world.blocked(0, Y, 0));
    world.root.updateMatrixWorld(true);
    for (const z of [1, 6.5, 8.2, -0.8, -1.7, -2.04, -2.39]) {
      const ray = new T.Raycaster(new T.Vector3(0.26, Y + 1.55, z), new T.Vector3(0, -1, 0));
      const top = ray
        .intersectObject(world.root)
        .find((h) => h.object.isMesh && !h.object.material.transparent);
      near(top.point.y, world.ground(0.26, z));
    }
    const reference = structuredClone(world.tiles.get('0,0').userData.solids);
    world.update(at(SIZE * 2, 0));
    assert.deepEqual(world.tiles.get('0,0').userData.solids, reference);
    world.dispose();
  }
});

test('Each named room is a clear Walk origin, including the raised Kubo entrance and portrait route', () => {
  for (const preset of houses) {
    const w = createWorld({ preset, radius: 1, mood: 'night' });
    const cam = new T.PerspectiveCamera();
    w.update(at(0, 0));
    const times = [...houseStops.map((k) => k[1]), ...Array.from({ length: 331 }, (_, i) => i / 330)];
    for (const u of times) {
      const { x, y, z } = viewAt(w.model, u, 9 / 16, cam).position;
      assert.ok(!w.blocked(x, w.ground(x, z), z), preset + ' walk ' + u);
      assert.ok(y > w.ground(x, z) + 1.3);
      assert.ok(!w.blocked(x, y - 0.1, z, 0.12, 0.2));
    }
    w.dispose();
  }
});

test('Material relief, projections and wind share deterministic inputs with the shadow pass', () => {
  function shader(m) {
    const src = m.isMeshDepthMaterial ? T.ShaderLib.depth : T.ShaderLib.standard;
    const result = { uniforms: {}, vertexShader: src.vertexShader, fragmentShader: src.fragmentShader };
    m.onBeforeCompile(result);
    return result;
  }
  const w = createWorld({ preset: 'bahayKubo', shadows: true });
  w.update(at(0, 0), 4.75);
  const tile = w.tiles.get('0,0'),
    meshes = tile.children.filter((o) => o.isMesh);
  const names = new Set(meshes.map((m) => m.material.name));
  for (const id of ['wood', 'sawali', 'thatch', 'linen', 'grass', 'bark']) {
    assert.ok(names.has(id), id);
    const m = meshes.find((o) => o.material.name === id).material;
    assert.ok(m.isMeshStandardMaterial && m.bumpMap && m.bumpScale > 0);
    assert.equal(m.map.image.width, 256);
    assert.equal(m.map.wrapS, T.RepeatWrapping);
  }
  const wall = meshes.find((o) => o.material.name === 'sawali' && o.geometry.type === 'BoxGeometry');
  const wallProgram = shader(wall.material);
  assert.ok(wallProgram.uniforms.repeatSize.value > 0);
  assert.match(wallProgram.vertexShader, /vBumpMapUv = vMapUv/);
  assert.equal(wallProgram.vertexShader.match(/attribute vec3 boxFace;/g)?.length, 1);
  assert.match(wallProgram.fragmentShader, /fwidth\(seamUv\)/);
  const grass = meshes.find((o) => o.customDepthMaterial);
  const color = shader(grass.material),
    depth = shader(grass.customDepthMaterial);
  assert.equal(color.uniforms.windTime, depth.uniforms.windTime);
  near(color.uniforms.windTime.value, 4.75);
  w.update(at(0, 0), 1.2);
  near(depth.uniforms.windTime.value, 1.2);
  let freed = 0;
  for (const o of [wall.material.map, grass.customDepthMaterial])
    o.addEventListener('dispose', () => freed++);
  w.dispose();
  assert.equal(freed, 2);
  const journey = createWorld();
  journey.update(at(0, 0));
  const ground = shader(journey.root.getObjectByName('Ground').material);
  assert.equal(ground.uniforms.cliffMap.value.name, 'rock');
  assert.equal(ground.uniforms.beachMap.value.name, 'sand');
  assert.match(ground.fragmentShader, /perturbNormalArb/);
  journey.dispose();
});

test('Waterfall and ocean maps are seekable even when first loaded at a nonzero time', () => {
  const world = createWorld({ preset: 'waterfalls', mood: 'sunset' });
  world.update(at(0, 0), 2.3);
  const falls = world.root.getObjectByName('Cascade').material;
  const ocean = world.root.getObjectByName('Water').material;
  const wave = { ...T.ShaderLib.standard, uniforms: {} };
  ocean.onBeforeCompile(wave);
  assert.match(wave.fragmentShader, /float froth/);
  const mist = world.tiles.get('0,0').children.find((o) => o.material?.name === 'spray');
  assert.ok(mist?.isInstancedMesh && mist.count > 50 && !mist.castShadow);
  const particles = { ...T.ShaderLib.basic, uniforms: {} };
  mist.material.onBeforeCompile(particles);
  assert.equal(particles.uniforms.fxTime, wave.uniforms.elapsed);
  const flow = falls.map.offset.clone(),
    tide = ocean.map.offset.clone();
  assert.ok(flow.length() > 0 && tide.length() > 0 && !flow.equals(tide));
  world.update(at(0, 0), 1.1);
  near(particles.uniforms.fxTime.value, 1.1);
  assert.ok(!falls.map.offset.equals(flow) && !ocean.map.offset.equals(tide));
  world.update(at(0, 0), 2.3);
  assert.ok(falls.map.offset.equals(flow) && ocean.map.offset.equals(tide));
  world.dispose();
});

test('Decorative effects share one seekable clock, release resources and stay out of distant tiles', () => {
  const lib = library(42, 'morning', land('underwater', 42));
  const keys = new Set();
  let released = 0;
  for (const kind of ['pollen', 'spray', 'school', 'ember', 'shaft']) {
    const material = lib.paint(kind);
    const src = material.isMeshBasicMaterial ? T.ShaderLib.basic : T.ShaderLib.standard;
    const shader = { ...src, uniforms: {} };
    material.onBeforeCompile(shader);
    if (kind === 'shaft') {
      assert.match(shader.fragmentShader, /beamUv/);
      assert.equal(material.depthWrite, false);
    } else {
      assert.equal(shader.uniforms.fxTime, lib.elapsed);
      assert.match(shader.vertexShader, /mvPosition.xyz/);
      assert.doesNotMatch(shader.vertexShader, /undefined/);
    }
    keys.add(material.customProgramCacheKey());
    material.addEventListener('dispose', () => released++);
  }
  assert.equal(keys.size, 5);
  lib.dispose();
  assert.equal(released, 5);
  const world = createWorld({ preset: 'underwater', radius: 2 });
  world.update(at(0, 0), 2);
  const shoal = (tile) => tile.children.filter((o) => o.material?.name === 'school');
  const fish = shoal(world.tiles.get('0,0'));
  assert.equal(fish.length, 2);
  assert.ok(fish.every((o) => o.count === 18 && o.isInstancedMesh && !o.castShadow));
  assert.equal(shoal(world.tiles.get('0,2')).length, 0);
  const matrices = fish[0].instanceMatrix.array.slice();
  world.update(at(0, -128), 8);
  world.update(at(0, 0), 2);
  assert.deepEqual(shoal(world.tiles.get('0,0'))[0].instanceMatrix.array, matrices);
  world.dispose();
});

test('Window openings admit exterior views and keep the original wall footprint', () => {
  const w = createWorld({ preset: 'connectedRooms', radius: 1 });
  w.update(at(0, 0));
  const tile = w.tiles.get('0,0');
  tile.updateMatrixWorld(true);
  for (const side of [-1, 1]) {
    for (const level of [1.2, 5]) {
      // Look between the mullions and above the crossbar, starting inside the sill.
      const eye = new T.Vector3(side * 6.4, level + 2.55, 3);
      const ray = new T.Raycaster(eye, new T.Vector3(side, 0, 0), 0, 1);
      assert.equal(
        ray.intersectObject(tile, true).filter((hit) => hit.object.material.name !== 'shaft').length,
        0,
      );
      assert.ok(w.blocked(side * 7, level + 2.45, 3, 0.08, 0.16));
    }
  }
  w.dispose();
});

test('Checkpoint routes share two continuous roads and stay clear of the gates and traffic', () => {
  for (const preset of checkpoints) {
    const w = createWorld({ preset, shadows: true });
    const { highway, routeSeconds } = w.model;
    const camera = new T.PerspectiveCamera();
    w.update(at(0, 0));
    assert.equal(w.blocked(0, w.ground(0, 0), 0), false);
    assert.ok(w.blocked(highway, 1.25, -6.12));
    assert.ok(w.blocked(highway + TRACK_GAP, 1.25, -6.28));
    assert.ok(w.blocked(highway + 5.72, 1.25, -7.46));
    assert.equal(w.blocked(highway + 1.84, 1.25, 1.37), preset !== 'gravelRun');
    const center = w.tiles.get('0,0');
    for (const kind of ['asphalt', 'haulRoad']) {
      const a = center.getObjectByName(kind).geometry.attributes;
      const b = w.tiles.get('0,1').getObjectByName(kind).geometry.attributes;
      const edge = (attrs, z) => {
        const points = [];
        for (let i = 0; i < attrs.position.count; i++) {
          if (attrs.position.getZ(i) !== z) continue;
          const x = attrs.position.getX(i);
          near(attrs.position.getY(i), w.model.street(x, z));
          points.push([x, attrs.uv.getX(i), attrs.uv.getY(i), attrs.color.getX(i)]);
        }
        return points;
      };
      assert.ok(edge(a, 16).length > 2);
      assert.deepEqual(edge(a, 16), edge(b, 16));
    }
    assert.equal(checkpointTours[preset].stops.at(-1)[1], 1);
    let previous = null;
    for (let frame = 0; frame <= routeSeconds * 30; frame++) {
      const t = frame / (routeSeconds * 30);
      const p = viewAt(w.model, t, 9 / 16, camera).position;
      w.update(p, t * routeSeconds);
      assert.ok(!w.blocked(p.x, p.y - 0.2, p.z, 0.2, 0.4), preset + ' at ' + frame);
      if (previous)
        assert.ok(previous.angleTo(camera.quaternion) < 0.04, preset + ' camera turn ' + frame);
      previous = camera.quaternion.clone();
    }
    w.dispose();
  }
});

test('Hauler motion, tyre rotation, dust and contacts are reproducible at arbitrary timeline positions', () => {
  const w = createWorld({ preset: 'gravelRun', seed: 17, radius: 1 });
  const truck = w.root.getObjectByName('Gravel hauler');
  const dust = truck.getObjectByName('Road dust');
  const axle = truck.getObjectByName('Axle');
  const sample = (u) => {
    const p = viewAt(w.model, u, 16 / 9).position;
    w.update(p, 8 * u, u);
    const { z, distance } = haulPose(u);
    near(truck.position.z, z);
    near(axle.rotation.x, -distance / 0.62);
    assert.ok(w.blocked(0, w.ground(0, z), z));
    assert.equal(dust.visible, u < 1);
    return [truck.position.toArray(), axle.rotation.x, Array.from(dust.instanceMatrix.array)];
  };
  near(haulPose(0).z, 65);
  const first = sample(0.37);
  sample(1);
  near(truck.position.z, 5.5);
  assert.deepEqual(sample(0.37), first);
  const panel = truck
    .getObjectByName('Sprung chassis')
    .children.find((mesh) => mesh.material.name === 'windscreen');
  const shader = { ...T.ShaderLib.standard, uniforms: {} };
  panel.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /skyRay/);
  assert.match(T.ShaderChunk.common, /vec3 transformDirectionByInverseViewMatrix/);
  assert.throws(() => w.update(at(0, 0), 0, NaN), RangeError);
  let freed = 0;
  for (const resource of [dust, dust.geometry, dust.material, dust.material.map])
    resource.addEventListener('dispose', () => freed++);
  w.dispose();
  assert.equal(freed, 4);
});

test('Saturation preserves paper whites and respects each cast palette in linear light', () => {
  const saturation = (c) => {
    const channels = c.clone().convertLinearToSRGB().toArray();
    return 1 - Math.min(...channels) / Math.max(...channels);
  };
  for (const hex of [0, 0xffffff, 0xf8f3eb, 0x777777, 0x0000ff]) {
    assert.equal(enrich(new T.Color(hex), 0.56).getHex(), hex);
  }
  const swatches = new Set();
  for (const member of cast) {
    for (const key of ['coat', 'trim', 'accent', 'hair']) {
      const hex = member[key];
      const { tint, diffuse } = characterPigment(hex),
        material = dye(hex);
      swatches.add(material);
      assert.ok(
        tint.toArray().every((v) => Number.isFinite(v) && v >= 0 && v <= 1.0001),
        member.id,
      );
      assert.ok(diffuse > 0.1 && diffuse < 0.41);
      assert.equal(tint.getHex(), material.emissive.clone().add(material.color).getHex());
      if (hex) assert.ok(saturation(tint) >= saturation(new T.Color(hex)) - 0.0001, member.id);
    }
  }
  for (const mat of swatches) mat.dispose();
  assert.ok(saturation(characterPigment(0xa4341b).tint) > saturation(new T.Color(0xa4341b)));
});

test('Surface detail matches each world and underground light pools remain stable on seeks', () => {
  for (const [preset, kind] of [
    ['glacier', 'ice'],
    ['snowyForest', 'powder'],
    ['city', 'concrete'],
    ['coralReef', 'seabed'],
    ['volcanicLandscape', 'basalt'],
  ]) {
    const world = createWorld({ preset, radius: 1 });
    world.update(at(0, 0));
    const material = world.root.getObjectByName('Ground').material;
    assert.equal(material.map.name, kind);
    if (kind === 'seabed') {
      assert.equal(world.lighting.map.name, 'Submerged');
      const program = { ...T.ShaderLib.standard, uniforms: {} };
      material.onBeforeCompile(program);
      assert.match(program.fragmentShader, /float caustic/);
      const neighbor = { ...T.ShaderLib.standard, uniforms: {} };
      world.tiles.get('0,0').getObjectByName('Ground').material.onBeforeCompile(neighbor);
      assert.equal(neighbor.uniforms.reefTime, program.uniforms.reefTime);
      for (const time of [3.5, 0.2, 3.5]) {
        world.update(at(0, 0), time);
        near(program.uniforms.reefTime.value, time);
      }
    }
    world.dispose();
  }
  const mine = createWorld({ preset: 'mine', radius: 1 });
  const sample = (z) => {
    mine.update(at(0, z));
    return mine.root.children
      .filter((o) => o.isPointLight)
      .map((o) => [...o.position.toArray(), o.intensity]);
  };
  const start = sample(-6);
  assert.equal(start.length, 4);
  assert.ok(start.some(([, , , i]) => i > 0));
  sample(-46);
  assert.deepEqual(sample(-6), start);
  mine.dispose();
});

test('Golden and sunset keep amber light, violet fill and a clear foreground without exposing tile edges', () => {
  for (const mood of ['goldenHour', 'sunset']) {
    const world = createWorld({ preset: 'city', radius: 1, mood });
    try {
      const zenith = new T.Color(world.lighting.zenith);
      const key = world.root.children.find((o) => o.isDirectionalLight);
      const fill = world.root.children.find((o) => o.isHemisphereLight);
      assert.ok(zenith.b > zenith.r && zenith.r > zenith.g);
      assert.ok(key.color.r > 2 * key.color.g && key.color.g > key.color.b);
      assert.ok(fill.color.b > fill.color.r && fill.color.r > fill.color.g);
      assert.ok(world.fog.near >= 0.74 * SIZE && world.fog.far <= SIZE);
    } finally { world.dispose(); }
  }
});

test('Only active light sources feed bloom, not painted surfaces or sky', () => {
  for (const mood of ['morning', 'night']) {
    const lib = library(42, mood, { location: 'palengke' });
    try {
      for (const kind of ['lamp', 'light', 'glass', 'concrete', 'matte', 'plain']) {
        const m = lib.paint(kind);
        const shader = { ...(m.isMeshBasicMaterial ? T.ShaderLib.basic : T.ShaderLib.standard), uniforms: {} };
        m.onBeforeCompile(shader);
        assert.equal(shader.fragmentShader.includes('gl_FragColor.a = 2.0'),
          ['lamp', 'light'].includes(kind) || (kind === 'glass' && mood === 'night'), kind);
      }
    } finally { lib.dispose(); }
  }
});

test('World finish resolves linear HDR once and reuses the filtered sky between frames', () => {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera();
  const world = createWorld({ preset: 'city', shadows: true });
  const old = new T.Texture();
  scene.environment = old;
  scene.environmentIntensity = 0.71;
  const destination = new T.WebGLRenderTarget(300, 540);
  let target = destination,
    sky,
    filtered = 0,
    draws = 0,
    resolved = 0,
    bloom = 0,
    released = 0;
  const renderer = {
    autoClear: true,
    shadowMap: {},
    xr: { enabled: false },
    extensions: { has: (name) => name === 'EXT_color_buffer_float' },
    getRenderTarget: () => target,
    setRenderTarget: (t) => {
      target = t;
    },
    getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0,
    getDrawingBufferSize: (v) => v.set(144, 256),
    getClearAlpha: () => 1,
    getClearColor: (col) => col.set(0),
    setClearColor() {},
    clear() {},
    render(o) {
      if (o === scene) {
        draws++;
        assert.notEqual(target, destination);
        assert.equal(target.texture.type, T.HalfFloatType);
        assert.equal(target.width, destination.width);
        assert.equal(scene.environment.mapping, T.CubeUVReflectionMapping);
        if (!sky) {
          sky = scene.environment;
          sky.renderTarget.addEventListener('dispose', () => released++);
        }
        assert.equal(scene.environment, sky);
        near(scene.environmentIntensity, world.lighting.intensity);
        return;
      }
      const { name, uniforms, fragmentShader } = o.material;
      if (name === 'EquirectangularToCubeUV') filtered++;
      if (uniforms.luminosityThreshold) {
        bloom++;
        assert.match(fragmentShader, /texel\.a/);
        near(uniforms.luminosityThreshold.value, bloomSettings.threshold);
      }
      if (uniforms.bloomStrength) {
        near(uniforms.bloomStrength.value, bloomSettings.strength * (world.lighting.grade?.bloom ?? 1));
        near(uniforms.bloomRadius.value, bloomSettings.radius);
      }
      if (target === destination) {
        resolved++;
        near(uniforms.toneMappingExposure.value, world.lighting.exposure);
        assert.match(fragmentShader, /ACESFilmicToneMapping/);
        near(uniforms.vibrance.value, world.lighting.vibrance);
        const grade = world.lighting.grade;
        assert.equal(uniforms.applyGrade.value, !!grade);
        if (grade) {
          assert.deepEqual(uniforms.grade.value.toArray(), [grade.gain, grade.contrast, grade.chroma, grade.split]);
          near(uniforms.aerial.value, grade.air);
        }
        assert.match(fragmentShader, /restoreMidtones\(mapped\)/);
        assert.equal(o.material.toneMapped, false);
      }
    },
  };
  const finish = worldFinish(renderer);
  assert.equal(renderer.toneMapping, T.ACESFilmicToneMapping);
  assert.equal(renderer.outputColorSpace, T.SRGBColorSpace);
  assert.equal(renderer.shadowMap.type, T.PCFShadowMap);
  assert.ok(bloomSettings.strength >= 0.25 && bloomSettings.strength <= 0.38);
  assert.ok(bloomSettings.threshold >= 0.85 && bloomSettings.threshold <= 0.92);
  near(bloomSettings.radius, 0.4);
  const originalGrade = world.lighting.grade;
  for (const width of [300, 960]) {
    world.lighting.grade = width === 300 ? { ...originalGrade, bloom: .4 } : undefined;
    destination.setSize(width, 540);
    finish.render(scene, camera, world.lighting);
    assert.equal(scene.environment, old);
    near(scene.environmentIntensity, 0.71);
    assert.equal(target, destination);
    assert.ok(renderer.autoClear);
  }
  world.lighting.grade = originalGrade;
  assert.deepEqual([filtered, draws, bloom, resolved], [1, 2, 2, 2]);
  assert.throws(
    () =>
      finish.render(scene, camera, world.lighting, () => {
        renderer.autoClear = false;
        throw Error('draw failed');
      }),
    /draw failed/,
  );
  assert.equal(target, destination);
  assert.equal(scene.environment, old);
  assert.ok(renderer.autoClear);
  finish.clearMaps();
  assert.equal(released, 1);
  finish.dispose();
  renderer.extensions.has = () => false;
  renderer.render = () => {};
  const fallback = worldFinish(renderer);
  assert.equal(fallback.type, T.UnsignedByteType);
  fallback.render(scene, camera, world.lighting, () => assert.equal(scene.environment, null));
  assert.equal(scene.environment, old);
  fallback.dispose();
  const cinema = worldFinish(renderer, { cinematic: true });
  camera.focus = 3.5;
  camera.userData.aperture = 1.3;
  let passes = 0;
  renderer.render = (quad) => {
    const { uniforms, fragmentShader } = quad.material;
    assert.ok(uniforms.depthSource.value.isDepthTexture);
    assert.deepEqual(uniforms.lens.value.toArray(), [camera.near, camera.far, 3.5, 1.3]);
    assert.match(fragmentShader, /occlusion/);
    assert.match(fragmentShader, /resolveLens/);
    passes++;
  };
  cinema.render(scene, camera, world.lighting, () => assert.ok(target.depthTexture.isDepthTexture));
  assert.equal(passes, 1);
  cinema.dispose();
  destination.dispose();
  old.dispose();
  world.dispose();
});

test('World lighting keeps fog at the horizon, protects natural colors and separates gloss', () => {
  for (const mood of ['morning', 'sunset', 'night']) {
    const w = createWorld({ preset: 'city', mood, radius: 2, shadows: true });
    const { horizon, exposure } = w.lighting;
    assert.equal(w.fog.color.getHex(), horizon);
    assert.ok(w.fog.near > SIZE && w.fog.far === SIZE * 2);
    assert.ok(
      mood === 'morning' ? exposure >= 1.15 && exposure <= 1.25 : exposure >= 1.05 && exposure <= 1.15,
    );
    const sun = w.root.children.find((o) => o.isDirectionalLight);
    assert.ok(sun.castShadow && sun.shadow.radius > 1);
    const texture = reflectionSky(w.lighting);
    assert.equal(texture.mapping, T.EquirectangularReflectionMapping);
    assert.ok(texture.image.data.every((v) => Number.isFinite(T.DataUtils.fromHalfFloat(v))));
    if (mood === 'morning') assert.ok(texture.image.data.some((v) => T.DataUtils.fromHalfFloat(v) > 1));
    texture.dispose();
    w.dispose();
  }
  const lib = library(42, 'night', land('forest', 42));
  for (const name of ['grass', 'leaf', 'foliage', 'bark', 'trail', 'rock', 'sand', 'powder']) {
    const m = lib.paint(name);
    assert.ok(m.isMeshStandardMaterial && m.roughness >= 0.78 && m.roughness <= 0.9, name);
    assert.ok(lib.chroma(name) < lib.chroma('plain'));
  }
  for (const name of ['glass', 'windscreen', 'water', 'wornSteel', 'patina', 'plain']) {
    const m = lib.paint(name);
    assert.ok(m.isMeshStandardMaterial && m.roughness >= 0.18 && m.roughness <= 0.45, name);
  }
  const lamp = lib.paint('lamp');
  assert.ok(lamp.emissiveIntensity > 2 && lamp.isMeshStandardMaterial);
  const shader = { fragmentShader: T.ShaderLib.standard.fragmentShader };
  lamp.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /totalEmissiveRadiance \*= diffuseColor.rgb/);
  lib.dispose();
});

test('Near ground detail stays off roads, follows terrain and repeats after streaming', () => {
  const w = createWorld({ preset: 'forest', radius: 1 });
  function sample() {
    w.update(at(0, 0));
    const group = w.tiles.get('0,0');
    const ground = group.getObjectByName('Ground');
    const { position, relief } = ground.geometry.attributes;
    assert.ok(relief.array.some((v) => Math.abs(v) > 0.001));
    for (let k = 0; k < position.count; k++) {
      const x = position.getX(k),
        z = position.getZ(k);
      if (w.model.lane(x, z) <= w.model.halfWidth) near(relief.getX(k), 0);
      assert.ok(Math.abs(relief.getX(k)) <= 0.0231);
    }
    const leaves = group.getObjectByName('litter');
    assert.ok(leaves.isInstancedMesh);
    assert.ok(leaves.count > 0);
    const m = new T.Matrix4(),
      p = new T.Vector3();
    for (let k = 0; k < leaves.count; k++) {
      leaves.getMatrixAt(k, m);
      p.setFromMatrixPosition(m);
      assert.ok(w.model.lane(p.x, p.z) > w.model.halfWidth + 0.41);
      assert.ok(Math.abs(p.y - w.model.height(p.x, p.z)) < 0.2);
    }
    return leaves.instanceMatrix.array.slice();
  }
  const before = sample();
  w.update(at(110, 0));
  assert.deepEqual(sample(), before);
  w.dispose();
});

test('Contact shading follows sloped ground without altering positions, seams or open space', () => {
  const group = new T.Group();
  const solids = [{ x: 15, z: 0, hx: 0.32, hz: 0.32, kind: 'tree' }];
  group.userData = { i: 0, j: 0, detail: 0, solids };
  const ground = new T.Mesh();
  ground.name = 'Ground';
  const pos = [13, 1, 0, 14, 1.2, 0, 15, 1.4, 0, 16, 1.6, 0];
  const position = new T.Float32BufferAttribute(pos, 3);
  const color = new T.Float32BufferAttribute(
    pos.map(() => 1),
    3,
  );
  ground.geometry.setAttribute('position', position);
  ground.geometry.setAttribute('color', color);
  group.add(ground);
  groundContacts(group);
  assert.deepEqual(position.array, new Float32Array(pos));
  near(color.getX(0), 1);
  near(color.getX(3), 1);
  assert.ok(color.getX(2) < color.getX(1) && color.getX(1) < 1);
  assert.ok(color.getZ(2) > color.getX(2));
  ground.geometry.dispose();
  ground.material.dispose();
});

test('Rounded prop edges keep unit dimensions, smooth corner normals and planar UV axes', () => {
  const lib = library(42);
  const { panel, box } = lib.shapes;
  assert.ok(box.attributes.boxFace);
  panel.computeBoundingBox();
  assert.deepEqual(panel.boundingBox.getSize(new T.Vector3()).toArray(), [1, 1, 1]);
  const { position, normal, boxFace, uv } = panel.attributes;
  const normals = new Map(),
    v = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    const key = v.fromBufferAttribute(position, i).toArray().join('/');
    const axis = v.fromBufferAttribute(boxFace, i);
    near(axis.manhattanLength(), 1);
    const n = v.fromBufferAttribute(normal, i);
    near(n.length(), 1);
    if (normals.has(key)) assert.deepEqual(n.toArray(), normals.get(key));
    normals.set(key, n.toArray());
  }
  assert.ok(normals.size < position.count);
  assert.ok(uv.array.every((value) => value >= 0 && value <= 1));
  const shader = { ...T.ShaderLib.standard, uniforms: {} };
  lib.paint('wornSteel', true).onBeforeCompile(shader);
  assert.match(shader.vertexShader, /attribute vec3 boxFace/);
  lib.dispose();
});

test('Field treeline stays fixed across wrap boundaries and cloud highlights preserve the sky', () => {
  const world = createWorld({ preset: 'harvestCheckpoint', radius: 1 });
  const trees = world.root.getObjectByName('Field treeline');
  assert.ok(trees.isInstancedMesh && !trees.castShadow);
  const positions = (z) => {
    world.update(at(0, z));
    world.root.updateMatrixWorld(true);
    const points = [],
      m = new T.Matrix4(),
      p = new T.Vector3();
    for (let k = 0; k < trees.count; k++) {
      trees.getMatrixAt(k, m);
      p.setFromMatrixPosition(m).applyMatrix4(trees.matrixWorld);
      if (Math.abs(p.z - 32) < 110) points.push([p.x, p.z].map((x) => x.toFixed(3)).join('/'));
    }
    return points.sort();
  };
  const before = positions(31.95);
  assert.ok(before.length > 100);
  const after = positions(32.05);
  assert.equal(after.length, before.length);
  for (const [k, s] of after.entries()) {
    const [x, z] = s.split('/').map(Number),
      [a, b] = before[k].split('/').map(Number);
    assert.ok(Math.abs(a - x) < 0.002 && Math.abs(b - z) < 0.002);
  }
  const blue = new T.Color(world.lighting.zenith);
  assert.ok(lightCloud(blue.clone()).equals(blue));
  const cloud = lightCloud(new T.Color(0xffecd6));
  assert.ok(cloud.r > cloud.g && cloud.g > cloud.b && cloud.b > 1);
  let released = 0;
  for (const o of [trees, trees.material, trees.geometry])
    o.addEventListener('dispose', () => released++);
  world.dispose();
  assert.equal(released, 3);
});

test('Market lighting is local and leak spray follows the moving deck across seeks', () => {
  for (const preset of ['palengke', 'sinkingShipInterior']) {
    const world = createWorld({ preset, radius: 1 });
    try {
      const root = world.set.root;
      if (preset === 'palengke') {
        const lamps = root.children.filter((o) => o.isPointLight);
        assert.ok(lamps.length > 0 && lamps.length <= 3);
        assert.ok(lamps.every((o) => o.position.y > 2 && o.distance <= 5));
      } else {
        const leak = root.getObjectByName('Inrush');
        assert.ok(leak.children.some((o) => o.material.name === 'spray'));
        for (const u of [0.5, 0, 0.5]) {
          world.update(at(0, 0), 16 * u, u);
          assert.equal(leak.visible, u > 0);
        }
      }
    } finally {
      world.dispose();
    }
  }
});

test('Surface weather shaders bind to the Three standard material and the world clock', () => {
  for (const weather of ['rain', 'snow']) {
    const lib = library(42, 'morning', { weather, amplitude: 0.34 });
    try {
      const road = lib.paint('asphalt');
      const source = () => ({
        uniforms: {},
        vertexShader: T.ShaderLib.standard.vertexShader,
        fragmentShader: T.ShaderLib.standard.fragmentShader,
      });
      const shader = source();
      road.onBeforeCompile(shader);
      if (weather === 'snow')
        assert.match(shader.fragmentShader, /inverseTransformDirection\(normal, viewMatrix\)/);
      else assert.ok(road.roughness < 0.4);
      const sea = source(),
        water = lib.paint('water');
      lib.waterSurface(water);
      water.onBeforeCompile(sea);
      lib.animate(1.76);
      assert.match(sea.vertexShader, /transformed.y\+=amplitude/);
      assert.equal(sea.uniforms.elapsed.value, 1.76);
      assert.equal(sea.uniforms.amplitude.value, 0.34);
    } finally {
      lib.dispose();
    }
  }
});

test('Cinematic sets have finite camera, mesh and cast transforms across the route', () => {
  assert.ok(locations.length >= 94);
  assert.equal(new Set([...catalog, ...locations]).size, catalog.length + locations.length);
  for (const [index, preset] of locations.entries()) {
    const world = createWorld({
      preset,
      radius: 1,
      mood: moods[index % moods.length],
      weather: weathers[index % weathers.length],
    });
    try {
      const nodes = world.set.root;
      checkScenery(nodes, preset);
      assert.ok(nodes.getObjectByProperty('isInstancedMesh', true), preset);
      let midPose;
      for (const u of [0, 0.49, 1, 0.49]) {
        const view = viewAt(world.model, u, u === 0 ? 16 / 9 : 9 / 16);
        assert.ok(view.projectionMatrix.elements.every(Number.isFinite), preset);
        world.update(view.position, u * 16, u);
        if (world.model.belowDeck) {
          const door = nodes.getObjectByName('Watertight door');
          const deck = world.set.mount.getWorldPosition(new T.Vector3());
          assert.ok(view.position.y > 0.25, 'Tour must stay above water');
          if (u === 0) assert.equal(door.rotation.y, 0);
          if (u === 1) assert.ok(door.rotation.y > 1.5);
          if (preset === 'sinkingShipInterior') {
            assert.equal(nodes.getObjectByName('Inrush').visible, u > 0);
            if (u === 0) assert.ok(deck.y > 0.3);
            if (u === 1) assert.ok(deck.y < -1);
          } else {
            assert.ok(deck.y > 0.6);
            assert.ok(nodes.getObjectByName('Flywheel'));
          }
          if (u === 0.49) {
            const pose = [...door.matrixWorld.elements, ...world.set.mount.matrixWorld.elements];
            if (midPose) assert.deepEqual(pose, midPose);
            midPose = pose;
          }
        }
        nodes.traverse((o) => {
          assert.ok(o.matrixWorld.elements.every(Number.isFinite), preset + ' ' + o.name);
          if (o.isInstancedMesh && u === 0) {
            assert.ok(o.instanceMatrix.array.every(Number.isFinite), preset + ' ' + o.name);
            assert.ok(o.instanceColor.array.every(Number.isFinite), preset + ' ' + o.name);
          }
        });
      }
    } finally {
      world.dispose();
    }
  }
});

test('Weather, wave and cue animation survive reverse seeks and reject invalid input', () => {
  for (const option of [{ weather: 'smog' }, { mood: 'pink' }]) assert.throws(() => createWorld(option));
  for (const option of [
    { crowd: 1.5 },
    { crowd: 13 },
    { weather: 'unknown' },
    { camera: 'castRoute' },
    { tracks: { cue: [[0, -1]] } },
  ])
    assert.throws(() => timeline([option]));
  const world = createWorld({ preset: 'shipDeck', weather: 'storm', radius: 1 });
  try {
    const hull = world.set.root.getObjectByName('Hull'),
      helm = world.set.root.getObjectByName('Helm');
    const sample = (t, c) => {
      world.update(at(0, 0), t, t / 16, c);
      const rain = world.root.children.find((o) => o.isInstancedMesh);
      return [hull.position.y, helm.rotation.z, ...rain.instanceMatrix.array.slice(0, 32)];
    };
    const initial = sample(2, 0.17);
    assert.ok(Math.abs(initial[0] - 1.29 - seaLevel(0, 0, 2, 0.72)) < 1e-8);
    assert.notEqual(initial[1], sample(2, 0.89)[1]);
    assert.notDeepEqual(initial, sample(8, 0.17));
    assert.deepEqual(initial, sample(2, 0.17));
    assert.throws(() => sample(2, 1.2));
    assert.equal(world.set.mount.parent, hull);
  } finally {
    world.dispose();
  }
});

test('Showcase runs through Director with scenery, extras, cast, cues and the original station', () => {
  const example = JSON.parse(
    readFileSync(new URL('../director/examples/Showcase.json', import.meta.url), 'utf8'),
  );
  const seq = timeline([...example.shots, {}]),
    stage = createStage();
  try {
    for (const c of seq.clips) {
      const frame = c.sample(c.start + c.duration * 0.5);
      const result = stage.stage(frame, 9 / 16);
      assert.ok(result.camera.matrixWorld.elements.every(Number.isFinite), c.world);
      assert.equal(!!result.actor, c.camera !== 'worldRoute');
      assert.equal(!!result.scene.getObjectByName('Extra 1'), !!c.crowd);
      if (c.world === 'burialGround') assert.ok(frame.lens.cue > 0.37 && frame.lens.cue < 0.72);
      if (c.world === 'shipDeck') assert.equal(result.actor.root.parent.parent.name, 'Hull');
    }
  } finally {
    stage.dispose();
  }
});

test('World Lab is self-contained with every module and control wired', async () => {
  const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
  const { toolPages } = await import('../build-demo.mjs');
  const html = toolPages()['World-Lab.html'];
  const imports = JSON.parse(html.split('<script type="importmap">')[1].split('</script>')[0]).imports;
  assert.match(html, /import "world\/lab.mjs"/);
  for (const [id, uri] of Object.entries(imports)) {
    assert.ok(uri.startsWith('data:text/javascript;base64,'));
    if (!id.startsWith('world/')) continue;
    const code = Buffer.from(uri.split(',')[1], 'base64').toString();
    assert.equal(
      code,
      read('./' + id.slice(6))
        .replaceAll("from './", "from 'world/")
        .replaceAll("from '../src/", "from 'cast/")
        .replaceAll("from '../vendor/", "from 'vendor/"),
    );
    for (const match of code.matchAll(/from ['"]([^'"]+)['"]/g))
      assert.ok(Object.hasOwn(imports, match[1]));
    if (id === 'world/lab.mjs') {
      for (const [, key] of code.matchAll(/\bel\.(\w+)/g))
        assert.ok(html.includes('id="' + key + '"'), key);
    }
  }
});
