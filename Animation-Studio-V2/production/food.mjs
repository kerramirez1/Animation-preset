import { ExtrudeGeometry, Quaternion, Shape, TorusGeometry, Vector3 } from 'three';
import { rig, cream, gold, ink, ruby, steel, teal, wood, PI, sin, cos } from './rig.mjs';
import { gauge, needle } from '../world/ship-fittings.mjs';

const ivory = 0xfff3d5, crust = 0xc86b24, yolk = 0xffaf08, green = 0x498537;
const produce = ['mango', 'coconut', 'orange', 'watermelonSlice', 'grapes', 'pineapple',
  'tomato', 'carrot', 'eggplant', 'corn', 'onion', 'garlic'];
const meals = ['friedEgg', 'friedChicken', 'grilledFish', 'adobo', 'pancit', 'sinigang',
  'silog', 'pandesal', 'lumpia', 'barbecue', 'burger', 'sandwich', 'pizzaSlice', 'donut',
  'rice', 'plate', 'cookedMeal'];
const utensils = ['bowl', 'fork', 'fryingPan', 'choppingBoard', 'servingTray', 'weighingScale'];
export const foodIds = Object.freeze([...produce, ...meals, ...utensils]);

// Reuse the world's geometry cache and disposal path for close-up silhouettes.
function extrude(profile) {
  return new ExtrudeGeometry(profile, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5);
}
function fruitSegment(inner, outer) {
  const profile = new Shape();
  profile.absarc(0, 0, outer, PI, 2 * PI, false);
  if (inner) profile.absarc(0, 0, inner, 2 * PI, PI, true);
  return extrude(profile);
}

// Call from direct(frame) only while the item is resting on its support.
// Recompute from the surface every seek, including while the tray is carried.
export function placeOnSurface(items, itemId, supportId, x = 0, z = 0) {
  const item = items.get(itemId);
  const surface = items.get(supportId)?.asset?.anchors.get('surface');
  if (!item?.asset || !surface || itemId === supportId || ![x, z].every(Number.isFinite))
    throw RangeError('Expected a prop, a distinct surface and finite offsets');
  const base = surface.localToWorld(new Vector3(x, 0, z));
  const root = item.root;
  const local = root.parent.getWorldQuaternion(new Quaternion()).invert();
  local.multiply(surface.getWorldQuaternion(new Quaternion()));
  root.quaternion.copy(local).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), item.desc.yaw));
  root.position.copy(root.parent.worldToLocal(base)).add(
    new Vector3(0, -item.asset.bounds.min.y * root.scale.y, 0).applyQuaternion(local),
  );
  root.updateMatrixWorld(true);
}

