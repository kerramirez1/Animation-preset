import { buildRoom } from './room-kit.mjs';
import * as T from 'three';
import { storyLight } from './story-light.mjs';
import { markEmitter } from './accents.mjs';
import { movingTruck } from './hauler.mjs';
import { harvestHorizon, fieldTrees } from './harvest.mjs';
import { daylight, cloudBoost } from './sky.mjs';
import { modelFor } from './locations.mjs';
import { makeSet } from './sets.mjs';
import { weatherRig, moods, weathers, wet } from './weather.mjs';
import { hash, SIZE, smooth, wrap } from './land.mjs';
import { library, freeTile } from './kit.mjs';
import { createTile, placement } from './tiles.mjs';
import { houseGround } from './interiors.mjs';
import { HOME } from './buildings.mjs';

const { abs, floor, min, max, hypot } = Math;
const index = (x) => floor((x + SIZE / 2) / SIZE);
const key = (i, j) => i + ',' + j;
export { moods, weathers };
export function atmosphere(w, mood, root, radius, shadows) {
  const golden = mood === 'goldenHour' && !w.sub && !w.space && !w.underground,
    office = mood === 'fluorescent',
    fire = mood === 'candlelight';
  const clouded = wet(w) || w.weather === 'overcast' || w.weather === 'snow';
  const dark = w.space || w.underground || mood === 'night' || fire,
    dusk = !dark && !w.sub && (golden || mood === 'sunset');
  const alien = w.preset === 'alienPlanet',
    magic = w.group === 'Fantasy';
  const daytime = !dark && !dusk && !alien && !magic && !w.sub && !w.lava;
  const summer = daytime && w.harvest;
  const horizon = clouded
    ? dark
      ? 0x353958
      : w.weather === 'storm'
        ? 0x889fbb
        : 0xc9dfef
    : golden
      ? 0xffad50
      : daytime && (!w.desert || w.preset === 'canyon')
        ? 0x81d5ff
        : w.space
          ? 0x191633
          : w.sub
            ? 0x127591
            : w.underground
              ? 0x292137
              : dark
                ? 0x46497c
                : w.lava
                  ? 0xf29a70
                  : dusk
                    ? 0xff762b
                    : alien
                      ? 0xffafc5
                      : magic
                        ? 0xeacbff
                        : w.desert
                          ? 0xffe0ad
                          : 0xb2e2f7;
  const zenith = clouded
    ? dark
      ? 0x101a37
      : w.weather === 'storm'
        ? 0x26385a
        : 0x6687ac
    : golden
      ? 0x584488
      : daytime
        ? 0x0087f5
        : w.sub
          ? dark
            ? 0x236b97
            : 0x36dbe5
          : dark
            ? 0x101737
            : dusk
              ? 0x35215e
              : alien || magic
                ? 0x743bab
                : 0x176bc9;
  // A tile boundary can be as close as radius * SIZE. Finish the fade
  // before that edge, except where a continuous field skirt covers it.
  const range = radius * SIZE;
  const far = w.checkpoint
    ? 158
    : w.underground
      ? Math.min(51, range)
      : w.sub
        ? Math.min(60, range)
        : range;
  const lateSun = dusk && !clouded;
  const cloudGain = clouded ? 0.08 : lateSun ? 0.21 : 0.52;
  const near = w.checkpoint ? (lateSun ? 96 : 69)
    : far * (clouded ? 0.38 : w.sub ? 0.47 : lateSun ? 0.77 : 0.64);
  const fog = new T.Fog(horizon, near, far);
  const sky = new T.Group();
  root.add(sky);
  const shell = new T.SphereGeometry(154, 40, 26),
    v = shell.attributes.position,
    colors = [];
  const top = new T.Color(zenith),
    bottom = new T.Color(horizon);
  for (let i = 0; i < v.count; i++) {
    const h = v.getY(i) / 154;
    bottom
      .clone()
      .lerp(top, smooth(-0.07, 0.72, h))
      .toArray(colors, i * 3);
  }
  shell.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const courtSun = w.preset === 'lanternCourt' && dusk;
  const direction = courtSun
    ? new T.Vector3(-.47,.51,.89).normalize()
    : golden
    ? new T.Vector3(-0.85, 0.33, 0.42).normalize()
    : daytime
      // Raise the key above dense roofs to let sunlight reach the street.
      ? new T.Vector3(-0.78, w.urban ? 1.85 : 0.99, 0.48).normalize()
      : dusk && w.preset === 'cemetery'
      ? new T.Vector3(-0.88, 0.29, 0.35).normalize()
      : new T.Vector3(-0.51, dusk ? 0.21 : 0.62, -0.82).normalize();
  const horizonLayer =
    w.checkpoint || w.lava || w.preset === 'floatingIslands'
      ? 'clear'
      : w.urban
        ? 'skyline'
        : w.marine || w.coast || w.journey
          ? 'islands'
          : w.desert
            ? 'mesa'
            : w.snow || w.preset === 'mountains'
              ? 'peaks'
              : 'woods';
  const skyLayer = w.space
    ? 'nebula'
    : w.preset === 'floatingIslands'
      ? 'floating'
      : w.sub
        ? 'submerged'
        : w.preset === 'canyon'
          ? 'canyon'
          : horizonLayer;
  const map = w.underground
    ? null
    : daylight(w.seed, top, bottom, direction, dusk, daytime, skyLayer, dark);
  const skyMat = new T.MeshBasicMaterial({
    side: T.BackSide,
    map,
    vertexColors: !map,
    fog: false,
    depthWrite: false,
  });
  const drift = { value: 0 };
  if (map) {
    skyMat.onBeforeCompile = (shader) => {
      shader.uniforms.cloudBoost = {
        value: cloudBoost.clone().multiplyScalar(cloudGain),
      };
      shader.uniforms.cloudDrift = drift;
      // Keep land silhouettes fixed as higher cloud banks move.
      shader.vertexShader =
        'uniform float cloudDrift;\n' +
        shader.vertexShader.replace(
          '#include <uv_vertex>',
          `
        #include <uv_vertex>
        vMapUv.x+=cloudDrift*smoothstep(.09,.26,position.y/154.);
      `,
        );
      shader.fragmentShader =
        'uniform vec3 cloudBoost;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        // Lift only cloud tops and the solar disc into the HDR highlight range.
        float whiteLevel=min(outgoingLight.r,outgoingLight.g);
        float highlight=smoothstep(.64,.88,whiteLevel)*smoothstep(.36,.50,outgoingLight.b);
        outgoingLight *= 1.+cloudBoost*highlight;
        #include <opaque_fragment>
      `,
        );
    };
  }
  const dome = new T.Mesh(shell, skyMat);
  dome.renderOrder = -1;
  sky.add(dome);
  const fields = w.checkpoint ? harvestHorizon() : null;
  const windbreak = w.checkpoint ? fieldTrees(w.seed) : null;
  if (fields) sky.add(fields, windbreak);
  if (!w.sub && !w.underground && !clouded) {
    if (!w.space) {
      const sun = new T.Mesh(
        new T.SphereGeometry(dark ? 4 : 6, 24, 15),
        new T.MeshBasicMaterial({ color: dark ? 0xfffbea : dusk ? 0xff9e3c : 0xffefa6, fog: false }),
      );
      sun.material.color.multiplyScalar(dark ? 1.2 : 3.6);
      markEmitter(sun.material);
      sun.position.copy(direction).multiplyScalar(125);
      sky.add(sun);
    }
    if (dark || magic) {
      const stars = new T.BufferGeometry(),
        pts = [];
      for (let i = 0; i < 1400; i++)
        pts.push(
          (hash(i, 0, w.seed) - 0.5) * 220,
          (hash(i, 1, w.seed) - 0.4) * 190,
          (hash(i, 2, w.seed) - 0.5) * 220,
        );
      stars.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      sky.add(new T.Points(stars, new T.PointsMaterial({ color: 0xffedc2, size: 0.23, fog: false })));
    }
  }
  const sun = new T.DirectionalLight(
    w.space ? 0xc9d9ff : dark ? 0x9eacff : dusk ? 0xff8d42 : 0xfff5e4,
    dark ? (w.space ? 2.5 : 1.12) : dusk ? 2.38 : w.snow ? 2.26 : 2.56,
  );
  const hemi = new T.HemisphereLight(
    summer
      ? 0xb3c3e2
      : daytime && !w.interior
        ? 0x92bcff
        : w.sub
          ? 0x8eeeff
          : dark
            ? 0xa3abff
            : dusk
              ? 0x9381ca
              : alien
                ? 0x73eafa
                : 0xb5d5ff,
    dark ? 0x584879 : dusk ? 0x685076 : w.interior ? 0xcaa88d : 0xad9f91,
    w.underground ? 1.55 : w.space ? 1.83 : dark ? 1.14 : dusk ? 1.28 : w.interior ? 1.88 : 2.12,
  );
  if (office) {
    hemi.color.set(0xe0f4ff);
    hemi.groundColor.set(0xb5b3ae);
    hemi.intensity = 2.16;
    sun.intensity = 1.15;
  }
  if (fire) {
    sun.intensity = 0.42;
    hemi.groundColor.set(0xad6240);
  }
  if (golden) {
    sun.color.set(0xffb155);
    hemi.intensity = 1.46;
  }
  if (courtSun) {
    hemi.color.set(0xb3a6e1);
    hemi.groundColor.set(0xaf738c);
    hemi.intensity = 1.68;
    sun.color.set(0xffaf79);
  }
  if (dark && !fire && (w.room || w.interior || w.vehicle)) {
    hemi.color.set(0x788be1);
    hemi.groundColor.set(0x5d4f92);
    hemi.intensity = 1.12;
    sun.intensity = .6;
  } else if (dark && w.snow) {
    hemi.color.set(0x759aff);
    hemi.groundColor.set(0x5357ba);
    sun.color.set(0x899fff);
    hemi.intensity = 1.52;
  }
  root.add(sun, sun.target, hemi);
  const climate = weatherRig(w, root, sun, hemi);
  sun.castShadow = shadows && !w.underground;
  if (sun.castShadow) {
    // Callers without a camera still get coverage across the streamed tiles.
    Object.assign(sun.shadow.camera, {
      left: -range, right: range, top: range, bottom: -range, near: 0.1, far: 2 * (range + 64),
    });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 2.65;
    sun.shadow.normalBias = 0.018;
    sun.shadow.bias = -0.0003;
  }
  const lamps = [];
  if (w.underground) {
    for (let k = 0; k < 4; k++) {
      const lamp = new T.PointLight(0xff842e, 0, 8.8, 2);
      lamps.push(lamp);
      root.add(lamp);
    }
  }
  const right = new T.Vector3(direction.z, 0, -direction.x).normalize();
  const up = new T.Vector3().crossVectors(direction, right);
  const corner = new T.Vector3(), bounds = new T.Box3(), local = new T.Vector3();
  // Enclose the visible volume in light space. Extra depth on the sun side
  // keeps off-camera roofs and trees casting onto visible receivers.
  function fitShadows(camera) {
    if (!sun.castShadow || !camera.isPerspectiveCamera) return;
    camera.updateWorldMatrix(true, false);
    bounds.makeEmpty();
    // Include the courtyard skyline just beyond the fog cutoff so the edge
    // of a distant projecting eave also fits in the light-space bounds.
    for (const d of [camera.near, Math.min(camera.far, fog.far + (courtSun || camera.userData.aerial ? 6 : 0))])
      for (const x of [-1, 1]) for (const y of [-1, 1]) {
        corner.set(x, y, 0).applyMatrix4(camera.projectionMatrixInverse);
        corner.multiplyScalar(-d / corner.z).applyMatrix4(camera.matrixWorld);
        bounds.expandByPoint(local.set(corner.dot(right), corner.dot(up), corner.dot(direction)));
      }
    const lo = bounds.min, hi = bounds.max;
    const halfWidth = Math.ceil((hi.x - lo.x) / 2) + 2;
    const halfHeight = Math.ceil((hi.y - lo.y) / 2) + 2;
    const gridX = 2 * halfWidth / sun.shadow.mapSize.x;
    const gridY = 2 * halfHeight / sun.shadow.mapSize.y;
    const target = sun.target.position.copy(direction).multiplyScalar((lo.z + hi.z) / 2);
    target.addScaledVector(right, Math.round((hi.x + lo.x) / (2 * gridX)) * gridX);
    target.addScaledVector(up, Math.round((hi.y + lo.y) / (2 * gridY)) * gridY);
    const distance = (hi.z - lo.z) / 2 + 64;
    sun.position.copy(target).addScaledVector(direction, distance);
    Object.assign(sun.shadow.camera, {
      left: -halfWidth, right: halfWidth, bottom: -halfHeight, top: halfHeight, far: 2 * distance,
    });
    sun.shadow.camera.updateProjectionMatrix();
    // Keep separation from the ground independent of the fitted depth.
    sun.shadow.bias = -0.012 / (sun.shadow.camera.far - sun.shadow.camera.near);
    sun.shadow.radius = T.MathUtils.clamp(0.085 / Math.max(gridX, gridY), 1.1, 2.65);
  }
  function at(x, y, z, time) {
    sky.position.set(x, y, z);
    if (map && !w.space && !w.sub && !dark)
      drift.value =
        0.02 * Math.sin(time * (w.weather === 'wind' || w.weather === 'storm' ? 0.092 : 0.016));
    climate?.at(x, y, z, time);
    // Recycle the four closest fixtures outside their falloff radius.
    for (let k = 0; k < lamps.length; k++) {
      const n = floor((z - 2) / 4) - 1 + k;
      const depth = 2 + n * 4;
      lamps[k].position.set((n % 2 ? 1 : -1) * 3.01, w.preset === 'cave' ? 2.61 : 3.84, depth);
      const warm = n % 2 !== 0;
      lamps[k].color.set(warm ? 0xff842e : w.preset === 'sewer' ? 0x79fbd2 : 0x77cafa);
      const flicker = warm
        ? 1 + 0.047 * Math.sin(time * 9 + n) + 0.026 * Math.cos(time * 16 + n * 3)
        : 1;
      lamps[k].intensity = (warm ? 39 : 27) * flicker * (1 - smooth(4, 8, abs(z - depth)));
    }
    if (fields) {
      fields.position.set(w.highway - x, w.bed(z) - 0.026 - y, 0);
      windbreak.position.copy(fields.position);
      windbreak.position.z = -wrap(z, 64);
    }
    sun.target.position.set(x, y, z);
    sun.position.copy(direction).multiplyScalar(range + 64).add(sun.target.position);
  }
  function dispose() {
    climate?.dispose();
    sun.shadow.dispose();
    map?.dispose();
    sky.traverse((o) => {
      if (o.geometry) {
        o.geometry.dispose();
        o.material.dispose();
        if (o.isInstancedMesh) o.dispose();
      }
    });
  }
  const lighting = {
    grade: storyLight(w, mood),
    fitShadows,
    cloudGain,
    key: [horizon, zenith, mood, skyLayer, direction.toArray().join(','), map ? w.seed : 'solid'].join('/'),
    map,
    horizon,
    zenith,
    direction,
    rays: !w.room && !w.vehicle && !clouded && !w.sub && !w.interior,
    dark,
    exposure: office
      ? 1.16
      : golden
        ? 1.18
        : w.weather === 'snow'
          ? 1.15
          : dark
            ? 1.095
            : dusk
              ? 1.12
              : 1.23,
    vibrance:
      clouded || office
        ? 0.19
        : dark || dusk
          ? 0.24
          : w.sub || magic || alien
            ? 0.27
            : w.interior
              ? 0.32
              : summer
                ? 0.51
                : 0.4,
    intensity: w.underground ? 0.12 : dark ? 0.32 : w.interior ? 0.38 : dusk ? 0.31 : 0.55,
  };
  return { fog, at, dispose, lighting };
}
export function createWorld({
  localRoom,
  preset = 'journey',
  seed = 42,
  radius = 2,
  mood = 'morning',
  weather = 'clear',
  shadows = false,
} = {}) {
  if (
    !Number.isInteger(radius) ||
    radius < 1 ||
    radius > 4 ||
    !moods.includes(mood) ||
    !weathers.includes(weather) ||
    typeof shadows !== 'boolean'
  )
    throw RangeError('Invalid world options');
  const w = modelFor(localRoom?'waitingRoom':preset, seed);
  if(localRoom)Object.assign(w,{preset,location:preset});
  w.weather = w.sub || w.underground || w.space ? 'clear' : weather;
  w.amplitude = w.sea || preset === 'openSea' ? (weather === 'storm' ? 0.72 : wet(w) ? 0.34 : 0.14) : 0;
  // Bulkheads damp the swell inside the ship.
  if (w.belowDeck) w.amplitude *= 0.14;
  const lib = library(seed, mood, w),
    root = new T.Group(),
    tiles = new Map();
  root.name = 'Connected World';
  const lights = atmosphere(w, mood, root, radius, shadows);
  const hauler = preset === 'gravelRun' ? movingTruck(w, lib) : null;
  if (hauler) root.add(hauler.root);
  let set;
  try{set=localRoom?buildRoom(lib,localRoom):w.location?makeSet(w,lib):null}
  catch(error){lights.dispose();lib.dispose();throw error}
  if (set) root.add(set.root);
  let disposed = false,
    previous = '',
    destination = '';
  const waiting = new Map();
  function clearWaiting() {
    for (const tile of waiting.values()) freeTile(tile);
    waiting.clear();
    destination = '';
  }
  function detailAt(i, j, cx, cz) {
    return min(2, max(abs(i - cx), abs(j - cz)));
  }
  // Prepare at most one replacement per frame. Never attach speculative tiles
  // to the scene or use them for contacts until the observer crosses the edge.
  function prepare({ x, z }) {
    if(localRoom)return;
    validate(x, z);
    const cx = index(x),
      cz = index(z),
      next = key(cx, cz);
    if (next !== destination) clearWaiting();
    if (next === previous || !previous) return;
    destination = next;
    for (let i = cx - radius; i <= cx + radius; i++)
      for (let j = cz - radius; j <= cz + radius; j++) {
        const k = key(i, j),
          detail = detailAt(i, j, cx, cz);
        if (tiles.get(k)?.userData.detail === detail || waiting.has(k)) continue;
        waiting.set(k, createTile(w, lib, i, j, detail));
        return;
      }
  }
  function validate(x, z) {
    if (disposed) throw Error('World disposed');
    if (![x, z].every((n) => Number.isFinite(n) && abs(n) < 1e6))
      throw RangeError('Invalid coordinates');
  }
  function update(position, time = 0, routeProgress = time / w.routeSeconds, cue) {
    const { x, y = 0, z } = position;
    validate(x, z);
    if (!Number.isFinite(y) || !Number.isFinite(time)) throw RangeError('Invalid time or height');
    if (!Number.isFinite(routeProgress)) throw RangeError('Invalid route progress');
    if (cue != null && (!Number.isFinite(cue) || cue < 0 || cue > 1))
      throw RangeError('Invalid prop cue');
    set?.seek?.(time, routeProgress, cue);
    hauler?.seek(routeProgress);
    lights.at(x, y, z, time);
    if(localRoom)return lib.animate(time);
    const cx = index(x),
      cz = index(z),
      next = key(cx, cz);
    if (previous === next) return lib.animate(time);
    if (next !== destination) clearWaiting();
    const keep = new Set();
    for (let i = cx - radius; i <= cx + radius; i++)
      for (let j = cz - radius; j <= cz + radius; j++) {
        const k = key(i, j),
          detail = detailAt(i, j, cx, cz);
        keep.add(k);
        const old = tiles.get(k);
        if (old?.userData.detail === detail) continue;
        const fresh = waiting.get(k) ?? createTile(w, lib, i, j, detail);
        waiting.delete(k);
        if (old) freeTile(old);
        tiles.set(k, fresh);
        root.add(fresh);
      }
    for (const [k, tile] of tiles)
      if (!keep.has(k)) {
        freeTile(tile);
        tiles.delete(k);
      }
    clearWaiting();
    previous = next;
    lib.animate(time);
  }
  function ground(x, z, feet = HOME.base) {
    validate(x, z);
    if (!Number.isFinite(feet)) throw RangeError('Invalid feet height');
    if (w.location === 'deepSwamp' && Math.abs(x) < 1.03 && z < 6.28 && z > -11.1) return 0.21;
    if (w.location === 'piratePort' && Math.abs(x) < 2.71 && z < 9.34 && z > -12.73) return 0.105;
    if (w.location === 'cliffside') return w.height(x, z);
    if (w.location) return 0;
    const { base, rise, start, end, stepDepth } = HOME;
    if (w.house) {
      const floor = houseGround(preset, x, z);
      if (floor !== null) return floor;
      if (abs(x) < 8 && z > -12 && z < 13) return w.height(x, z);
    }
    if (!w.house && (w.journey || w.interior) && abs(x) < 7 && z >= 0 && z <= 12) {
      if (x > 3 && x < 5 && z >= end && z <= start) {
        const stair = min(HOME.steps, 1 + floor((start - z) / stepDepth));
        return base + 0.035 + (stair * rise) / HOME.steps;
      }
      return base + 0.035 + (feet > base + rise * 0.6 ? rise : 0);
    }
    if (w.sub) return w.height(x, z);
    if (w.space || w.preset === 'floatingIslands') return 0;
    const y = w.height(x, z);
    if (w.lane(x, z) <= w.halfWidth && preset !== 'sewer') return w.street(x, z);
    return w.water ? max(0, y) : y;
  }
  function obstacles(x, z, r) {
    if(localRoom)return [];
    const boxes = hauler ? [hauler.bounds] : [];
    for (let i = index(x - r); i <= index(x + r); i++)
      for (let j = index(z - r); j <= index(z + r); j++) {
        const tile = tiles.get(key(i, j));
        if (!tile) throw RangeError('Stream this area before testing contacts');
        boxes.push(...tile.userData.solids);
      }
    return boxes;
  }
  function blocked(x, y, z, r = 0.23, height = 1.75) {
    validate(x, z);
    if (
      !Number.isFinite(y) ||
      !Number.isFinite(r) ||
      r <= 0 ||
      r > 8 ||
      !Number.isFinite(height) ||
      height <= 0
    )
      throw RangeError('Invalid collision volume');
    if (localRoom) {
      const [width, ceiling, depth] = localRoom.size;
      if (abs(x)+r>width/2 || abs(z)+r>depth/2 || y<0 || y+height>ceiling) return true;
    }
    if (
      set?.walls.some(
        (b) =>
          x > b.min.x - r &&
          x < b.max.x + r &&
          z > b.min.z - r &&
          z < b.max.z + r &&
          y + height > b.min.y &&
          y < b.max.y,
      )
    )
      return true;
    if (
      w.bridge(x, z) &&
      abs(abs(wrap(x - w.center(z), 64)) - (w.halfWidth - 0.08)) < r + 0.09 &&
      y < w.street(x, z) + 1 &&
      y + height > w.street(x, z) - 1.6
    )
      return true;
    return obstacles(x, z, r).some(
      (b) => abs(x - b.x) < r + b.hx && abs(z - b.z) < r + b.hz && y < b.max && y + height > b.min,
    );
  }
  // Resolve in short steps to avoid tunnelling through thin door frames.
  function walk(from, dx, dz) {
    validate(from.x, from.z);
    if (![from.y, dx, dz].every(Number.isFinite) || hypot(dx, dz) > SIZE)
      throw RangeError('Invalid step');
    const pos = from.clone(),
      n = Math.ceil(hypot(dx, dz) / 0.14);
    for (let k = 0; k < n; k++) {
      for (const [x, z] of [
        [pos.x + dx / n, pos.z],
        [null, pos.z + dz / n],
      ]) {
        const X = x ?? pos.x,
          Y = ground(X, z, pos.y);
        if (abs(Y - pos.y) < 0.34 && !blocked(X, Y, z)) pos.set(X, Y, z);
      }
    }
    return pos;
  }
  function site(x, z, r = 1) {
    validate(x, z);
    if (!Number.isFinite(r) || r <= 0 || r > 8) throw RangeError('Invalid site radius');
    return placement(w, x, z, r, obstacles(x, z, r));
  }
  function dispose() {
    if (disposed) return;
    for (const t of tiles.values()) freeTile(t);
    tiles.clear();
    clearWaiting();
    set?.dispose();
    hauler?.dispose();
    lights.dispose();
    lib.dispose();
    root.removeFromParent();
    root.clear();
    disposed = true;
  }
  return {
    root,
    fog: lights.fog,
    lighting: lights.lighting,
    model: w,
    set,
    tiles,
    ground,
    site,
    blocked,
    walk,
    update,
    prepare,
    dispose,
  };
}
