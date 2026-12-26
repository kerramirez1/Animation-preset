import * as T from 'three';
import { SIZE, random } from './land.mjs';
import { batch, ink } from './kit.mjs';
import { sailboat, lighthouseBase, falls } from './coast.mjs';
import { entrance, verge, dressGround } from './gardens.mjs';
import { furnishHouse } from './interiors.mjs';
import { streets } from './streets.mjs';
import { waters } from './waters.mjs';
import { wilds, fields, tracks } from './wilds.mjs';
import { industrial, station } from './industry.mjs';
import { spray } from './props.mjs';
import { harvestTile } from './harvest.mjs';
import { terrain, groundContacts } from './terrain.mjs';
import { home } from './buildings.mjs';
import { createModularBuilding } from './architecture.mjs';
import { building } from './exteriors.mjs';
import { plant, field, reef, outcrop } from './flora.mjs';

const { abs, min, max, sin, cos } = Math;
const towns = {
  city: 0.96,
  downtown: 1,
  residentialArea: 0.76,
  slums: 0.98,
  village: 0.55,
  philippineProvince: 0.57,
  coastalVillage: 0.59,
  oldVillage: 0.57,
  ancientCivilization: 0.68,
  medievalTown: 0.83,
  enchantedKingdom: 0.75,
  futuristicCity: 0.96,
  floodedTown: 0.83,
  ruinedCity: 0.84,
  countryside: 0.12,
  farmland: 0.1,
};
const trees = {
  forest: 0.95,
  jungle: 1,
  mountains: 0.52,
  hills: 0.35,
  rivers: 0.68,
  waterfalls: 0.67,
  oasis: 0.62,
  snowyForest: 0.96,
  frozenLake: 0.66,
  countryside: 0.49,
  philippineProvince: 0.67,
  coastalVillage: 0.77,
  coconutPlantation: 1,
  magicalForest: 0.91,
  enchantedKingdom: 0.44,
  beach: 0.64,
  island: 0.95,
  alienPlanet: 0.58,
  rockyDesert: 0.12,
  canyon: 0.09,
  village: 0.33,
  oldVillage: 0.42,
  residentialArea: 0.45,
  city: 0.17,
};
const overlaps = (a, b) => abs(a.x - b.x) < a.hx + b.hx && abs(a.z - b.z) < a.hz + b.hz;
export function placement(w, x, z, radius, solids, tolerance = 0.95) {
  const site = { x, z, hx: radius, hz: radius };
  if (![x, z, radius, tolerance].every(Number.isFinite) || radius <= 0 || tolerance < 0) return null;
  if (
    (w.interior || w.journey) &&
    abs(x) < 8 + radius &&
    z > (w.house ? -11 : -3) - radius &&
    z < 13 + radius
  )
    return null;
  if (solids.some((box) => overlaps(box, site))) return null;
  const heights = [];
  for (const dx of [-radius, 0, radius])
    for (const dz of [-radius, 0, radius]) {
      const X = x + dx,
        Z = z + dz;
      if (w.lane(X, Z) < w.halfWidth + 0.42) return null;
      heights.push(w.height(X, Z));
    }
  if (max(...heights) - min(...heights) > tolerance) return null;
  if (w.water && min(...heights) < 0.08 && w.preset !== 'floodedTown') return null;
  return { ...site, min: min(...heights), base: max(...heights) };
}
function town(w, b, i, j, solids, plans) {
  const cols = i % 2 === 0 ? [-12.77, -6.34, 6.34, 12.77] : [-11.7, -4.2, 4.2, 11.7];
  const rows = w.grid ? [-8, 0, 8] : [-11.85, -3.95, 3.95, 11.85];
  for (const [column, X] of cols.entries())
    for (const [row, Z] of rows.entries()) {
      // Keep the full footprint and its collision clearance within one tile.
      const x = i * SIZE + X,
        z = j * SIZE + Z,
        r = random(Math.round(x * 10), Math.round(z * 10), w.seed + 90);
      const id = w.district(x, z),
        density = towns[id] ?? (w.interior ? 0.31 : 0);
      const farm = ['farmland', 'riceFields'].includes(id);
      const house = r() < density || (w.journey && i === 0 && j === 0 && X === -6.34 && Z === -11.85);
      if (!house && !farm) continue;
      const site = placement(w, x, z, 3.21, solids, house ? 1.1 : 1.05);
      if (!site) continue;
      if (house) {
        const lotIndex = { column: cols.length * i + column, row: rows.length * j + row };
        const design = createModularBuilding(w.preset, lotIndex, w.seed);
        const side = Math.sign(X) * (i % 2 ? -1 : 1);
        building(b, design, site, side, w.height);
        plans.push({ x, z, side, design });
        solids.push({
          ...site,
          hx: 2.64,
          hz: 2.78,
          max: site.base + (w.urban ? 36 : 10),
          kind: 'building',
        });
      } else {
        field(b, x, site.base, z, id);
        solids.push({ ...site, max: site.base + 0.48, kind: 'crop' });
      }
    }
}

