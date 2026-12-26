import { iron, cream, oak, brass, lamp, barrel, crate, fern, cable } from './props.mjs';
const { PI, abs } = Math;

// Local +Z faces the street. All components, including diagonal braces,
// are transformed into the same instance batches as the surrounding tile.
export function frame(b, x, y, z, angle = 0) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const point = ([u, h, v]) => [x + c * u + s * v, y + h, z + c * v - s * u];
  function part(shape, color, u, h, v, w, H, d, kind, yaw = 0, roll = 0, tilt = 0) {
    b.part(
      shape,
      color,
      x + c * u + s * v,
      y + h,
      z + c * v - s * u,
      w,
      H,
      d,
      kind,
      angle + yaw,
      roll,
      tilt,
    );
  }
  return {
    detail: b.detail,
    mood: b.mood,
    part,
    box: (...args) => part('box', ...args),
    beam: (color, a, d, ...args) => b.beam(color, point(a), point(d), ...args),
    shadow: (u, h, v, w, d) => part('shadow', 0x1b2440, u, h + 0.008, v, w, 1, d, 'shade'),
  };
}
function railing(b, x, y, z, w, trim) {
  for (const s of [-1, 1])
    b.box(trim, x + s * (w * 0.5 - 0.044), y + 0.459, z, 0.089, 0.94, 0.092, 'wood');
  b.box(trim, x, y + 0.917, z, w + 0.093, 0.096, 0.109, 'wood');
  for (let n = -2; n <= 2; n++) b.box(trim, x + n * w * 0.155, y + 0.443, z, 0.043, 0.88, 0.049, 'wood');
}
function windowBay(b, p, x, y, z, w, h, level, index, front) {
  const frame = p.trim,
    ruin = p.family === 'ruins',
    arch = p.windows === 'arch';
  const seed = (p.variation + level * 0.397 + index * 0.671) % 1;
  const broken = ruin && seed < 0.67;
  const lit = !ruin && b.mood !== 'morning' && seed < (b.mood === 'night' ? 0.79 : 0.44);
  const bay = front && p.windows === 'bay' && !level;
  const Z = z + (bay ? 0.24 : 0);
  const color = broken
    ? 0x292635
    : lit
      ? 0xffbd64
      : p.family === 'future'
        ? 0x42b7d0
        : p.urban
          ? 0x4487ab
          : 0x578f9e;
  if (arch) b.part('arch', frame, x, y + h * 0.44, Z + 0.061, w + 0.16, w * 0.752, 1.575, 'rock');
  b.box(frame, x, y, z + (bay ? 0.167 : 0.049), w + 0.13, h + 0.156, bay ? 0.346 : 0.118);
  b.box(color, x, y, Z + 0.116, w, h, 0.058, lit ? 'lamp' : 'glass');
  if (b.detail) return;
  b.box(p.urban ? iron : cream, x, y - h / 2 - 0.079, Z + 0.091, w + 0.232, 0.104, 0.211);
  if (p.windows !== 'ribbon') {
    b.box(frame, x, y, Z + 0.156, 0.049, h, 0.042);
    b.box(frame, x, y + 0.19 * h, Z + 0.156, w, 0.048, 0.042);
  }
  if (p.windows === 'capiz')
    for (const s of [-1, 1]) {
      b.box(cream, x + s * w * 0.272, y, Z + 0.154, 0.028, h, 0.04);
      b.box(cream, x, y + s * h * 0.33, Z + 0.154, w, 0.028, 0.04);
    }
  if (broken || p.windows === 'patched')
    for (const s of [-1, 1])
      b.box(
        s < 0 ? oak : 0xa38262,
        x,
        y + s * h * 0.137,
        Z + 0.199 + s * 0.029,
        w + 0.129,
        0.162,
        0.058,
        'wood',
        0,
        s * 0.46,
      );
  else if (p.windows === 'shutter' || p.windows === 'capiz')
    for (const s of [-1, 1])
      b.box(
        p.accent,
        x + s * (w * 0.5 + 0.159),
        y,
        Z + 0.087,
        0.214,
        h + 0.112,
        0.149,
        'wood',
        0,
        s * 0.026,
      );
}
export function facade(b, p, w, y, h, level, front) {
  if (b.detail === 2) return;
  const door = front && !level,
    wide = ['wide', 'ribbon', 'bay'].includes(p.windows);
  const count = door ? 2 : w > 3.8 && !wide ? 3 : 2;
  for (let n = 0; n < count; n++) {
    const x = door ? (n - 0.5) * w * 0.672 : w * ((n + 0.5) / count - 0.5);
    const width = door ? Math.min(0.89, w * 0.212) : (w * (wide ? 0.874 : 0.643)) / count;
    if (
      door &&
      ((w < 2.94 && p.windows !== 'bay') || ['shop', 'market', 'colonnade', 'garage'].includes(p.entry))
    )
      continue;
    windowBay(
      b,
      p,
      x,
      y + h * 0.552,
      0,
      width,
      h * (p.windows === 'tall' ? 0.668 : wide ? 0.459 : 0.514),
      level,
      n,
      front,
    );
  }
  if (!front) return;
  if (level && (p.windows === 'balcony' || p.accessory === 'balcony' || p.accessory === 'escape')) {
    const W = w * 0.819;
    b.box(p.trim, 0, y + 0.013, 0.347, W, 0.142, 0.763);
    if (!b.detail) {
      railing(b, 0, y + 0.058, 0.651, W, p.trim);
      for (const s of [-1, 1]) b.box(p.trim, s * W * 0.488, y + 0.949, 0.333, 0.076, 0.092, 0.716);
      if (p.accessory === 'escape') {
        const x = (level % 2 ? 1 : -1) * W * 0.311;
        b.box(iron, x, y, 0.719, 0.606, 0.104, 0.264);
        for (const s of [-1, 1]) b.box(iron, x + s * 0.237, y - h / 2, 0.797, 0.061, h + 0.115, 0.063);
        for (let k = 0; k < 8; k++) b.box(iron, x, y - (k * h) / 8, 0.797, 0.545, 0.045, 0.066);
      }
    }
  }
  if (
    !b.detail &&
    (p.family === 'medieval' || p.family === 'enchanted' || p.archetype === 'timberHouse')
  ) {
    for (const s of [-1, 1])
      b.beam(
        p.trim,
        [s * w * 0.49, y + 0.126, 0.107],
        [s * w * 0.29, y + 0.689, 0.107],
        0.119,
        'wood',
        'box',
      );
    b.box(p.trim, 0, y + 0.332, 0.084, w, 0.113, 0.105, 'wood');
  }
  if (!b.detail && p.finish === 'wood')
    for (let k = 1; k < 10; k++) b.box(0x87593d, 0, y + (k * h) / 10, 0.013, w, 0.017, 0.024, 'wood');
}

