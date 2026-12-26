import { rig, ink, steel, teal, cream, ruby, wood, gold, PI, sides } from './rig.mjs';
import { gauge, needle } from '../world/ship-fittings.mjs';

const white = 0xf0f6ee,
  blue = 0x328bb9,
  lime = 0x72bd51,
  black = 0x222536;
const packaged = {
  sardines: [ruby, 0.21, 0.154],
  cannedGoods: [teal, 0.23, 0.167],
  cookingOil: [gold, 0.4, 0.138],
  seasoning: [cream, 0.158, 0.089],
  ketchup: [ruby, 0.336, 0.133],
  coffee: [wood, 0.198, 0.196],
  softDrink: [ruby, 0.246, 0.137],
  milk: [white, 0.36, 0.161],
  juice: [0xff9826, 0.319, 0.139],
  shampoo: [teal, 0.32, 0.133],
  medicineBottle: [0xad5621, 0.171, 0.098],
  bandage: [cream, 0.11, 0.147],
};
const fixtures = {
  microwave: [0.92, 0.54, 0.59],
  washingMachine: [1.15, 1.48, 1.11],
  aircon: [1.49, 0.48, 0.37],
  heartMonitor: [0.68, 0.56, 0.38],
  generator: [1.28, 0.88, 0.76],
  toolbox: [0.67, 0.38, 0.37],
  suitcase: [0.6, 0.94, 0.344],
  circuitBreaker: [0.49, 0.68, 0.21],
};
const handles = {
  screwdriver: [0.44, 0.025, ruby],
  wrench: [0.48, 0.061, steel],
  thermometer: [0.26, 0.031, cream],
  syringe: [0.33, 0.046, white],
  toothbrush: [0.35, 0.026, teal],
  broom: [1.67, 0.043, wood],
  mop: [1.51, 0.039, blue],
  crutch: [1.57, 0.049, steel],
  ladle: [0.526, 0.036, wood],
  spatula: [0.492, 0.039, wood],
  kitchenKnife: [0.466, 0.053, wood],
};
export const supplyIds = Object.freeze([
  ...Object.keys(packaged),
  ...Object.keys(fixtures),
  ...Object.keys(handles),
  'riceCooker',
  'kettle',
  'blender',
  'kitchenSink',
  'faucet',
  'gasTank',
  'oxygenTank',
  'ivStand',
  'stethoscope',
  'oxygenMask',
  'fan',
  'puddle',
  'key',
  'coin',
  'banknote',
  'idCard',
  'umbrella',
  'soap',
  'trashBin',
  'laundryBasket',
  'tissue',
  'towel',
  'hanger',
  'slippers',
  'remote',
  'charger',
  'earphones',
  'drill',
  'padlock',
  'chain',
  'handcuffs',
  'pliers',
  'cable',
  'waterPump',
  'cake',
  'iceCream',
  'cookies',
  'chocolate',
  'hotdog',
  'tocino',
  'longganisa',
  'spaghetti',
  'noodles',
]);