function vegetation(w, b, i, j, solids) {
  const p = w.preset;
  for (let dx = 0; dx < 8; dx++)
    for (let dz = 0; dz < 8; dz++) {
      const r = random(i * 8 + dx, j * 8 + dz, w.seed);
      const orchard = p === 'coconutPlantation';
      const x = i * SIZE - 14 + dx * 4 + (orchard ? 0 : (r() - 0.5) * 1.9),
        z = j * SIZE - 14 + dz * 4 + (orchard ? 0 : (r() - 0.5) * 1.9);
      const y = w.height(x, z),
        id = w.district(x, z);
      const scale = 2.6 + r() * 3.4,
        choice = r();
      if (w.sub) {
        if (choice < (p === 'coralReef' ? 0.91 : 0.35) && abs(x) > 2 && b.detail < 2)
          reef(b, x, y, z, r);
        else if (choice < 0.55) outcrop(b, x, y, z, 1.5, 0x298990, r);
        continue;
      }
      if (w.space || id === 'floatingIslands') {
        if (choice > 0.057 || (abs(x) < 11 && z > -12 && z < 19)) continue;
        if (!w.space && Math.hypot(x + 1, z + 19) < 8) continue;
        const h = 1 + r() * 13,
          d = 2 + r() * 4;
        if (w.space) b.part('stone', 0x8e7b92, x, h, z, d, d * 0.74, d, 'rock', r() * 6);
        else {
          floatingGarden(b, x, h + d * 0.55, z, d, r);
        }
        continue;
      }
      if (
        p === 'waterfalls' &&
        i === 0 &&
        abs(w.channel(0, j * SIZE - 11)) < 1 &&
        abs(z - j * SIZE + 11) < 5 &&
        abs(x) < 11
      )
        continue;
      if (w.urban && w.lane(x, z) < 4.3) continue;
      if (w.grid && abs(x) < 1.27 + scale * 0.61) continue;
      if ((p === 'frozenLake' || p === 'oasis') && abs(x) < 10 && z > 4 && z < 17) continue;
      const site = placement(w, x, z, 0.51, solids, 1.3);
      if (!site) continue;
      const density = trees[id] ?? (w.interior ? 0.33 : 0);
      if (choice < density && (p !== 'oasis' || y < 2.9)) {
        if (b.detail < 2 || dx % 2 === 0)
          plant(
            b,
            id === 'bahayKubo' ? 'philippineProvince' : id === 'mountainCabin' ? 'forest' : id,
            x,
            y,
            z,
            scale,
            r,
          );
        solids.push({ ...site, hx: 0.24, hz: 0.24, max: y + scale, kind: 'tree' });
      } else if (
        (p === 'glacier' ||
          id === 'mountains' ||
          (w.desert && p !== 'sandDunes') ||
          w.lava ||
          w.underground) &&
        choice > 0.65
      ) {
        const s = p === 'glacier' ? 3.5 + r() * 4 : 1.1;
        if (placement(w, x, z, min(s * 0.7, 1.45), solids, 4)) {
          outcrop(b, x, y, z, s, p === 'glacier' ? 0xa9eaff : w.desert ? 0xc28056 : 0x6b6062, r);
          solids.push({ ...site, hx: s * 0.55, hz: s * 0.55, max: y + s, kind: 'rock' });
        }
      } else if (!b.detail && density > 0.24) {
        for (let n = -1; n <= 1; n++)
          b.part(
            'cone',
            n === 1 ? 0x99b742 : 0x527943,
            x + 0.11 * n,
            y + 0.15,
            z,
            0.14,
            0.43,
            0.13,
            'leaf',
            0,
            n * 0.41,
          );
        if (r() < 0.33) b.part('ball', 0xffc347, x, y + 0.35, z, 0.15, 0.14, 0.15);
      }
    }
}

