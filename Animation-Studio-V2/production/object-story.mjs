import {
  group,
  cream,
  steel,
  gold,
  ink,
  wood,
  ruby,
  teal,
  PI,
  sides,
  sin,
  cos,
  leaf,
  ivory,
  clay,
  blue,
  dark,
} from './object-kit.mjs';

import { book, page } from './object-work.mjs';

function letter(c, seal) {
  return (m) => {
    page(0.34, 0.45, c, 6)(m);
    if (seal) {
      m.cyl(ruby, 0.079, 0.058, 0.014, 0.068, 0.022, 'plain', true);
      m.ball(gold, 0.079, 0.058, 0.027, 0.029, 0.029, 0.007);
    }
  };
}
function camera(c) {
  return ({ box, cyl, ball, anchor }) => {
    box(c, 0, 0.15, 0, 0.36, 0.27, 0.51);
    cyl(ink, 0, 0.149, 0.29, 0.234, 0.137, 'matte', true);
    cyl(blue, 0, 0.149, 0.36, 0.182, 0.023, 'tile', true);
    ball(cream, -0.031, 0.181, 0.372, 0.033, 0.033, 0.009);
    box(c, 0, 0.336, -0.041, 0.073, 0.104, 0.28);
    anchor('lens', 0, 0.15, 0.38);
  };
}
export const story = [
  ...group('Storytelling', 'story', {
    letter: ['sulat liham papel message', 'hand', letter(ivory, false)],
    photograph: [
      'polaroid litrato larawan photo snapshot',
      'hand',
      ({ box, ball, anchor }) => {
        box(ivory, 0, 0.145, 0, 0.242, 0.29, 0.013);
        box(blue, 0, 0.166, 0.009, 0.212, 0.214, 0.006);
        ball(gold, 0.048, 0.215, 0.015, 0.061, 0.061, 0.007);
        ball(teal, 0, 0.106, 0.018, 0.212, 0.097, 0.009);
        Object.assign(anchor('image', 0, 0.166, 0.026).userData, { width: 0.212, height: 0.214 });
      },
    ],
    diary: ['journal talaarawan sikreto', 'hand', book(ruby, 0.26, 0.36)],
    newspaper: [
      'balita diyaryo pahayagan news',
      'hand',
      (m) => {
        page(0.61, 0.72, ivory, 11)(m);
        m.box(teal, 0.11, 0.374, 0.017, 0.249, 0.256, 0.009);
        m.ball(gold, 0.139, 0.41, 0.024, 0.096, 0.096, 0.009);
        m.box(ink, 0, 0.555, 0.014, 0.528, 0.014, 0.009);
      },
    ],
    weddingRing: [
      'singsing kasal diamond engagement',
      'hand',
      ({ ring, ball }) => {
        ring(gold, 0, 0.042, 0, 0.08, 0.08, 0.11);
        ball(steel, 0, 0.088, 0, 0.032, 0.029, 0.033, 'tile');
      },
    ],
    invitation: ['imbitasyon kasal paanyaya card', 'hand', letter(cream, true)],
    giftBox: [
      'regalo kahon present ribbon',
      'hand',
      ({ box, ring, joint }) => {
        box(teal, 0, 0.195, 0, 0.498, 0.39, 0.456);
        box(gold, 0, 0.195, 0, 0.089, 0.391, 0.464);
        joint(
          'lid',
          0,
          0.425,
          0,
          (m) => {
            m.box(blue, 0, 0, 0, 0.531, 0.084, 0.485);
            m.box(gold, 0, 0, 0, 0.09, 0.092, 0.494);
            m.box(gold, 0, 0.044, 0, 0.534, 0.014, 0.092);
            for (const s of sides) m.ring(gold, 0.069 * s, 0.108, 0, 0.165, 0.114, 0.22);
          },
          (g, t, u) => {
            g.position.y = 0.425 + 0.39 * u;
            g.rotation.z = u * 0.31;
          },
        );
      },
    ],
    envelope: [
      'sobre liham sulat mail',
      'hand',
      ({ box, rod, cyl }) => {
        box(cream, 0, 0.122, 0, 0.421, 0.244, 0.019);
        for (const s of sides) rod(wood, [s * 0.21, 0.24, 0.013], [0, 0.091, 0.013], 0.009);
        cyl(ruby, 0, 0.103, 0.022, 0.069, 0.021, 'plain', true);
      },
    ],
    locket: [
      'kuwintas palawit pendant necklace',
      'hand',
      ({ ball, ring }) => {
        ring(gold, 0, 0.267, 0, 0.211, 0.316, 0.069);
        ball(gold, 0, 0.086, 0, 0.126, 0.15, 0.042);
        ball(ruby, 0, 0.083, 0.019, 0.083, 0.103, 0.022);
      },
    ],
    photoAlbum: [
      'album litrato alaala pictures',
      'surface',
      (m) => {
        book(teal, 0.47, 0.412, true)(m);
        for (const s of sides) {
          m.box(ivory, 0.099 * s, 0.084, 0, 0.176, 0.006, 0.287);
          m.box(blue, 0.099 * s, 0.088, -0.016, 0.151, 0.005, 0.21);
        }
      },
    ],
  }),
  ...group('Electronics', 'story', {
    tablet: [
      'screen gadget aparato touch',
      'hand',
      ({ box, ball }) => {
        box(ink, 0, 0.207, 0, 0.302, 0.414, 0.034);
        box(blue, 0, 0.209, 0.02, 0.264, 0.346, 0.009);
        for (let i = -1; i <= 1; i++)
          box([cream, leaf, clay][i + 1], 0.068 * i, 0.115, 0.027, 0.046, 0.046, 0.007);
        ball(ivory, 0, 0.018, 0.018, 0.014);
      },
    ],
    radio: [
      'radyo balita antenna',
      'surface',
      ({ box, cyl, rod }) => {
        box(wood, 0, 0.189, 0, 0.564, 0.377, 0.217, 'wood');
        cyl(ink, -0.095, 0.189, 0.117, 0.306, 0.035, 'matte', true);
        cyl(dark, -0.095, 0.189, 0.137, 0.178, 0.025, 'plain', true);
        box(cream, 0.163, 0.27, 0.12, 0.158, 0.072, 0.028);
        for (const s of sides) cyl(gold, 0.164 + s * 0.05, 0.131, 0.135, 0.078, 0.078, 'patina', true);
        rod(steel, [0, 0.364, 0], [0.33, 0.76, 0], 0.016);
      },
    ],
    microphone: [
      'mikropono mic boses kanta',
      'hand',
      ({ cyl, ball, box, anchor }) => {
        cyl(ink, 0, 0.168, 0, 0.078, 0.336);
        ball(steel, 0, 0.372, 0, 0.157, 0.178, 0.157, 'wornSteel');
        cyl(dark, 0, 0.37, 0, 0.16, 0.023);
        box(ruby, 0, 0.213, 0.04, 0.027, 0.044, 0.013);
        anchor('grip', 0, 0.123, 0);
      },
    ],
    speaker: [
      'loudspeaker tunog audio sound',
      'surface',
      ({ box, cyl }) => {
        box(dark, 0, 0.391, 0, 0.479, 0.782, 0.412, 'wood');
        for (const y of [0.264, 0.609]) {
          const d = y < 0.5 ? 0.387 : 0.221;
          cyl(ink, 0, y, 0.213, d, 0.037, 'plain', true);
          cyl(steel, 0, y, 0.24, d * 0.68, 0.034, 'patina', true);
          cyl(ink, 0, y, 0.266, d * 0.42, 0.038, 'plain', true);
        }
      },
    ],
    projector: [
      'proyektor palabas pelikula',
      'surface',
      ({ box, cyl, anchor, variant }) => {
        box(ivory, 0, 0.126, 0, 0.622, 0.252, 0.463);
        for (let i = 0; i < 5; i++) box(steel, 0.132, 0.058 + i * 0.032, 0.234, 0.218, 0.016, 0.014);
        cyl(ink, -0.15, 0.13, 0.242, 0.191, 0.072, 'plain', true);
        anchor('lens', -0.15, 0.13, 0.301);
        variant('off', (m) => m.cyl(blue, -0.15, 0.13, 0.284, 0.151, 0.021, 'tile', true));
        variant('on', (m) => m.cyl(cream, -0.15, 0.13, 0.284, 0.151, 0.021, 'lamp', true));
      },
      ['off', 'on'],
    ],
    cctvCamera: [
      'kamera seguridad surveillance security',
      'wall',
      (m) => {
        camera(ivory)(m);
        m.box(steel, 0, 0.171, -0.416, 0.121, 0.119, 0.352);
        m.box(ink, 0, 0.171, -0.59, 0.22, 0.321, 0.046);
      },
    ],
    headphones: [
      'headset pandinig earphones',
      'hand',
      ({ ball, rod }) => {
        const point = (i) => [0.193 * cos((i * PI) / 10), 0.183 + 0.264 * sin((i * PI) / 10), 0];
        for (let i = 0; i < 10; i++) rod(ink, point(i), point(i + 1), 0.043);
        for (const s of sides) {
          ball(dark, s * 0.172, 0.135, 0, 0.142, 0.239, 0.181);
          ball(teal, s * 0.222, 0.135, 0, 0.067, 0.18, 0.143);
        }
      },
    ],
    router: [
      'wifi internet modem koneksyon',
      'surface',
      ({ box, rod, ball }) => {
        box(ivory, 0, 0.057, 0, 0.461, 0.114, 0.319);
        for (const s of sides) rod(ink, [s * 0.159, 0.071, -0.141], [s * 0.209, 0.451, -0.151], 0.026);
        for (let i = -2; i <= 2; i++) ball(i === 2 ? gold : leaf, 0.054 * i, 0.064, 0.161, 0.021);
      },
    ],
    gameController: [
      'laro joystick gamepad',
      'hand',
      ({ box, ball, cyl }) => {
        box(ink, 0, 0.159, 0, 0.386, 0.146, 0.114);
        for (const s of sides) ball(ink, 0.184 * s, 0.113, 0, 0.157, 0.264, 0.152, 'matte', -s * 0.38);
        for (let i = 0; i < 2; i++)
          box(steel, -0.137, 0.163, 0.082, i ? 0.031 : 0.104, i ? 0.104 : 0.031, 0.041);
        for (let i = 0; i < 4; i++)
          cyl(
            [leaf, gold, ruby, blue][i],
            0.149 + 0.042 * cos((i * PI) / 2),
            0.169 + 0.042 * sin((i * PI) / 2),
            0.08,
            0.031,
            0.029,
            'plain',
            true,
          );
      },
    ],
    videoCamera: [
      'kamera camcorder pelikula video',
      'hand',
      (m) => {
        camera(ink)(m);
        m.box(blue, -0.233, 0.15, 0, 0.142, 0.184, 0.039);
        m.ball(ruby, 0.135, 0.228, 0.259, 0.025);
      },
    ],
  }),
];
