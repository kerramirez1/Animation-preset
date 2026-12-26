import * as T from 'three';
import { dye, plum, outlineRadius } from '../src/ink.mjs';
import { rig, cream, gold, ink, teal, ruby, sides } from './rig.mjs';
import { cloth, inkHat } from '../src/costumes.mjs';
import { retain } from '../src/index.mjs';
export const costumes = ['original', ...Object.keys(cloth)];
export const accessories = ['hat', 'helmet', 'glasses', 'boots', 'backpack', 'watch'];

// An expanded back surface leaves a rim around the visible garment. Reuse the
// cloth geometry, including layered coats, without outlining buttons or seams.
function outlineCloth(root, thickness) {
  const layers = root.children.filter(part => part.isInstancedMesh && part.name === 'cushion');
  if (!layers.length) return;
  const material = dye(plum).clone();
  material.side = T.BackSide;
  const count = layers.reduce((sum, part) => sum + part.count, 0);
  const rim = new T.InstancedMesh(layers[0].geometry, material, count);
  rim.name = 'Clothing outline';
  rim.userData.ownMaterial = true;
  const matrix = new T.Matrix4(), scale = new T.Vector3();
  let index = 0;
  for (const layer of layers) {
    for (let i = 0; i < layer.count; i++) {
      layer.getMatrixAt(i, matrix);
      scale.setFromMatrixScale(matrix);
      // The base mesh has unit diameter. Keep the boot sole on its original plane.
      const rise = root.name === 'Boots' ? thickness / 2 : 0;
      matrix.elements[13] += rise;
      scale.set(
        1 + 2 * thickness / scale.x,
        1 + 2 * (thickness - rise) / scale.y,
        1 + 2 * thickness / scale.z,
      );
      rim.setMatrixAt(index++, matrix.scale(scale));
    }
  }
  root.add(rim);
}

