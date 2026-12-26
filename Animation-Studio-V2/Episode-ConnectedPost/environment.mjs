import { installAerialSet } from '../world/aerial.mjs';
const block = (kind, at, size, color) => ({ kind, at, size, color });
import { shots } from './camera.mjs';
import { MeshBasicMaterial } from 'three';
export const environment = {
  world: 'farmland',
  lighting: 'morning',
  props: [{ id: 'crate', at: [0, 0, 0] }],
};
export function stage({ world, scene, items, time }) {
  const g = installAerialSet(world, 'shed', {
    at: [0, world.ground(0, 0, 2), 0],
    parts: [
      { id: 'post', ...block('post', [0, 1.7, 4], [0.84, 3.4, 0.3], 0xab9371) },
      ...[-1, 1].flatMap((s) => [
        block('wall', [s * 2, 1.75, -2], [3.99, 3.5, 0.2], 0xa6c6c7),
        block('trim', [s * 1.2, 1.75, -1.87], [0.15, 3.5, 0.15], 0x214b63),
      ]),
      { id: 'sign', ...block('sign', [0, 1.45, -1.82], [1.1, 0.5, 0.13], 0x14556b) },
    ],
  });
  const panel = world.aerial.anchors.get('post');
  if (!g.userData.prepared) {
    panel.traverse((o) => {
      if (o.isMesh) {
        o.instanceColor = null;
        o.material = new MeshBasicMaterial({ color: 0xc99f78, fog: false, toneMapped: false });
      }
    });
    g.userData.prepared = true;
  }
  const [swap, dawn] = shots.map((k) => time >= k.time + k.motion.edit);
  world.aerial.anchors.get('sign').visible = swap;
  scene.traverse((o) => {
    if (o.isDirectionalLight) {
      o.userData.initial ??= o.intensity;
      o.intensity = o.userData.initial * (dawn ? 1 : 0.65);
      o.color.setHex(dawn ? 0xffe2ac : 0x93b8ea);
    }
  });
}
