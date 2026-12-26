import { group } from './ink.mjs';
import { bead, both, cream, gold, ink, line, milk, panel, ring, stitch, oval } from './details.mjs';

export const cloth = {
  tshirt: 0x167987,
  shorts: 0x285587,
  jeans: 0x294580,
  hoodie: 0x48586b,
  businessSuit: 0x263046,
  officeUniform: 0x7493ad,
  doctor: 0xfaf9f2,
  nurse: 0x55bab4,
  patient: 0xaad1db,
  police: 0x264477,
  firefighter: 0xb93323,
  rescuer: 0xf08719,
  king: 0x782044,
  queen: 0x713689,
  knight: 0x98b1bf,
  peasant: 0x886046,
  farmer: 0x7b8d46,
  fisherman: 0x346c82,
  gardener: 0x478654,
  engineer: 0xf0ae33,
  constructionWorker: 0xfd8131,
  student: 0xffeac0,
  teacher: 0x49756e,
  raincoat: 0xffb815,
  winterJacket: 0x225380,
};

export const bodyShapes = Object.freeze([
  'regular',
  'slim',
  'wide',
  'heavy',
  'child',
  'dress',
  'coat',
  'uniform',
  'elderly',
]);

export function inkHat(head, id, royal, helmet) {
  const hat = group(head, 0, 0, 0.153);
  hat.name = 'Headgear';
  const field = !helmet && !royal;
  const brim = field ? 0.598 : 0.494;
  const shade =
    id === 'firefighter'
      ? 0xcf3822
      : id === 'knight'
        ? 0x72859a
        : royal
          ? gold
          : field
            ? 0xd89942
            : 0xffac24;
  if (royal) {
    panel(
      hat,
      shade,
      0.01,
      [
        [-0.402, 0.299],
        [-0.46, 0.616],
        [-0.241, 0.48],
        [0, 0.736],
        [0.241, 0.48],
        [0.46, 0.616],
        [0.402, 0.299],
      ],
      0.019,
    );
    for (const x of [-0.46, 0, 0.46]) bead(hat, x, x === 0 ? 0.736 : 0.616, 0.03, 0.026, cream);
    oval(hat, 0xb43239, 0, 0.512, 0.036, 0.055, 0.082, 0.012);
  } else {
    panel(
      hat,
      shade,
      0,
      [
        [-0.424, 0.31],
        [-0.446, 0.784, 0.445, 0.784, 0.424, 0.31],
      ],
      0.019,
    );
    if (field) {
      for (let i = 1; i < 4; i++)
        line(
          hat,
          0xb17237,
          0.021,
          0.004,
          [-0.35 + i * 0.05, 0.383 + 0.04 * i],
          [0, 0.433 + 0.046 * i],
          [0.35 - i * 0.05, 0.383 + 0.04 * i],
        );
    } else {
      panel(
        hat,
        shade,
        0.023,
        [
          [-0.046, 0.351],
          [-0.064, 0.641],
          [0, 0.695, 0.064, 0.641],
          [0.046, 0.351],
        ],
        0.011,
      );
      for (const s of both)
        line(hat, cream, 0.033, 0.012, [0.29 * s, 0.46], [0.26 * s, 0.512], [0.197 * s, 0.547]);
    }
  }
  const y = royal ? 0.317 : 0.292;
  panel(
    hat,
    shade,
    0.055,
    [
      [-brim, y],
      [-brim + 0.026, y + 0.072],
      [0, y + 0.132, brim - 0.026, y + 0.072],
      [brim, y],
      [0, y + 0.043, -brim, y],
    ],
    0.016,
  ).name = 'Ink brim';
  line(hat, cream, 0.084, 0.006, [-brim * 0.88, y + 0.055], [0, y + 0.086], [brim * 0.88, y + 0.055]);
  if (id === 'firefighter') bead(hat, 0, 0.428, 0.071, 0.06);
  return hat;
}
export function bodyShapeFor(a, costume = 'original') {
  if (['king', 'queen', 'winterJacket', 'raincoat', 'doctor'].includes(costume)) return 'coat';
  if (
    [
      'engineer',
      'constructionWorker',
      'police',
      'knight',
      'firefighter',
      'rescuer',
      'officeUniform',
      'nurse',
    ].includes(costume)
  )
    return 'uniform';
  if (['kid', 'iko', 'nina'].includes(a.id)) return 'child';
  if (['elio', 'joel', 'rosa'].includes(a.id)) return 'elderly';
  if (a.uniform) return 'uniform';
  if (['lila', 'ines', 'aya', 'mia', 'bonnet', 'parent'].includes(a.id)) return 'dress';
  if (['ben', 'oscar', 'bruno'].includes(a.id)) return 'wide';
  return 'regular';
}