export function dress(lib, actor, id, extras) {
  const width = actor.profile.width,
    w = width * 2.36;
  const pieces = [];
  function add(parent, draw, name = 'Wardrobe') {
    const r = rig(lib, name);
    draw(r.b);
    const item = r.finish();
    // A portrait tube spans two radii. Only the outside of the shell is visible.
    if (parent === actor.torso && name === 'Wardrobe') outlineCloth(item.root, 2 * outlineRadius);
    if (name === 'Boots') outlineCloth(item.root, outlineRadius);
    parent.add(item.root);
    pieces.push(item);
  }
  const royal = id === 'king' || id === 'queen',
    medical = ['doctor', 'nurse', 'rescuer'].includes(id);
  const helmet =
    ['knight', 'engineer', 'firefighter', 'constructionWorker'].includes(id) ||
    extras.includes('helmet');
  if (id !== 'original' && !actor.garment)
    add(actor.torso, (b) => {
      const c = cloth[id],
        vest = ['engineer', 'constructionWorker', 'firefighter', 'rescuer'].includes(id);
      const k = id === 'knight' ? 'wornSteel' : id === 'raincoat' ? 'plain' : 'linen';
      b.part('cushion', c, 0, 0.43, 0.036, w, 1.026, 0.392, k);
      for (const s of sides) {
        b.box(vest ? gold : cream, s * 0.12, 0.762, 0.251, 0.092, 0.29, 0.031, 'linen', 0, -s * 0.56);
        if (vest) b.box(cream, s * w * 0.34, 0.44, 0.25, 0.06, 0.74, 0.03, 'lamp');
      }
      b.box(ink, 0, 0.132, 0.245, w * 0.9, 0.062, 0.031, 'linen');
      if (medical) {
        b.box(ruby, 0.186, 0.558, 0.25, 0.169, 0.039, 0.03);
        b.box(ruby, 0.186, 0.558, 0.25, 0.039, 0.169, 0.03);
      }
      if (royal || id === 'raincoat' || id === 'hoodie')
        b.part('cushion', c, 0, 0.52, -0.149, w * 1.27, 1.26, 0.32, k);
      if (id === 'businessSuit' || id === 'teacher')
        b.box(ruby, 0, 0.566, 0.265, 0.083, 0.485, 0.041, 'linen');
      if (id === 'police' || royal)
        b.part('ring', gold, 0.186, 0.55, 0.271, 0.162, 0.162, 0.36, 'patina');
      if (id === 'winterJacket')
        for (let j = 0; j < 5; j++)
          b.part('cushion', c, 0, 0.134 + 0.162 * j, 0.065, w * 1.064, 0.19, 0.43, k);
      if (id === 'shorts' || id === 'jeans')
        b.part('cushion', 0x294076, 0, 0.083, 0, w, 0.39, 0.42, 'linen');
      for (let j = 0; j < 3; j++) b.part('ball', gold, 0, 0.219 + 0.117 * j, 0.268, 0.044, 0.044, 0.04);
    });
  if (royal || helmet || extras.includes('hat') || ['farmer', 'gardener', 'fisherman'].includes(id)) {
    if(actor.cutout && actor.headwear){
      const visible=actor.headwear.visible;
      pieces.push({dispose(){actor.headwear.visible=visible}});
    }
    if (actor.headwear) actor.headwear.visible = false;
    if(actor.garment){
      const hat=inkHat(actor.head,id,royal,helmet);
      const release=retain(hat);
      pieces.push({dispose(){hat.removeFromParent();release()}});
    }else add(
      actor.head,
      (b) => {
        const c = royal ? gold : helmet ? 0xff9e16 : 0xcf8e3a;
        b.part('pole', c, 0, 0.456, 0, 1.04, 0.116, 1.01);
        b.part('ball', c, 0, 0.49, 0, 0.96, 0.494, 0.91, helmet ? 'plain' : 'linen');
        if (royal)
          for (let j = 0; j < 7; j++)
            b.part(
              'cone',
              gold,
              0.39 * Math.sin(j * 0.898),
              0.689,
              0.39 * Math.cos(j * 0.898),
              0.214,
              0.435,
              0.214,
              'patina',
            );
      },
      'Headgear',
    );
  }
  if (extras.includes('glasses'))
    add(actor.head, (b) => {
      // Keep the rings ahead of the portrait accents during a 15° turn.
      const z=actor.cutout ? .247 : .464;
      for (const s of sides) b.part('ring', ink, s * 0.181, 0.026, z, 0.34, 0.29, 0.36);
      b.box(ink, 0, 0.03, z+.002, 0.071, 0.035, 0.041);
    });
  if (extras.includes('backpack'))
    add(
      actor.torso,
      (b) => {
        b.part('cushion', teal, 0, 0.476, -0.3, 0.71, 0.82, 0.34, 'linen');
        b.part('cushion', ink, 0, 0.33, -0.49, 0.52, 0.34, 0.12, 'linen');
        b.box(gold, 0, 0.417, -0.56, 0.48, 0.016, 0.013, 'patina');
        for (const s of sides) {
          b.part('cushion', ink, s * 0.231, 0.507, 0.242, 0.073, 0.751, 0.063, 'linen');
          b.box(gold, s * 0.231, 0.414, 0.282, 0.089, 0.078, 0.021, 'patina');
        }
      },
      'Backpack',
    );
  if (extras.includes('watch'))
    add(actor.left.hand, (b) => b.part('ring', gold, 0, 0.019, 0.045, 0.112, 0.112, 0.35));
  if (extras.includes('boots') || id === 'raincoat' || helmet)
    for (const limb of [actor.left, actor.right])
      add(limb.foot, (b) => b.part('cushion', ink, 0, 0.074, 0.039, 0.235, 0.15, 0.243), 'Boots');
  return () => pieces.forEach((p) => p.dispose());
}
// Copy only materials that need animated overrides. Never recolor a shared
// cast material, world paint or another instance of the same character.
const states = {
  clean: [0xffffff, 1],
  new: [0xffffff, 1],
  dry: [0xffffff, 1],
  wet: [0x90b6ce, 0.29],
  soaked: [0x55758f, 0.18],
  dirty: [0x997655, 0.97],
  muddy: [0x704127, 1],
  dusty: [0xe5bc89, 1],
  rusty: [0xc06230, 0.86],
  worn: [0xb2a393, 0.94],
  old: [0xae9c83, 0.91],
  snowy: [0xcfe7ff, 0.86],
  frozen: [0x88cbff, 0.27],
  autumn: [0xf59535, 0.84],
  healthy: [0xabee89, 0.85],
  abandoned: [0x776953, 0.97],
  burned: [0x392c29, 1],
  injured: [0xde9389, 0.86],
  damaged: [0x857773, 0.83],
  torn: [0x967469, 0.94],
  broken: [0x6d6574, 0.88],
  cracked: [0x938479, 1],
  scratched: [0x8b98a4, 0.55],
  polished: [0xffffff, 0.16],
  on: [0xffca64, 0.31],
  off: [0x3c4550, 0.84],
  flickering: [0xffb54d, 0.31],
  calm: [0x98def7, 0.22],
  rough: [0x6aaec5, 0.45],
  polluted: [0x958044, 0.53],
  flooded: [0x4986ac, 0.19],
};
export const materialStates = Object.keys(states);
export function appearance(root, variation) {
  const materials = new Map(),
    parts = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.material.color || o.material.name === 'shade' || o.userData.cutoutInk) return;
    const src = o.material;
    if (!materials.has(src)) {
      const m = src.clone();
      m.onBeforeCompile = src.onBeforeCompile;
      m.customProgramCacheKey = src.customProgramCacheKey;
      materials.set(src, m);
    }
    parts.push([o, src]);
    o.material = materials.get(src);
  });
  const tint = new T.Color();
  return {
    apply(state, t, amount = 1) {
      const [color, rough] = states[state];
      tint.set(color);
      const f = ['new', 'clean', 'dry'].includes(state) ? 0 : amount;
      for (const [src, m] of materials) {
        m.color
          .copy(src.color)
          .multiply(tint)
          .lerp(src.color, 1 - f);
        if (m.isMeshStandardMaterial && src.name!=='Two tone fabric') {
          const wear=variation===undefined?0:.045*f*Math.sin(variation+src.color.getHex()%79);
          m.roughness=Math.max(0,Math.min(1,src.roughness+(rough-src.roughness)*f+wear));
        }
        if (m.emissive) {
          m.emissive.copy(src.emissive);
          m.emissiveIntensity = src.emissiveIntensity;
          if (state === 'off') m.emissiveIntensity = 0;
          if (state === 'on' || state === 'flickering') {
            m.emissive.copy(tint);
            m.emissiveIntensity = state === 'on' ? 1 : 0.42 + 0.35 * Math.sin(16 * t);
          }
        }
      }
    },
    dispose() {
      for (const [o, m] of parts) o.material = m;
      for (const m of materials.values()) m.dispose();
      materials.clear();
    },
  };
}
