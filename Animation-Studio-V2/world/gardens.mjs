import { random, SIZE } from './land.mjs';
import { plant } from './flora.mjs';
const { cos, sin } = Math;
const wood = 0x75432b,
  metal = 0x34424a;
export const pathStart = -2.62,
  pathEnd = -12.11;
export function entrance(b, w, solids) {
  const { part, box, beam, detail } = b;
  const Y = w.bed(0),
    kubo = w.preset === 'bahayKubo',
    cabin = w.preset === 'mountainCabin',
    urban = w.preset === 'studioApartment';
  const rng = random(0, 0, w.seed + 835);
  const trim = kubo || cabin ? wood : urban ? metal : 0xf8dbaf;
  const start = kubo ? pathStart : -1.56;
  const count = kubo ? 14 : 16,
    length = (start - pathEnd) / count;
  box(0x927852, 0, Y + 0.013, (start + pathEnd) / 2, 2.18, 0.026, start - pathEnd, 'sand');
  for (let k = 0; k < count; k++) {
    const z = start - (k + 0.5) * length;
    for (const s of [-1, 1]) {
      const c = [0xb3a288, 0xc9bca3, 0xc1a985][Math.floor(rng() * 3)];
      box(
        kubo ? 0xbc8650 : c,
        s * 0.504,
        Y + 0.031,
        z,
        0.98,
        0.049,
        length - 0.038,
        kubo ? 'wood' : 'rock',
        rng() * 0.025,
      );
    }
  }
  for (const s of [-1, 1]) {
    const X = s * 4.3;
    // Surround the yard without blocking the path or the side entrances.
    solids.push({ x: X, z: -6.1, hx: 2.65, hz: 0.125, min: Y, max: Y + 1.34, kind: 'fence' });
    for (let k = 0; k <= 12; k++) {
      const x = s * (1.76 + 0.42 * k);
      const h = k % 6 ? 0.88 : 1.17;
      box(trim, x, Y + h / 2, -6.1, k % 6 ? 0.14 : 0.21, h, 0.15, 'wood');
      if (k % 6 === 0) {
        box(trim, x, Y + h, -6.1, 0.285, 0.096, 0.27);
        if (!k) {
          part('pole', metal, x, Y + h + 0.11, -6.1, 0.14, 0.17, 0.14);
          box(0xffce83, x, Y + h + 0.32, -6.1, 0.22, 0.3, 0.22, 'lamp');
          part('cone', metal, x, Y + h + 0.57, -6.1, 0.47, 0.21, 0.47);
          for (const j of [-1, 1]) box(metal, x + j * 0.11, Y + h + 0.32, -6.23, 0.027, 0.321, 0.029);
        }
      }
    }
    for (const h of [0.29, 0.75]) box(trim, X, Y + h, -6, 5.18, 0.091, 0.086, 'wood');
    const x = s * 5.82,
      z = -2.86;
    plant(
      b,
      kubo ? 'philippineProvince' : cabin ? 'snowyForest' : 'village',
      x,
      Y,
      z,
      cabin ? 6.58 : 5.94,
      rng,
    );
    solids.push({ x, z, hx: 0.23, hz: 0.23, min: Y, max: Y + 6, kind: 'tree' });
    if (detail === 2) continue;
    for (const n of [0, 1, 2]) {
      const Z = -0.69 - n * 2.32;
      for (let k = 0; k < 12; k++) {
        const X = s * (n === 1 ? 1.6 + rng() * 0.44 : 2.34 + k * 0.213),
          p = n === 1 ? -2.19 - rng() * 3.16 : Z - rng() * 0.68;
        const h = 0.25 + rng() * 0.43;
        part('tuft', k % 2 ? 0x528230 : 0x83ae47, X, Y, p, 0.8, h, 0.78, 'leaf', rng() * 6);
        if (k % 2 === 0) part('canopy', 0x498046, X, Y + 0.29, p, 0.87, h, 0.7, 'leaf');
        const color = [0xffb735, 0xf26751, 0xffefc2, 0xff7878][(n + k) % 4];
        for (let j = 0; j < 4; j++) {
          const a = j * 1.57;
          part(
            'ball',
            color,
            X + 0.052 * cos(a),
            Y + h + 0.037,
            p + 0.052 * sin(a),
            0.127,
            0.115,
            0.131,
          );
        }
        part('ball', 0xf7c242, X, Y + h + 0.084, p, 0.082, 0.078, 0.085);
        beam(0x597235, [X, Y, p], [X, Y + h, p], 0.019);
      }
    }
  }
}

