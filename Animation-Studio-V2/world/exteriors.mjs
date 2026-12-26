import { frame, facade, entrance, yard } from './frontage.mjs';
import { roof } from './roofs.mjs';
import { iron, cream, oak, brass } from './props.mjs';
const { PI, cos, sin, min } = Math;

// Each storey supplies the actual wall planes for its windows and trim.
// The far streaming ring keeps massing and roof silhouettes only.
function storey(b, p, x, y, z, w, h, d, level, finish, front = true) {
  const neon = p.family === 'future',
    old = p.family === 'enchanted' || p.family === 'medieval';
  b.box(p.wall, x, y + h / 2, z, w, h, d, finish);
  b.box(
    neon ? p.accent : p.trim,
    x,
    y + h - 0.026,
    z,
    w + 0.103,
    0.13,
    d + 0.106,
    neon ? 'lamp' : 'plain',
  );
  if (b.detail === 2) return;
  if (!b.detail || old || p.mass === 'deco')
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        b.box(
          p.trim,
          x + s * (w * 0.5 - 0.029),
          y + h * 0.5,
          z + t * (d * 0.5 - 0.027),
          0.141,
          h,
          0.144,
          old ? 'wood' : 'plain',
        );
  facade(frame(b, x, 0, z + d / 2), p, w, y, h, level, front);
  for (const s of [-1, 1])
    facade(frame(b, x + (s * w) / 2, 0, z, (s * PI) / 2), p, d, y, h, level, false);
  if (!b.detail) facade(frame(b, x, 0, z - d / 2, PI), p, w, y, h, level, false);
  if (p.mass === 'deco')
    for (const s of [-1, 1])
      b.box(
        neon ? p.accent : cream,
        x + s * w * 0.21,
        y + 0.5 * h,
        z + d * 0.5 + 0.174,
        0.124,
        h,
        0.167,
        neon ? 'lamp' : 'concrete',
      );
  if (!b.detail && p.family === 'salvage') {
    for (let n = 0; n < 4; n++)
      b.box(
        n % 2 ? 0x845b49 : 0x8c9187,
        x + w * 0.5 + 0.039,
        y + 0.376 + n * 0.022,
        z + (n - 1.5) * 0.565,
        0.071,
        0.594,
        0.534,
        'wornSteel',
        0,
        0,
        n * 0.029,
      );
  }
}
function curved(b, p, y, n) {
  const t = 1 - (0.192 * n) / p.levels,
    w = p.width * t,
    d = p.depth * t;
  b.part('pole', p.wall, 0, y + p.height / 2, 0, w, p.height, d, 'glass');
  b.part('pole', p.accent, 0, y + p.height - 0.071, 0, w + 0.154, 0.144, d + 0.155, 'lamp');
  if (b.detail < 2)
    for (let k = 0; k < 9; k++) {
      const a = ((k + 0.5) * 2 * PI) / 9;
      b.box(
        p.trim,
        0.47 * w * sin(a),
        y + p.height * 0.5,
        0.47 * d * cos(a),
        0.079,
        p.height,
        0.119,
        'patina',
        a,
      );
    }
  return { x: 0, z: 0, w, d };
}
function wreck(b, p, x, y, z, w, d) {
  const sign = p.variation > 0.5 ? 1 : -1;
  for (let n = 0; n < 6; n++) {
    const X = x + sign * w * (0.14 + n * 0.058),
      H = 0.295 + 1.446 * ((p.variation + 0.727 * n) % 1);
    b.box(p.wall, X, y + 0.5 * H, z + d * 0.406, 0.259, H, 0.311, 'brick', 0, 0.132 * sign);
    b.part(
      'pole',
      iron,
      X,
      y + 0.612 * H,
      z + d * 0.409,
      0.05,
      H + 0.43,
      0.05,
      'patina',
      0,
      0.132 * sign,
    );
    if (!b.detail) {
      b.part('stone', 0x816e64, X, 0.02, z + d * 0.551, 0.417, 0.523, 0.62, 'concrete', n);
      const h = 0.45 + 0.155 * n;
      b.part(
        'ball',
        0x556931,
        x - sign * w * 0.395,
        y + h,
        z + d * 0.512,
        0.327,
        0.446,
        0.28,
        'leaf',
        n,
      );
    }
  }
  b.beam(
    iron,
    [x, y + 1.41, z + d * 0.431],
    [x + sign * w * 0.451, y + 0.176, z + d * 0.431],
    0.137,
    'patina',
    'box',
  );
  if (!b.detail)
    for (let k = 0; k < 5; k++) {
      const start = (n) => [x - sign * w * 0.496, y + 0.393 * n, z + 0.124 * (n % 2)];
      b.beam(iron, start(k), start(k + 1), 0.033, 'matte', 'box');
    }
}
function annex(b, p, x, w, front, minY) {
  const y = p.plinth,
    h = p.height * 0.842,
    garage = p.entry === 'garage';
  const d = p.depth - 0.603,
    z = front - d * 0.5;
  b.box(p.wall, x, y + h * 0.5, z, w, h, d, p.finish);
  b.box(p.trim, x, y + h, z, w + 0.216, 0.156, d + 0.279);
  b.part(
    garage || p.roof === 'crossGable' ? 'pitched' : 'leanTo',
    p.roofColor,
    x,
    y + h + 0.033,
    z,
    w + 0.221,
    0.682,
    d + 0.237,
    'slate',
  );
  if (p.stilts) {
    for (const s of [-1, 1])
      for (const end of [-1, 1])
        b.part(
          'pole',
          oak,
          x + s * w * 0.411,
          (minY + y) / 2,
          z + end * d * 0.421,
          0.193,
          y - minY,
          0.193,
          'bark',
        );
    b.box(oak, x, y - 0.069, z, w, 0.158, d, 'wood');
  } else b.box(0x776960, x, (minY + y) / 2, z, w, y - minY, d, 'concrete');
  if (b.detail === 2) return;
  if (garage) {
    b.box(iron, x, y + 0.946, front + 0.033, w * 0.94, 1.896, 0.104);
    for (let k = 0; k < 8; k++)
      b.box(cream, x, y + 0.132 + k * 0.224, front + 0.096, w * 0.842, 0.204, 0.062);
    b.box(0x3c647a, x, y + 1.541, front + 0.133, w * 0.678, 0.184, 0.027, 'glass');
    b.box(0x877f72, x, minY / 2, front + 0.504, w * 0.977, -minY + 0.06, 1.019, 'concrete');
    for (let k = 0; k < 3; k++)
      b.box(
        0xb7ad9e,
        x,
        y * (1 - (k + 0.5) / 3) - 0.048,
        front + 0.136 + k * 0.328,
        w * 0.968,
        0.102,
        0.347,
        'concrete',
        0,
        0,
        Math.atan2(y, 0.984),
      );
  } else facade(frame(b, x, 0, front), p, w, y, h, 0, false);
}
function court(b, p, x, y, z, w, d, foot) {
  const both = p.mass === 'courtyard',
    span = both ? w * 0.203 : w * 0.335;
  const W = both ? w - 2 * span : w - span - 0.56;
  const X = both ? x : x - w * 0.5 + W / 2;
  for (const side of both ? [-1, 1] : [1]) {
    const cx = x + side * (w - span) * 0.5;
    b.box(0x796b60, cx, (foot + y) / 2, z, span, y - foot, d, 'brick');
    b.box(p.wall, cx, y + p.height * 0.454, z, span, p.height * 0.921, d, p.finish);
    b.box(p.roofColor, cx, y + p.height * 0.948, z, span + 0.146, 0.17, d + 0.198, p.finish);
    if (!b.detail)
      b.box(0x336779, cx, y + 1.421, z + d / 2 + 0.052, span * 0.681, 0.799, 0.114, 'glass');
  }
  if (!both && b.detail < 2) {
    const sx = x + w * 0.5 - span - 0.286;
    for (let n = 0; n < 12; n++)
      b.box(
        oak,
        sx,
        y + 0.087 + (p.height * n) / 12,
        z + d * (0.455 - n / 12),
        0.559,
        0.184,
        d / 11,
        'wood',
      );
    for (const k of [-1, 1])
      b.beam(
        iron,
        [sx + 0.25 * k, y + 0.06, z + d * 0.485],
        [sx + 0.25 * k, y + p.height, z - d * 0.46],
        0.078,
      );
  }
  return { x: X, z: both ? z - 0.486 : z, w: W, d: both ? d - 0.972 : d };
}
export function building(batch, design, site, side, groundAt) {
  const { x, z, base } = site;
  const angle = (-side * PI) / 2 + design.angle;
  const X = x + side * design.setback;
  const b = frame(batch, X, base, z, angle);
  const p = {
    ...design,
    trim: ['medieval', 'enchanted', 'province', 'port'].includes(design.family)
      ? 0x623e2d
      : design.family === 'suburb'
        ? 0xffebcc
        : iron,
  };
  const { width: w, depth: d, levels, height: h, plinth: Y } = p;
  const ground = (u, v) =>
    groundAt(X + cos(angle) * u + sin(angle) * v, z + cos(angle) * v - sin(angle) * u) - base;
  const foot = min(-0.252, site.min - base - 0.227);
  if (!batch.detail) b.shadow(0, 0.005, 0, w * 1.453, d * 1.451);
  let block = { x: 0, z: 0, w, d };
  if (p.mass === 'wing') {
    const wing = w * 0.371;
    block = { x: -wing / 2, z: -0.148, w: w - wing, d: d - 0.295 };
    annex(b, p, (w - wing) / 2, wing, d * 0.5 + 0.147, foot);
  }
  if (p.mass === 'compound' || p.mass === 'courtyard') block = court(b, p, 0, Y, 0, w, d, foot);
  const front = block.z + block.d / 2;
  if (p.stilts) {
    for (const dx of [-1, 1])
      for (const dz of [-1, 0, 1]) {
        const u = block.x + dx * (block.w / 2 - 0.146),
          v = block.z + dz * (block.d / 2 - 0.141);
        b.part('pole', oak, u, (Y + foot) / 2, v, 0.219, Y - foot, 0.219, 'bark');
      }
    b.box(oak, block.x, Y - 0.081, block.z, block.w + 0.131, 0.179, block.d + 0.159, 'wood');
  } else
    b.box(
      0x796b60,
      block.x,
      (foot + Y) / 2,
      block.z,
      block.w + 0.069,
      Y - foot,
      block.d + 0.07,
      'brick',
    );
  b.box(p.trim, block.x, Y - 0.074, block.z, block.w + 0.137, 0.156, block.d + 0.145);
  const face = frame(b, block.x, 0, front);
  const threshold = ground(block.x, front + 0.917);
  entrance(face, p, block.w, Y, h, threshold);
  if (!batch.detail) yard(face, p, block.w, threshold);
  if (p.family === 'port' && batch.detail < 2) {
    // The landing is supported above the flood line, with a tread left clear at the centre.
    for (let k = 0; k < 4; k++)
      face.box(0xb67c4c, 0, Y + 0.036, 0.089 + k * 0.181, block.w, 0.049, 0.169, 'wood');
  }
  if (
    batch.detail < 2 &&
    !p.urban &&
    !p.stilts &&
    w < 4.22 &&
    p.variation < 0.53 &&
    p.family !== 'ancient'
  ) {
    const u = 2.454,
      v = 1.41,
      H = 1.49 + p.variation * 1.23;
    const g = ground(u, v);
    b.part('trunk', oak, u, g + H * 0.45, v, 0.152, H * 1.14, 0.151, 'bark');
    for (let n = 0; n < 3; n++)
      b.part(
        'canopy',
        n === 1 ? 0x739849 : 0x53814a,
        u + 0.052 * sin(n * 2),
        g + H + n * 0.31,
        v + 0.093 * cos(n * 2),
        0.746 - 0.083 * n,
        1.18,
        0.985,
        'leaf',
        n * 0.15,
      );
  }
  let top = block;
  for (let k = 0; k < levels; k++) {
    const y = Y + k * h;
    if (p.mass === 'round') {
      top = curved(b, p, y, k);
      continue;
    }
    const step =
      p.mass === 'terrace'
        ? Math.floor((3 * k) / levels) * 0.133
        : p.mass === 'deco' && k === levels - 1
          ? 0.116
          : 0;
    const width = block.w * (1 - step) + (k && p.mass === 'stack' ? 0.398 : 0);
    const depth = block.d * (1 - step) + (k && p.mass === 'stack' ? 0.316 : 0);
    const shift = p.mass === 'cantilever' && k % 3 === 2 ? 0.301 : 0;
    const finish = !k && p.mass === 'stack' ? 'concrete' : p.finish;
    const collapsed = p.family === 'ruins' && k === levels - 1 && k > 0;
    if (collapsed) {
      const s = p.variation > 0.5 ? 1 : -1;
      storey(b, p, block.x - s * width * 0.19, y, block.z, width * 0.621, h, depth, k, finish);
      b.box(
        p.wall,
        block.x + s * width * 0.307,
        y + h / 2,
        block.z - depth * 0.287,
        width * 0.383,
        h,
        depth * 0.426,
        finish,
      );
    } else storey(b, p, block.x, y, block.z + shift, width, h, depth, k, finish);
    if (p.family === 'ruins' && k === levels - 1) wreck(b, p, block.x, y, block.z, width, depth);
    top = { x: block.x, z: block.z + shift, w: width, d: depth };
  }
  const cap = Y + h * levels;
  roof(b, p, top.x, cap, top.z, top.w, top.d);
  if (p.family === 'enchanted') {
    const tx = top.x - top.w * 0.392;
    b.part('pole', p.wall, tx, cap - 0.263, top.z, 0.746, 1.949, 0.746, 'brick');
    b.part('cone', p.roofColor, tx, cap + 1.782, top.z, 1.122, 2.39, 1.122, 'slate');
    b.part('ball', brass, tx, cap + 3, top.z, 0.201, 0.215, 0.201, 'lamp');
  }
}