export function supply(lib, id) {
  const { b, part, anchor, finish } = rig(lib, id);
  const box = (c, x, y, z, w, h, d, a = 0) => b.part('cushion', c, x, y, z, w, h, d, 'matte', 0, a);
  const rod = (c, x, y, z, d, h) => b.part('pole', c, x, y, z, d, h, d);
  const loop = (c, x, y, z, d, h = d) => b.part('hoop', c, x, y, z, d, h, d);
  const ball = (c, x, y, z, w, h, d) => b.part('ball', c, x, y, z, w, h, d);
  const grip = (x, y, z) => anchor('grip', x, y, z);
  const valve = (x, y, z) => {
    gauge(b, x, y, z);
    part('Needle', x, y, z + 0.096, needle, (g, t, u) => (g.rotation.z = (1 - 2 * u) * 2));
  };
  if (Object.hasOwn(packaged, id)) {
    const [c, h, d] = packaged[id];
    const cap = ['coffee', 'bandage', 'softDrink', 'sardines', 'cannedGoods'].includes(id) ? d : d * 0.58;
    const carton = id === 'milk' || id === 'juice';
    if (carton) {
      box(c, 0, h / 2, 0, d, h, d);
      b.part('trunk', white, 0, h + 0.027, 0, d, 0.057, d);
    } else rod(c, 0, h / 2, 0, d, h);
    if (id === 'coffee') rod(wood, 0, h, 0, d * 0.83, 0.009);
    else rod(id === 'bandage' ? cream : steel, 0, h + (carton ? 0.064 : 0.011), 0, cap, 0.023);
    if (id === 'sardines') {
      ball(blue, 0, h * 0.5, d * 0.56, d * 0.5, h * 0.139, 0.014);
      box(blue, -d * 0.246, h * 0.5, d * 0.56, 0.028, 0.041, 0.012, 0.33);
    }
    if (id === 'shampoo') {
      rod(white, 0, h + 0.046, 0, 0.027, 0.057);
      box(white, 0.024, h + 0.077, 0, 0.132, 0.023, 0.036);
    }
    if (id === 'coffee') loop(wood, d * 0.51, h * 0.54, 0, 0.122, 0.132);
    if (id === 'bandage') rod(wood, 0, h + 0.024, 0, 0.065, 0.008);
    else {
      box(id === 'milk' ? blue : white, 0, h * 0.49, d * 0.481, d * 0.72, h * 0.39, 0.017);
      if (id !== 'sardines')
        box(id === 'medicineBottle' ? ruby : ink, 0, h * 0.52, d * 0.55, d * 0.46, 0.014, 0.012);
      if (id === 'medicineBottle') box(ruby, 0, h * 0.52, d * 0.551, 0.014, 0.049, 0.012);
    }
    anchor('rim', 0, h + 0.024, 0);
  } else if (Object.hasOwn(fixtures, id)) {
    const [w, h, d] = fixtures[id],
      front = d / 2;
    const caseProp = id === 'suitcase' || id === 'toolbox';
    box(
      caseProp ? (id === 'toolbox' ? ruby : teal) : id === 'generator' ? gold : white,
      0,
      h / 2,
      0,
      w,
      h,
      d,
    );
    if (caseProp) {
      for (const s of sides) {
        box(ink, s * w * 0.31, h / 2, front, w * 0.065, h * 0.99, 0.026);
        box(steel, s * w * 0.31, h * 0.63, front + 0.025, 0.07, 0.084, 0.021);
      }
      b.part('arch', ink, 0, h - 0.01, 0, 0.283, 0.203, 0.37);
      grip(0, h + 0.078, 0);
    } else if (id === 'washingMachine') {
      ball(ink, 0, h * 0.426, front, 0.837, 0.837, 0.15);
      loop(steel, 0, h * 0.426, front + 0.067, 0.817);
      ball(blue, 0, h * 0.426, front + 0.066, 0.64, 0.64, 0.068);
      box(steel, 0, h * 0.865, front, w * 0.94, 0.202, 0.044);
      for (const s of sides) ball(teal, s * 0.36, h * 0.865, front + 0.046, 0.114, 0.114, 0.051);
    } else if (id === 'aircon' || id === 'generator') {
      for (let j = 0; j < 6; j++) box(ink, 0, h * (0.16 + 0.115 * j), front, w * 0.83, 0.041, 0.059);
      box(lime, w * 0.37, h * 0.86, front, 0.086, 0.04, 0.017);
      if (id === 'generator') for (const s of sides) b.part('ring', ink, s * 0.41, 0.021, 0, 0.27, 0.27, 0.6);
    } else if (id === 'circuitBreaker') {
      for (const s of sides)
        for (let j = 0; j < 4; j++)
          box(j % 2 ? ruby : ink, 0.098 * s, 0.118 + j * 0.141, front, 0.116, 0.077, 0.069);
    } else {
      box(black, -w * 0.08, h / 2, front, w * 0.704, h * 0.762, 0.028);
      for (let j = 0; j < 3; j++)
        ball([ruby, teal, lime][j], w * 0.365, h * (0.25 + 0.242 * j), front + 0.016, 0.059, 0.059, 0.037);
      if (id === 'heartMonitor') {
        const wave = [0, 0, 0.046, -0.061, 0.149, -0.103, 0.026, 0, 0];
        for (let i = 1; i < wave.length; i++)
          b.beam(
            lime,
            [-0.282 + 0.055 * (i - 1), 0.28 + wave[i - 1], front + 0.022],
            [-0.282 + 0.055 * i, 0.28 + wave[i], front + 0.022],
            0.014,
          );
      } else box(steel, 0.214, 0.27, 0.334, 0.032, 0.389, 0.058);
    }
  } else if (Object.hasOwn(handles, id)) {
    const [h, d, c] = handles[id];
    rod(c, 0, h * 0.61, 0, d, h * 0.78);
    if (id === 'screwdriver') {
      rod(steel, 0, h * 0.26, 0, 0.014, h * 0.52);
      box(ruby, 0, h * 0.775, 0, 0.059, 0.203, 0.064);
    }
    if (id === 'wrench') {
      loop(steel, 0, 0.062, 0, 0.131);
      for (const s of sides) box(steel, 0.037 * s, h, 0, 0.034, 0.101, 0.056, s * -0.4);
    }
    if (id === 'toothbrush') box(white, 0.018, 0.054, 0, 0.048, 0.104, 0.032);
    if (id === 'thermometer') {
      rod(ruby, 0, 0.061, 0, 0.015, 0.119);
      box(ink, 0, 0.187, 0.015, 0.023, 0.04, 0.009);
    }
    if (id === 'syringe') {
      rod(steel, 0, 0.049, 0, 0.008, 0.099);
      box(teal, 0, h, 0, 0.098, 0.018, 0.031);
    }
    if (id === 'broom' || id === 'mop')
      for (let j = -4; j <= 4; j++)
        box(id === 'broom' ? gold : cream, 0.039 * j, 0.204, 0, 0.046, 0.421, 0.086, 0.088 * j);
    if (id === 'crutch') {
      box(ink, 0, h, 0, 0.37, 0.081, 0.095);
      box(ink, 0.075, h * 0.58, 0, 0.169, 0.056, 0.057);
      rod(steel, 0, 0.195, 0, 0.035, 0.39);
      rod(ink, 0, 0.03, 0, 0.061, 0.06);
    }
    if (id === 'ladle') {
      ball(steel, 0, 0.049, 0.048, 0.172, 0.074, 0.177);
      b.beam(steel, [0, 0.149, 0], [0, 0.047, 0.009], 0.027);
    }
    if (id === 'spatula') box(steel, 0, 0.083, 0, 0.129, 0.167, 0.03);
    if (id === 'kitchenKnife') {
      b.box(steel, 0.018, 0.131, 0, 0.104, 0.262, 0.023);
      b.box(white, 0.064, 0.131, 0.012, 0.014, 0.246, 0.005);
      box(ink, 0, 0.267, 0, 0.076, 0.021, 0.039);
    }
    grip(0, h * 0.788, 0);
    anchor('tip', 0, 0, 0);
  } else
    switch (id) {
      case 'riceCooker':
      case 'kettle': {
        const rice = id === 'riceCooker',
          d = rice ? 0.56 : 0.385;
        rod(rice ? white : ruby, 0, 0.192, 0, d, 0.36);
        rod(ink, 0, 0.029, 0, d + 0.013, 0.058);
        rod(ink, 0, 0.367, 0, d + 0.014, 0.029);
        if (rice) ball(cream, 0, 0.379, 0, d * 0.88, 0.056, d * 0.88);
        if (rice) {
          box(steel, 0, 0.192, 0.277, 0.198, 0.18, 0.045);
          box(ruby, 0, 0.183, 0.304, 0.089, 0.044, 0.027);
        } else b.beam(ruby, [-0.136, 0.127, 0], [-0.318, 0.392, 0], 0.115);
        b.part('arch', ink, 0, 0.31, 0, d * 1.1, 0.67, 0.73);
        grip(0, 0.61, 0);
        const lid = part(
          'Lid',
          0,
          0.419,
          -d / 2,
          (m) => {
            m.part('pole', steel, 0, 0, d / 2, d, 0.054, d);
            m.part('ball', ink, 0, 0.058, d / 2, 0.131, 0.082, 0.112);
          },
          (g, t, u) => (g.rotation.x = -1.38 * u),
        );
        anchor('lid', 0, 0.058, d / 2, lid);
        anchor('inside', 0, 0.374, 0);
        break;
      }
      case 'blender':
        rod(teal, 0, 0.113, 0, 0.312, 0.226);
        b.part('trunk', steel, 0, 0.432, 0, 0.306, 0.431, 0.306, 'plain', 0, PI);
        loop(ink, 0.146, 0.458, 0, 0.162, 0.293);
        rod(ink, 0, 0.66, 0, 0.326, 0.044);
        ball(ruby, 0, 0.107, 0.149, 0.064, 0.064, 0.039);
        break;
      case 'kitchenSink':
      case 'faucet': {
        if (id === 'kitchenSink') {
          box(teal, 0, 0.43, 0, 1.623, 0.86, 0.84);
          for (const s of sides) {
            box(steel, 0, 0.931, s * 0.366, 1.67, 0.157, 0.126);
            box(steel, s * 0.661, 0.931, 0, 0.344, 0.157, 0.66);
            box(cream, s * 0.4, 0.441, 0.413, 0.729, 0.697, 0.041);
            box(ink, s * 0.142, 0.682, 0.444, 0.143, 0.038, 0.037);
          }
          box(steel, 0, 0.861, 0, 1.174, 0.022, 0.742);
          rod(ink, 0, 0.876, 0, 0.111, 0.012);
        }
        const y = id === 'kitchenSink' ? 1 : 0;
        box(steel, 0, y + 0.016, -0.333, 0.398, 0.032, 0.093);
        rod(steel, 0, y + 0.186, -0.333, 0.071, 0.372);
        box(steel, 0, y + 0.352, -0.159, 0.083, 0.078, 0.423);
        rod(steel, 0, y + 0.308, 0.029, 0.075, 0.123);
        for (const s of sides) rod(s > 0 ? blue : ruby, s * 0.148, y + 0.044, -0.338, 0.097, 0.087);
        anchor('spout', 0, y + 0.246, 0.029);
        break;
      }
      case 'gasTank':
      case 'oxygenTank': {
        const gas = id === 'gasTank',
          h = gas ? 0.772 : 1.21,
          d = gas ? 0.572 : 0.361;
        rod(gas ? blue : teal, 0, h / 2, 0, d, h);
        ball(gas ? blue : white, 0, h, 0, d, 0.265, d);
        rod(steel, 0, h + 0.152, 0, 0.112, 0.145);
        box(ruby, 0, h + 0.241, 0, 0.226, 0.04, 0.046);
        if (gas) loop(blue, 0, h + 0.144, 0, 0.379, 0.344);
        else valve(0, h - 0.204, 0.192);
        rod(ink, 0, 0.039, 0, d + 0.031, 0.078);
        grip(0, h + 0.236, 0);
        break;
      }
      case 'ivStand':
        rod(steel, 0, 1.131, 0, 0.039, 2.262);
        box(steel, 0, 2.24, 0, 0.706, 0.042, 0.045);
        for (const s of sides) {
          box(ink, 0, 0.043, 0, s > 0 ? 0.72 : 0.049, 0.078, s < 0 ? 0.72 : 0.049);
          loop(steel, 0.25 * s, 2.19, 0, 0.096);
        }
        box(0x97e6fb, 0.25, 1.94, 0, 0.241, 0.427, 0.121);
        box(white, 0.25, 1.944, 0.061, 0.182, 0.147, 0.009);
        b.beam(steel, [0.25, 1.741, 0], [0.377, 0.694, 0.136], 0.014);
        break;
      case 'stethoscope':
        for (const s of sides) {
          b.beam(ink, [0, 0.257, 0], [0.122 * s, 0.588, 0], 0.023);
          ball(steel, 0.122 * s, 0.588, 0, 0.048, 0.048, 0.039);
        }
        b.beam(ink, [0, 0.257, 0], [0.1, 0.064, 0], 0.024);
        ball(steel, 0.1, 0.062, 0, 0.123, 0.123, 0.031);
        break;
      case 'oxygenMask':
        ball(0x8bdae6, 0, 0.107, 0, 0.164, 0.207, 0.121);
        loop(steel, 0, 0.106, -0.056, 0.263, 0.124);
        rod(teal, 0, 0.019, 0.062, 0.064, 0.084);
        break;
      case 'puddle':
        ball(0x5195ab, 0, 0.009, 0, 1.54, 0.018, 0.924);
        ball(0x5195ab, 0.446, 0.009, 0.292, 0.744, 0.016, 0.538);
        break;
      case 'fan':
        rod(ink, 0, 0.052, 0, 0.56, 0.104);
        rod(steel, 0, 0.573, 0, 0.08, 1.08);
        loop(ink, 0, 1.18, 0, 0.81);
        ball(steel, 0, 1.18, 0.066, 0.154, 0.154, 0.124);
        part(
          'Rotor',
          0,
          1.18,
          0,
          (m) => {
            for (let j = 0; j < 4; j++) {
              const a = (j * PI) / 2;
              m.part(
                'ball',
                teal,
                0.206 * Math.sin(a),
                0.206 * Math.cos(a),
                0,
                0.172,
                0.337,
                0.058,
                'plain',
                0,
                -a + 0.27,
              );
            }
          },
          (g, t) => (g.rotation.z = t * 6),
        );
        break;
      case 'key':
        loop(gold, 0, 0.16, 0, 0.086);
        box(gold, 0, 0.067, 0, 0.021, 0.134, 0.019);
        for (const y of [0.014, 0.049]) box(gold, 0.015, y, 0, 0.05, 0.018, 0.019);
        break;
      case 'coin':
        rod(gold, 0, 0.009, 0, 0.094, 0.018);
        rod(cream, 0, 0.018, 0, 0.069, 0.006);
        break;
      case 'idCard':
      case 'banknote':
        box(id === 'idCard' ? white : lime, 0, 0.071, 0, 0.274, 0.142, 0.009);
        ball(id === 'idCard' ? blue : cream, -0.056, 0.077, 0.006, 0.078, 0.093, 0.007);
        for (let j = 0; j < 3; j++) box(ink, 0.06, 0.052 + j * 0.023, 0.008, 0.082, 0.01, 0.003);
        break;
      case 'umbrella':
        rod(ink, 0, 0.61, 0, 0.034, 1.22);
        b.part('cone', ruby, 0, 1.113, 0, 1.576, 0.416, 1.576);
        for (let j = 0; j < 9; j++)
          b.beam(
            cream,
            [0, 1.328, 0],
            [0.787 * Math.sin((j * 2 * PI) / 9), 0.906, 0.787 * Math.cos((j * 2 * PI) / 9)],
            0.014,
          );
        grip(0, 0.18, 0);
        break;
      case 'soap':
        box(0xe9a4ac, 0, 0.044, 0, 0.197, 0.088, 0.126);
        break;
      case 'trashBin':
      case 'laundryBasket':
        for (let j = 0; j < 12; j++) {
          const d = 0.481 + j * 0.012;
          b.part(
            'hoop',
            id === 'trashBin' ? ink : teal,
            0,
            0.028 + 0.046 * j,
            0,
            d,
            d,
            0.696,
            'plain',
            0,
            0,
            PI / 2,
          );
        }
        rod(steel, 0, 0.019, 0, 0.466, 0.038);
        if (id === 'trashBin') rod(ink, 0, 0.57, 0, 0.626, 0.053);
        else for (const s of sides) ball(s > 0 ? cream : ruby, s * 0.094, 0.491, 0, 0.293, 0.222, 0.341);
        break;
      case 'tissue':
        box(blue, 0, 0.079, 0, 0.324, 0.159, 0.182);
        box(white, 0, 0.194, 0, 0.162, 0.129, 0.031, 0.18);
        break;
      case 'towel':
        for (let i = 0; i < 3; i++) box(i === 1 ? teal : cream, 0, 0.031 + i * 0.058, 0, 0.496, 0.061, 0.307);
        break;
      case 'hanger':
        for (const s of sides) b.beam(wood, [0, 0.169, 0], [s * 0.342, 0.016, 0], 0.032);
        box(wood, 0, 0.016, 0, 0.704, 0.032, 0.033);
        loop(steel, 0, 0.224, 0, 0.113);
        break;
      case 'slippers':
        for (const s of sides) {
          ball(teal, s * 0.105, 0.025, 0, 0.174, 0.053, 0.362);
          b.part('arch', gold, s * 0.105, 0.025, -0.056, 0.171, 0.169, 0.6);
        }
        break;
      case 'remote':
        box(ink, 0, 0.16, 0, 0.112, 0.32, 0.046);
        for (let i = 0; i < 10; i++)
          ball(
            i === 9 ? ruby : cream,
            i % 2 ? 0.025 : -0.025,
            0.061 + 0.052 * Math.floor(i / 2),
            0.024,
            0.029,
            0.029,
            0.013,
          );
        break;
      case 'charger':
      case 'earphones':
      case 'cable':
        loop(ink, 0, 0.17, 0, 0.319);
        for (const s of sides) {
          b.beam(ink, [0.13 * s, 0.249, 0], [s * 0.115, 0.408, 0], 0.012);
          box(white, s * 0.115, 0.424, 0, 0.049, 0.064, 0.045);
        }
        if (id === 'charger') box(white, -0.117, 0.439, 0, 0.114, 0.141, 0.085);
        if (id === 'cable') for (const s of sides) box(gold, s * 0.115, 0.479, 0, 0.037, 0.046, 0.026);
        if (id === 'earphones')
          for (const s of sides) ball(ink, s * 0.129, 0.455, 0.011, 0.076, 0.076, 0.045);
        break;
      case 'drill':
        box(gold, 0, 0.325, 0, 0.381, 0.171, 0.156);
        box(ink, 0.076, 0.155, 0, 0.104, 0.307, 0.131, -0.14);
        box(gold, 0.085, 0.04, 0, 0.201, 0.08, 0.173);
        b.beam(steel, [-0.181, 0.325, 0], [-0.389, 0.325, 0], 0.036);
        grip(0.073, 0.168, 0);
        anchor('tip', -0.389, 0.325, 0);
        break;
      case 'padlock':
        box(gold, 0, 0.081, 0, 0.176, 0.161, 0.084);
        b.part('arch', steel, 0, 0.147, 0, 0.157, 0.254, 0.302);
        ball(ink, 0, 0.078, 0.044, 0.037, 0.051, 0.009);
        break;
      case 'chain':
      case 'handcuffs':
        for (let j = 0; j < 8; j++)
          b.part('ring', steel, 0, 0.059 + j * 0.087, 0, 0.088, 0.153, 0.124, 'plain', ((j % 2) * PI) / 2);
        if (id === 'handcuffs') for (const y of [-0.029, 0.758]) loop(steel, 0, y, 0, 0.213);
        break;
      case 'pliers':
        for (const s of sides) {
          box(ruby, 0.041 * s, 0.104, 0, 0.052, 0.22, 0.052, s * 0.32);
          box(steel, -0.03 * s, 0.258, 0, 0.041, 0.151, 0.042, s * 0.42);
        }
        ball(steel, 0, 0.197, 0.008, 0.078, 0.078, 0.07);
        break;
      case 'waterPump':
        box(ink, 0, 0.043, 0, 0.894, 0.086, 0.546);
        b.beam(teal, [-0.332, 0.299, 0], [0.319, 0.299, 0], 0.435);
        for (let j = 0; j < 6; j++) box(steel, 0.083 * j - 0.193, 0.31, 0, 0.031, 0.437, 0.404);
        rod(blue, 0.294, 0.531, 0, 0.139, 0.247);
        break;
      case 'cake':
        rod(0x83401e, 0, 0.115, 0, 0.482, 0.23);
        for (const y of [0.092, 0.224]) rod(cream, 0, y, 0, 0.493, 0.041);
        for (let i = 0; i < 8; i++)
          ball(
            ruby,
            0.166 * Math.cos((i * PI) / 4),
            0.265,
            0.166 * Math.sin((i * PI) / 4),
            0.076,
            0.081,
            0.072,
          );
        break;
      case 'iceCream':
        b.part('cone', gold, 0, 0.141, 0, 0.169, 0.287, 0.169, 'plain', 0, PI);
        ball(0xffa0a8, 0, 0.317, 0, 0.221, 0.206, 0.211);
        ball(cream, 0, 0.414, 0, 0.169, 0.158, 0.161);
        break;
      case 'cookies':
        for (let j = 0; j < 3; j++) rod(gold, 0, 0.018 + j * 0.034, 0, 0.183, 0.034);
        for (let i = 0; i < 7; i++)
          ball(wood, 0.057 * Math.cos(i), 0.105, 0.057 * Math.sin(i), 0.021, 0.009, 0.021);
        break;
      case 'chocolate':
        for (let j = 0; j < 4; j++)
          for (let i = 0; i < 2; i++)
            box(0x6c321b, 0.065 * (i - 0.5), 0.022, 0.065 * (j - 1.5), 0.063, 0.044, 0.063);
        break;
      case 'hotdog':
        for (const s of sides) ball(gold, 0, 0.071, s * 0.059, 0.398, 0.139, 0.108);
        ball(ruby, 0, 0.108, 0, 0.434, 0.111, 0.11);
        break;
      case 'longganisa':
      case 'tocino':
        for (let j = -1; j <= 1; j++) {
          if (id === 'tocino') box(0xb73323, 0, 0.031, j * 0.084, 0.191, 0.062, 0.083, 0.084 * j);
          else ball(0x9e3020, 0, 0.046, j * 0.087, 0.237, 0.092, 0.086);
        }
        break;
      case 'spaghetti':
      case 'noodles':
        rod(cream, 0, 0.025, 0, 0.51, 0.05);
        for (let j = 0; j < 16; j++)
          b.part(
            'hoop',
            gold,
            0.062 * Math.sin(j),
            0.059 + 0.004 * j,
            0.064 * Math.cos(j),
            0.252,
            0.144,
            0.239,
            'plain',
            j,
            0,
            PI / 2,
          );
        if (id === 'spaghetti') {
          ball(ruby, 0, 0.142, 0, 0.277, 0.058, 0.255);
          for (const s of sides) ball(wood, s * 0.065, 0.173, 0, 0.082, 0.078, 0.086);
        }
        break;
      default:
        throw RangeError('Missing supply geometry for ' + id);
    }
  return finish();
}
