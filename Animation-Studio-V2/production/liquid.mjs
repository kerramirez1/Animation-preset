import * as T from 'three';
import { smooth } from './rig.mjs';

const juice = 0xff9d27;
const V = () => new T.Vector3();

// Only opted-in vessels use a transparent body. Legacy silhouettes stay intact.
export function vessel(type) {
  const root = new T.Group(), anchors = new Map();
  const pot = type === 'pot', tall = ['bottle', 'drinks'].includes(type);
  const radius = pot ? .24 : .113, height = tall ? .42 : .26;
  function part(geometry, color, y, opacity = 1) {
    const material = new T.MeshStandardMaterial({ color, roughness: .36,
      opacity, transparent: opacity < 1, depthWrite: opacity === 1, side: T.DoubleSide });
    const mesh = new T.Mesh(geometry, material);
    mesh.position.y = y;
    mesh.castShadow = opacity === 1;
    root.add(mesh);
    return mesh;
  }
  const cylinder = (r, h) => new T.CylinderGeometry(r, r, h, 32);
  const edge = pot ? 0xc95322 : 0x165f70;
  part(cylinder(radius, height), 0x90dfef, 0, .24);
  part(cylinder(radius + .006, .021), edge, -height / 2);
  part(new T.TorusGeometry(radius, .012, 8, 32), edge, height / 2).rotation.x = Math.PI / 2;
  if (!tall) part(new T.TorusGeometry(.076, .015, 8, 24), edge, 0).position.x = radius;
  const liquid = part(cylinder(radius - .009, height - .03), juice, 0);
  for (const [name, y] of [['grip', 0], ['rim', height / 2]]) {
    const anchor = new T.Group();
    anchor.position.y = y;
    root.add(anchor);
    anchors.set(name, anchor);
  }
  return {
    root, anchors, radius, bounds: new T.Box3().setFromObject(root),
    at() {},
    level(fill) {
      liquid.visible = fill > .0001;
      liquid.scale.y = Math.max(.0001, fill);
      liquid.position.y = (fill - 1) * (height - .03) / 2;
    },
    dispose() {
      root.removeFromParent();
      for (const child of root.children) {
        child.geometry?.dispose();
        child.material?.dispose();
      }
    },
  };
}

export function transferTrack(doc, items, scene) {
  const vessels = [...items.values()].filter(o => o.asset?.level);
  const start = new Map(vessels.map(o => [o, o.desc.fill]));
  const free = new Map(), events = [];
  const up = new T.Vector3(0, 1, 0);
  for (const e of doc.sequence) {
    const source = items.get(e.target), dest = items.get(e.into);
    if (!start.has(source) || !(e.action === 'drink' || (e.action === 'pour' && dest))) continue;
    const next = doc.sequence.find(k => k.actor === e.actor && k.action && k.time > e.time);
    const span = Math.min(e.duration ?? 1.6, (next?.time ?? doc.duration) - e.time);
    for (const vessel of dest ? [source, dest] : [source]) {
      if ((free.get(vessel) ?? 0) > e.time + 1e-7) throw RangeError('Overlapping liquid transfers');
      free.set(vessel, e.time + span);
    }
    const amount = Math.min(e.amount ?? 1, start.get(source), dest ? 1 - start.get(dest) : 1);
    if(doc.polish && (dest===source || (e.amount!==undefined && e.amount>amount+1e-7)))
      throw RangeError('Check source level and destination capacity at '+e.time);
    start.set(source, start.get(source) - amount);
    if (dest) start.set(dest, start.get(dest) + amount);
    events.push({ source, dest, amount, time: e.time, span: Math.max(.001, span) });
  }
  for (const event of events) {
    if (!event.dest) continue;
    const stream = new T.Mesh(new T.CylinderGeometry(.018, .026, 1, 10,doc.polish?14:1,!!doc.polish),
      new T.MeshStandardMaterial({ color: juice }));
    stream.name = 'Pour stream';
    scene.add(stream);
    event.stream = stream;
    if(doc.polish){
      event.vertices=stream.geometry.attributes.position.array.slice();
      stream.userData.visualOnly=true;
      stream.frustumCulled=false;
    }
  }
  return {
    seek(t, warnings) {
      for (const o of vessels) o.fill = o.desc.fill;
      for (const { time, span, source, dest, amount, stream, vertices } of events) {
        const u = (t - time) / span;
        const delta = amount * smooth((u - .42) / .4);
        source.fill -= delta;
        if (dest) dest.fill += delta;
        if (stream) stream.visible = false;
        if (u <= .28 || u >= 1 || !amount) continue;
        const tilt = smooth((u - .28) / .16) * smooth((1 - u) / .18);
        if (!dest) { source.root.rotation.x = -.72 * tilt; continue; }
        const end = dest.asset.anchors.get('rim').getWorldPosition(V());
        const offset = source.root.worldToLocal(end.clone());
        const axis = new T.Vector3(offset.z, 0, -offset.x);
        if (axis.lengthSq() < 1e-8) axis.z = -1;
        source.root.rotateOnAxis(axis.normalize(), 1.25 * tilt);
        if (u <= .42 || u >= .82) continue;
        const lip = new T.Vector3(-axis.z, 0, axis.x).multiplyScalar(source.asset.radius);
        const from = source.asset.anchors.get('rim').localToWorld(lip);
        const direction = end.clone().sub(from);
        if (direction.y >= 0 || direction.length() > 1.8)
          warnings.add(source.desc.id + ' needs a closer, lower receiving vessel');
        stream.visible = true;
        if(vertices){
          // Horizontal launch velocity is constant. The drop increases quadratically
          // along the path. Radius falls with speed, tapering in and out at the lip.
          const positions=stream.geometry.attributes.position;
          const flow=smooth((u-.42)/.06)*smooth((.82-u)/.08);
          for(let j=0;j<positions.count;j++){
            const v=.5-vertices[j*3+1],r=flow*(1-.44*v)*(1+.045*Math.sin(29*t-9*v));
            positions.setXYZ(j,from.x+direction.x*v+vertices[j*3]*r,
              from.y+direction.y*(.15*v+.85*v*v),from.z+direction.z*v+vertices[j*3+2]*r);
          }
          positions.needsUpdate=true;
          stream.geometry.computeVertexNormals();
          stream.geometry.computeBoundingSphere();
          continue;
        }
        stream.position.lerpVectors(from, end, .5);
        stream.scale.y = direction.length();
        stream.quaternion.setFromUnitVectors(up, direction.normalize());
      }
      for (const o of vessels) o.asset.level(o.fill);
    },
    dispose() {
      for (const { stream } of events) if (stream) {
        stream.removeFromParent();
        stream.geometry.dispose();
        stream.material.dispose();
      }
    },
  };
}
