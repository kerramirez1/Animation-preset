import { Box3, Group, Vector3 } from 'three';
import { batch, freeTile } from './kit.mjs';

// The inside surfaces are exactly at +/- width/2, floor zero and ceiling height.
export function buildRoom(lib, room) {
  const [w, h, d] = room.size;
  const root = new Group(),
    mount = new Group(),
    anchors = new Map(),
    walls = [],
    shell = [];
  root.name = room.id;
  mount.name = 'Stage';
  root.add(mount);
  const t = 0.18;
  function anchor(name, x, y, z) {
    if (anchors.has(name) || ![x, y, z].every(Number.isFinite)) throw Error('Invalid room anchor ' + name);
    const node = new Group();
    node.name = name;
    node.position.set(x, y, z);
    root.add(node);
    anchors.set(name, node);
    return node;
  }
  function slab(name, color, x, y, z, a, b, c, kind = 'plain') {
    const node = new Group();
    node.name = name;
    const draw = batch(lib, 0, true);
    draw.box(color, x, y, z, a, b, c, kind);
    draw.finish(node);
    root.add(node);
    shell.push(node);
    walls.push(new Box3().setFromCenterAndSize(new Vector3(x, y, z), new Vector3(a, b, c)));
  }
  try {
    anchor('entry', ...room.entry);
    slab('floor', 0x8aabae, 0, -t / 2, 0, w + 2 * t, t, d + 2 * t);
    slab('ceiling', 0xf1e7cd, 0, h + t / 2, 0, w + 2 * t, t, d + 2 * t);
    for (const s of [-1, 1]) {
      slab('side wall', 0xa9c7c9, (s * (w + t)) / 2, h / 2, 0, t, h, d);
      slab('end wall', 0xe6dfc9, 0, h / 2, (s * (d + t)) / 2, w + 2 * t, h, t);
    }
    const b = batch(lib, 0, true);
    room.draw({ b, box: (...args) => b.box(...args), anchor });
    b.finish(root);
    root.updateMatrixWorld(true);
    return {
      root,
      mount,
      anchors,
      walls,
      shell,
      dispose() {
        mount.removeFromParent();
        freeTile(root);
        anchors.clear();
      },
    };
  } catch (error) {
    freeTile(root);
    throw error;
  }
}