function awning(b, p, w, y) {
  const cloth = p.family === 'salvage' ? (p.variation > 0.5 ? 0xed7027 : 0x346aba) : p.accent;
  for (let n = -4; n <= 4; n++) {
    const x = (n * w) / 9,
      c = n % 2 ? cream : cloth;
    b.box(c, x, y, 0.483, w / 9 + 0.004, 0.087, 1.075, 'linen', 0, 0, 0.219);
    b.box(c, x, y - 0.182, 1.002, w / 9 + 0.004, 0.188, 0.081, 'linen');
  }
  b.box(iron, 0, y + 0.29, 0.082, w * 0.776, 0.483, 0.163);
  for (let n = -3; n <= 3; n++)
    b.box(
      n % 3 ? cream : cloth,
      n * w * 0.088,
      y + 0.29,
      0.178,
      w * 0.056,
      0.266,
      0.051,
      'lamp',
      0,
      -0.256,
    );
}
function shop(b, p, w, y, h) {
  const counter = !p.urban;
  b.box(iron, 0, y + 1.1, 0.023, w * 0.886, 2.19, 0.132);
  for (let n = -1; n <= 1; n++)
    b.box(
      b.mood === 'morning' ? 0x426374 : 0xffb04e,
      n * w * 0.289,
      y + 1.094,
      0.098,
      w * 0.259,
      2.052,
      0.056,
      b.mood === 'morning' ? 'glass' : 'lamp',
    );
  for (const s of [-1, 1]) b.box(p.trim, s * w * 0.448, y + 1.161, 0.33, 0.152, 2.393, 0.723, p.finish);
  awning(b, p, w * 0.972, y + Math.min(2.45, h - 0.42));
  if (p.urban) {
    const X = w * 0.421;
    b.box(iron, X, y + 2.933, 0.452, 0.087, 0.106, 1.039);
    b.box(iron, X, y + 2.5, 0.641, 0.149, 0.821, 0.781);
    for (const side of [-1, 1]) {
      b.box(p.accent, X + side * 0.078, y + 2.498, 0.641, 0.025, 0.709, 0.691);
      for (let n = -1; n <= 1; n++)
        b.box(
          cream,
          X + side * 0.096,
          y + 2.49,
          0.641 + n * 0.156,
          0.029,
          0.324,
          0.049,
          'lamp',
          0,
          0,
          0.325,
        );
    }
  }
  if (counter) {
    b.box(oak, 0, y + 0.459, 0.377, w * 0.839, 0.913, 0.727, 'wood');
    b.box(cream, 0, y + 0.963, 0.396, w * 0.902, 0.107, 0.831);
    if (!b.detail)
      for (let n = -4; n <= 4; n++) {
        const c = [0xd7402c, 0xe4a933, 0x80a33e][Math.floor((n + 4) / 3)];
        b.part('ball', c, n * w * 0.075, y + 1.149, 0.525, 0.31, 0.298, 0.323);
      }
  }
}
export function entrance(b, p, w, y, h, ground) {
  if (b.detail === 2) return;
  const { entry, trim } = p;
  const store = entry === 'shop' || entry === 'market';
  if (store) shop(b, p, w, y, h);
  else {
    const width = w < 3 ? 1.02 : 1.217;
    b.box(trim, 0, y + 1.071, 0.076, width + 0.214, 2.193, 0.126, 'wood');
    b.box(
      entry === 'lobby' ? 0x385972 : oak,
      0,
      y + 1.023,
      0.158,
      width,
      2.05,
      0.103,
      entry === 'lobby' ? 'glass' : 'wood',
    );
    if (entry === 'arch') {
      b.part('arch', cream, 0, y + 1.967, 0.127, width + 0.464, 1.268, 2.91, 'rock');
      for (const k of [-1, 1])
        b.box(cream, k * (width * 0.5 + 0.119), y + 0.979, 0.141, 0.174, 2.052, 0.244, 'rock');
    }
    if (!b.detail) {
      b.part('ball', brass, 0.356, y + 1.011, 0.257, 0.099, 0.099, 0.11);
      b.box(0x507e91, 0, y + 1.55, 0.216, width * 0.618, 0.47, 0.049, 'glass');
    }
  }
  const pillars = entry === 'market' || entry === 'colonnade';
  const veranda = entry === 'porch' || entry === 'veranda' || p.stilts || pillars;
  const W = veranda ? w * 0.982 : Math.min(w * 0.731, 1.61);
  const D = veranda ? 0.729 : 0.353;
  b.box(trim, 0, y - 0.043, D * 0.46, W, 0.153, D + 0.086, pillars ? 'rock' : 'wood');
  if (veranda) {
    if (!store)
      b.box(p.roofColor, 0, y + h - 0.198, D * 0.54, W + 0.196, 0.155, D + 0.303, 'slate', 0, 0, 0.112);
    for (const s of [-1, 1]) {
      const X = s * (W / 2 - 0.12);
      if (pillars) {
        for (const n of [1, 0.477]) {
          b.part('pole', cream, X * n, y + h * 0.45, D - 0.121, 0.235, h * 0.915, 0.235, 'rock');
          for (const H of [0.134, h - 0.392])
            b.box(cream, X * n, y + H, D - 0.121, 0.369, 0.258, 0.388, 'rock');
        }
      } else {
        b.box(trim, X, y + h * 0.467, D - 0.091, 0.117, h * 0.977, 0.126, 'wood');
        if (!b.detail && !store && W > 2.51)
          railing(b, s * (W * 0.25 + 0.334), y, D - 0.077, W * 0.5 - 0.854, trim);
      }
      if (p.stilts)
        b.part('pole', oak, X, (y + ground) / 2, D - 0.086, 0.146, y - ground + 0.339, 0.146, 'bark');
    }
  }
  const steps = Math.max(1, Math.ceil((y - ground) / 0.225));
  const run = Math.min(0.219, (1.238 - D) / steps);
  for (let n = 0; n < steps; n++) {
    const rise = (y - ground) * (1 - n / steps);
    b.box(
      p.stilts ? oak : 0xac9781,
      0,
      ground + (rise - 0.191) * 0.5,
      D + run * (n + 0.5),
      1.201,
      rise + 0.191,
      run + 0.013,
      p.stilts ? 'wood' : 'concrete',
    );
  }
  if (b.detail) return;
  if (!store && w > 3.1) {
    b.box(iron, -0.821, y + 1.56, 0.12, 0.14, 0.094, 0.274);
    lamp(b, -0.821, y + 1.549, 0.222, 0xffb64d, 0.75);
  }
  if (p.accessory === 'bench') {
    b.box(oak, 0, y - 0.048, 0.858, 2.056, 0.126, 0.748, 'wood');
    for (const s of [-1, 1])
      b.box(oak, s * 0.829, (y + ground) / 2, 0.977, 0.123, y - ground + 0.208, 0.128, 'wood');
    b.box(oak, 0, y + 0.464, 1.013, 1.925, 0.103, 0.321, 'wood');
    for (const s of [-1, 1]) b.box(oak, s * 0.76, y + 0.232, 1.013, 0.112, 0.467, 0.248, 'wood');
  }
  if (p.accessory === 'laundry') {
    for (const s of [-1, 1]) b.box(iron, s * w * 0.43, y + 2.387, 0.245, 0.048, 0.058, 0.561);
    cable(b, [-w * 0.43, y + 2.387, 0.501], [w * 0.43, y + 2.387, 0.501], 0.183);
    for (let n = -2; n <= 2; n++)
      b.box(
        n % 2 ? p.accent : cream,
        n * 0.464,
        y + 1.934 + n * n * 0.029,
        0.501,
        0.412,
        0.633,
        0.048,
        'linen',
        0,
        n * 0.065,
      );
  }
  if (p.accessory === 'banner') {
    for (const s of [-1, 1]) b.box(iron, s * w * 0.421, y + h - 0.123, 0.121, 0.079, 0.082, 0.284);
    b.box(brass, 0, y + h - 0.123, 0.227, w * 0.887, 0.063, 0.069);
    for (const s of [-1, 1])
      b.box(p.accent, w * 0.376 * s, y + h - 0.829, 0.238, 0.436, 1.414, 0.04, 'linen');
  }
}
export function yard(b, p, w, y) {
  const X = w * 0.384;
  if (p.accessory === 'crates') crate(b, -X, y, 0.986, 0.447);
  else if (p.accessory === 'barrel') barrel(b, X, y, 0.696, 0x4676a1);
  else if (
    p.family === 'suburb' ||
    p.family === 'province' ||
    p.family === 'port' ||
    p.accessory === 'urn'
  ) {
    b.part('trunk', 0xb86341, X, y + 0.207, 0.896, 0.461, 0.413, 0.461, 'brick', 0, PI);
    fern(b, X, y + 0.397, 0.896, 0.744);
    if (p.yard === 'open') return;
    for (let k = 0; k < 5; k++) {
      const x = -w * 0.462 + k * 0.193;
      if (p.yard === 'hedge')
        b.part('ball', k % 2 ? 0x557a38 : 0x6e9044, x, y + 0.372, 1.054, 0.471, 0.734, 0.452, 'leaf', k);
      else b.box(p.yard === 'picket' ? cream : oak, x, y + 0.412, 1.054, 0.127, 0.913, 0.126, 'wood');
    }
    if (p.yard !== 'hedge')
      b.box(oak, -w * 0.462 + 0.384, y + 0.451, 1.053, 1.011, 0.108, 0.086, 'wood');
    if (p.accessory === 'mail') {
      b.box(oak, -w * 0.466, y + 0.558, 0.822, 0.108, 1.112, 0.104, 'wood');
      b.box(p.accent, -w * 0.466, y + 1.133, 0.822, 0.311, 0.262, 0.39);
      b.box(0xe13322, -w * 0.466 + 0.17, y + 1.286, 0.822, 0.038, 0.246, 0.061);
    }
  }
}
