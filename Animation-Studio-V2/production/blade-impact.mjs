import * as T from 'three';
import { additiveParticles } from '../world/accents.mjs';
import { random } from '../world/land.mjs';
import { effect } from './effects.mjs';

// Mount once under a rigid set. freeTile releases the meshes with that set.
// All positions are local to the set. No frame history or timers.
export function bladeImpact(root, seed) {
  const burst = new T.Group();
  burst.name = 'Blade contact';
  root.add(burst);
  const flash = new T.PointLight(0xffca7b, 0, 3.4);
  flash.name = 'Blade flash';
  burst.add(flash);
  const rng = random(1, 5, seed);
  function glow(geometry, color, parent = burst) {
    const material = new T.MeshBasicMaterial({
      color,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
    });
    additiveParticles(material, true);
    const m = new T.Mesh(geometry, material);
    m.userData.ownMaterial = true;
    parent.add(m);
    return m;
  }
  const core = glow(new T.OctahedronGeometry(1), 0xfff3a4);
  const halo = glow(new T.RingGeometry(0.957, 1, 52), 0xffc452);
  const sparks = Array.from({ length: 32 }, (_, i) => {
    const m = glow(new T.OctahedronGeometry(1), i % 3 ? 0xff9a3a : 0x9cecff);
    return { m, a: rng() * Math.PI * 2, v: 1 + rng() * 4, length: rng() * 0.24 + 0.054, z: rng() - 0.5 };
  });
  const streaks = [0x67e5ff, 0xff5766].map((color) => {
    const geometry = new T.PlaneGeometry(1, 1, 12, 1);
    const trail = glow(geometry, color, root);
    trail.frustumCulled = false;
    return trail;
  });
  // One draw call for the tapered radial lines on the finishing blow.
  const rays = [];
  for (let i = 0; i < 31; i++) {
    const a = (i + rng()) * 2 * Math.PI / 31;
    const x = Math.cos(a), y = Math.sin(a), end = 2.9 + rng() * 1.6;
    const start = 1.52 + rng();
    rays.push(x*start,y*start,0, x*end-y*.014,y*end+x*.014,0, x*end+y*.014,y*end-x*.014,0);
  }
  const lines = glow(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(rays, 3)), 0xffced3);
  const dust = effect('dust', seed),
    pieces = effect('debris', seed + 1);
  const ripple = glow(new T.RingGeometry(0.962, 1, 64), 0xff92b5, root);
  ripple.rotation.x = -Math.PI / 2;
  for (const f of [dust, pieces]) {
    root.add(f.root);
    f.root.traverse((m) => {
      if (!m.isMesh) return;
      m.userData.ownMaterial = true;
      m.addEventListener('dispose', () => m.geometry.dispose());
    });
  }
  return function sample(age, center, blades, power = 1) {
    // Scope intentional contact to the two cutting edges in the active burst.
    for (const blade of blades) blade.userData.edgeContact =
      blades.length===2 && age>=-.15 && age<.31 ? blades.find(other=>other!==blade)?.uuid : undefined;
    burst.position.copy(center);
    flash.color.set(power > 1 ? 0xff69de : 0xffb65c);
    flash.intensity = age < 0 || age >= 0.66 ? 0 : power * 16 * Math.exp(-13 * age);
    const d = Math.max(0, age);
    core.visible = halo.visible = age >= 0 && age < 0.31;
    core.scale.setScalar(0.31 * Math.exp(-14 * d) * power);
    core.rotation.z = d * 9;
    halo.scale.setScalar((0.14 + d * 2.7) * power);
    halo.material.opacity = Math.max(0, 0.85 - 3.2 * d);
    for (const { m, a, v, length, z } of sparks) {
      m.visible = age >= 0 && age < 0.66;
      if (!m.visible) continue;
      const r = (0.08 + v * d) * power;
      m.position.set(Math.cos(a) * r, Math.sin(a) * r - 3.8 * d * d, z * d);
      m.rotation.z = a;
      m.scale.set(length * power * (1 - d), 0.018 * (1 - d), 0.013);
      m.material.opacity = Math.max(0, 1 - d * 1.55);
    }
    // Taper a continuous fan from each current blade, aligned with its grip.
    for (const [i, blade] of blades.entries()) {
      const m = streaks[i];
      const active = age > -0.29 && age < 0.16;
      m.visible = active;
      if (!active) continue;
      m.position.copy(blade.position);
      m.quaternion.copy(blade.quaternion);
      const p = m.geometry.attributes.position;
      for (let j = 0; j <= 12; j++) {
        const u = j / 12,
          a = (i ? 1 : -1) * u * 0.62;
        const outer = 1.37 - 0.12 * u,
          inner = 0.29 + 0.96 * u;
        p.setXYZ(j, Math.sin(a) * outer, Math.cos(a) * outer, 0.012);
        p.setXYZ(j + 13, Math.sin(a) * inner, Math.cos(a) * inner, 0.012);
      }
      p.needsUpdate = true;
      m.material.opacity = 0.22 * Math.sin((Math.PI * (age + 0.29)) / 0.45);
    }
    const final = power > 1;
    lines.visible = final && age > -.14 && age < .22;
    lines.material.opacity = .56 * Math.max(0,1 - Math.abs(age)/.2);
    lines.scale.setScalar(.88 + d * 2.1);
    const floorAge = final ? age - 0.06 : -1;
    ripple.visible = floorAge >= 0 && floorAge < 0.7;
    ripple.position.set(center.x, 0.037, center.z);
    ripple.scale.setScalar(0.1 + Math.max(0, floorAge) * 4.25);
    ripple.material.opacity = Math.max(0, 1 - floorAge * 1.5);
    for (const f of [dust, pieces]) {
      f.root.position.set(center.x, 0.06, center.z);
      f.at(floorAge, 1.18);
    }
  };
}