// Short patches share the tile's existing instance buckets. Use a separate
// deterministic stream so no plant, building or path changes position.
export function dressGround(w, b, i, j, solids, surfaceAt) {
  if (w.urban || w.underground || b.detail === 2) return;
  const rng = random(i, j, w.seed + 12031);
  const dry = w.desert || w.lava,
    magic = w.group === 'Fantasy';
  const stones = w.sub
    ? [0x78a9a6, 0xc9ba95]
    : w.snow
      ? [0x96b3d1, 0xd7e0ea]
      : w.lava
        ? [0x403649, 0x785548]
        : w.preset === 'alienPlanet'
          ? [0x9c5587, 0xab759d]
          : dry
            ? [0xb48768, 0x966a57]
            : [0x867c70, 0xb2aba0];
  const herbs = magic
    ? [0x3c9790, 0x679697, 0x8e72ab]
    : w.sub
      ? [0x2b857b, 0x439b86, 0x499958]
      : w.tropical
        ? [0x3b7e45, 0x57944a, 0x749942]
        : [0x567934, 0x739440, 0x90a751];
  for (let n = 0; n < (b.detail ? 20 : 98); n++) {
    const cx = i * SIZE + (rng() - 0.5) * (SIZE - 2),
      cz = j * SIZE + (rng() - 0.5) * (SIZE - 2);
    const type = rng();
    const count = 2 + Math.floor(rng() * 5);
    for (let t = 0; t < count; t++) {
      const angle = rng() * Math.PI * 2,
        spread = rng() * 0.78;
      const x = cx + cos(angle) * spread,
        z = cz + sin(angle) * spread;
      const yaw = 6.28 * rng(),
        scale = 0.65 + rng() * 0.77;
      if (w.lane(x, z) < w.halfWidth + 0.42) continue;
      if ((w.interior || w.journey) && Math.abs(x) < 8 && z > (w.house ? -12 : -3) && z < 13) continue;
      if (solids.some((s) => Math.abs(s.x - x) < s.hx + 0.16 && Math.abs(s.z - z) < s.hz + 0.16))
        continue;
      const { y, dx, dz } = surfaceAt(x, z);
      if ((w.water && !w.sub && y < 0.06) || dx * dx + dz * dz > 0.5) continue;
      const sand = (w.marine && !w.sub) || (w.water && !w.sub && y < 0.61);
      if (
        type < 0.19 ||
        dry ||
        sand ||
        w.snow ||
        w.preset === 'alienPlanet' ||
        (w.preset === 'mountains' && y > 12)
      ) {
        if (t > 2 && type > 0.19) continue;
        const d = (sand ? 0.086 : dry ? 0.157 : 0.103) * scale;
        b.part('stone', stones[t % 2], x, y + 0.009, z, d, d * 0.53, d * 0.8, 'rock', yaw);
      } else if (type < 0.37 && !w.sub) {
        const roll = Math.atan(dx * cos(yaw) - dz * sin(yaw));
        const tilt = -Math.atan((dx * sin(yaw) + dz * cos(yaw)) * cos(roll));
        b.part(
          'litter',
          magic ? 0xc191de : [0xaf773d, 0xc39d48, 0x89683e][t % 3],
          x,
          y + 0.009,
          z,
          0.174 * scale,
          0.108 * scale,
          0.089 * scale,
          'matte',
          yaw,
          roll,
          tilt,
        );
      } else {
        const d = scale * (w.sub ? 0.69 : 0.46);
        b.part('tuft', herbs[t % 3], x, y - 0.014, z, d, d * (0.28 + type * 0.24), d, 'leaf', yaw);
      }
    }
  }
}

// A low strip of grass and gravel, sampled in world space and kept outside the traffic lane.
export function verge(w, b, i, j) {
  if (!w.road || w.paved || w.underground || w.snow || i % 2 || b.detail === 2) return;
  const r = random(i, j, w.seed + 9921);
  for (let k = 0; k < 32; k++) {
    const z = j * 32 - 16 + k + 0.5;
    if (
      (w.journey && (z > -0.1 || z < -123)) ||
      (w.house && i === 0 && j === 0) ||
      w.bridge(i * 32 + w.center(z), z)
    )
      continue;
    const sand = w.desert || w.district(0, z) === 'beach';
    for (const s of [-1, 1]) {
      const X = i * 32 + w.center(z) + s * w.halfWidth;
      for (let t = 0; t < (b.detail ? 2 : 6); t++) {
        const x = X + s * (0.08 + r() ** 2 * 1.23),
          Z = z + r() - 0.5;
        const y = w.height(x, Z);
        if (y < 0.17 || w.lane(x, Z) < w.halfWidth + 0.06) continue;
        if (sand || r() < 0.3) {
          const d = 0.062 + 0.18 * r();
          b.part(
            'stone',
            r() > 0.55 ? 0xc3a378 : 0x988373,
            x,
            y + 0.02,
            Z,
            d,
            0.55 * d,
            1.2 * d,
            'rock',
            r() * 6,
          );
        } else {
          const h = 0.12 + r() * 0.29;
          b.part('tuft', r() > 0.5 ? 0x589033 : 0x8fac4d, x, y, Z, 0.52, h, 0.51, 'leaf', r() * 6);
          if (r() < 0.15)
            b.part(
              'ball',
              [0xffda65, 0xfff5ee, 0xff4f30, 0x6485ff][Math.floor(r() * 4)],
              x,
              y + h * 0.85,
              Z,
              0.105,
              0.088,
              0.096,
            );
        }
      }
    }
  }
}
