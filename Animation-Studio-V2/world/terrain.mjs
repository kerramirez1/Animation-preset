import * as T from 'three';
import { SIZE, hash, smooth } from './land.mjs';
import { puddle } from './props.mjs';
import { wet as raining } from './weather.mjs';
import { projectTerrain } from './terrain-material.mjs';
import { surface } from './kit.mjs';

function terrainFinish(w) {
  if (w.sub) return 'seabed';
  if (w.desert || w.marine) return 'sand';
  if (w.snow) return w.preset === 'glacier' ? 'ice' : 'powder';
  if (w.lava || w.preset === 'alienPlanet') return 'basalt';
  if (w.underground) return 'rock';
  if (w.urban) return 'concrete';
  return 'grass';
}
function groundColor(w, x, y, z) {
  const p = w.district(x, z);
  if (w.lava) return y < 0.25 ? 0xea5226 : 0x443547;
  if (w.snow) return y < 0 && !w.location ? 0x5f96ba : p === 'glacier' ? 0xb7eaff : 0xf6fbff;
  if (w.underground) return 0x716067;
  if (w.desert) {
    if (p === 'canyon')
      return [0xd38351, 0xb66042, 0xe7a364, 0xc57041, 0xac5038][((Math.floor(y / 1.7) % 5) + 5) % 5];
    return 0xf0bf78;
  }
  if (w.urban || (w.interior && !w.house)) return 0xa4aba5;
  if (w.sub) return 0x4ed1c8;
  if (w.water && y < 0.58) return y < -0.4 ? 0xa4c6ab : 0xfde5aa;
  if (w.journey && z < -171 && y > 0.5) return y > 1.4 ? 0x739651 : 0x81685e;
  if (p === 'beach' || p === 'openSea') return 0xffdb93;
  if (p === 'mountains' && y > 16) return y > 21 ? 0xe3edf1 : 0x819099;
  if (p === 'alienPlanet') return 0xb24978;
  if (p === 'magicalForest') return 0x437584;
  if (p === 'riceFields') return 0x97aa56;
  if (p === 'farmland') return 0xab9954;
  if (p === 'countryside') return 0x789745;
  if (p === 'jungle') return 0x447648;
  if (w.tropical) return 0x648c46;
  return 0x718e49;
}

function ribbon(group, lib, kind, color, rows, across = false) {
  const pos = [],
    uv = [],
    idx = [],
    colors = [],
    c = new T.Color(color);
  for (let k = 0; k < rows.length; k++) {
    for (const [j, v] of rows[k].entries()) {
      pos.push(...v);
      // Break the repeat along the road without bending lane markings.
      const along = across ? v[0] : v[2];
      uv.push(j, along * 0.32 + 0.114 * Math.sin(0.163 * along) + 0.042 * Math.cos(0.571 * along));
      const shade =
        kind === 'matte'
          ? 1
          : 0.98 + 0.045 * Math.sin(0.39 * along + 1.27 * j) + 0.031 * Math.cos(0.145 * along);
      colors.push(c.r * shade, c.g * shade, c.b * shade);
    }
    const i = 2 * k;
    if (k) idx.push(i - 2, i, i - 1, i - 1, i, i + 1);
  }
  if (across) idx.reverse();
  if (idx.length) surface(group, lib, kind, pos, idx, colors, uv);
}

