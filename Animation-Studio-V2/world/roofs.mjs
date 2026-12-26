import { iron, cream, oak, brass } from './props.mjs';
const { PI, hypot, atan2 } = Math;

function pitched(b, p, x, y, z, w, d) {
  const h =
    p.roof === 'dormer'
      ? 1.83
      : p.family === 'medieval' || p.family === 'enchanted'
        ? 1.98
        : 1.17 + 0.42 * p.variation;
  const tiled = p.roof !== 'corrugated';
  b.part('pitched', p.wall, x, y, z, w, h, d, p.finish);
  for (const s of [-1, 1]) {
    const a = atan2(h, w * 0.5),
      length = hypot(w * 0.5, h) + 0.32;
    b.box(
      p.roofColor,
      x + s * w * 0.25,
      y + h * 0.5 + 0.071,
      z,
      length,
      0.162,
      d + 0.43,
      tiled ? 'slate' : 'wornSteel',
      0,
      -s * a,
    );
    if (b.detail === 2) continue;
    for (const end of [-1, 1])
      b.box(
        p.trim,
        x + s * w * 0.25,
        y + h * 0.5,
        z + end * (d * 0.5 + 0.216),
        length,
        0.139,
        0.068,
        'wood',
        0,
        -s * a,
      );
    if (!tiled && !b.detail)
      for (let n = -8; n <= 8; n++)
        b.box(
          0xb6bbbc,
          x + s * w * 0.25,
          y + h * 0.5 + 0.182,
          z + (n * d) / 16,
          length,
          0.039,
          0.036,
          'patina',
          0,
          -s * a,
        );
  }
  b.box(p.trim, x, y + h + 0.108, z, 0.219, 0.174, d + 0.5);
  if (p.roof === 'steppedGable')
    for (let n = -3; n <= 3; n++) {
      const rise = h * (1 - Math.abs(n) / 4) + 0.455;
      b.box(p.wall, x + (w * n) / 7, y + rise * 0.5, z + d / 2 + 0.166, w / 7, rise, 0.247, 'brick');
      b.box(p.trim, x + (w * n) / 7, y + rise, z + d / 2 + 0.166, w / 7 + 0.048, 0.101, 0.29);
    }
  if (p.roof === 'dormer') {
    for (const s of [-1, 1]) {
      const X = x + s * w * 0.264,
        Z = z + 0.183;
      b.box(p.wall, X, y + 0.866, Z, w * 0.37, 0.921, 1.07, 'wood');
      b.part('pitched', p.roofColor, X, y + 1.323, Z, w * 0.417, 0.548, 1.246, 'slate', PI / 2);
      b.box(p.trim, X + s * w * 0.187, y + 1.017, Z, 0.121, 0.645, 0.812);
      b.box(0x5997aa, X + s * (w * 0.187 + 0.061), y + 1.017, Z, 0.043, 0.518, 0.635, 'glass');
      b.box(cream, X + s * (w * 0.187 + 0.093), y + 1.017, Z, 0.048, 0.533, 0.063);
    }
  }
  if (p.accessory === 'solar' && b.detail < 2) {
    const a = atan2(h, w * 0.5);
    for (let k = -1; k <= 1; k++)
      b.box(
        0x24436a,
        x + w * 0.25,
        y + h * 0.5 + 0.231,
        z + k * 0.765,
        w * 0.411,
        0.082,
        0.728,
        'glass',
        0,
        -a,
      );
  }
}
function equipment(b, p, x, y, z, w, d) {
  const X = x - w * 0.19,
    Z = z - d * 0.152;
  if (p.accessory === 'chimney') {
    b.box(0x914e3b, X, y + 0.935, Z, 0.593, 2.21, 0.615, 'brick');
    b.box(iron, X, y + 2.077, Z, 0.738, 0.161, 0.741);
  } else if (p.accessory === 'tank') {
    const floor = y + (p.roof === 'ziggurat' ? 1.12 : 0.14);
    b.part('pole', oak, X, floor + 0.613, Z, 1.187, 1.423, 1.187, 'wood');
    for (const dy of [0.19, 1.106]) b.part('pole', iron, X, floor + dy, Z, 1.254, 0.087, 1.254);
    b.part('cone', iron, X, floor + 1.588, Z, 1.426, 0.59, 1.426, 'patina');
  } else if (p.accessory === 'aerial' || p.accessory === 'spire') {
    const height = p.accessory === 'spire' ? 3.22 : 2.57;
    b.part('pole', iron, x, y + height * 0.483, z, 0.082, height, 0.082);
    if (!b.detail)
      for (let n = 0; n < 3; n++)
        b.box(iron, x, y + height - 0.23 * n, z, 1.086 - 0.227 * n, 0.042, 0.042);
    b.part('ball', 0xff684a, x, y + height, z, 0.128, 0.158, 0.128, 'lamp');
  } else if (p.accessory === 'hvac' || p.accessory === 'escape') {
    b.box(0x89989f, X, y + 0.429, Z, 1.284, 0.755, 1.363, 'patina');
    b.part('pole', iron, X, y + 0.812, Z, 0.836, 0.061, 0.836);
    if (!b.detail)
      for (let n = -3; n <= 3; n++)
        b.box(iron, X, y + 0.445 + n * 0.072, Z + 0.693, 1.061, 0.034, 0.063);
  }
}
export function roof(b, p, x, y, z, w, d) {
  const c = p.roofColor,
    neon = p.family === 'future';
  if (p.family === 'ruins') {
    const sign = p.variation > 0.5 ? 1 : -1;
    // A partial slab terminates at the exposed edge of the last storey.
    b.box(c, x - sign * w * 0.176, y + 0.096, z, w * 0.637, 0.228, d + 0.143, 'concrete');
    for (let n = 0; n < 5; n++) {
      const X = x + sign * w * (0.14 + 0.075 * n),
        H = 0.4 + 1.621 * ((p.variation + n * 0.48) % 1);
      b.box(0x84695a, X, y + H * 0.42, z - d * 0.314, 0.326, H, 0.395, 'concrete', 0, 0.1);
      b.part('pole', iron, X, y + H * 0.57, z - d * 0.314, 0.049, H + 0.59, 0.049, 'patina');
    }
    // Retain the original silhouette on the surviving part of the roof.
    roof(
      b,
      { ...p, family: 'remnant', accessory: null },
      x - sign * w * 0.176,
      y + 0.235,
      z,
      w * 0.626,
      d * 0.961,
    );
    return;
  }
  b.box(p.trim, x, y, z, w + 0.178, 0.171, d + 0.171);
  switch (p.roof) {
    case 'dormer':
    case 'crossGable':
    case 'gable':
    case 'pediment':
    case 'steppedGable':
    case 'corrugated':
      pitched(b, p, x, y, z, w, d);
      break;
    case 'hip':
    case 'nipa':
    case 'mansard': {
      const thatch = p.roof === 'nipa',
        mansard = p.roof === 'mansard';
      b.part(
        mansard ? 'mansard' : 'hipped',
        thatch ? 0xb27a36 : c,
        x,
        y + 0.044,
        z,
        w + 0.463,
        thatch ? 1.82 : mansard ? 0.928 : 1.356,
        d + 0.447,
        thatch ? 'thatch' : 'slate',
      );
      b.box(p.trim, x, y + 0.068, z, w + 0.499, 0.141, d + 0.494, thatch ? 'wood' : 'plain');
      if (!mansard) b.box(p.trim, x, y + (thatch ? 1.831 : 1.37), z, 0.128, 0.134, d * 0.562);
      break;
    }
    case 'tarp': {
      // Tensioned cloth supported by four corner poles above a flat deck.
      const ridge = y + 0.655;
      for (const s of [-1, 1]) {
        for (const t of [-1, 1])
          b.part(
            'pole',
            oak,
            x + s * w * 0.494,
            y + 0.352,
            z + t * d * 0.486,
            0.087,
            0.868,
            0.087,
            'wood',
          );
        for (let n = -3; n <= 3; n++) {
          const angle = atan2(0.354, w * 0.5);
          b.box(
            n % 2 ? cream : p.accent,
            x + s * w * 0.255,
            ridge - 0.169,
            z + (n * d) / 7,
            w * 0.56,
            0.062,
            d / 7 + 0.004,
            'linen',
            0,
            s * angle,
          );
        }
      }
      break;
    }
    case 'split':
      for (const side of [-1, 1]) {
        const height = side < 0 ? 0.538 : 0.93,
          X = x + side * w * 0.25;
        b.part('leanTo', p.wall, X, y, z, w * 0.503, height, d, p.finish, side < 0 ? PI : 0);
        b.box(
          side < 0 ? c : 0x946453,
          X,
          y + height * 0.54 + 0.082,
          z,
          w * 0.577,
          0.136,
          d + 0.364,
          'wornSteel',
          0,
          0,
          -side * atan2(height * 0.92, d),
        );
      }
      break;
    case 'shed': {
      b.part('leanTo', p.wall, x, y, z, w, 0.611, d, p.finish);
      const tilt = -atan2(0.563, d);
      b.box(c, x, y + 0.393, z, w + 0.41, 0.151, d + 0.436, 'wornSteel', 0, 0, tilt);
      if (!b.detail)
        for (let k = -6; k <= 6; k++)
          b.box(iron, x + (k * w) / 12, y + 0.484, z, 0.043, 0.039, d + 0.436, 'plain', 0, 0, tilt);
      break;
    }
    case 'turret': {
      const radius = Math.min(w, d);
      b.part('pole', p.wall, x, y + 0.292, z, radius, 0.637, radius, 'brick');
      b.part('cone', c, x, y + 1.926, z, radius + 0.554, 2.93, radius + 0.554, 'slate');
      b.part('ball', brass, x, y + 3.408, z, 0.213, 0.28, 0.213);
      break;
    }
    case 'halo':
      b.part('pole', p.accent, x, y + 0.125, z, w + 0.24, 0.236, d + 0.24, 'lamp');
      b.part('trunk', c, x, y + 0.74, z, w * 0.794, 1.231, d * 0.794, 'glass');
      b.part('hoop', p.accent, x, y + 1.327, z, w * 0.64, d * 0.64, 1.41, 'lamp', 0, 0, PI / 2);
      break;
    case 'ziggurat':
    case 'crown':
      for (let n = 0; n < 3; n++) {
        const s = 1 - 0.193 * n;
        b.box(n === 1 ? p.wall : c, x, y + 0.225 + n * 0.42, z, w * s, 0.45, d * s, p.finish);
        b.box(
          neon ? p.accent : p.trim,
          x,
          y + 0.441 + n * 0.42,
          z,
          w * s + 0.121,
          0.082,
          d * s + 0.123,
          neon ? 'lamp' : 'plain',
        );
      }
      break;
    case 'butterfly':
      for (const side of [-1, 1])
        b.box(
          c,
          x + side * w * 0.254,
          y + 0.272,
          z,
          w * 0.585,
          0.17,
          d + 0.382,
          'patina',
          0,
          side * 0.257,
        );
      break;
    case 'parapet':
      for (const s of [-1, 1]) {
        b.box(p.wall, x + s * w * 0.495, y + 0.231, z, 0.158, 0.439, d, p.finish);
        b.box(p.wall, x, y + 0.231, z + s * d * 0.495, w + 0.082, 0.439, 0.155, p.finish);
      }
      break;
    default: {
      const deck = p.roof === 'cantilever' || p.roof === 'dinerCanopy';
      b.box(c, x, y + 0.194, z, w + 0.318, 0.298, d + 0.332, p.finish);
      b.box(
        neon ? p.accent : cream,
        x,
        y + 0.36,
        z + (deck ? 0.192 : 0),
        w + 0.512,
        0.094,
        d + (deck ? 0.819 : 0.485),
        neon ? 'lamp' : 'plain',
      );
    }
  }
  if (b.detail !== 2) equipment(b, p, x, y, z, w, d);
}