function floatingGarden(b, x, y, z, size, r) {
  const hero = size > 8;
  b.part('trunk', 0x624b7a, x, y - size * 0.32, z, size * 0.58, size * 0.68, size, 'rock', 0, Math.PI);
  b.part('pole', 0x54b289, x, y, z, size, 0.31, size, 'grass');
  for (let k = 0; k < (hero ? 17 : 9); k++) {
    const a = k * 2.4,
      X = x + 0.409 * size * cos(a),
      Z = z + 0.409 * size * sin(a),
      h = size * (0.22 + 0.24 * r());
    b.part(
      'stone',
      k % 3 ? 0x74558c : 0x826890,
      X,
      y - 0.49 * h,
      Z,
      0.29 * size,
      h,
      0.31 * size,
      'strata',
      a,
    );
    b.part(
      'crown',
      k % 2 ? 0x58bc83 : 0x65ccad,
      X,
      y + 0.035,
      Z,
      0.31 * size,
      0.45,
      0.31 * size,
      'grass',
      a,
    );
    if (b.detail !== 2 && k % 2 === 0) {
      b.part('trunk', 0x2c8175, X, y - h * 0.68, Z, 0.094, h * 1.4, 0.1, 'leaf', a, Math.PI);
      b.part('stone', 0x74ffe4, X, y - h * 1.4, Z, 0.131, 0.296, 0.138, 'light');
    }
  }
  plant(b, 'magicalForest', x, y + 0.16, z, hero ? 5.38 : 2.85, r);
  if (hero && b.detail < 2) {
    for (let n = 0; n < 6; n++)
      b.part(
        'trunk',
        n % 2 ? 0x57b6ea : 0x96e2f6,
        x + size * 0.49 + n * 0.06,
        y - 3.41,
        z - 0.7 + 0.26 * n,
        0.3,
        7.23,
        0.36,
        'water',
        0,
        0.078,
      );
    spray(b, x + size * 0.54, y - 7, z, 'spray', 0xb0ffff, 38);
  }
  if (hero)
    for (const s of [-1, 1]) {
      plant(b, 'magicalForest', x + s * 3.01, y + 0.16, z + 0.22, 3.5, r);
      for (let n = -1; n <= 1; n++)
        b.part(
          'stone',
          0x7ce8f6,
          x + s * 2.11 + n * 0.36,
          y + 0.59,
          z + 2,
          0.62,
          1.97 - abs(n) * 0.67,
          0.6,
          'ice',
          s,
          n * 0.36,
        );
    }
}

