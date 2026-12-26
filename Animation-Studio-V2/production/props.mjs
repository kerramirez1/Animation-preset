import { makeProp, props as originals, retain } from '../src/index.mjs';
import { Box3, Group, Mesh, Shape, ExtrudeGeometry, MeshStandardMaterial } from 'three';
import { rig, wood, ink, cream, teal, ruby, steel, gold, sides, sin, cos, PI, wheel, smooth } from './rig.mjs';
import { bulkheadDoor, gauge, lifeJacket, lifeRing, needle, porthole, valve } from '../world/ship-fittings.mjs';
import { lamp, crate, barrel, fern } from '../world/props.mjs';
import { supply, supplyIds } from './supplies.mjs';
import { phaseDefaults, phaseProp } from './phases.mjs';
import { foodIds, foodProp } from './food.mjs';
import { objectPack, packProp } from './object-pack.mjs';
const legacy = originals.filter((id) => id !== 'none');
const groups = {
  marine: 'lifeRing lifeJacket watertightDoor valveWheel pressureGauge porthole',
  seating: 'sofa chair officeChair rockingChair wheelchair',
  table: 'table desk bed hospitalBed stretcher',
  storage: 'cabinet bookshelf refrigerator stove television laptop computer camera',
  pack: 'wallet bag backpack hat glasses watch certificate',
  tools: 'hammer axe ladder flashlight fireExtinguisher knife shield crown bell katana',
  food: 'apple banana bread rice plate bottle drinks cookedMeal',
  story:
    'treasureChest mysteriousBox coffin treasureMap lantern crate barrel plant basket farmTools tractorTools rescueKit medicalKit window fence gear pulley flag curtain blanket',
};
export const propIds = Object.freeze([
  ...new Set([...legacy, ...Object.values(groups).join(' ').split(' '), ...foodIds, ...supplyIds, ...phaseDefaults]),
  ...objectPack.keys(),
]);
if (new Set(propIds).size !== propIds.length) throw Error('Prop ID already registered');
function original(id) {
  const root = new Group(),
    item = makeProp(id);
  root.add(item);
  root.name = id;
  const release = retain(item),
    bounds = new Box3().setFromObject(item);
  const grip = new Group();
  item.add(grip);
  return {
    root,
    bounds,
    anchors: new Map([['grip', grip]]),
    at() {},
    dispose() {
      root.removeFromParent();
      release();
    },
  };
}
export function prop(lib, id) {
  if (objectPack.has(id)) return packProp(lib,id);
  if (supplyIds.includes(id)) return supply(lib,id);
  if (phaseDefaults.includes(id)) return phaseProp(lib,id);
  if (foodIds.includes(id)) return foodProp(lib, id);
  if (legacy.includes(id) && !['shovel', 'rope', 'door'].includes(id)) return original(id);
  if (!propIds.includes(id)) throw RangeError('Unknown prop ' + id);
  const { b, part, anchor, finish, root } = rig(lib, id);
  const has = (group) => groups[group].split(' ').includes(id);
  const box = (...p) => b.box(...p),
    ball = (c, x, y, z, w, h, d, k = 'plain') => b.part('ball', c, x, y, z, w, h, d, k);
  const pole = (c, x, y, z, d, h, k = 'patina') => b.part('pole', c, x, y, z, d, h, d, k);
  const legs = (x, h, z, c = wood) => {
    for (const i of sides)
      for (const j of sides)
        box(c, x * i, h / 2, z * j, 0.074, h, 0.074, c === wood ? 'wood' : 'wornSteel');
  };
  const handle = (x, y, z, parent) => anchor('grip', x, y, z, parent);
  if (id === 'katana') {
    // The grip is the local origin. Sweep the cutting edge to a tapered point.
    const blade = new Shape();
    blade.moveTo(-.035,.19);
    blade.quadraticCurveTo(-.035,.77,.066,1.39);
    blade.lineTo(.109,1.274);
    blade.quadraticCurveTo(.032,.69,.035,.19);
    blade.closePath();
    const edge = new Mesh(new ExtrudeGeometry(blade,{
      depth:.014, bevelSize:.006, bevelThickness:.004, bevelSegments:2, curveSegments:16,
    }), new MeshStandardMaterial({color:0xbbdbfc,metalness:.68,roughness:.22,
      emissive:0x6984ac,emissiveIntensity:.46}));
    edge.userData.ownMaterial = edge.castShadow = true;
    edge.position.z = -.007;
    root.add(edge);
    for (let i=0; i<12; i++) {
      const point = u => [-.033+.099*u*u, .19+1.16*u+.04*u*u, .01];
      b.beam(0xc7f9ff, point(i/12), point((i+1)/12), .013, 'light');
    }
    pole(ink,0,-.022,0,.07,.363,'linen');
    for(let i=-3;i<=3;i++) for(const s of sides)
      b.box(i%2?0xecc772:0xfbedd7,0,.047*i-.017,0,.016,.087,.07,'linen',0,s*.87);
    pole(gold,0,-.21,0,.084,.035,'patina');
    pole(gold,0,.185,0,.098,.083,'patina');
    pole(ink,0,.153,0,.285,.033,'patina');
    for(let i=0;i<8;i++)
      ball(gold,.12*cos(i*PI/4),.155,.12*sin(i*PI/4),.069,.041,.071,'patina');
    handle(0,0,0);
    anchor('guard',0,.153,0);
    anchor('tip',.066,1.39,0);
  } else if (id === 'lifeRing') {
    lifeRing(b, 0, 0.5, 0);
    handle(-0.36, 0.5, 0);
    anchor('support', 0.36, 0.5, 0);
  } else if (id === 'lifeJacket') {
    lifeJacket(b);
    handle(-0.19, 0.63, 0);
    anchor('support', 0.19, 0.63, 0);
  } else if (id === 'porthole') {
    porthole(b, 0, 0.49, 0);
    handle(0, 0.085, 0.08);
  } else if (id === 'pressureGauge') {
    gauge(b, 0, 0.26, 0);
    part('Needle', 0, 0.26, 0.096, needle, (g, t, u) => (g.rotation.z = (1 - 2 * u) * 2.09));
    handle(0, 0.26, -0.07);
  } else if (id === 'watertightDoor' || id === 'valveWheel') {
    const door = id === 'watertightDoor';
    const leaf = door ? part('Panel', -0.83, 0, 0, bulkheadDoor,
      (g, t, u) => (g.rotation.y = 1.51 * smooth((u - 0.25) / 0.75))) : undefined;
    const handwheel = part('Valve', door ? 0.83 : 0, door ? 1.04 : 0.3, door ? 0.26 : 0,
      m => valve(m, 0, 0, 0), (g, t, u) => (g.rotation.z = -PI * (door ? smooth(4 * u) : 2 * u)), leaf);
    handle(0.276, 0, 0, handwheel);
    anchor('support', -0.276, 0, 0, handwheel);
  } else if (id === 'shovel') {
    pole(wood, 0, 0.97, 0, 0.067, 1.38, 'wood');
    b.part('cushion', steel, 0, 0.22, 0, 0.35, 0.39, 0.054, 'wornSteel');
    b.part('cushion', ink, 0, 0.066, 0.017, 0.24, 0.127, 0.04, 'patina');
    pole(ink, 0, 0.38, 0, 0.089, 0.27, 'wornSteel');
    for (const s of sides) b.beam(ruby, [0, 1.63, 0], [s * 0.13, 1.78, 0], 0.038);
    box(ink, 0, 1.78, 0, 0.32, 0.06, 0.068);
    handle(0, 1.19, 0);
    anchor('support', 0, 0.87, 0);
  } else if (id === 'certificate') {
    box(cream, 0, .17, 0, .66, .46, .018, 'linen');
    for (const s of sides) {
      box(gold, s * .30, .17, .012, .01, .41, .006);
      box(gold, 0, .17 + s * .20, .012, .61, .01, .006);
    }
    box(ink, 0, .31, .016, .32, .03, .005);
    for (let i = 0; i < 4; i++) box(teal, -.06, .23 - i * .041, .016, .32 - .023 * i, .01, .005);
    ball(ruby, .18, .09, .027, .13, .13, .016);
    ball(gold, .18, .09, .04, .09, .09, .014);
    handle(0,0,0);
  } else if (id === 'rope') {
    pole(0xa87644, 0, -.305, 0, .042, 1.11, 'thatch');
    for (let i = 0; i < 20; i++)
      b.part('pole', cream, 0, -.83 + i * .056, 0, .046, .014, .046, 'linen', 0, .46);
    part('Upper rope', 0, .25, 0, m => {
      m.part('pole', 0xa87644, 0, .875, 0, .042, 1.75, .042, 'thatch');
      for (let i = 0; i < 31; i++)
        m.part('pole', cream, 0, .03 + i * .056, 0, .046, .014, .046, 'linen', 0, .46);
    }, g => { g.quaternion.identity(); g.scale.y = 1; });
    handle(0, 0, 0);
    anchor('support', 0, 0.25, 0);
  } else if (id === 'door') {
    const leaf = part(
      'Panel',
      1,
      0,
      0,
      (m) => {
        m.box(teal, -0.58, -0.07, -0.1, 1.16, 2.72, 0.093, 'wood');
        for (const y of [-0.88, -0.14, 0.78]) {
          m.box(cream, -0.58, y, -0.039, 0.91, 0.63, 0.042, 'wood');
          m.box(y > 0 ? 0x7fb6d1 : teal, -0.58, y, -0.008, 0.811, 0.53, 0.044, y > 0 ? 'glass' : 'wood');
        }
        m.part('ball', gold, -1, 0, 0.065, 0.136, 0.136, 0.124, 'patina');
        for (const y of [-1, 1]) m.box(steel, 0, y, 0, 0.053, 0.21, 0.052, 'patina');
      },
      (g, t, u) => (g.rotation.y = 1.58 * u),
    );
    handle(-1, 0, 0.065, leaf);
  } else if (has('seating')) {
    const sofa = id === 'sofa',
      office = id === 'officeChair',
      wheelchair = id === 'wheelchair',
      w = sofa ? 2.68 : 0.87;
    const seat = part(
      'seat',
      0,
      0,
      0,
      (m) => {
        m.part('cushion', teal, 0, 0.55, 0, w, 0.23, 0.89, 'linen');
        m.part(
          'cushion',
          office ? ink : teal,
          0,
          1.08,
          -0.41,
          w,
          office ? 1.21 : 0.91,
          0.21,
          'linen',
          0,
          0,
          -0.13,
        );
        for (const s of sides) {
          m.part(
            'cushion',
            sofa ? gold : wood,
            s * (w / 2 - 0.03),
            0.76,
            0,
            0.14,
            0.26,
            0.89,
            sofa ? 'linen' : 'wood',
          );
          if (sofa)
            m.part('pillow', cream, s * 0.82, 0.94, -0.18, 0.54, 0.54, 0.26, 'linen', 0, 0.16 * s);
          if (id === 'rockingChair')
            for (let k = -4; k <= 4; k++)
              m.box(
                wood,
                s * 0.36,
                0.053 + k * k * 0.012,
                k * 0.16,
                0.093,
                0.09,
                0.18,
                'wood',
                0,
                0,
                -k * 0.14,
              );
          if (!office)
            for (const j of sides) m.box(ink, s * (w / 2 - 0.076), 0.26, j * 0.32, 0.069, 0.5, 0.069);
        }
      },
      (g, t, u) => {
        g.rotation.x = id === 'rockingChair' ? 0.13 * sin(2 * t) : 0;
        g.rotation.y = office ? u * PI : 0;
      },
    );
    anchor('seat', 0, 0.665, 0.12, seat);
    if (office) {
      pole(steel, 0, 0.24, 0, 0.08, 0.44);
      for (let i = 0; i < 3; i++) box(ink, 0, 0.06, 0, 0.059, 0.076, 0.89, 'plain', (i * PI) / 3);
    }
    if (wheelchair)
      for (const s of sides)
        part(
          'rim',
          s * 0.535,
          0.39,
          -0.08,
          (m) => wheel(m, 0.78, 0.09),
          (g, t, u, d) => (g.rotation.x = d / 0.39),
        );
  } else if (has('table')) {
    const bed = !['desk', 'table'].includes(id),
      w = bed ? 1.37 : 2.16,
      d = bed ? 2.53 : 1.12,
      h = bed ? 0.53 : 0.93;
    legs(w * 0.44, h, d * 0.42, id === 'hospitalBed' || id === 'stretcher' ? steel : wood);
    box(wood, 0, h, 0, w, 0.14, d, 'wood');
    anchor('surface', 0, h + 0.07, 0);
    if (bed) {
      b.part('cushion', cream, 0, h + 0.18, 0, w, 0.26, d, 'linen');
      b.part('pillow', 0xfff6f1, 0, h + 0.39, -0.83, 1.06, 0.22, 0.57, 'linen');
      b.part(
        'cushion',
        id === 'bed' ? teal : 0x8fccdf,
        0,
        h + 0.34,
        0.38,
        w + 0.04,
        0.115,
        1.79,
        'linen',
      );
      anchor('seat', 0, h + 0.39, 0);
      if (id !== 'bed')
        for (const s of sides) b.beam(steel, [s * 0.7, 0.99, -1], [s * 0.7, 0.99, 1], 0.06);
    } else if (id === 'desk')
      part(
        'drawer',
        0.62,
        h - 0.2,
        0,
        (m) => {
          m.box(wood, 0, 0, 0, 0.7, 0.24, 0.91, 'wood');
          m.box(gold, 0, 0, 0.49, 0.28, 0.04, 0.065);
        },
        (g, t, u) => (g.position.z = 0.45 * u),
      );
  } else if (['cabinet', 'bookshelf', 'refrigerator', 'stove'].includes(id)) {
    const fridge = id === 'refrigerator',
      stove = id === 'stove',
      h = stove ? 1.14 : 2.18,
      c = fridge ? cream : stove ? steel : wood,
      k = stove || fridge ? 'patina' : 'wood';
    box(c, 0, h / 2, -0.37, 1.33, h, 0.09, k);
    for (const s of sides) box(c, s * 0.62, h / 2, 0, 0.09, h, 0.81, k);
    for (let i = 0; i <= 4; i++) {
      box(c, 0, 0.047 + ((h - 0.094) * i) / 4, 0, 1.33, 0.09, 0.84, k);
      if (id === 'bookshelf' && i < 4)
        for (let j = 0; j < 9; j++)
          box(
            [teal, ruby, gold, ink][(i + j) % 4],
            -0.51 + j * 0.123,
            0.26 + i * 0.52,
            0.12,
            0.112,
            0.32 + 0.04 * sin(j),
            0.44,
            'linen',
          );
    }
    if (stove)
      for (const s of sides)
        for (const j of sides)
          b.part('ring', ink, s * 0.33, h + 0.02, j * 0.19, 0.35, 0.35, 0.34, 'wornSteel', 0, 0, PI / 2);
    if (id !== 'bookshelf') {
      const door = part(
        'hinge',
        -0.66,
        0,
        0.44,
        (m) => {
          m.box(c, 0.66, h / 2, 0, 1.31, h, 0.085, k);
          m.box(stove ? ink : gold, 1.18, h * 0.57, 0.089, 0.049, 0.39, 0.061);
          if (stove) m.box(ink, 0.6, 0.55, 0.054, 0.89, 0.62, 0.045, 'glass');
        },
        (g, t, u) => (g.rotation.y = -1.56 * u),
      );
      handle(1.18, h * 0.57, 0.124, door);
    }
  } else if (['television', 'computer', 'laptop'].includes(id)) {
    const laptop = id === 'laptop',
      s = laptop ? 0.61 : id === 'computer' ? 0.93 : 1.54;
    box(ink, 0, 0.04, 0, s * 0.91, 0.069, laptop ? 0.42 : 0.28);
    if (!laptop) box(steel, 0, 0.18, 0, 0.11, 0.32, 0.094);
    part(
      'display',
      0,
      laptop ? 0.08 : 0.26,
      laptop ? -0.19 : 0,
      (m) => {
        m.box(ink, 0, s * 0.31, 0, s, s * 0.63, 0.06);
        m.box(0x278cc3, 0, s * 0.31, 0.034, s * 0.95, s * 0.56, 0.015, 'lamp');
        for (let j = 0; j < 5; j++)
          m.box(cream, -s * 0.17, s * (0.5 - j * 0.083), 0.047, s * (0.26 + 0.031 * j), 0.013, 0.01);
      },
      (g, t, u) => (g.rotation.x = laptop ? 1.49 * u : 0),
    );
  } else if (id === 'camera') {
    box(ink, 0, 0.14, 0, 0.41, 0.28, 0.19);
    b.part('pole', steel, 0, 0.14, 0.16, 0.23, 0.22, 0.23, 'patina', 0, 0, PI / 2);
    ball(0x244580, 0, 0.14, 0.27, 0.19, 0.19, 0.06, 'glass');
  } else if (['treasureChest', 'mysteriousBox', 'coffin'].includes(id)) {
    const w = id === 'coffin' ? 2.43 : id === 'mysteriousBox' ? 0.66 : 1.28,
      d = 0.83,
      h = 0.66;
    box(ink, 0, 0.054, 0, w, 0.1, d, 'wood');
    for (const s of sides) {
      box(wood, 0, h / 2, d * 0.46 * s, w, h, 0.068, 'wood');
      box(wood, s * (w / 2 - 0.04), h / 2, 0, 0.08, h, d, 'wood');
      box(gold, s * w * 0.34, h / 2, 0.42, 0.067, h, 0.032, 'patina');
    }
    const lid = part(
      'lid',
      0,
      h,
      -d / 2,
      (m) => {
        m.part('cushion', wood, 0, 0.074, d / 2, w + 0.052, 0.21, d + 0.06, 'wood');
        for (const s of sides) m.box(gold, s * w * 0.34, 0.18, d / 2, 0.071, 0.024, d, 'patina');
        m.box(gold, 0, -0.018, d + 0.032, 0.17, 0.21, 0.051, 'patina');
      },
      (g, t, u) => (g.rotation.x = -1.71 * u),
    );
    handle(0, 0, d, lid);
    anchor('inside', 0, 0.27, 0);
    if (id === 'treasureChest')
      for (let j = 0; j < 34; j++)
        pole(gold, 0.42 * sin(j * 3.3), 0.43 + j * 0.005, 0.27 * cos(j), 0.154, 0.041);
  } else if (id === 'window' || id === 'fence' || id === 'ladder') {
    const ladder = id === 'ladder',
      h = ladder ? 3.4 : id === 'window' ? 1.74 : 1.18,
      w = ladder ? 0.78 : 1.84;
    for (const s of sides) box(wood, (s * w) / 2, h / 2, 0, 0.088, h, 0.091, 'wood');
    if (id === 'fence')
      for (let i = 0; i < 10; i++) box(cream, i * 0.18 - 0.81, 0.52, 0, 0.13, 1.04, 0.08, 'wood');
    for (let i = 0; i <= (ladder ? 10 : 1); i++)
      box(wood, 0, 0.095 + ((h - 0.19) * i) / (ladder ? 10 : 1), 0.046, w, 0.088, 0.09, 'wood');
    if (id === 'window')
      part(
        'window',
        -w / 2,
        0,
        0.1,
        (m) => {
          m.box(0x74aebb, w / 2, h / 2, 0, w - 0.075, h - 0.12, 0.045, 'glass');
          m.box(cream, w / 2, h / 2, 0.026, 0.066, h, 0.048);
        },
        (g, t, u) => (g.rotation.y = -1.48 * u),
      );
  } else if (['flag', 'curtain', 'blanket'].includes(id)) {
    if (id === 'flag') pole(wood, 0, 1.46, 0, 0.067, 2.92);
    for (let i = 0; i < 14; i++)
      part(
        'pleat',
        i * 0.11,
        id === 'flag' ? 2.43 : id === 'curtain' ? 1.12 : 0.055,
        0,
        (m) =>
          m.box(
            id === 'flag' ? ruby : teal,
            0,
            0,
            0,
            0.123,
            id === 'flag' ? 0.87 : id === 'curtain' ? 2.23 : 0.086,
            id === 'blanket' ? 2 : 0.046,
            'linen',
          ),
        (g, t, u) => {
          g.position.z = 0.062 * sin(i * 0.52 + t * 3);
          if (id === 'curtain') g.position.x = i * 0.11 * (1 - 0.72 * u);
        },
      );
  } else if (id === 'gear' || id === 'pulley') {
    part(
      'axle',
      0,
      0.57,
      0,
      (m) => {
        m.part('ring', steel, 0, 0, 0, 0.93, 0.93, 1.4, 'patina');
        for (let j = 0; j < 8; j++)
          m.box(ink, 0, 0, 0, 0.068, id === 'gear' ? 1.05 : 0.86, 0.12, 'wornSteel', 0, (j * PI) / 8);
        m.part('ball', gold, 0, 0, 0, 0.22, 0.22, 0.21);
      },
      (g, t, u) => (g.rotation.z = 2 * PI * u),
    );
  } else if (id === 'lantern') lamp(b, 0, 0, 0);
  else if (id === 'crate') crate(b, 0, 0, 0);
  else if (id === 'barrel') barrel(b, 0, 0, 0);
  else if (id === 'plant') fern(b, 0, 0, 0);
  else if (['hammer', 'axe', 'knife', 'farmTools', 'tractorTools'].includes(id)) {
    pole(wood, 0, 0.37, 0, 0.062, 0.74, 'wood');
    handle(0, 0.18, 0);
    if (id === 'knife') box(steel, 0.04, 0.78, 0, 0.15, 0.66, 0.029, 'patina');
    else if (id === 'axe')
      b.part('trunk', steel, 0.118, 0.69, 0, 0.34, 0.34, 0.124, 'wornSteel', 0, PI / 2);
    else {
      box(steel, 0, 0.68, 0, 0.45, 0.136, 0.16, 'patina');
      if (id !== 'hammer')
        for (let i = -2; i <= 2; i++) box(steel, i * 0.088, 0.82, 0, 0.036, 0.31, 0.038);
    }
  } else if (id === 'shield' || id === 'watch' || id === 'glasses') {
    for (const s of id === 'glasses' ? sides : [0]) {
      const d = id === 'shield' ? 0.83 : 0.14;
      b.part(
        'disk',
        id === 'glasses' ? 0x426284 : cream,
        s * 0.08,
        d / 2,
        0,
        d,
        1,
        d,
        'glass',
        0,
        0,
        PI / 2,
      );
      b.part('ring', gold, s * 0.08, d / 2, 0.01, d, d, d, 'patina');
    }
    box(ink, 0, 0.07, -0.021, id === 'watch' ? 0.42 : 0.21, 0.03, 0.034);
  } else if (id === 'crown' || id === 'hat') {
    pole(id === 'hat' ? teal : gold, 0, 0.101, 0, 0.47, 0.2);
    if (id === 'crown')
      for (let j = 0; j < 7; j++)
        b.part(
          'cone',
          gold,
          0.19 * cos(j * 0.898),
          0.25,
          0.19 * sin(j * 0.898),
          0.144,
          0.26,
          0.144,
          'patina',
        );
    else pole(ink, 0, 0.046, 0, 0.64, 0.033);
  } else if (
    id === 'flashlight' ||
    id === 'fireExtinguisher' ||
    id === 'bell' ||
    id === 'bottle' ||
    id === 'drinks'
  ) {
    const exting = id === 'fireExtinguisher',
      bell = id === 'bell',
      h = exting ? 0.74 : 0.39;
    b.part(
      bell ? 'trunk' : 'pole',
      exting ? ruby : bell ? gold : id === 'flashlight' ? ink : teal,
      0,
      h / 2,
      0,
      bell ? 0.41 : 0.2,
      h,
      bell ? 0.41 : 0.2,
      'patina',
    );
    pole(
      id === 'flashlight' ? cream : ink,
      0,
      h + 0.051,
      0,
      id === 'flashlight' ? 0.27 : 0.086,
      0.1,
      id === 'flashlight' ? 'lamp' : 'patina',
    );
    if (exting) {
      box(ink, 0.081, 0.84, 0, 0.29, 0.074, 0.064);
      box(steel, 0.084, 0.901, 0, 0.24, 0.026, 0.052, 'patina', 0, -0.15);
      pole(ink, 0, 0.025, 0, 0.212, 0.05);
      box(cream, 0, 0.46, 0.099, 0.125, 0.25, 0.014);
      for (let i = 0; i < 4; i++) box(i ? ink : ruby, 0, 0.54 - 0.05 * i, 0.109, 0.093, i ? 0.011 : 0.032, 0.008);
      b.beam(ink, [0, 0.8, 0], [-0.166, 0.73, 0], 0.036);
      b.beam(ink, [-0.166, 0.73, 0], [-0.166, 0.35, 0], 0.036);
      pole(ink, -0.166, 0.28, 0, 0.074, 0.154);
      handle(0.127, 0.84, 0);
      anchor('support', 0, 0.21, 0);
    }
    if (id === 'flashlight') {
      for (let i = 0; i < 5; i++) pole(steel, 0, 0.065 + i * 0.043, 0, 0.208, 0.011);
      pole(ink, 0, 0.41, 0, 0.29, 0.155);
      box(ruby, 0, 0.285, 0.102, 0.048, 0.069, 0.024);
      handle(0, 0.166, 0);
      anchor('lens', 0, 0.491, 0);
    }
    if (bell) ball(ink, 0, 0.01, 0, 0.099, 0.099, 0.099);
  } else if (has('food') || id === 'basket') {
    if (id === 'apple') {
      ball(ruby, 0, 0.113, 0, 0.25, 0.23, 0.25);
      pole(wood, 0, 0.237, 0, 0.021, 0.072);
    } else if (id === 'banana')
      for (let j = -3; j <= 3; j++) ball(gold, j * 0.058, 0.06 + j * j * 0.009, 0, 0.11, 0.094, 0.095);
    else if (id === 'bread') b.part('cushion', 0xd79147, 0, 0.095, 0, 0.43, 0.19, 0.22, 'matte');
    else if (id === 'basket') {
      pole(wood, 0, 0.022, 0, 0.415, 0.044, 'thatch');
      for (let j = 0; j < 9; j++) {
        const d = 0.43 + j * 0.017;
        b.part('hoop', j % 2 ? wood : gold, 0, 0.043 + j * 0.03, 0, d, d, 0.54, 'thatch', 0, 0, PI / 2);
      }
      b.part('arch', wood, 0, 0.28, 0, 0.57, 0.56, 0.51, 'wood');
      anchor('grip', 0, 0.532, 0);
      anchor('surface', 0, 0.044, 0);
    }
  } else if (id === 'treasureMap') {
    box(cream, 0, 0.005, 0, 0.54, 0.01, 0.38, 'linen');
    for (const s of sides) box(ruby, 0.11, 0.016, 0, 0.102, 0.012, 0.022, 'plain', s * 0.79);
  } else if (id === 'wallet') {
    for (const s of sides) box(wood, 0, 0.076, s * 0.019, 0.218, 0.15, 0.019, 'linen');
    box(ink, 0, 0.011, 0, 0.216, 0.018, 0.05);
    box(teal, -0.024, 0.119, 0, 0.13, 0.088, 0.009);
    box(wood, 0.08, 0.078, 0.034, 0.075, 0.046, 0.013);
    ball(gold, 0.063, 0.078, 0.043, 0.023, 0.023, 0.011);
    handle(0, 0.038, 0);
  } else if (id === 'rescueKit' || id === 'medicalKit') {
    const medical = id === 'medicalKit';
    box(medical ? ruby : 0xe56b1e, 0, 0.28, 0, 0.69, 0.56, 0.28);
    box(ink, 0, 0.439, 0, 0.701, 0.019, 0.291);
    for (const s of sides) {
      box(steel, s * 0.226, 0.439, 0.153, 0.081, 0.113, 0.035, 'patina');
      box(ink, s * 0.119, 0.596, 0, 0.041, 0.113, 0.058);
      box(ink, s * 0.289, 0.045, 0, 0.119, 0.09, 0.301);
    }
    box(ink, 0, 0.65, 0, 0.277, 0.048, 0.06);
    if (medical) {
      box(cream, 0, 0.25, 0.151, 0.27, 0.069, 0.031);
      box(cream, 0, 0.25, 0.151, 0.069, 0.27, 0.031);
    } else {
      box(ink, 0, 0.23, 0.147, 0.663, 0.144, 0.023);
      for (let i = -3; i <= 3; i++)
        box(gold, i * 0.086, 0.23, 0.163, 0.048, 0.127, 0.013, 'plain', 0, -0.46);
    }
    handle(0, 0.65, 0);
    anchor('support', 0, 0.02, 0);
  } else if (id === 'bag' || id === 'backpack') {
    const pack = id === 'backpack', w = pack ? 0.51 : 0.71, h = pack ? 0.64 : 0.45;
    b.part('cushion', pack ? teal : wood, 0, h / 2, 0, w, h, 0.28, 'linen');
    b.part('arch', ink, 0, h - 0.035, 0, 0.31, 0.27, 0.42, 'linen');
    if (pack) {
      b.part('cushion', 0x105361, 0, 0.197, 0.142, 0.419, 0.255, 0.122, 'linen');
      box(gold, 0, 0.237, 0.204, 0.355, 0.016, 0.014);
      for (const s of sides)
        b.part('hoop', ink, s * 0.144, 0.322, -0.138, 0.29, 0.529, 1.3, 'linen', PI / 2);
    } else {
      box(0x663623, 0, 0.329, 0.143, 0.657, 0.191, 0.04, 'linen');
      for (const s of sides) {
        box(ink, s * 0.202, 0.241, 0.171, 0.052, 0.36, 0.025, 'linen');
        box(gold, s * 0.202, 0.191, 0.191, 0.081, 0.065, 0.021);
      }
    }
    handle(0, h + 0.086, 0);
    anchor('support', 0, 0.03, 0);
  } else throw Error('Missing geometry for prop ' + id);
  return finish();
}
