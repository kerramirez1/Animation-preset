import * as T from 'three';

// Reuse a single radial mask for the whole set. Keep it out of depth, masks
// and physical contacts. Parenting to the mount follows a rolling ship.
export function stageDetail(doc, world, mount, items) {
  const wind = doc.polish.wind ?? (['storm', 'wind'].includes(doc.weather) ? 0.63 : 0.22);
  const geometry = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const data = new Uint8Array(32 * 32 * 4);
  for (let i = 0; i < 1024; i++) {
    const d = Math.hypot(((i % 32) - 15.5) / 16, (Math.floor(i / 32) - 15.5) / 16);
    data.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - d * d) ** 3)], 4 * i);
  }
  const mask = new T.DataTexture(data, 32, 32);
  mask.needsUpdate = true;
  mask.magFilter = T.LinearFilter;
  const material = new T.MeshBasicMaterial({
    map: mask,
    color: 0x382e39,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const holder = new T.Group();
  holder.userData.visualOnly = true;
  mount.add(holder);
  const feet = [],
    cloth = [],
    traces = [];
  const base = new T.Vector3();
  function contact(row, node, key, r, s) {
    const shadow = new T.Mesh(geometry, material);
    shadow.name = 'Contact ' + row.desc.id + key;
    shadow.userData.visualOnly = true;
    holder.add(shadow);
    feet.push({ row, node, shadow, r, s });
  }
  for (const row of items.values()) {
    const k = row.desc.scale;
    if (row.actor) {
      contact(row, row.actor.left.foot, ' L', 0.58 * k, 0.4 * k);
      contact(row, row.actor.right.foot, ' R', 0.58 * k, 0.4 * k);
    } else {
      const size = row.physical.size;
      if (Math.max(size.x, size.z) * k < 4)
        contact(row, null, '', Math.max(0.18, size.x * k * 1.6), Math.max(0.2, size.z * k * 1.7));
      if (row.desc.type === 'curtain')
        row.root.traverse((n) => {
          if (n.name === 'pleat') cloth.push(n);
        });
    }
  }
  for (const e of doc.sequence.filter((k) => k.trace)) {
    const row = items.get(e.actor);
    const hand = e.hand === 'L' ? row.actor.left.hand : row.actor.right.hand;
    const mark = new T.Mesh(
      new T.SphereGeometry(0.052, 14, 10),
      new T.MeshStandardMaterial({ color: e.trace, roughness: 0.23 }),
    );
    mark.name = 'Contact trace';
    mark.userData.visualOnly = true;
    mark.position.set(0, -0.038, 0.092);
    mark.visible = false;
    hand.add(mark);
    const surface = items.get(e.target).asset.anchors.get(e.anchor);
    const paint = new T.Group();
    paint.name = 'Trace ' + e.anchor;
    paint.userData.visualOnly = true;
    // Flatten the paint along the socket's +Z normal. The droplet shares
    // geometry and material with the fingertip, independently of the hand pose.
    for (const [x, y, w, h] of [
      [0, 0, 1.55, 1.03],
      [0.024, -0.048, 0.29, 1.2],
      [-0.041, 0.016, 0.86, 0.46],
    ]) {
      const drop = new T.Mesh(mark.geometry, mark.material);
      drop.position.set(x, y, 0.003);
      drop.scale.set(w, h, 0.13);
      paint.add(drop);
    }
    surface.add(paint);
    traces.push({
      mark,
      paint,
      start: e.time + e.duration * 0.45,
      end: e.time + e.duration * 0.45 + (e.traceDuration ?? doc.duration),
    });
  }
  const batches = new WeakMap();
  function breeze(tile, t) {
    let entries = batches.get(tile);
    if (!entries) {
      entries = [];
      tile.traverse((n) => {
        if (n.isInstancedMesh && ['canopy', 'crown', 'tuft', 'grain', 'sparseGrain'].includes(n.name))
          entries.push({
            node: n,
            base: n.instanceMatrix.array.slice(),
            scale: ['canopy', 'crown'].includes(n.name) ? 0.046 : 0.11,
          });
      });
      batches.set(tile, entries);
    }
    for (const { node, base, scale } of entries) {
      const a = node.instanceMatrix.array;
      for (let i = 0; i < node.count * 16; i += 16) {
        const phase = base[i + 12] * 0.42 + base[i + 14] * 0.29 + t * 1.83;
        a[i + 4] =
          base[i + 4] + base[i + 5] * scale * wind * (Math.sin(phase) + 0.2 * Math.sin(phase * 2.32));
      }
      node.instanceMatrix.needsUpdate = true;
    }
  }
  return {
    update(t) {
      if (wind && world.tiles)
        for (const tile of world.tiles.values()) if (tile.visible) breeze(tile, t);
      for (const [i, n] of cloth.entries()) {
        const angle = 0.038 * wind * Math.sin(t * 2.3 + i * 0.36);
        n.rotation.x = angle;
        n.position.z = n.position.z * wind + Math.sin(angle) * 1.115;
      }
      for (const { mark, start, end } of traces) mark.visible = t >= start && t < end;
      for (const { node, row, shadow, r, s } of feet) {
        if (node) node.getWorldPosition(base);
        else {
          base.copy(row.physical.center);
          base.y -= row.physical.size.y / 2;
          row.root.localToWorld(base);
        }
        mount.worldToLocal(base);
        const floor = row.sample.floorAtStart;
        const gap = base.y - floor;
        shadow.visible = row.root.visible && gap >= -0.055 && gap < 0.22;
        if (!shadow.visible) continue;
        const k = 1 - Math.max(0, gap) / 0.22;
        shadow.scale.set(k * r, 1, k * s);
        shadow.position.set(base.x, floor + 0.009, base.z);
      }
    },
    dispose() {
      for (const { mark, paint } of traces) {
        mark.removeFromParent();
        paint.removeFromParent();
        mark.geometry.dispose();
        mark.material.dispose();
      }
      holder.removeFromParent();
      geometry.dispose();
      mask.dispose();
      material.dispose();
    },
  };
}
