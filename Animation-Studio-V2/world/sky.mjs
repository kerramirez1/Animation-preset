import * as T from 'three';
import { hash, smooth, clamp } from './land.mjs';

const { PI, cos, sin, max, floor } = Math;
// Latitude-longitude sky. Sampling a periodic noise field on the hemisphere
// keeps the cloud layer continuous when looking around the whole set.
const W = 1536,
  H = 768;
// Share linear HDR radiance between the visible dome and the smaller PMREM source.
export const cloudBoost = Object.freeze(new T.Vector3(2.12, 1.54, 1.02));
export function lightCloud(color, gain = 1) {
  const weight = gain * smooth(0.64, 0.88, Math.min(color.r, color.g)) * smooth(0.36, 0.5, color.b);
  color.r *= 1 + cloudBoost.x * weight;
  color.g *= 1 + cloudBoost.y * weight;
  color.b *= 1 + cloudBoost.z * weight;
  return color;
}
let recent;
export function daylight(
  seed,
  top,
  horizon,
  direction,
  dusk,
  summer = false,
  layer = 'clear',
  night = false,
) {
  // Reuse only the latest CPU panorama across shots. Each world owns its GPU texture.
  const key = [
    seed,
    top.getHex(),
    horizon.getHex(),
    ...direction.toArray(),
    dusk,
    summer,
    layer,
    night,
  ].join('/');
  if (recent?.key !== key)
    recent = { key, texels: panorama(seed, top, horizon, direction, dusk, summer, layer, night) };
  const t = new T.DataTexture(recent.texels, W, H);
  t.name = layer === 'submerged' ? 'Submerged' : 'Daylight';
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = T.RepeatWrapping;
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
function panorama(seed, top, horizon, direction, dusk, summer = false, layer = 'clear', night = false) {
  const n = 256;
  const values = Float32Array.from({ length: n * n }, (_, i) => hash(i % n, i >> 8, seed));
  const texels = new Uint8Array(W * H * 4);
  function sample(x, z) {
    const X = floor(x),
      Z = floor(z),
      a = x - X,
      b = z - Z;
    const i = X & 255,
      j = (X + 1) & 255,
      r = (Z & 255) * n,
      t = ((Z + 1) & 255) * n;
    const dx = a * a * (3 - 2 * a),
      dz = b * b * (3 - 2 * b);
    return (
      (1 - dz) * ((1 - dx) * values[i + r] + dx * values[j + r]) +
      dz * ((1 - dx) * values[i + t] + dx * values[j + t])
    );
  }
  function field(x, z) {
    let f = 0,
      amp = 0.511;
    for (let k = 0; k < 6; k++) {
      f += amp * sample(x, z);
      const X = x;
      x = 1.6 * x + 1.22 * z;
      z = 1.6 * z - 1.22 * X;
      amp *= 0.5;
    }
    return f;
  }
  // Angular cloud banks. Overlapping lobes share one lit crest and a
  // cool underside. Work in azimuth so they wrap across the panorama seam.
  const banks = [];
  if (summer) {
    for (let i = 0; i < 12; i++) {
      const a = ((i + hash(i, 4, seed) * 0.48) * PI) / 6,
        h = 0.129 + 0.19 * hash(i, 12, seed);
      for (let j = -2; j <= 2; j++) {
        const size = (0.076 + 0.115 * hash(i, j, seed)) * (1 - 0.16 * Math.abs(j));
        banks.push([a + j * 0.105, h + 0.38 * size, size]);
      }
    }
  }
  // Lower, smaller banks behind the sunlit foreground layer break up
  // long empty strips of sky in low-angle portrait shots.
  if (summer) {
    for (let i = 0; i < 14; i++) {
      const a = ((i + 0.57 * hash(i, 73, seed)) * PI) / 7;
      const h = 0.084 + 0.06 * hash(i, 74, seed);
      for (let j = -1; j <= 1; j++)
        banks.push([a + j * 0.07, h + 0.016 * cos(j * 1.9), 0.052 + 0.043 * hash(i, j, seed + 75)]);
    }
  }
  const columns =
    summer &&
    Array.from({ length: W }, (_, i) => {
      const angle = ((i + 0.5) * PI * 2) / W;
      const lobes = [];
      for (const [center, height, size] of banks) {
        const dx = 2 * sin(0.5 * (center - angle));
        if (Math.abs(dx) < size * 1.44) lobes.push([dx * dx * 0.82, height, size]);
      }
      return lobes;
    });
  // Projected horizon bands sit behind the streamed tiles. All frequencies
  // are periodic in azimuth, including at the seam of the equirectangular map.
  const ridges = Array.from({ length: W }, (_, i) => {
    const a = ((i + 0.5) * 2 * PI) / W,
      sector = Math.floor(i / 12);
    const roll = 0.05 + 0.018 * sin(4 * a) + 0.012 * sin(11 * a + seed) + 0.008 * sin(19 * a);
    const tower = 0.031 + 0.093 * hash(sector, 4, seed);
    const forest = 0.009 * hash(i >> 1, 13, seed);
    const far =
      layer === 'islands'
        ? max(0, roll - 0.043)
        : layer === 'peaks'
          ? roll * 1.83 + 0.052 * (1 - Math.abs(sin(17 * a))) + 0.021 * (1 - Math.abs(sin(41 * a)))
          : layer === 'mesa' || layer === 'canyon'
            ? Math.round(roll * 62) / 52
            : layer === 'skyline'
              ? tower
              : roll * 1.37;
    const near =
      layer === 'woods' ? roll * 0.55 + forest : layer === 'skyline' ? tower * 0.58 : far * 0.51;
    return [far, near];
  });
  const ridgeColor = new T.Color(
    night
      ? 0x191930
      : dusk
        ? 0x503567
        : layer === 'mesa'
          ? 0xb57e62
          : layer === 'woods'
            ? 0x418793
            : 0x527eae,
  );
  const shade = new T.Color(night ? 0x35345b : summer ? 0x96afd8 : dusk ? 0x633960 : 0x89afd4),
    lit = new T.Color(night ? 0x898ac4 : summer ? 0xffecd6 : dusk ? 0xffb55a : 0xfffdf6);
  const sky = new T.Color(),
    cloud = new T.Color(),
    halo = new T.Color(night ? 0xb5cafa : dusk ? 0xff821a : 0xfff3c2);
  for (let j = 0; j < H; j++) {
    const v = ((j + 0.5) / H - 0.5) * PI,
      h = sin(v),
      r = cos(v);
    if (h < -0.035 && layer !== 'nebula' && layer !== 'floating') {
      const c = horizon.getHex();
      const start = 4 * j * W;
      texels.set([c >> 16, (c >> 8) & 255, c & 255, 255], start);
      for (let n = 1; n < W; n *= 2)
        texels.copyWithin(start + 4 * n, start, start + 4 * Math.min(n, W - n));
      continue;
    }
    for (let i = 0; i < W; i++) {
      const a = ((i + 0.5) / W) * PI * 2,
        x = -cos(a) * r,
        z = sin(a) * r;
      const s = max(0, x * direction.x + h * direction.y + z * direction.z);
      sky.copy(horizon).lerp(top, smooth(-0.035, 0.76, h) ** 0.68);
      if (dusk) sky.lerp(top, smooth(.04, .52, h) * .86);
      if (layer === 'nebula') {
        const drift = field(3 * x + 4 * h, 4 * z - 2 * h);
        const band = Math.abs(h + 0.32 * x - 0.18 * z + 0.68 * (drift - 0.5));
        const dust = field(12 * x + 6 * z, 18 * h + drift * 4);
        sky.copy(top).lerp(horizon, 0.43);
        sky.lerp(shade, 0.58 * (1 - smooth(0.01, 0.55, band)));
        cloud.set(0x573274).lerp(lit, smooth(0.42, 0.74, dust) * 0.63);
        sky.lerp(cloud, (1 - smooth(0, 0.29, band)) * smooth(0.22, 0.7, drift));
        if (hash(i, j, seed) > 0.99945) sky.lerp(lit, 0.77);
      } else if (layer === 'floating' && h < 0) {
        const billow = field((4 * x) / (0.1 - h), (4 * z) / (0.1 - h));
        sky.lerp(shade, 0.63 * smooth(0, 0.7, -h));
        sky.lerp(lit, smooth(0.27, 0.67, billow) * smooth(0, 0.12, -h));
      } else if (layer === 'submerged') {
        // Ripple bands seen from below, fading into the water's horizon.
        const crest = field(11 * x + 1.2 * sin(17 * z), 23 * z + 2 * sin(8 * x));
        const shafts = 0.5 + 0.5 * cos(32 * a + 2.3 * sin(11 * a) + 2 * h);
        const light =
          smooth(0, 0.52, h) * (0.63 + 0.37 * crest) +
          0.14 * shafts ** 4 * smooth(0, 0.19, h) * (1 - smooth(0.31, 0.95, h));
        sky.copy(horizon).lerp(top, clamp(light));
        sky.lerp(lit, 0.42 * smooth(0.49, 0.96, h) * smooth(0.47, 0.78, crest));
      } else if (summer) {
        sky.copy(horizon).lerp(top, smooth(0, 0.3, h) ** 0.46);
        if (h > 0.032 && h < 0.68) {
          // Blend two periodic charts so the noise never stretches into
          // vertical streaks when one chart turns edge-on to the camera.
          const veil = field(9 * x, 10 * h) * z * z + field(9 * z, 10 * h) * x * x;
          sky.lerp(
            shade,
            0.12 * smooth(0.41, 0.69, veil) * smooth(0.055, 0.17, h) * (1 - smooth(0.4, 0.68, h)),
          );
          const edge =
            ((field(31 * x, 33 * h) * z * z + field(31 * z, 33 * h) * x * x) / (r * r) - 0.5) * 0.043;
          let density = -1,
            highlight = -1;
          for (const [dx, center, size] of columns[i]) {
            const dy = h - center;
            const d = size - Math.sqrt(dx + dy * dy * 1.3);
            density = max(density, d);
            highlight = max(highlight, d + dy * 0.9 - size * 0.8);
          }
          const light = smooth(-0.056, 0.023, highlight + edge * 1.5);
          cloud.copy(shade).lerp(lit, light);
          sky.lerp(cloud, smooth(-0.008, 0.011, density + edge) * smooth(0.035, 0.092, h));
        }
        sky.lerp(halo, 0.17 * s ** 10 + 0.52 * s ** 90);
        sky.lerp(lit, 0.96 * s ** 940);
      } else if (h > 0) {
        const px = (4 * x) / (h + 0.14),
          pz = (4 * z) / (h + 0.14);
        const density = field(px, pz);
        if (density > 0.46) {
          const light = clamp(
            0.78 +
              4 * (density - field(px - 0.18 * direction.x, pz - 0.18 * direction.z)) -
              0.64 * (density - 0.52),
          );
          cloud.copy(shade).lerp(lit, light);
          sky.lerp(cloud, smooth(0.46, 0.66, density) * smooth(0.02, 0.18, h) * (night ? 0.32 : 0.94));
        }
        sky.lerp(halo, (night ? 0.26 : 1) * (0.28 * s ** 8 + 0.54 * s ** 90));
        sky.lerp(lit, 0.96 * s ** 940);
      }
      if (layer !== 'nebula' && layer !== 'clear' && layer !== 'submerged' && h > 0 && h < 0.24) {
        const [far, near] = ridges[i];
        const amount =
          0.21 * (1 - smooth(far, far + 0.005, h)) + 0.27 * (1 - smooth(near, near + 0.005, h));
        sky.lerp(ridgeColor, amount * smooth(0, 0.016, h));
      }
      const k = 4 * (i + j * W);
      sky.convertLinearToSRGB();
      texels[k] = 255 * sky.r;
      texels[k + 1] = 255 * sky.g;
      texels[k + 2] = 255 * sky.b;
      texels[k + 3] = 255;
    }
  }
  return texels;
}