function landmarks(w, b, i, j, solids, group, lib) {
  const x = i * SIZE,
    z = j * SIZE,
    p = w.preset,
    r = random(i, j, w.seed);
  if (w.urban && i % 2 === 0) {
    for (const s of [-1, 1]) {
      const X = x + s * 3.13;
      b.box(0xbcc6c3, X, w.bed(z) + 0.059, z, 1.05, 0.14, 26.75, 'concrete');
      if (b.detail < 2) {
        const Y = w.bed(z) + 0.143;
        for (let n = -10; n <= 10; n++) {
          const Z = z + n * 1.26;
          b.box(n % 4 === 0 ? 0xa7afb2 : 0xd4d4ca, X - s * 0.455, Y, Z, 0.15, 0.087, 1.24, 'concrete');
          if (!b.detail && n % 5 === 0) {
            b.box(ink, X - s * 0.224, Y - 0.007, Z, 0.26, 0.019, 0.52);
            for (let t = -2; t <= 2; t++)
              b.box(0x788087, X - s * 0.224, Y + 0.005, Z + t * 0.094, 0.24, 0.026, 0.038, 'patina');
          }
        }
      }
      for (const k of [-12, 0, 12]) {
        const Y = w.bed(z),
          Z = z + k;
        const lean = p === 'ruinedCity' && k === 0 ? -0.83 * s : 0;
        b.beam(ink, [X, Y, Z], [X + lean, Y + 3.76, Z], 0.108);
        b.part('pole', ink, X, Y + 0.44, Z, 0.23, 0.88, 0.23);
        b.beam(ink, [X + lean, Y + 3.7, Z], [X + lean - s * 0.72, Y + 4.02, Z], 0.086);
        b.box(ink, X + lean - s * 0.86, Y + 4, Z, 0.62, 0.12, 0.3);
        b.box(0xffda81, X + lean - s * 0.86, Y + 3.91, Z, 0.52, 0.09, 0.26, 'lamp');
        if (!b.detail) {
          b.shadow(X, Y + 0.129, Z, 0.76, 0.72);
          for (const dy of [0.18, 0.87, 3.65])
            b.part(
              'pole',
              0x758399,
              X + (lean * dy) / 3.76,
              Y + dy,
              Z,
              dy > 1 ? 0.15 : 0.26,
              0.057,
              dy > 1 ? 0.15 : 0.26,
              'patina',
            );
        }
        solids.push({ x: X, z: Z, hx: 0.13, hz: 0.13, min: Y, max: Y + 4 });
      }
      for (let k = -3; k <= 3; k++)
        b.box(0xffefd0, x + k * 0.64, w.bed(z) + 0.072, z + s * 12, 0.34, 0.013, 1.3);
    }
  }
  if (w.underground) {
    b.box(0x4d4551, x, 7.1, z, 32, 1, 32, 'rock');
    const sewer = p === 'sewer',
      mine = p === 'mine',
      cave = p === 'cave';
    for (const s of [-1, 1]) {
      b.box(0x594e53, x + s * 5.1, 3.4, z, 1.3, 7.4, 32, cave ? 'rock' : 'brick');
      solids.push({ x: x + s * 5.1, z, hx: 0.65, hz: 16, min: -2, max: 8 });
      if (sewer) b.beam(0x42817a, [x + s * 4, 2, z - 16], [x + s * 4, 2, z + 16], 0.53);
      if (mine) b.box(0x88868a, x + s * 0.7, 1.37, z, 0.11, 0.11, 32);
      for (let k = -14; k <= 14; k += 4) {
        if (cave) {
          b.part(
            'cone',
            0x918183,
            x + s * (1.5 + r() * 2),
            6,
            z + k,
            0.84,
            1.7 + r() * 2,
            1,
            'rock',
            0,
            Math.PI,
          );
          const X = x + s * 3.76,
            Z = z + k;
          b.part('cone', 0x72d2d8, X, 2, Z, 0.6, 2, 0.6, 'lamp', 0, s * 0.2);
          if (b.detail < 2) {
            b.shadow(X, 1.2, Z, 1.64, 2.22);
            for (let n = -2; n <= 2; n++) {
              const tone = n % 2 ? 0x5c5372 : 0x514b62;
              b.part(
                'stone',
                tone,
                X,
                1.24,
                Z + n * 0.35,
                0.7,
                0.52 + 0.16 * cos(n + k),
                0.66,
                'rock',
                n,
              );
              if (n)
                b.part(
                  'cone',
                  n % 2 ? 0x92d3ea : 0x69acbb,
                  X - 0.17 * s,
                  1.63,
                  Z + n * 0.28,
                  0.29,
                  0.96 + 0.4 * sin(k + n),
                  0.31,
                  'ice',
                  n,
                  0.31 * s,
                  -0.21 * n,
                );
            }
          }
        } else {
          const color = mine ? 0x824e32 : ink;
          if (!b.detail && sewer) {
            b.part(
              'pole',
              0x657079,
              x + s * 4,
              2,
              z + k,
              0.684,
              0.105,
              0.684,
              'patina',
              0,
              0,
              Math.PI / 2,
            );
            for (let n = 0; n < 8; n++) {
              const a = (n * Math.PI) / 4;
              b.part(
                'pole',
                0x8e9596,
                x + s * 4 + 0.299 * cos(a),
                2 + 0.299 * sin(a),
                z + k,
                0.056,
                0.173,
                0.056,
                'wornSteel',
                0,
                0,
                Math.PI / 2,
              );
            }
          }
          b.box(color, x + s * 3.87, 3.82, z + k, 0.35, 5.3, 0.38, mine ? 'wood' : 'patina');
          b.beam(color, [x + s * 3.87, 5.01, z + k], [x + s * 2.55, 6.23, z + k], 0.26, 'plain', 'box');
          if (s > 0) b.box(color, x, 6.27, z + k, 8.1, 0.39, 0.38);
          if (b.detail < 2) {
            for (const dy of [-0.328, 0.328])
              b.box(0x585155, x + s * 3.688, 4 + dy, z + k, 0.36, 0.079, 0.439, 'patina');
            for (const dz of [-0.159, 0.159]) b.box(ink, x + s * 3.5, 4, z + k + dz, 0.021, 0.63, 0.027);
          }
          b.box(sewer ? 0x76edb0 : 0xffcc70, x + s * 3.63, 4, z + k, 0.22, 0.54, 0.33, 'lamp');
        }
      }
    }
    if (mine) for (let k = -16; k < 16; k++) b.box(0x694331, x, 1.28, z + k, 2.2, 0.11, 0.22, 'wood');
  }
  if ((p === 'oasis' || p === 'frozenLake') && b.detail < 2) {
    const frozen = p === 'frozenLake';
    const scatter = random(i, j, w.seed + 771);
    for (let n = 0; n < 390; n++) {
      const X = x + 31.6 * (scatter() - 0.5),
        Z = z + 31.6 * (scatter() - 0.5);
      const Y = w.height(X, Z);
      if (Y < 0.01 || Y > 0.83) continue;
      const scale = 0.2 + 0.62 * scatter();
      if (frozen || n % 4 === 0)
        b.part(
          'stone',
          frozen ? 0xb7daf9 : 0xb88052,
          X,
          Y - 0.09,
          Z,
          scale,
          0.49 * scale,
          0.73 * scale,
          frozen ? 'ice' : 'strata',
          n,
        );
      else {
        b.part('tuft', n % 3 ? 0x76a623 : 0xabbd33, X, Y - 0.05, Z, 0.82, scale + 0.15, 0.77, 'leaf', n);
        if (n % 2 === 0) b.part('trunk', 0xc58029, X, Y + scale, Z, 0.062, 0.27, 0.058, 'thatch');
      }
    }
  }
  if (p === 'waterfalls' && i === 0 && w.channel(0, z - 11) < 1) falls(b, group, lib, z - 11, r, solids);
  if (p === 'floatingIslands' && i === 0 && j === -1) floatingGarden(b, -1, 6.2, -19, 10.5, r);
  if (w.space && i === 0 && j === 0) {
    b.part('globe', 0xd595b1, -7, 6, -13, 9, 9, 9, 'planet');
    for (const radius of [14.3, 19.6])
      b.part('orbit', 0xb394c1, -7, 6, -13, radius, radius, 0.54, 'planet', 0, 0.31, 1.32);
    b.part('orbit', 0xf3cd8a, -7, 6, -13, 17, 17, 1.6, 'light', 0, 0.31, 1.32);
    b.part('globe', 0x9bd6ff, 9, 4, -15, 4, 4, 4, 'planet');
  }
  if (w.lava && i === 0 && j === -1) {
    for (let k = 0; k < 8; k++) {
      const d = 2.86 + 0.71 * k,
        X = 12 + k * 0.5,
        Y = 15 + k * 1.5;
      b.part(
        'canopy',
        k < 2 ? 0x67414a : 0x504052,
        X,
        Y,
        -21,
        d,
        3 + k * 0.42,
        d * 1.12,
        'matte',
        k,
        0.195 * sin(k),
      );
      if (b.detail < 2)
        for (let n = 0; n < 4; n++) {
          const a = n * 1.59 + k * 2.31;
          b.part(
            'canopy',
            k < 2 ? 0x8c5346 : 0x635269,
            X + 0.397 * d * cos(a),
            Y + 0.272 * d * sin(a * 2),
            -21 + 0.36 * d * sin(a),
            0.72 * d,
            0.56 * d,
            0.64 * d,
            'matte',
            a,
            0.24 * cos(a),
          );
        }
    }
    for (let n = 0; n < 57; n++) {
      const a = n * 2.4;
      const radius = 1 + r() * 3,
        d = 0.036 + 0.106 * r();
      b.part(
        'stone',
        n % 2 ? 0xffbc56 : 0xff5012,
        12 + cos(a) * radius,
        15.86 + r() * 5.2,
        -21 + sin(a) * radius,
        d,
        0.18 + d,
        d,
        'light',
        0,
        0.3 * sin(a),
      );
    }
    // The channels sit on the same analytic slope as the crater.
    for (let k = 0; k < 9; k++) {
      let previous;
      const length = 6.5 + 6 * r();
      for (let t = 0; t <= 24; t++) {
        const a = k * 0.6981 + 0.103 * sin(k + t * 0.48),
          d = 0.6 + (length * t) / 24;
        const X = 12 + cos(a) * d,
          Z = -21 + sin(a) * d;
        const current = [X, w.height(X, Z) + 0.16, Z];
        if (previous) b.beam(t % 4 ? 0xff5612 : 0xffbb28, previous, current, 0.39 - 0.009 * t, 'light');
        previous = current;
      }
    }
    b.part('pole', 0xff8628, 12, w.height(12, -21) + 0.058, -21, 2.56, 0.58, 2.56, 'light');
  }
  if (w.journey && i === 0 && j === -6) {
    const X = -6,
      Z = -183;
    lighthouseBase(w, b, X, Z, r);
    b.part('pole', 0x685355, X, 2.01, Z, 5.4, 1.46, 5.4, 'brick');
    for (let k = 0; k < 5; k++) {
      const d = 3.8 - 0.28 * k;
      b.part('pole', k % 2 ? 0xc54b35 : cream, X, 3.42 + 1.44 * k, Z, d, 1.46, d, 'brick');
      b.box(ink, X, 3.42 + 1.44 * k, Z + d / 2, 0.32, 0.62, 0.12);
    }
    b.part('pole', ink, X, 10.05, Z, 3.57, 0.26, 3.57);
    b.part('pole', 0xffdc7c, X, 10.94, Z, 2.16, 1.6, 2.16, 'lamp');
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      b.part('pole', ink, X + 1.08 * cos(a), 10.95, Z + 1.08 * sin(a), 0.082, 1.65, 0.082);
    }
    b.part('cone', 0xb84030, X, 12.34, Z, 3.65, 1.62, 3.65, 'slate');
    b.part('ball', 0xffdb83, X, 13.26, Z, 0.44, 0.44, 0.44);
    solids.push({ x: X, z: Z, hx: 2.54, hz: 2.54, min: 0, max: 13.4 });
  }
  if ((w.marine && !w.sub) || w.coast || (w.journey && z <= -128)) {
    const hero = i === 0 && ((p === 'openSea' && j === 0) || (w.journey && j === -6));
    const X = hero ? x + (w.journey ? 4 : 9) : x + 12 * r() - 6,
      Z = hero ? z + (w.journey ? 12 : -6) : z + 22 * r() - 11;
    if (w.height(X, Z) < -1 && (hero || r() > 0.48) && (!w.journey || abs(X) > 3)) {
      sailboat(b, group, lib, X, Z);
      solids.push({ x: X, z: Z, hx: 2.05, hz: 0.74, min: -0.3, max: 4.62 });
    }
  }
}
const cream = 0xffe5ae;
// Decorative geometry never consumes placement randomness or registers solids.
function dressing(w, b, i, j, solids) {
  if (b.detail === 2 || w.interior || w.journey) return;
  const x = i * SIZE,
    z = j * SIZE,
    r = random(i, j, w.seed + 9367),
    p = w.preset;
  if (w.space) {
    if (!i && !j) station(b);
    return;
  }
  if (p === 'floatingIslands') return;
  if (w.underground) {
    if (!i) industrial(w, b, x, z, r);
    return;
  }
  if (w.marine || w.coast || w.river || p === 'floodedTown') return waters(w, b, x, z, r);
  if (p === 'farmland' || p === 'riceFields') fields(w, b, x, z, solids, r);
  if (i % 2) return;
  if (
    w.road &&
    !w.paved &&
    !w.snow &&
    !['medievalTown', 'ancientCivilization', 'enchantedKingdom'].includes(p)
  )
    tracks(w, b, x, z);
  if (towns[p] && !['farmland', 'countryside'].includes(p)) streets(w, b, x, z, solids, r);
  else if (p !== 'riceFields' && p !== 'farmland') wilds(w, b, x, z, r, solids);
}

export function createTile(w, lib, i, j, detail) {
  const group = new T.Group(),
    solids = [],
    b = batch(lib, detail);
  group.name = 'Tile ' + i + ',' + j;
  group.userData = { i, j, detail, solids };
  if (w.checkpoint) {
    harvestTile(w, group, lib, b, i, j, solids);
    b.finish(group);
    return group;
  }
  const surfaceAt = terrain(w, group, lib, b, i, j);
  if (w.location) {
    b.finish(group);
    return group;
  }
  if ((w.interior || w.journey) && i === 0 && j === 0) {
    if (w.house) {
      furnishHouse(b, group, solids, w.preset);
      entrance(b, w, solids);
    } else home(b, solids, group);
  }
  verge(w, b, i, j);
  group.userData.buildings = [];
  town(w, b, i, j, solids, group.userData.buildings);
  vegetation(w, b, i, j, solids);
  landmarks(w, b, i, j, solids, group, lib);
  dressing(w, b, i, j, solids);
  groundContacts(group);
  if (surfaceAt) dressGround(w, b, i, j, solids, surfaceAt);
  b.finish(group);
  return group;
}