function fresh(b, id, shapes) {
  const oval = (c, x, y, z, w, h, d, roll = 0) => b.part('ball', c, x, y, z, w, h, d, 'plain', 0, roll);
  const leaf = (x, y, z, a) => oval(green, x, y, z, .13, .036, .066, a);
  const stalk = (y, h = .066) => b.part('pole', wood, 0, y, 0, .018, h, .018, 'wood');
  switch (id) {
    case 'mango':
      oval(0xffbc10, 0, .102, 0, .29, .19, .19, .38);
      oval(0xffbc10, -.078, .079, 0, .17, .12, .144, .3);
      b.beam(wood, [.107, .154, 0], [.142, .226, 0], .017);
      leaf(.075, .211, .012, -.1);
      break;
    case 'coconut':
      oval(0x719331, 0, .155, 0, .35, .337, .34);
      b.part('trunk', ivory, 0, .289, 0, .268, .104, .268, 'matte');
      b.part('pole', wood, 0, .342, 0, .081, .006, .081);
      b.beam(ruby, [0, .34, 0], [.068, .523, 0], .018);
      b.beam(ruby, [.068, .523, 0], [.15, .54, 0], .018);
      break;
    case 'orange':
      oval(0xff8017, 0, .113, 0, .24, .227, .24);
      stalk(.23, .034);
      leaf(.056, .247, 0, .26);
      break;
    case 'watermelonSlice':
      shapes.melon ??= fruitSegment(0, .29);
      shapes.pith ??= fruitSegment(.29, .315);
      shapes.rind ??= fruitSegment(.315, .34);
      b.part('melon', 0xef4346, 0, .34, 0, 1, 1, .086, 'matte');
      b.part('pith', ivory, 0, .34, 0, 1, 1, .086, 'matte');
      b.part('rind', green, 0, .34, 0, 1, 1, .086, 'matte');
      for (let j = -4; j <= 4; j++) {
        const a = j * .27;
        for (const s of [-1, 1])
          oval(ink, .197 * sin(a), .35 - .197 * cos(a), .043 * s, .018, .033, .009, a);
      }
      break;
    case 'grapes':
      for (let j = 0; j < 4; j++) {
        const count = 1 + j * 2;
        for (let i = 0; i < count; i++) {
          const a = i * 2 * PI / count + j;
          oval(i % 2 ? 0x754699 : 0x542774, .032 * j * cos(a), .05 + j * .072,
            .032 * j * sin(a), .101, .114, .101);
        }
      }
      stalk(.335, .141);
      leaf(.055, .362, 0, .36);
      break;
    case 'pineapple':
      oval(0xf1a727, 0, .196, 0, .298, .406, .298);
      for (let i = 0; i < 9; i++) {
        const a = i * 2 * PI / 9;
        b.part('ball', i % 2 ? green : 0x336644, .056 * sin(a), .448, .056 * cos(a),
          .061, .287, .062, 'matte', a, 0, .5);
        for (let j = 0; j < 5; j++) {
          const r = .14 * Math.sqrt(1 - ((j-2) * .31)**2), angle = a + (j%2)*PI/9;
          oval(0xd88318, r * sin(angle), .072 + j * .062, r * cos(angle), .058, .071, .058);
        }
      }
      break;
    case 'tomato':
      oval(0xf44122, 0, .091, 0, .235, .187, .222);
      for (let i = 0; i < 5; i++)
        b.part('ball', green, 0, .182, 0, .174, .02, .045, 'matte', i * PI / 5);
      break;
    case 'carrot':
      b.part('trunk', 0xfb7717, 0, .19, 0, .15, .24, .15, 'matte', 0, PI);
      b.part('cone', 0xfb7717, 0, .042, 0, .107, .11, .107, 'matte', 0, PI);
      for (let j = -1; j <= 1; j++) oval(green, j * .032, .364, 0, .049, .169, .059, -j * .4);
      break;
    case 'eggplant':
      oval(0x642571, -.012, .15, 0, .164, .298, .161, -.2);
      oval(0x642571, .022, .256, 0, .105, .205, .098, -.55);
      oval(green, .065, .332, 0, .119, .075, .117, -.55);
      b.beam(green, [.055, .317, 0], [.092, .409, 0], .034);
      break;
    case 'corn':
      oval(yolk, 0, .209, 0, .147, .406, .147);
      for (let j = 0; j < 9; j++) {
        const a = j * 2 * PI / 9;
        for (let i = 0; i < 8; i++)
          oval((i + j) % 3 ? 0xffca32 : yolk, .063 * cos(a), .105 + .037 * i, .063 * sin(a), .043, .037, .045);
      }
      for (const s of [-1, 1]) oval(green, .057 * s, .105, 0, .077, .26, .114, -.42 * s);
      break;
    case 'onion':
      oval(0xab437e, 0, .089, 0, .214, .18, .214);
      b.part('cone', 0x93356a, 0, .18, 0, .138, .119, .138);
      stalk(.219, .036);
      break;
    case 'garlic':
      for (let j = 0; j < 7; j++)
        oval(ivory, .054 * cos(j * .898), .066, .054 * sin(j * .898), .077, .127, .079);
      b.part('trunk', cream, 0, .135, 0, .056, .094, .056, 'matte');
      break;
  }
}

