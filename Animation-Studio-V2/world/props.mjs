// Shared decorative props. All dimensions use metres and the supplied
// coordinates are the base of the object. Keep the caller's layout RNG intact.
export const iron = 0x334155,
  oak = 0x875237,
  cream = 0xffe3ad,
  brass = 0xca8930;
const { PI, sin, cos } = Math;
export function crate(b, x, y, z, s = 0.68) {
  b.shadow(x, y, z, s * 1.7, s * 1.7);
  b.box(0xc29158, x, y + s * 0.5, z, s, s, s, 'wood');
  for (const end of [-1, 1]) {
    const Z = z + end * s * 0.506;
    for (const k of [-1, 1])
      b.box(oak, x + s * 0.44 * k, y + 0.5 * s, z, s * 0.09, s * 1.025, s * 1.06, 'wood');
    b.box(oak, x, y + s * 0.5, Z, s * 1.19, s * 0.096, 0.04, 'wood', 0, 0.75 * end);
    b.box(cream, x + 0.16 * s, y + s * 0.67, Z + end * 0.028, 0.27 * s, 0.27 * s, 0.016);
    for (const k of [-1, 1]) {
      const X = x + s * (0.16 + k * 0.056);
      b.box(iron, X, y + 0.67 * s, Z + end * 0.041, 0.014, 0.126 * s, 0.012);
      b.box(iron, X, y + 0.72 * s, Z + end * 0.042, 0.046, 0.029, 0.013);
    }
  }
}
export function barrel(b, x, y, z, c = 0x3c7688, s = 0.82) {
  b.shadow(x, y, z, s * 1.21, s * 1.19);
  b.part('pole', c, x, y + 0.5 * s, z, 0.73 * s, s, 0.73 * s, 'patina');
  for (const f of [0.06, 0.32, 0.76, 0.978])
    b.part('pole', iron, x, y + s * f, z, 0.775 * s, 0.044 * s, 0.775 * s);
  b.part('pole', brass, x + s * 0.18, y + s, z, 0.12 * s, 0.062 * s, 0.12 * s);
}
export function lamp(b, x, y, z, c = 0xffb452, s = 1) {
  b.part('pole', iron, x, y + 0.04 * s, z, 0.32 * s, 0.08 * s, 0.32 * s);
  b.part('pole', c, x, y + 0.24 * s, z, 0.228 * s, 0.35 * s, 0.228 * s, 'lamp');
  b.part('cone', iron, x, y + 0.49 * s, z, 0.427 * s, 0.201 * s, 0.427 * s);
  for (const sign of [-1, 1])
    b.box(iron, x + sign * 0.119 * s, y + 0.242 * s, z, 0.025 * s, 0.39 * s, 0.032 * s);
}
export function fence(b, x, y, z, length, picket = false, alongX = false) {
  const c = picket ? 0xfff1dc : oak;
  const at = (a, Y, w, h, d) =>
    b.box(
      c,
      x + (alongX ? a : 0),
      y + Y,
      z + (alongX ? 0 : a),
      alongX ? w : d,
      h,
      alongX ? d : w,
      'wood',
    );
  const count = Math.ceil(length / (picket ? 0.235 : 1.36));
  for (let n = 0; n <= count; n++) {
    const offset = length * (n / count - 0.5),
      end = n === 0 || n === count;
    at(offset, end ? 0.554 : 0.46, 0.118, end ? 1.108 : 0.92, 0.124);
    at(offset, end ? 1.11 : 0.92, 0.14, 0.055, 0.142);
  }
  for (const Y of [0.29, 0.71]) at(0, Y, length, 0.095, 0.087);
}
export function cable(b, a, d, sag = 0.45, width = 0.024, c = 0x282639) {
  let previous = a;
  const steps = b.detail ? 5 : 10;
  for (let n = 1; n <= steps; n++) {
    const t = n / steps,
      next = a.map((v, k) => v + (d[k] - v) * t - (k === 1 ? 4 * sag * t * (1 - t) : 0));
    b.beam(c, previous, next, width, 'matte', 'box');
    previous = next;
  }
}
export function fern(b, x, y, z, s = 1, c = 0x477d3e) {
  b.shadow(x, y, z, 0.91 * s, 0.91 * s);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4 + x,
      r = s * (0.18 + 0.067 * sin(i));
    b.part(
      'ball',
      i % 3 ? c : 0x7e9d46,
      x + r * cos(a),
      y + s * 0.221,
      z - r * sin(a),
      s * 0.132,
      s * 0.593,
      s * 0.074,
      'leaf',
      a,
      -0.47 - 0.18 * (i % 4),
    );
  }
}
export function puddle(b, x, y, z, s = 1) {
  for (let n = 0; n < 3; n++)
    b.part(
      'disk',
      0x658193,
      x + n * s * 0.21,
      y + 0.009 + n * 0.002,
      z + 0.17 * s * sin(n),
      0.72 * s,
      1,
      0.48 * s,
      'water',
      n * 0.6,
    );
}
export function sign(b, x, y, z, c = 0x276b72, dir = 1) {
  b.shadow(x, y, z, 0.78, 0.59);
  b.part('pole', iron, x, y + 1.03, z, 0.093, 2.06, 0.093);
  b.box(cream, x, y + 1.79, z, 1.036, 0.52, 0.082);
  b.box(c, x, y + 1.79, z + 0.045, 0.964, 0.462, 0.026);
  b.box(cream, x, y + 1.79, z + 0.061, 0.53, 0.069, 0.021);
  for (const k of [-1, 1])
    b.box(
      cream,
      x + dir * 0.198,
      y + 1.79 + 0.076 * k,
      z + 0.062,
      0.243,
      0.072,
      0.023,
      'plain',
      0,
      -k * dir * 0.71,
    );
}
export function spray(b, x, y, z, kind, c, count = 16, span = 1, scale = 1) {
  for (let i = 0; i < count; i++) {
    const a = 2.4 * i,
      rad = span * Math.sqrt((i + 0.5) / count),
      d = scale * (kind === 'spray' ? 0.113 : 0.047) * (1 + 0.46 * cos(i * 6.9));
    b.part(
      'ball',
      c,
      x + rad * cos(a),
      y + scale * (0.43 + 0.41 * sin(i * 3.71)),
      z + rad * sin(a),
      d,
      d,
      d,
      kind,
    );
  }
}
export function tire(b, x, y, z, s) {
  b.part('ring', 0x202434, x, y, z, s, s, s * 1.15, 'matte', PI / 2);
  b.part('pole', 0x8fa0ae, x, y, z, 0.59 * s, 0.26 * s, 0.59 * s, 'patina', 0, PI / 2);
  b.shadow(x, y - s * 0.5, z, s * 0.81, s * 1.52);
}
export function awning(b, x, y, z, w, side, tone) {
  for (let i = 0; i < 7; i++) {
    const c = i % 2 ? tone : cream,
      Z = z + ((i - 3) * w) / 7;
    b.box(c, x + side * 0.42, y, Z, 0.99, 0.074, w / 7 + 0.004, 'linen', 0, -side * 0.25);
    b.box(c, x + side * 0.882, y - 0.188, Z, 0.058, 0.191, w / 7, 'linen');
  }
}
