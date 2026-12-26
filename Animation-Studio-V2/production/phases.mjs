import { rig, ruby, wood, cream, ink, teal, steel, PI } from './rig.mjs';
import { objectPhases, packProp } from './object-pack.mjs';

// A phase switches visible parts. The root and contact anchors never change.
export const phaseDefaults = ['rawChicken', 'rawMeat', 'rawFish', 'glass', 'egg'];
export const phases = Object.freeze({
  ...objectPhases,
  carrot: ['whole', 'sliced'],
  rawChicken: ['raw', 'cooking', 'cooked', 'burnt'],
  rawMeat: ['raw', 'cooking', 'cooked', 'burnt'],
  rawFish: ['raw', 'cooking', 'cooked', 'burnt'],
  phone: ['off', 'on', 'ringing', 'cracked'],
  egg: ['whole', 'cracked', 'fried'],
  plate: ['empty', 'full', 'half', 'broken'],
  glass: ['empty', 'full', 'spilled', 'broken'],
  apple: ['whole', 'bitten', 'half', 'core'],
});

function draw(b, id, phase) {
  const oval = (c, x, y, z, w, h, d) => b.part('ball', c, x, y, z, w, h, d, 'matte');
  if (id === 'carrot') {
    if (phase === 'whole') {
      b.part('trunk', 0xff7816, 0, 0.066, 0, 0.134, 0.323, 0.134, 'matte', 0, PI / 2);
      for (let j = -1; j <= 1; j++) oval(0x529742, 0.199, 0.065, j * 0.032, 0.123, 0.047, 0.049);
    } else {
      for (let i = 0; i < 6; i++) {
        const x = (i - 2.5) * 0.1,
          z = i % 2 ? 0.037 : -0.037;
        b.part('pole', 0xff7816, x, 0.024, z, 0.106, 0.048, 0.106);
        b.part('pole', 0xffab31, x, 0.049, z, 0.066, 0.004, 0.066);
      }
    }
  }
  if (id === 'apple') {
    b.part('pole', wood, 0, 0.233, 0, 0.018, 0.071, 0.018);
    oval(cream, 0, 0.112, 0, 0.084, 0.205, 0.088);
    for (const y of [0.032, 0.191]) oval(ruby, 0, y, 0, 0.121, 0.061, 0.137);
    if (phase === 'whole') oval(ruby, 0, 0.114, 0, 0.25, 0.224, 0.24);
    if (phase === 'bitten' || phase === 'half') {
      oval(ruby, -0.049, 0.113, 0, 0.146, 0.22, 0.216);
      oval(cream, 0.007, 0.11, 0.006, 0.058, 0.159, 0.193);
      if (phase === 'bitten') for (const y of [0.052, 0.172]) oval(ruby, 0.047, y, 0, 0.111, 0.08, 0.174);
    }
  }
  if (id === 'egg') {
    if (phase === 'whole') oval(cream, 0, 0.119, 0, 0.172, 0.238, 0.172);
    else {
      oval(phase === 'fried' ? 0xfffbef : 0xffe4a9, 0, 0.017, 0, 0.31, 0.031, 0.236);
      oval(0xffac08, 0, 0.046, 0, 0.115, 0.081, 0.115);
      if (phase === 'cracked')
        for (const s of [-1, 1])
          b.part('trunk', cream, s * 0.16, 0.048, -0.11, 0.132, 0.085, 0.132, 'matte', 0, PI);
    }
  }
  if (id === 'rawChicken' || id === 'rawMeat' || id === 'rawFish') {
    const c =
      phase === 'burnt'
        ? 0x47241e
        : phase === 'cooked'
          ? 0xb75018
          : phase === 'cooking'
            ? 0xe78753
            : id === 'rawFish'
              ? steel
              : id === 'rawMeat'
                ? ruby
                : 0xf29e8a;
    if (id === 'rawFish') {
      oval(c, 0, 0.072, 0, 0.43, 0.144, 0.184);
      for (const s of [-1, 1])
        b.part('ball', c, -0.223, 0.063, s * 0.037, 0.14, 0.048, 0.067, 'matte', s * 0.6);
      oval(ink, 0.136, 0.131, 0, 0.028, 0.019, 0.03);
    } else if (id === 'rawChicken') {
      b.beam(cream, [0.055, 0.085, 0], [0.211, 0.085, 0], 0.044);
      for (const z of [-0.02, 0.02]) oval(cream, 0.21, 0.085, z, 0.057, 0.054, 0.055);
      oval(c, -0.051, 0.093, 0, 0.307, 0.185, 0.211);
      oval(c, 0.064, 0.087, 0, 0.17, 0.127, 0.142);
    } else {
      oval(cream, 0, 0.04, 0, 0.375, 0.079, 0.292);
      oval(c, 0, 0.055, 0, 0.353, 0.084, 0.267);
      oval(cream, -0.091, 0.092, 0, 0.066, 0.01, 0.071);
    }
    if (phase !== 'raw')
      for (let i = -1; i <= 1; i++)
        b.part(
          'ball',
          0x59241b,
          0.05 * i - 0.03,
          id === 'rawChicken' ? 0.18 : id === 'rawFish' ? 0.141 : 0.095,
          0,
          0.015,
          0.014,
          0.1,
          'matte',
          0.38,
        );
  }
  if (id === 'plate' || id === 'glass') {
    const plate = id === 'plate';
    if (phase === 'broken') {
      for (let i = 0; i < 10; i++)
        b.box(
          plate ? cream : steel,
          0.24 * Math.cos(i * 2.4),
          0.022,
          0.17 * Math.sin(i * 2.4),
          0.088,
          0.038,
          0.056,
          'plain',
          i,
        );
      return;
    }
    if (plate) {
      b.part('pole', cream, 0, 0.02, 0, 0.55, 0.04, 0.55);
      b.part('hoop', teal, 0, 0.046, 0, 0.56, 0.56, 0.26, 'plain', 0, 0, PI / 2);
      const n = phase === 'full' ? 8 : phase === 'half' ? 4 : 0;
      for (let i = 0; i < n; i++)
        b.part(
          'cushion',
          i % 2 ? 0xa64a23 : 0xd66a20,
          0.127 * Math.cos((i * PI) / 4),
          0.089,
          0.127 * Math.sin((i * PI) / 4),
          0.099,
          0.096,
          0.091,
          'matte',
          i,
        );
    } else {
      b.part('pole', steel, 0, 0.013, 0, 0.191, 0.026, 0.191);
      for (const y of [0.033, 0.284])
        b.part('hoop', 0xb2eaff, 0, y, 0, 0.188, 0.188, 0.169, 'plain', 0, 0, PI / 2);
      for (const x of [-0.086, 0.086]) b.box(0xcdf5ff, x, 0.152, 0, 0.013, 0.268, 0.016);
      if (phase === 'full') b.part('pole', 0xfaa31e, 0, 0.142, 0, 0.162, 0.24, 0.162);
      if (phase === 'spilled') oval(0xff9633, 0.186, 0.009, 0.034, 0.52, 0.017, 0.294);
    }
  }
  if (id === 'phone') {
    b.part('cushion', ink, 0, 0.189, 0, 0.201, 0.378, 0.044);
    b.box(phase === 'off' ? 0x171c29 : teal, 0, 0.193, 0.024, 0.172, 0.313, 0.007);
    if (phase === 'ringing') {
      oval(cream, 0, 0.237, 0.034, 0.076, 0.076, 0.01);
      for (const s of [-1, 1]) oval(s > 0 ? ruby : 0x5ce555, 0.046 * s, 0.093, 0.034, 0.049, 0.049, 0.01);
    }
    if (phase === 'cracked')
      for (const [x, y] of [
        [-0.081, 0.14],
        [0.074, 0.287],
        [-0.014, 0.045],
        [0.082, 0.184],
      ])
        b.beam(cream, [0.017, 0.202, 0.031], [x, y, 0.031], 0.006);
  }
}

export function phaseProp(lib, id) {
  if (Object.hasOwn(objectPhases,id)) return packProp(lib,id);
  const { part, anchor, finish } = rig(lib, id);
  const variants = new Map();
  for (const name of phases[id])
    variants.set(
      name,
      part(name, 0, 0, 0, (b) => draw(b, id, name)),
    );
  if (id === 'plate') {
    anchor('surface', 0, 0.04, 0);
    anchor('grip', -0.19, 0.021, 0);
    anchor('support', 0.19, 0.021, 0);
  } else anchor('grip', id === 'rawChicken' ? 0.16 : 0, id === 'phone' ? 0.19 : 0.094, 0);
  const asset = finish();
  asset.phase = (name) => {
    for (const [key, node] of variants) node.visible = name === key;
  };
  asset.phase(phases[id][0]);
  return asset;
}
