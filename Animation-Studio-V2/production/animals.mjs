import { rig, ink, cream, gold, wood, teal, ruby, PI, sin, cos, sides } from './rig.mjs';
const species = {
  dog: [0.82, 0xaf6838],
  cat: [0.49, 0xd58238],
  rabbit: [0.38, cream],
  chicken: [0.48, cream],
  pig: [0.81, 0xeb919b],
  cow: [1.52, cream],
  goat: [0.95, 0xc5a074],
  horse: [1.76, wood],
  carabao: [1.52, 0x48545b],
  lion: [1.43, 0xdca342],
  tiger: [1.38, 0xe78929],
  elephant: [2.86, 0x8796a7],
  monkey: [0.77, wood],
  bear: [1.64, 0x643c2d],
  eagle: [0.86, wood],
  pigeon: [0.42, 0x8697b0],
  crow: [0.39, ink],
  duck: [0.51, 0x287759],
  fish: [0.34, 0xff8335],
  shark: [1.74, 0x488499],
  dolphin: [1.52, 0x428ca3],
  whale: [5.21, 0x254569],
  snake: [0.88, 0x477648],
  crocodile: [1.53, 0x4c713e],
  lizard: [0.33, 0x74a539],
  butterfly: [0.13, 0xce48bf],
  bee: [0.09, gold],
  mosquito: [0.058, ink],
  dragon: [2.61, teal],
  griffin: [1.78, gold],
  giant: [3.99, 0x9d695b],
};
export const animalIds = Object.keys(species);
export function animal(lib, id) {
  const { part, root, anchor, finish } = rig(lib, id);
  const [size, c] = species[id];
  const bird = ['eagle', 'pigeon', 'crow', 'duck', 'chicken', 'griffin'].includes(id);
  const fish = ['fish', 'shark', 'dolphin', 'whale'].includes(id);
  const bug = ['butterfly', 'bee', 'mosquito'].includes(id);
  const low = ['snake', 'crocodile', 'lizard'].includes(id);
  const y = fish || bug ? 0 : low ? 0.19 : 0.66;
  const scale = part('skeleton', 0, 0, 0);
  scale.scale.setScalar(size);
  const body = part(
    'spine',
    0,
    y,
    0,
    (m) => {
      if (id === 'snake') return;
      m.part('ball', c, 0, 0, 0, 0.58, low ? 0.29 : 0.62, fish ? 1.63 : 1.07, 'matte');
      m.part('ball', cream, 0, low ? -0.06 : -0.13, 0.081, 0.47, low ? 0.17 : 0.41, 0.96, 'matte');
      if (id === 'cow' || id === 'tiger' || id === 'bee')
        for (let j = -2; j <= 2; j++)
          m.part(
            'ball',
            ink,
            0,
            0.024,
            0.16 * j,
            0.59 - 0.036 * j * j,
            0.62 - 0.044 * j * j,
            id === 'cow' ? 0.2 : 0.058,
            'matte',
          );
      if (fish || id === 'dragon')
        m.part('cone', c, 0, 0.36, -0.17, 0.15, 0.345, 0.56, 'matte', 0, 0, -0.39);
    },
    (g, t, u, d) => {
      g.position.y = y + (fish || bug ? 0.075 * sin(t * 3) : 0.024 * Math.abs(sin((d * 5) / size)));
      g.rotation.y = fish ? 0.16 * sin(4 * t) : 0;
    },
    scale,
  );
  const head = part(
    'head',
    0,
    low ? 0.054 : fish ? 0 : 0.31,
    fish ? 0.55 : 0.49,
    (m) => {
      if (id === 'lion') m.part('ball', wood, 0, 0, -0.081, 0.81, 0.84, 0.43, 'matte');
      m.part('ball', c, 0, 0, 0, 0.54, low ? 0.28 : 0.51, 0.51, 'matte');
      m.part(
        'ball',
        bird ? gold : cream,
        0,
        -0.046,
        0.217,
        0.29,
        low ? 0.127 : 0.169,
        low ? 0.59 : 0.225,
      );
      if (id === 'elephant') m.part('trunk', c, 0, -0.23, 0.31, 0.132, 0.56, 0.13, 'matte', 0, 0, -0.29);
      if (id === 'chicken') m.part('ball', ruby, 0, 0.24, 0, 0.11, 0.23, 0.29);
      if (id === 'mosquito') m.beam(ink, [0, 0, 0.3], [0, -0.12, 0.8], 0.015);
      for (const s of sides) {
        m.part('ball', ink, 0.136 * s, 0.05, 0.213, 0.076, 0.092, 0.078);
        m.part('ball', 0xffffff, 0.136 * s, 0.074, 0.249, 0.022, 0.024, 0.021);
        if (!bird && !fish && !bug && !low) {
          m.part(
            'ball',
            c,
            0.19 * s,
            0.19,
            0,
            id === 'elephant' ? 0.34 : 0.135,
            id === 'rabbit' ? 0.59 : 0.22,
            0.125,
            'matte',
            0,
            -s * 0.25,
          );
          if (['cow', 'goat', 'carabao', 'dragon'].includes(id))
            m.beam(
              cream,
              [0.14 * s, 0.19, -0.05],
              [s * (id === 'carabao' ? 0.52 : 0.26), 0.42, -0.16],
              0.085,
              'matte',
              'trunk',
            );
        }
      }
    },
    (g, t, u) => {
      g.rotation.y = 0.19 * sin(1.72 * t);
      g.rotation.x = 0.06 * cos(3 * t) - 0.43 * u;
    },
    body,
  );
  anchor('head', 0, 0, 0.29, head);
  anchor('seat', 0, 0.32, 0, body);
  if (id === 'snake')
    for (let i = 0; i < 18; i++)
      part(
        'vertebra',
        0,
        -0.033,
        0.44 - i * 0.11,
        (m) => {
          const d = 0.247 - i * 0.0074;
          m.part('ball', c, 0, 0, 0, d, d, 0.24, 'matte');
        },
        (g, t) => (g.position.x = 0.22 * sin(i * 0.55) * sin(i * 0.47 - t * 3)),
        body,
      );
  else
    part(
      'tail',
      0,
      0,
      -(fish ? 0.66 : 0.44),
      (m) => {
        if (fish)
          m.part(
            'ball',
            c,
            0,
            0,
            -0.28,
            id === 'dolphin' ? 0.7 : 0.077,
            id === 'dolphin' ? 0.08 : 0.71,
            0.36,
          );
        else m.beam(c, [0, 0, 0], [0, low ? 0 : 0.24, low ? -0.96 : -0.49], 0.12, 'matte', 'trunk');
      },
      (g, t) => (g.rotation.y = 0.56 * sin(t * 4)),
      body,
    );
  for (const s of sides) {
    if (bird || bug || fish || id === 'dragon')
      part(
        'wing',
        s * 0.18,
        0,
        0,
        (m) => {
          for (let j = 0; j < 4; j++)
            m.part(
              'ball',
              j % 2 ? c : cream,
              s * (0.44 - 0.063 * j),
              0,
              0.27 - 0.19 * j,
              fish ? 0.38 : 0.91,
              0.076,
              0.323,
              'matte',
              s * j * 0.14,
            );
        },
        (g, t) => (g.rotation.z = s * (fish ? 0.14 : sin((bug ? 21 : 6) * t) * 0.69)),
        body,
      );
    if (!fish && !bug && id !== 'snake')
      for (const j of bird && id !== 'griffin' ? [1] : sides) {
        const h = y - 0.051;
        part(
          'leg',
          s * 0.178,
          y,
          bird ? 0 : j * 0.29,
          (m) => {
            m.part('trunk', bird ? gold : c, 0, -h / 2, 0, 0.116, h, 0.114, 'matte');
            m.part('ball', bird ? gold : ink, 0, -h, 0.048, 0.154, 0.101, 0.213);
          },
          (g, t, u, d) => (g.rotation.x = s * j * 0.51 * sin((5 * d) / size)),
          scale,
        );
      }
  }
  return finish();
}