function roadways(w, group, lib, b, i, j) {
  if (!w.road || w.preset === 'sewer') return;
  const z0 = j * SIZE - 16,
    x0 = i * SIZE - 16,
    half = w.halfWidth;
  const paint = w.paved
    ? 0x666e78
    : w.snow
      ? 0xb2c7dd
      : w.underground
        ? 0x988574
        : w.desert
          ? 0xc4ab89
          : 0xb6a58e;
  if (i % 2 === 0 && (!w.underground || i === 0)) {
    const rows = [],
      lips = [[], []];
    for (let k = 0; k <= SIZE * 2; k++) {
      const z = z0 + k * 0.5,
        x = i * SIZE + w.center(z);
      if (
        (w.journey && (z < -124 || z > 0)) ||
        (w.interior && i === 0 && j === 0 && z > (w.house ? -12 : 0))
      )
        continue;
      const y = w.street(x, z);
      const width = half * (w.journey ? smooth(-124, -115, z) : 1);
      const endpoints = [-1, 1].map((s, n) => {
        const X = x + s * width;
        const verge =
          w.paved || w.bridge(x, z)
            ? 0
            : 0.084 + 0.053 * Math.sin(2.75 * z + 3.17 * s) + 0.027 * Math.cos(5.8 * z);
        lips[n].push([
          [X - 0.064 - (s < 0 ? verge : 0), y + 0.017, z],
          [X + 0.064 + (s > 0 ? verge : 0), y + 0.017, z],
        ]);
        return [X, y, z];
      });
      rows.push(endpoints);
      const bridge = w.bridge(x, z);
      if (
        raining(w) &&
        !bridge &&
        b.detail < 2 &&
        k % 9 === 3 &&
        width > 1.4 &&
        Math.abs(y - w.street(x, z + 0.6)) < 0.025
      ) {
        const f = hash(i, k + j * SIZE, w.seed);
        puddle(b, x + (f - 0.5) * width, y, z, 0.66 + f);
      }
      if (bridge && k % 2 === 0 && k < SIZE * 2) {
        for (const s of [-1, 1]) {
          const xx = x + s * (half - 0.08),
            nextX = i * SIZE + w.center(z + 1) + s * (half - 0.08);
          const top = w.street(nextX, z + 1);
          b.box(0x653f33, xx, y - 0.48, z, 0.17, 2.86, 0.17, 'wood');
          b.box(0xffca71, xx, y + 0.99, z, 0.2, 0.07, 0.2);
          if (!w.bridge(i * SIZE + w.center(z + 1), z + 1)) continue;
          b.beam(0x714335, [xx, y + 0.88, z], [nextX, top + 0.88, z + 1], 0.115, 'wood', 'box');
          b.beam(0xc48653, [xx, y + 0.35, z], [nextX, top + 0.35, z + 1], 0.07, 'wood', 'box');
        }
      }
      if (bridge && k < SIZE * 2 && w.bridge(i * SIZE + w.center(z + 0.5), z + 0.5)) {
        const plankX = i * SIZE + w.center(z + 0.25);
        const plankY = w.street(plankX, z + 0.25);
        b.box(
          hash(z * 2, i, w.seed) > 0.58 ? 0x9a5837 : 0xb07245,
          plankX,
          plankY - 0.017,
          z + 0.245,
          2 * half,
          0.086,
          0.473,
          'wood',
          0,
        );
        if (!b.detail)
          for (const s of [-1, 1]) {
            b.part(
              'pole',
              0x464440,
              plankX + s * (half - 0.32),
              plankY + 0.035,
              z + 0.245,
              0.064,
              0.022,
              0.064,
            );
          }
      } else if (w.paved && k % 8 === 0 && k < SIZE * 2 && Math.abs(z - j * SIZE) < 12) {
        b.box(0xffce72, x, y + 0.018, z, 0.077, 0.015, 2.1);
      }
    }
    ribbon(group, lib, w.paved ? 'asphalt' : w.snow ? 'powder' : 'trail', paint, rows);
    for (const edge of lips)
      ribbon(
        group,
        lib,
        w.paved ? 'matte' : w.snow ? 'powder' : 'rock',
        w.paved ? 0xfff9ef : w.snow ? 0xc1d1df : 0xa49783,
        edge,
      );
  }
  if (w.grid) {
    const rows = [];
    for (let x = x0; x <= x0 + SIZE; x++) {
      const z = z0;
      rows.push([-1, 1].map((s) => [x, w.bed(z) + 0.061, z + s * half]));
    }
    ribbon(group, lib, w.paved ? 'asphalt' : w.snow ? 'powder' : 'trail', paint, rows, true);
  }
}

// Fade contact colour into the actual sloped ground. Keep edge vertices
// unchanged so neighbouring tiles can stream independently at any LOD.
export function groundContacts(group) {
  const { i, j, detail, solids } = group.userData;
  if (detail === 2) return;
  const sites = solids.filter(
    (s) => s.kind === 'tree' || s.kind === 'building' || s.kind === 'rock' || s.kind === 'crop',
  );
  if (!sites.length) return;
  const floor = group.getObjectByName('Ground');
  if (!floor) return;
  const { position, color } = floor.geometry.attributes;
  for (let n = 0; n < position.count; n++) {
    const x = position.getX(n),
      z = position.getZ(n);
    if (Math.abs(x - i * SIZE) >= SIZE / 2 || Math.abs(z - j * SIZE) >= SIZE / 2) continue;
    let shade = 0;
    for (const s of sites) {
      const dx = Math.max(0, Math.abs(x - s.x) - s.hx);
      if (dx > 1.43) continue;
      const dz = Math.max(0, Math.abs(z - s.z) - s.hz);
      if (dz > 1.43) continue;
      const power = s.kind === 'building' ? 0.34 : s.kind === 'crop' ? 0.12 : 0.24;
      shade = Math.max(shade, power * (1 - smooth(0.02, 1.98, dx * dx + dz * dz)));
    }
    if (shade)
      color.setXYZ(
        n,
        color.getX(n) * (1 - shade),
        color.getY(n) * (1 - 0.88 * shade),
        color.getZ(n) * (1 - 0.54 * shade),
      );
  }
}

