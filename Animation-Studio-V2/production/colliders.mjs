import { Box3, Matrix4, Quaternion, Vector3 } from 'three';

const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
const identity = new Matrix4();
export const bounds = (center, size) => new Box3().setFromCenterAndSize(center, size);
export const centerOf = (box) => box.getCenter(new Vector3());
export const sizeOf = (box) => box.getSize(new Vector3());

// Preserve the transformed half edges, including reflections and parent shear.
export function collider(local, matrix = identity, shape = 'obb', part) {
  const center = centerOf(local).applyMatrix4(matrix);
  const half = sizeOf(local).multiplyScalar(0.5);
  const box = local.clone().applyMatrix4(matrix);
  const edges = axes.map((_, i) =>
    new Vector3().setFromMatrixColumn(matrix, i).multiplyScalar(half.getComponent(i)),
  );
  let radius = 0;
  if (shape === 'sphere' || shape === 'capsule') {
    radius =
      shape === 'sphere'
        ? Math.max(...edges.map((e) => e.length()))
        : Math.max(edges[0].length(), edges[2].length());
    const line = edges[1]
      .clone()
      .setLength(shape === 'sphere' ? 0 : Math.max(0, edges[1].length() - radius));
    edges.length = 0;
    if (line.lengthSq()) edges.push(line);
    box.set(center.clone().sub(line), center.clone().add(line));
    box
      .expandByPoint(center.clone().sub(line))
      .expandByPoint(center.clone().add(line))
      .expandByScalar(radius);
  }
  return { box, center, edges, radius, part };
}

export function capsule(a, b, r, part) {
  const center = a.clone().lerp(b, 0.5);
  return {
    center,
    radius: r,
    edges: [b.clone().sub(center)],
    part,
    box: new Box3().setFromPoints([a, b]).expandByScalar(r),
  };
}
function normals(body) {
  const e = body.edges;
  return e.length === 3 ? e.map((v, i) => new Vector3().crossVectors(v, e[(i + 1) % 3])) : [];
}
function project(body, n) {
  let r = body.radius;
  for (const v of body.edges) r += Math.abs(v.dot(n));
  return r;
}
function directions(a, b) {
  const list = [...axes, ...normals(a), ...normals(b)];
  for (const v of a.edges) for (const w of b.edges) list.push(new Vector3().crossVectors(v, w));
  if (a.radius || b.radius) {
    // Closest points add radial separating axes for rounded edges and corners.
    let p = a.center.clone(),
      q = b.center.clone();
    const nearest = (body, to) => {
      const point = body.center.clone(),
        delta = to.clone().sub(point);
      for (const v of body.edges)
        point.addScaledVector(
          v,
          Math.max(-1, Math.min(1, v.dot(delta) / Math.max(1e-14, v.lengthSq()))),
        );
      return point;
    };
    for (let i = 0; i < 4; i++) {
      p = nearest(a, q);
      q = nearest(b, p);
    }
    list.push(p.sub(q));
  }
  return list;
}
export function penetration(a, b) {
  if (!a.box.intersectsBox(b.box)) return 0;
  let depth = Infinity;
  const delta = a.center.clone().sub(b.center);
  for (const n of directions(a, b)) {
    if (n.lengthSq() < 1e-16) continue;
    n.normalize();
    depth = Math.min(depth, project(a, n) + project(b, n) - Math.abs(delta.dot(n)));
    if (depth <= 0) return 0;
  }
  return depth;
}
function intermediate(a, b, u) {
  const center = a.center.clone().lerp(b.center, u);
  const edges = a.edges.map((edge, i) => {
    const next = b.edges[i] ?? edge;
    const v = edge.clone().lerp(next, u);
    if (edge.lengthSq() && next.lengthSq()) {
      const rotation = new Quaternion().setFromUnitVectors(
        edge.clone().normalize(),
        next.clone().normalize(),
      );
      v.copy(edge).applyQuaternion(new Quaternion().slerp(rotation, u));
      v.setLength(edge.length() * (1 - u) + next.length() * u);
    }
    return v;
  });
  return { center, edges, radius: a.radius * (1 - u) + b.radius * u };
}
// Intersect the entry/exit intervals on every separating axis. Translation is
// continuous even for a very thin obstacle. Subdivide rotating proxies by arc.
export function swept(a, b, other, next = other, tolerance = 0.001) {
  let steps = 1;
  for (const [start, end] of [
    [a, b],
    [other, next],
  ])
    start.edges.forEach((v, i) => {
      const w = end.edges[i];
      if (w && v.distanceToSquared(w) > 1e-8)
        steps = Math.max(steps, Math.min(48, Math.ceil(v.angleTo(w) / 0.06)));
    });
  for (let i = 0; i < steps; i++) {
    const u = (i + 0.5) / steps;
    const A = steps === 1 ? a : intermediate(a, b, u),
      B = steps === 1 ? other : intermediate(other, next, u);
    const start = a.center.clone().sub(other.center);
    const travel = b.center.clone().sub(next.center).sub(start);
    let enter = i / steps,
      exit = (i + 1) / steps;
    for (const n of directions(A, B)) {
      if (n.lengthSq() < 1e-16) continue;
      n.normalize();
      const r = project(A, n) + project(B, n) - tolerance;
      const x = start.dot(n),
        v = travel.dot(n);
      if (Math.abs(v) < 1e-10) {
        if (Math.abs(x) >= r) {
          exit = -1;
          break;
        }
      } else {
        const t = (-r - x) / v,
          s = (r - x) / v;
        enter = Math.max(enter, Math.min(t, s));
        exit = Math.min(exit, Math.max(t, s));
        if (exit <= enter) break;
      }
    }
    if (enter < exit) return enter;
  }
  return null;
}
export function envelope(a, b) {
  const box = a.box.clone().union(b.box);
  let extra = 0;
  for (let i = 0; i < a.edges.length; i++)
    if (b.edges[i]) extra += a.edges[i].distanceTo(b.edges[i]) * 0.5;
  return box.expandByScalar(extra);
}
