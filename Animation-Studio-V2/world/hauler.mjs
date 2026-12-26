import * as T from 'three';
import { batch, freeTile } from './kit.mjs';
import { hash, haulPose } from './land.mjs';
import { contactMap } from './geometry.mjs';
import { truck, vehicle } from './checkpoint.mjs';

// Moving props live outside the tile cache. A single clock drives translation,
// suspension, wheel spin, dust and the contact volume, including reverse seeks.
export function movingTruck(w, lib) {
  const root = new T.Group(),
    body = new T.Group(),
    axles = [];
  const base = w.street(0, 0),
    radius = 0.62;
  const bounds = { x: 0, z: 65, hx: 1.38, hz: 4.35, min: base, max: base + 3.62, kind: 'moving truck' };
  const frame = batch(lib, 0);
  truck(frame, 0, 0, 0, w.seed, false);
  frame.finish(body);
  root.name = 'Gravel hauler';
  body.name = 'Sprung chassis';
  root.add(body);
  const contact = batch(lib, 0);
  contact.shadow(0, 0, 0, 4.24, 11.38);
  for (const z of [-3.24, 1.63, 3.11])
    for (const s of [-1, 1]) contact.shadow(s * 1.04, 0, z, 1.05, 1.46);
  contact.finish(root);
  for (const z of [-3.24, 1.63, 3.11]) {
    const pivot = new T.Group(),
      pair = batch(lib, 0);
    const { wheel } = vehicle(pair, 0, -radius, 0);
    for (const side of [-1, 1]) wheel(side * 1.04, 0, radius * 2, 0.43, 0xd77b10, side);
    pair.finish(pivot);
    pivot.position.set(0, radius, z);
    pivot.name = 'Axle';
    root.add(pivot);
    axles.push(pivot);
  }

  const haze = new T.MeshBasicMaterial({
    map: contactMap(),
    opacity: 0.23,
    transparent: true,
    depthWrite: false,
    color: 0xf4bf70,
    side: T.DoubleSide,
  });
  const dust = new T.InstancedMesh(new T.PlaneGeometry(), haze, 36);
  dust.name = 'Road dust';
  dust.instanceMatrix.setUsage(T.DynamicDrawUsage);
  dust.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 6), 7);
  root.add(dust);
  const puff = new T.Object3D();
  function seek(u) {
    const { z, distance, speed } = haulPose(u);
    bounds.z = z;
    root.position.set(0, base, z);
    const bump = (d) => 0.046 * Math.sin(2.09 * d) + 0.029 * Math.sin(4.31 * d);
    const front = bump(distance + 3.24),
      rear = bump(distance - 2.37);
    body.position.y = speed * (front + rear) * 0.5;
    body.rotation.x = (speed * (front - rear)) / 5.61;
    body.rotation.z = 0.013 * speed * Math.sin(distance * 2.36);
    for (const axle of axles) axle.rotation.x = -distance / radius;
    dust.visible = speed > 0.001;
    for (let i = 0; i < dust.count && dust.visible; i++) {
      const age = (u * 19 + hash(i, 1, w.seed)) % 1;
      const size = (1.22 + age * 2.5) * Math.sin(Math.PI * age) * Math.sqrt(speed);
      const drift = hash(i, 2, w.seed) - 0.5;
      puff.position.set(
        (i % 2 ? 1 : -1) * (1.01 + age * 0.71) + age * drift,
        0.32 + age * (1.05 + drift),
        3.45 + 4.55 * age,
      );
      puff.rotation.y = i * 2.4;
      puff.scale.set(size, size * 0.71, 1);
      puff.updateMatrix();
      dust.setMatrixAt(i, puff.matrix);
    }
    dust.instanceMatrix.needsUpdate = true;
  }
  function dispose() {
    haze.map.dispose();
    haze.dispose();
    dust.geometry.dispose();
    freeTile(root);
  }
  return { root, bounds, seek, dispose };
}