function rim(b, c, y, d, thickness = .18) {
  b.part('hoop', c, 0, y, 0, d, d, thickness, 'plain', 0, 0, PI / 2);
}
function disk(b, c, y, d, h) {
  b.part('pole', c, 0, y, 0, d, h, d);
}
function dish(b, anchor, deep) {
  if (deep) {
    disk(b, teal, .019, .28, .038);
    // Nested rings leave the bowl open.
    for (let j = 0; j < 8; j++)
      rim(b, j === 6 ? teal : ivory, .039 + .019 * j, .315 + .026 * j, .41);
    disk(b, ivory, .04, .3, .028);
    anchor('surface', 0, .054, 0);
  } else {
    disk(b, ivory, .022, .585, .038);
    rim(b, ivory, .042, .61, .36);
    rim(b, teal, .055, .61);
    anchor('surface', 0, .041, 0);
  }
  anchor('grip', -.19, .021, 0);
  anchor('support', .19, .021, 0);
}

function meal(b, id, anchor, shapes) {
  const oval = (c, x, y, z, w, h, d, yaw = 0) =>
    b.part('ball', c, x, y, z, w, h, d, 'matte', yaw);
  function egg(x, z) {
    for (let i = 0; i < 6; i++)
      oval(0xfffdfa, x + .048 * cos(i), .059, z + .044 * sin(i), .117, .033, .105);
    oval(yolk, x, .078, z, .102, .074, .102);
  }
  function rice(x, z, r) {
    b.part('trunk', ivory, x, .082, z, r, .081, r, 'matte');
    oval(0xfff9e8, x, .115, z, r * .78, .11, r * .78);
    for (let i = 0; i < 19; i++) {
      const a = i * 2.4, s = Math.sqrt(i / 19);
      oval(i % 2 ? cream : 0xffffff, x + r * .34 * s * cos(a), .17 - .028 * s * s,
        z + r * .34 * s * sin(a), .026, .012, .012, a);
    }
  }
  if (id === 'burger') {
    disk(b, crust, .031, .32, .061);
    disk(b, 0x592916, .09, .339, .067);
    b.box(yolk, 0, .128, 0, .288, .016, .288, 'plain', .31);
    disk(b, ruby, .156, .307, .046);
    for (let i = 0; i < 9; i++)
      oval(0x76b933, .13 * cos(.7*i), .18, .13 * sin(.7*i), .128, .035, .112);
    oval(0xe68b32, 0, .216, 0, .354, .192, .354);
    for (let i = 0; i < 15; i++)
      oval(ivory, .031 * Math.sqrt(i) * cos(i * 2.4), .312 - i * .0018,
        .031 * Math.sqrt(i) * sin(i * 2.4), .026, .01, .012, i);
    return;
  }
  if (id === 'sandwich') {
    for (const [c, y, w, h] of [[crust,.014,.34,.028],[cream,.036,.336,.028],
      [green,.062,.357,.024],[0xc74b49,.089,.336,.034],[yolk,.115,.35,.018],
      [crust,.146,.34,.046],[ivory,.17,.307,.008]])
      b.part('cushion', c, 0, y, 0, w, h, w * .83, 'matte');
    return;
  }
  if (id === 'donut') {
    shapes.dough ??= new TorusGeometry(.095, .051, 12, 28);
    for (const [c, y, h] of [[crust,.048,.94],[0xf06494,.073,.74]])
      b.part('dough', c, 0, y, 0, 1, 1, h, 'matte', 0, 0, PI / 2);
    for (let i = 0; i < 20; i++) {
      const a = i * PI / 10;
      b.box([ivory,teal,yolk][i%3], .096 * cos(a), .111, .096 * sin(a), .024, .008, .009, 'plain', i);
    }
    return;
  }
  if (id === 'pizzaSlice') {
    if (!shapes.pizza) {
      const triangle = new Shape();
      triangle.moveTo(-.168, .192);
      triangle.lineTo(.168, .192);
      triangle.lineTo(0, -.218);
      shapes.pizza = extrude(triangle);
    }
    b.part('pizza', crust, 0, .022, 0, 1, 1, .044, 'matte', 0, 0, -PI/2);
    b.part('pizza', yolk, 0, .051, 0, .98, .98, .014, 'matte', 0, 0, -PI/2);
    b.beam(0xe99437, [-.148,.049,-.18], [.148,.049,-.18], .077);
    for (const [x,z] of [[0,.066],[-.042,-.023],[.056,-.056],[-.064,-.107]])
      b.part('pole', ruby, x, .063, z, .074, .011, .074);
    return;
  }
  if (id === 'barbecue') {
    b.beam(wood, [-.32,.052,0], [.32,.052,0], .013);
    for (let i = 0; i < 5; i++) {
      const x = -.098 + i * .084;
      b.part('cushion', i%2 ? 0xd05a24 : 0x8e311a, x, .054, 0, .082, .102, .114, 'plain', .11 * sin(i));
      b.box(0x50231c, x, .105, 0, .011, .006, .081, 'plain', .24);
    }
    anchor('grip', -.237, .052, 0);
    return;
  }
  if (id === 'pandesal') {
    oval(0xde8f3a, 0, .081, 0, .275, .177, .211);
    for (let i = 0; i < 3; i++)
      oval(cream, .058 * (i-1), .17 - .012 * Math.abs(i-1), 0, .021, .013, .081, .41);
    return;
  }

  dish(b, anchor, id === 'sinigang');
  switch (id) {
    case 'plate': break;
    case 'rice': rice(0, 0, .354); break;
    case 'friedEgg': egg(0, 0); break;
    case 'silog':
      rice(-.108, -.055, .23);
      egg(.109, -.066);
      for (let i = 0; i < 3; i++)
        b.part('cushion', 0xb43924, .112 * (i - 1), .077, .123, .093, .072, .144, 'plain', -.29);
      break;
    case 'friedChicken':
      for (const s of [-1, 1]) {
        oval(0xcd6222, -.066*s, .117, .094*s, .256, .154, .161);
        oval(0xe98828, .028*s, .113, .094*s, .18, .11, .114);
        b.beam(ivory, [.098*s,.106,.094*s], [.19*s,.107,.094*s], .041);
        for (const k of [-1,1]) oval(ivory, .191*s, .107, .094*s+.023*k, .066, .062, .059);
      }
      break;
    case 'grilledFish':
      oval(0x805638, .035, .096, 0, .402, .11, .183);
      for (const s of [-1,1]) oval(crust, -.185, .079, .032*s, .153, .032, .064, .54*s);
      for (let i = -1; i <= 1; i++) oval(0x4f3021, .061*i, .148, 0, .024, .015, .128, .45);
      oval(ivory, .173, .133, .013, .04, .019, .04);
      oval(ink, .176, .142, .013, .023, .012, .023);
      for (const z of [-.147,.147]) b.part('pole', 0x9ab73c, .083, .067, z, .095, .049, .095);
      break;
    case 'sinigang':
      disk(b, 0xc67c35, .137, .418, .041);
      for (let i = 0; i < 9; i++) {
        const a = i * .698;
        b.part('cushion', [ivory,0x8a492a,0xe94928][i%3], .137*cos(a), .169, .137*sin(a),
          .077, .066, .084, 'matte', a);
        if (i%2) oval(green, .05*cos(a), .18, .05*sin(a), .161, .029, .065, -a);
      }
      break;
    case 'pancit':
      for (let i = 0; i < 16; i++)
        b.part('hoop', i%2 ? gold : 0xf8c060, .064*cos(i), .063 + .004*i, .061*sin(i),
          .283, .165, .202, 'plain', i, 0, PI/2);
      for (let i = 0; i < 12; i++)
        b.box(i%2 ? green : 0xff6c12, .114*cos(i*2.4), .136, .103*sin(i*2.4), .08, .025, .022, 'plain', i);
      break;
    case 'lumpia':
      for (let i = -2; i <= 2; i++) {
        b.beam(0xe39431, [-.119,.076,i*.069],[.119,.076,i*.069],.067);
        for (const s of [-1,1]) oval(0x8a4219, .12*s, .076, i*.069, .012, .039, .039);
      }
      b.part('pole', ruby, .185, .061, 0, .097, .036, .097);
      break;
    case 'adobo':
    case 'cookedMeal': {
      const side = id === 'cookedMeal', x = side ? .108 : 0, r = side ? .076 : .136;
      if (side) rice(-.106, 0, .244);
      oval(0x87331a, x, .052, 0, r*3.13, .03, .397);
      for (let i = 0; i < 8; i++) {
        const a = i * PI/4;
        b.part('cushion', i%3 ? 0x8f3e22 : 0xb8531f, x + r*cos(a), .101, .128*sin(a),
          r*.84, .09, .104, 'plain', a);
        oval(cream, x + r*cos(a), .146, .128*sin(a), .033, .016, .017, a);
      }
      for (const s of [-1,1]) oval(green, x + .028*s, .144, 0, .055, .022, .135, .69*s);
      break;
    }
  }
}