// Coarse cells touching a tile boundary retain the fine edge samples. Fan
// triangles stitch those samples to the interior without skirts or T-junctions.
export function terrain(w, group, lib, b, i, j) {
  const x0 = i * SIZE - 16,
    z0 = j * SIZE - 16;
  const step = w.water || (w.road && i % 2 === 0) ? 1 : 1 << b.detail;
  const relief = [],
    points = [],
    colors = [],
    idx = [],
    uv = [],
    cache = new Map(),
    c = new T.Color();
  let wet = false;
  function point(x, z) {
    const key = (x - x0) * 128 + z - z0;
    if (cache.has(key)) return cache.get(key);
    const y = w.height(x, z),
      n = points.length / 3;
    wet ||= y < 0.05;
    points.push(x, y, z);
    uv.push(x / 6, z / 6);
    const shade = hash(x * 2, z * 2, w.seed);
    // Evaluate in world coordinates so adjacent tiles and LODs share the same edges.
    const patch = Math.sin(0.186 * x + 0.103 * z + w.seed) * Math.cos(0.125 * z - 0.07 * x);
    const ripple = Math.sin(0.63 * x + 0.51 * z) * Math.sin(0.39 * x - 0.82 * z);
    const natural = !w.urban && !w.interior && !w.underground;
    const weight = natural
      ? smooth(0.14, 0.65, Math.abs(y)) * smooth(w.halfWidth + 0.2, w.halfWidth + 1.8, w.lane(x, z))
      : 0;
    relief.push(0.023 * weight * ripple);
    c.set(groundColor(w, x, y, z)).multiplyScalar(
      0.89 + 0.135 * shade + weight * (0.127 * patch + 0.046 * ripple),
    );
    if (natural && !w.snow) c.r *= 1 + 0.08 * weight * patch;
    if (w.district(x, z) === 'mountains') {
      const slope = Math.hypot(w.height(x + 1, z) - y, w.height(x, z + 1) - y);
      c.lerp(new T.Color(0x766d65), smooth(0.69, 1.82, slope + 0.4 * shade));
      c.lerp(new T.Color(0xf5f7fc), smooth(w.journey ? 8 : 13, w.journey ? 12 : 17, y + shade * 2));
    }
    if (w.weather === 'snow' && !w.marine) c.lerp(new T.Color(0xe5f1ff), 0.71 + 0.14 * patch);
    colors.push(c.r, c.g, c.b);
    cache.set(key, n);
    return n;
  }
  if (!w.space && w.preset !== 'floatingIslands') {
    for (let x = x0; x < x0 + SIZE; x += step)
      for (let z = z0; z < z0 + SIZE; z += step) {
        const X = x + step,
          Z = z + step;
        const a = point(x, z),
          d = point(X, z),
          e = point(X, Z),
          f = point(x, Z);
        if (step === 1 || (x > x0 && z > z0 && X < x0 + SIZE && Z < z0 + SIZE))
          idx.push(a, f, d, d, f, e);
        else {
          const ring = [a];
          if (x === x0) for (let t = 1; t < step; t++) ring.push(point(x, z + t));
          ring.push(f);
          if (Z === z0 + SIZE) for (let t = 1; t < step; t++) ring.push(point(x + t, Z));
          ring.push(e);
          if (X === x0 + SIZE) for (let t = 1; t < step; t++) ring.push(point(X, Z - t));
          ring.push(d);
          if (z === z0) for (let t = 1; t < step; t++) ring.push(point(X - t, z));
          const mid = point(x + step / 2, z + step / 2);
          ring.forEach((k, n) => idx.push(mid, k, ring[(n + 1) % ring.length]));
        }
      }
    const kind = terrainFinish(w);
    const floor = surface(group, lib, kind, points, idx, colors, uv);
    floor.geometry.setAttribute('relief', new T.Float32BufferAttribute(relief, 1));
    const steep =
      w.journey ||
      ['canyon', 'glacier', 'mountains', 'alienPlanet', 'volcanicLandscape', 'rockyDesert'].includes(
        w.preset,
      );
    const cliff = w.desert ? 'strata' : w.lava ? 'basalt' : w.snow ? 'ice' : 'rock';
    projectTerrain(floor.material, lib, w.journey, steep ? cliff : kind);
    floor.name = 'Ground';
    const normals = floor.geometry.attributes.normal;
    for (let k = 0; k < points.length; k += 3) {
      const x = points[k],
        z = points[k + 2];
      if (x !== x0 && x !== x0 + SIZE && z !== z0 && z !== z0 + SIZE) continue;
      const normal = new T.Vector3(
        w.height(x - 0.5, z) - w.height(x + 0.5, z),
        1,
        w.height(x, z - 0.5) - w.height(x, z + 0.5),
      ).normalize();
      normals.setXYZ(k / 3, normal.x, normal.y, normal.z);
    }
  }
  if (w.water && wet && !w.sub) {
    const verts = [],
      col = [],
      tex = [],
      tri = [],
      m = w.amplitude ? 32 : 16;
    for (let l = 0; l <= m; l++)
      for (let k = 0; k <= m; k++) {
        const x = x0 + (k * SIZE) / m,
          z = z0 + (l * SIZE) / m,
          depth = -w.height(x, z);
        const ice = w.preset === 'frozenLake';
        c.set(w.lava ? 0xffb630 : ice ? 0xbce6ff : 0x79f6e3).lerp(
          new T.Color(w.lava ? 0xff3b12 : ice ? 0x70bcd6 : 0x125bb1),
          smooth(0, 4, depth),
        );
        verts.push(x, 0, z);
        tex.push(x / 10, z / 6);
        col.push(c.r, c.g, c.b);
        const n = l * (m + 1) + k;
        if (k && l) tri.push(n - m - 2, n - 1, n - m - 1, n - m - 1, n - 1, n);
      }
    const ocean = surface(group, lib, w.preset === 'frozenLake' ? 'ice' : 'water', verts, tri, col, tex);
    ocean.name = 'Water';
    if (!w.lava && w.preset !== 'frozenLake') lib.waterSurface(ocean.material);
    if (w.lava) {
      ocean.material.emissive.set(0xf34b08);
      ocean.material.emissiveIntensity = 0.65;
    }
    if (b.detail < 2 && !w.lava) {
      for (let k = 0; k < idx.length; k += 3) {
        const hits = [];
        for (let n = 0; n < 3; n++) {
          const a = idx[k + n] * 3,
            d = idx[k + ((n + 1) % 3)] * 3;
          const y = points[a + 1],
            y2 = points[d + 1];
          if (y < 0 === y2 < 0) continue;
          hits.push([
            T.MathUtils.lerp(points[a], points[d], y / (y - y2)),
            0.023,
            T.MathUtils.lerp(points[a + 2], points[d + 2], y / (y - y2)),
          ]);
        }
        if (hits.length === 2)
          b.beam(
            w.snow ? 0xc6d9ee : 0xc9fff3,
            hits[0],
            hits[1],
            w.snow ? 0.055 : 0.103,
            w.snow ? 'ice' : 'light',
            'box',
          );
      }
    }
  }
  roadways(w, group, lib, b, i, j);
  if (step !== 1 || b.detail === 2 || !points.length) return;
  // Match the two rendered triangles in each metre cell. Only near dressing
  // uses this sampler. Navigation and placement still use the analytic land.
  function level(x, z) {
    const k = cache.get((x - x0) * 128 + z - z0);
    return points[k * 3 + 1] + relief[k];
  }
  return (x, z) => {
    const X = Math.floor(x),
      Z = Math.floor(z),
      u = x - X,
      v = z - Z;
    const b = level(X + 1, Z),
      c = level(X, Z + 1);
    const y = u + v <= 1 ? level(X, Z) : level(X + 1, Z + 1);
    const dx = u + v <= 1 ? b - y : y - c,
      dz = u + v <= 1 ? c - y : y - b;
    return { y: b + (u - 1) * dx + v * dz, dx, dz };
  };
}