// Draw in the same local units as the original outfits. Only the named
// movable pieces stay as small meshes after baking the fabric.
export function costumeArt(p, a, id) {
  const w = a.width,
    color = cloth[id];
  const vest = ['engineer', 'constructionWorker', 'firefighter', 'rescuer'].includes(id);
  const formal = ['businessSuit', 'teacher', 'officeUniform'].includes(id);
  const royal = id === 'king' || id === 'queen';
  const casual = [
    'hoodie',
    'tshirt',
    'jeans',
    'shorts',
    'patient',
    'peasant',
    'gardener',
    'farmer',
    'fisherman',
  ].includes(id);
  const red = 0xb43239;
  const trim = royal || vest || id === 'police' ? gold : cream;
  panel(p, color, 0, [
    [-w, 0],
    [w, 0],
    [w, 0.94],
    [-w, 0.94],
  ]);
  function stripe(y, h, c, z = 0.12) {
    panel(
      p,
      c,
      z,
      [
        [-w * 1.14, y],
        [w * 1.14, y],
        [w * 1.14, y + h],
        [-w * 1.14, y + h],
      ],
      0.006,
    );
  }
  if (id === 'shorts' || id === 'jeans') {
    stripe(-0.1, 0.35, 0x294076);
    stitch(p, cream, 0.142, [0, 0.24], [0, 0.04]);
  }
  if (id === 'winterJacket')
    for (let j = 1; j < 5; j++)
      line(p, ink, 0.13, 0.007, [-w * 1.1, 0.19 * j], [0, 0.19 * j - 0.025], [w * 1.1, 0.19 * j]);
  if (casual || id === 'raincoat') {
    stripe(0.037, 0.043, casual ? 0x263046 : 0xc5820c, 0.128);
    if (id === 'hoodie' || id === 'raincoat') {
      panel(
        p,
        color,
        0.149,
        [
          [-w * 0.86, 0.82],
          [-w * 0.76, 1.01],
          [w * 0.76, 1.01],
          [w * 0.86, 0.82],
          [0, 0.59],
        ],
        0.013,
      );
      for (const side of both) line(p, cream, 0.17, 0.009, [side * 0.073, 0.676], [side * 0.082, 0.465]);
      panel(p, color, 0.154, [
        [-w * 0.48, 0.388],
        [w * 0.48, 0.388],
        [w * 0.73, 0.19],
        [-w * 0.73, 0.19],
      ]);
    } else {
      line(p, ink, 0.13, 0.016, [-0.59 * w, 0.875], [0, 0.73], [0.59 * w, 0.875]);
      line(p, cream, 0.144, 0.006, [-0.59 * w, 0.875], [0, 0.73], [0.59 * w, 0.875]);
      const farmer = id === 'farmer' || id === 'gardener';
      if (farmer) {
        panel(p, 0x375e76, 0.154, [
          [-0.75 * w, 0.534],
          [0.75 * w, 0.534],
          [0.855 * w, 0.093],
          [-0.855 * w, 0.093],
        ]);
        for (const side of both) {
          const x = side * 0.53 * w;
          line(p, 0x375e76, 0.153, 0.032, [x, 0.89], [x, 0.51]);
          bead(p, x, 0.516, 0.182, 0.021);
        }
      }
      if (id === 'fisherman') for (const y of [0.2, 0.36, 0.52]) stripe(y, 0.048, cream);
      if (id === 'patient')
        for (const y of [0.23, 0.42, 0.61]) stitch(p, 0x467f8e, 0.155, [-w, y], [w, y]);
    }
    return;
  }
  stripe(0.112, 0.063, royal ? gold : ink, 0.16);
  if (vest) stripe(0.264, 0.047, cream);
  if (formal || royal)
    panel(p, milk, 0.117, [
      [-w * 0.62, 0.93],
      [0, 0.42],
      [w * 0.62, 0.93],
    ]);
  for (const side of both) {
    const g = group(p);
    g.scale.x = side;
    panel(
      g,
      formal ? 0x435370 : trim,
      0.145,
      [
        [0, 0.744],
        [0.4 * w, 0.91],
        [0.88 * w, 0.808],
        [0.5 * w, formal ? 0.516 : 0.645],
      ],
      0.008,
    );
    if (vest) {
      const x = w * 0.71;
      panel(g, ink, 0.138, [
        [x - 0.042, 0.85],
        [x + 0.042, 0.82],
        [x + 0.042, 0.16],
        [x - 0.042, 0.16],
      ]);
      stitch(g, trim, 0.152, [x, 0.78], [x, 0.25]);
      bead(g, x, 0.203, 0.17, 0.022);
    }
  }
  line(p, ink, 0.119, 0.005, [0, 0.187], [0, 0.752]);
  const x = 0.48 * w;
  panel(
    p,
    color,
    0.131,
    [
      [x - 0.22 * w, 0.55],
      [x + 0.22 * w, 0.55],
      [x + 0.22 * w, 0.41],
      [x, 0.375],
      [x - 0.22 * w, 0.41],
    ],
    0.006,
  );
  line(p, trim, 0.146, 0.006, [x - 0.19 * w, 0.52], [x + 0.19 * w, 0.52]);
  if (['doctor', 'nurse', 'rescuer'].includes(id)) {
    line(p, red, 0.17, 0.018, [x, 0.39], [x, 0.515]);
    line(p, red, 0.17, 0.018, [x - 0.06, 0.455], [x + 0.06, 0.455]);
  }
  if (id === 'police' || royal) bead(p, x, 0.477, 0.164, 0.047);
  if (id === 'knight') {
    for (let j = 0; j < 3; j++) stripe(0.229 + j * 0.128, 0.113, 0x778b9f, 0.157);
    panel(
      p,
      0x425877,
      0.178,
      [
        [-w * 0.39, 0.681],
        [w * 0.39, 0.681],
        [w * 0.33, 0.51],
        [0, 0.441],
        [-w * 0.33, 0.51],
      ],
      0.011,
    );
    line(p, gold, 0.212, 0.015, [0, 0.63], [0, 0.506]);
    line(p, gold, 0.212, 0.015, [-0.067, 0.585], [0.067, 0.585]);
    return;
  }
  for (let j = 0; j < 4; j++) bead(p, 0, 0.236 + 0.116 * j, 0.18, 0.016, trim);
  if (formal) {
    const tie = group(p, 0, 0.77, 0.235);
    tie.userData.garmentPart = 'tie';
    panel(
      tie,
      red,
      0,
      [
        [-0.055, 0],
        [0.055, 0],
        [0.031, -0.08],
        [0.058, -0.329],
        [0, -0.39],
        [-0.058, -0.329],
        [-0.031, -0.08],
      ],
      0.008,
    );
    line(tie, ink, 0.013, 0.006, [-0.031, -0.08], [0.031, -0.08]);
  }
  if (royal || id === 'businessSuit') {
    const chain = group(p, 0, 0.36, 0.24);
    chain.userData.garmentPart = 'chain';
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      ring(chain, gold, w * 0.57 * t, 0.066 * t - 0.063 * Math.sin(t * Math.PI), 0, 0.013, 0.0045);
    }
    bead(chain, w * 0.57, 0.066, 0, 0.023);
  }
}