function kitchen({ b, part, anchor }, id) {
  switch (id) {
    case 'bowl':
      dish(b, anchor, true);
      break;
    case 'fork':
      b.part('cushion', teal, 0, .017, .091, .047, .034, .23);
      b.box(steel, 0, .016, -.072, .024, .016, .143);
      b.box(steel, 0, .016, -.141, .084, .016, .046);
      for (let i = 0; i < 4; i++) b.box(steel, i*.024-.036, .016, -.202, .012, .016, .091);
      anchor('grip', 0, .017, .096);
      anchor('tip', 0, .016, -.247);
      break;
    case 'fryingPan':
      disk(b, ink, .022, .531, .044);
      rim(b, ink, .056, .55, .7);
      rim(b, steel, .083, .55, .19);
      b.box(steel, .296, .062, 0, .146, .033, .066);
      b.part('cushion', ruby, .475, .065, 0, .289, .066, .081);
      anchor('grip', .474, .065, 0);
      anchor('surface', 0, .044, 0);
      break;
    case 'choppingBoard':
      b.part('cushion', gold, 0, .023, 0, .654, .046, .415, 'wood');
      b.part('cushion', wood, .38, .023, 0, .201, .046, .109, 'wood');
      for (const x of [-.264,.264]) b.box(wood, x, .046, 0, .021, .002, .408);
      anchor('grip', .405, .023, 0);
      anchor('surface', 0, .046, 0);
      break;
    case 'servingTray':
      b.box(teal, 0, .019, 0, 1.046, .038, .716);
      for (const s of [-1,1]) {
        b.box(gold, 0, .046, .345*s, 1.046, .041, .026);
        b.box(teal, .51*s, .046, 0, .026, .041, .716);
        for (const z of [-.132,.132]) b.box(gold, .552*s, .059, z, .098, .038, .028);
        b.box(gold, .598*s, .059, 0, .036, .038, .292);
      }
      anchor('grip', -.598, .059, 0);
      anchor('support', .598, .059, 0);
      anchor('surface', 0, .038, 0);
      break;
    case 'weighingScale': {
      b.part('cushion', teal, 0, .057, 0, .606, .114, .49);
      b.part('trunk', teal, 0, .302, 0, .453, .449, .416);
      disk(b, steel, .562, .132, .189);
      gauge(b, 0, .331, .188);
      part('Needle', 0, .331, .284, needle, (g, t, u) => g.rotation.z = (1 - 2*u) * 2*PI/3);
      const pan = part('Pan', 0, .674, 0, m => {
        disk(m, steel, 0, .659, .041);
        rim(m, ink, .026, .692, .369);
      }, (g, t, u) => g.position.y = .674 - .045*u);
      anchor('surface', 0, .0205, 0, pan);
      break;
    }
  }
}

export function foodProp(lib, id) {
  const model = rig(lib, id);
  if (produce.includes(id)) fresh(model.b, id, lib.shapes);
  else if (meals.includes(id)) meal(model.b, id, model.anchor, lib.shapes);
  else if (utensils.includes(id)) kitchen(model, id);
  else throw RangeError('Unknown food prop ' + id);
  return model.finish();
}
