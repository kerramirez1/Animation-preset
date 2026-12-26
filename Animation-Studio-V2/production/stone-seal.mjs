import * as T from 'three';
import { contactMap } from '../world/geometry.mjs';

// Capped stone wedges with baked brass inlays. Use a closed-form ballistic
// arc so a reverse seek reconstructs a whole seal without running a simulation.
export function stoneSeal(root, x, z) {
  const count = 10;
  const parts = Array.from({ length: count }, (_, i) => {
    const wedge = new T.Group();
    wedge.name = 'Seal segment ' + i;
    root.add(wedge);
    const angle = (i * Math.PI * 2) / count;
    for (const [radius, y, color] of [
      [0.37, 0, 0x293349],
      [0.339, 0.005, 0xf2ac49],
      [0.297, 0.01, 0x334050],
    ]) {
      const geo = new T.CylinderGeometry(radius, radius, 0.05, 6, 1, false, -0.31, 0.62);
      geo.translate(0, 0, -0.19);
      const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color, metalness: 0.34, roughness: 0.42 }));
      m.userData.ownMaterial = true;
      m.castShadow = m.receiveShadow = true;
      m.position.y = y;
      wedge.add(m);
    }
    return (age) => {
      const flight = 0.39 + 0.039 * (i % 5);
      const t = Math.max(0, Math.min(flight, age));
      const d = 0.19 + t * (0.86 + 0.21 * (i % 3));
      wedge.position.set(x + Math.sin(angle) * d, 0.026 + 4.905 * t * (flight - t), z + Math.cos(angle) * d);
      wedge.rotation.set(
        Math.sin((t / flight) * Math.PI) * (i % 2 ? 1 : -1) * 1.57,
        angle + i * t * 0.25,
        0,
        'YXZ',
      );
    };
  });
  return (age) => {
    for (const move of parts) move(age);
  };
}

// Broad ambient shade and smaller foot contacts follow the actual planted
// feet. Keep these decals out of the directional shadow and face masks.
export function footShadows(root, actor) {
  const map = contactMap();
  const m = new T.MeshBasicMaterial({
    color: 0x271630,
    map,
    transparent: true,
    depthWrite: false,
    opacity: 0.57,
  });
  m.addEventListener('dispose', () => map.dispose());
  const anchors = [actor.root, actor.left.foot, actor.right.foot].map((node, i) => {
    const mesh = new T.Mesh(new T.PlaneGeometry(i ? 0.47 : 1.77, i ? 0.36 : 0.81), m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.userData.ownMaterial = !i;
    root.add(mesh);
    return { node, mesh };
  });
  return () => {
    for (const { node, mesh } of anchors) {
      const p = root.worldToLocal(node.getWorldPosition(mesh.position));
      mesh.scale.setScalar(1 - Math.min(0.9, Math.max(0, p.y) * 3));
      p.y = 0.009;
    }
  };
}
