import * as T from 'three';
import { hash } from './land.mjs';

const { sin, cos, PI, pow, abs } = Math;

// Normalized meshes are shared across all the streamed instances of each species.
function patch() {
  const p = [],
    uv = [],
    index = [],
    color = [];
  function vertex(x, y, z, u, v, shade) {
    p.push(x, y, z);
    uv.push(u, v);
    color.push(shade, shade, shade);
    return p.length / 3 - 1;
  }
  function mesh() {
    const shape = new T.BufferGeometry();
    shape.setIndex(index);
    shape.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    shape.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    shape.setAttribute('color', new T.Float32BufferAttribute(color, 3));
    shape.computeVertexNormals();
    return shape;
  }
  return { vertex, index, mesh };
}

function frond(segments) {
  const { vertex, index, mesh } = patch();
  const arc = (t) => 0.31 * sin(t * PI) - 0.38 * t * t;
  for (const s of [-1, 1]) {
    for (let k = 0; k < segments; k++) {
      const t = k / segments,
        b = (k + 1) / segments,
        tip = Math.min(1, b + 0.09);
      const width = 0.49 * pow(sin(PI * (0.02 + 0.95 * b)), 0.66) * (0.75 + 0.3 * hash(k, s, 17));
      const j = vertex(t, arc(t), 0, t, 0.5, 0.67 + 0.3 * t);
      vertex(b, arc(b), 0, b, 0.5, 0.8 + 0.2 * b);
      vertex(tip, arc(tip) - 0.39 * width, s * width, b, 0.5 + s * width, 1);
      vertex(t + 0.07, arc(t + 0.07) - 0.32 * width, s * width * 0.89, t, 0.5 + s * width, 0.83);
      if (s < 0) index.push(j, j + 1, j + 2, j, j + 2, j + 3);
      else index.push(j, j + 2, j + 1, j, j + 3, j + 2);
    }
  }
  return mesh();
}
function firLayer(teeth) {
  const { vertex, index, mesh } = patch();
  const tip = vertex(0, 0.58, 0, 0.5, 0.5, 1);
  for (let k = 0; k < teeth; k++) {
    const a = (k * 2 * PI) / teeth,
      t = hash(k, 1, 12),
      r = 0.41 + 0.13 * t;
    const j = vertex(0.18 * cos(a - 0.55), 0.12, 0.18 * sin(a - 0.55), 0, 0.4, 0.67);
    vertex(r * cos(a - 0.28), -0.26 - t * 0.19, r * sin(a - 0.28), 0.11, 0.04, 0.78);
    vertex(r * 1.096 * cos(a), -0.3 - t * 0.24, r * 1.096 * sin(a), 0.5, 0, 1);
    vertex(r * cos(a + 0.28), -0.26 - t * 0.19, r * sin(a + 0.28), 0.89, 0.04, 0.78);
    vertex(0.18 * cos(a + 0.55), 0.12, 0.18 * sin(a + 0.55), 1, 0.4, 0.67);
    vertex(0.34 * cos(a), -0.02, 0.34 * sin(a), 0.5, 0.29, 0.95);
    index.push(
      tip,
      j + 5,
      j,
      tip,
      j + 4,
      j + 5,
      j,
      j + 5,
      j + 1,
      j + 1,
      j + 5,
      j + 2,
      j + 2,
      j + 5,
      j + 3,
      j + 3,
      j + 5,
      j + 4,
    );
  }
  // Soften the shared conical form without losing the drooping branch tips.
  const layer = mesh();
  const { position, normal } = layer.attributes;
  const cone = new T.Vector3(),
    tipNormal = new T.Vector3();
  for (let i = 0; i < position.count; i++) {
    cone.set(position.getX(i), 0, position.getZ(i)).normalize();
    cone.y = i === tip ? 1 : 0.59;
    cone.normalize();
    tipNormal.fromBufferAttribute(normal, i);
    if (tipNormal.dot(cone) < 0) cone.negate();
    tipNormal.lerp(cone, 0.63).normalize();
    normal.setXYZ(i, tipNormal.x, tipNormal.y, tipNormal.z);
  }
  return layer;
}
// A shallow folded blade with a raised midrib, visible even at grazing angles.
function litter() {
  const { vertex, index, mesh } = patch();
  vertex(-0.5, 0, 0, 0, 0.5, 0.76);
  vertex(-0.1, 0, -0.5, 0.4, 0, 0.62);
  vertex(-0.1, 0.14, 0, 0.4, 0.5, 1);
  vertex(-0.1, 0.01, 0.5, 0.4, 1, 0.83);
  vertex(0.5, 0.07, 0, 1, 0.5, 0.95);
  index.push(0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4);
  return mesh();
}
function tuft() {
  const { vertex, index, mesh } = patch();
  for (let k = 0; k < 17; k++) {
    const a = k * 2.4,
      dx = cos(a),
      dz = sin(a);
    const r = 0.07 + hash(k, 4, 12) * 0.22,
      h = 0.38 + hash(k, 4, 7) * 0.62;
    const u = 0.32 + 0.16 * hash(k, 4, 63);
    const j = vertex(r * dx - 0.034 * dz, -0.12, r * dz + 0.034 * dx, 0, 0, 0.18);
    vertex(r * dx + 0.034 * dz, -0.12, r * dz - 0.034 * dx, 1, 0, 0.18);
    vertex((u + r) * 0.5 * dx - 0.036 * dz, 0.56 * h, (u + r) * 0.5 * dz + 0.036 * dx, 0.5, 0.5, 0.76);
    vertex(u * dx, h, u * dz, 0.5, 1, 1);
    index.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
  }
  return mesh();
}
// A square of stems with folded seed heads. Vertex tint darkens the
// undersides without requiring a separate shadow per ear.
function grain(count) {
  const { vertex, index, mesh } = patch();
  for (let i = 0; i < count; i++) {
    const x = hash(i, 1, 37) - 0.5,
      z = hash(i, 2, 37) - 0.5;
    const h = 0.82 + 0.18 * hash(i, 3, 37),
      a = i * 2.4;
    const dx = 0.009 * cos(a),
      dz = 0.009 * sin(a),
      tilt = 0.017 + hash(i, 4, 37) * 0.034;
    const j = vertex(x - dx * 0.48, 0, z - dz * 0.48, 0, 0, 0.25);
    vertex(x + dx * 0.48, 0, z + dz * 0.48, 1, 0, 0.28);
    vertex(x + tilt * 0.38, h * 0.78, z, 0.5, 0.7, 0.79);
    vertex(x + tilt * 0.64 - dx, h * 0.88, z - dz, 0, 0.85, 1.26);
    vertex(x + tilt * 0.64 + dx, h * 0.88, z + dz, 1, 0.85, 0.98);
    vertex(x + tilt, h, z + 0.02, 0.5, 1, 1.45);
    index.push(j, j + 1, j + 2, j + 2, j + 4, j + 3, j + 3, j + 4, j + 5);
  }
  return mesh();
}

function cushion(power) {
  const g = new T.SphereGeometry(0.5, 24, 18);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(p, i);
    for (const a of ['x', 'y', 'z']) {
      v[a] = Math.sign(v[a]) * pow(2 * abs(v[a]), power) * 0.5;
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
function canopy(detail = 2) {
  const geo = new T.IcosahedronGeometry(0.5, detail),
    p = geo.attributes.position;
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const variation = sin(23 * x + 3 * cos(11 * z)) * sin(19 * y + 7 * x);
    const lobes = 0.11 * sin(8 * x + 5 * y) * cos(9 * z - 4 * y);
    const scale = 1 + 0.11 * variation + lobes;
    p.setXYZ(i, x * scale, y * scale, z * scale);
    const shade = 0.64 + 0.51 * y + 0.18 * variation;
    colors.push(shade, shade + 0.06, shade);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  // Keep the original radial normals. Recomputing on this non-indexed
  // polyhedron gives every triangle an isolated flat normal.
  return geo;
}
// Small overlapping sprays break up the outline of a crown. The leaf
// normals follow the mass of the canopy to avoid flickering black facets.
function broadleaf(count = 410) {
  const { vertex, index, mesh } = patch();
  const dir = new T.Vector3(),
    tangent = new T.Vector3(),
    lift = new T.Vector3();
  const up = new T.Vector3(0, 1, 0);
  for (let i = 0; i < count; i++) {
    const y = (2 * (i + 0.5)) / count - 1,
      r = Math.sqrt(1 - y * y),
      a = i * 2.39996;
    dir.set(r * cos(a), y, r * sin(a));
    tangent.crossVectors(dir, up).normalize();
    lift.crossVectors(tangent, dir);
    const center = dir
      .clone()
      .multiplyScalar(
        0.447 + 0.07 * hash(i, 1, 45) + 0.061 * sin(4 * a + y * 3) * r + 0.038 * cos(5 * y + dir.z * 3),
      );
    const width = (0.067 + hash(i, 6, 8) * 0.071) * Math.sqrt(410 / count);
    const shade = (0.78 + 0.34 * y) * (0.68 + 0.47 * hash(i, 3, 33));
    const point = (s, t, v, tint) => {
      const p = center
        .clone()
        .addScaledVector(tangent, s * width)
        .addScaledVector(lift, t * width)
        .addScaledVector(dir, v * width);
      return vertex(p.x, p.y, p.z, 0.5 + s * 0.5, 0.5 + t * 0.5, tint);
    };
    const n = point(-1, 0.24, -0.31, shade * 0.72);
    point(0.27, 1, -0.16, shade);
    point(0.85, 0.04, -0.12, shade * 0.93);
    point(-0.23, -0.87, 0.067, shade * 0.53);
    point(0, 0, 0.31, shade * 1.25);
    index.push(n, n + 1, n + 4, n + 1, n + 2, n + 4, n + 2, n + 3, n + 4, n + 3, n, n + 4);
    // Small paired leaves extend past the silhouette on the nearest sprays.
    if (count === 410 && i % 5 === 0) {
      for (const sign of [-1, 1]) {
        const leaf = point(sign * 0.23, 0.41, 0.24, shade * 0.74);
        point(sign * 0.64, 0.73, 0.81, shade);
        point(sign * 0.76, 1.33, 1.09, shade * 1.28);
        point(sign * 0.19, 0.97, 0.71, shade * 1.09);
        if (sign === 1) index.push(leaf, leaf + 2, leaf + 1, leaf, leaf + 3, leaf + 2);
        else index.push(leaf, leaf + 1, leaf + 2, leaf, leaf + 2, leaf + 3);
      }
    }
  }
  const g = mesh(),
    p = g.attributes.position,
    normal = g.attributes.normal;
  for (let k = 0; k < p.count; k++) {
    dir.fromBufferAttribute(p, k).normalize();
    normal.setXYZ(k, dir.x, dir.y, dir.z);
  }
  return g;
}
// A rutted patch has an uneven shore. Keep the circular end caps on hay bales.
function rut() {
  const count = 32,
    geo = new T.CircleGeometry(0.5, count).rotateX(-PI / 2);
  const pos = geo.attributes.position;
  for (let k = 1; k <= count + 1; k++) {
    const a = ((k - 1) * 2 * PI) / count;
    const scale = 0.87 + 0.082 * cos(3 * a) + 0.113 * sin(7 * a) + 0.065 * sin(13 * a);
    pos.setXYZ(k, scale * pos.getX(k) + 0.044 * cos(5 * a), 0, scale * pos.getZ(k));
  }
  return geo;
}
export function harvestShapes() {
  return {
    grain: grain(170),
    sparseGrain: grain(40),
    drum: new T.CylinderGeometry(0.5, 0.5, 1, 28),
    fender: new T.TorusGeometry(0.46, 0.029, 6, 26, PI),
    gable: new T.CylinderGeometry(0.5, 0.5, 1, 3).rotateX(Math.PI / 2).rotateZ(Math.PI),
    rut: rut(),
    pool: new T.CircleGeometry(0.5, 18).rotateX(-PI / 2),
  };
}

// The box's six UV charts stay planar while vertices along adjacent sides
// share a rounded edge. Keep the original face axis for metre-scaled mapping.
function panel(radius) {
  const geometry = new T.BoxGeometry(1, 1, 1, 3, 3, 3);
  const { position, normal, uv } = geometry.attributes;
  geometry.setAttribute('boxFace', normal.clone());
  const p = new T.Vector3(),
    core = new T.Vector3(),
    axis = new T.Vector3();
  const inset = 0.5 - radius;
  const remap = (t) => (t === 0 || t === 1 ? t : t < 0.5 ? radius : 1 - radius);
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    for (const key of ['x', 'y', 'z']) {
      const value = p[key];
      core[key] = Math.sign(value) * inset;
      axis[key] = Math.abs(value) > 0.49 ? Math.sign(value) : 0;
    }
    axis.normalize();
    p.copy(core).addScaledVector(axis, radius);
    position.setXYZ(i, p.x, p.y, p.z);
    normal.setXYZ(i, axis.x, axis.y, axis.z);
    uv.setXY(i, remap(uv.getX(i)), remap(uv.getY(i)));
  }
  geometry.name = 'Rounded panel';
  return geometry;
}
// Shared roof shells, unit base at y=0. Duplicate ridge vertices for crisp
// normals and keep the UV chart on each pitch continuous across its diagonal.
function roofShell(topX, topZ, shed = false) {
  const positions = [],
    uv = [];
  const base = [
    [-0.5, 0, 0.5],
    [0.5, 0, 0.5],
    [0.5, 0, -0.5],
    [-0.5, 0, -0.5],
  ];
  const cap = base.map(([x, , z]) => [x * topX, shed && z < 0 ? 0.08 : 1, z * topZ]);
  const triangle = (a, b, c, coords) => {
    positions.push(...a, ...b, ...c);
    uv.push(...coords);
  };
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4,
      ratio = i % 2 ? topZ : topX;
    triangle(base[i], base[j], cap[j], [0, 0, 2, 0, 1 + ratio, 1]);
    if (ratio) triangle(base[i], cap[j], cap[i], [0, 0, 1 + ratio, 1, 1 - ratio, 1]);
  }
  if (topX && topZ) {
    triangle(cap[0], cap[1], cap[2], [0, 0, 2, 0, 2, 2]);
    triangle(cap[0], cap[2], cap[3], [0, 0, 2, 2, 0, 2]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
export function details() {
  return {
    pitched: roofShell(0, 1),
    hipped: roofShell(0, 0.46),
    mansard: roofShell(0.73, 0.68),
    leanTo: roofShell(1, 1, true),
    panel: panel(0.043),
    palm: frond(14),
    distantPalm: frond(5),
    bough: firLayer(14),
    tuft: tuft(),
    litter: litter(),
    broadleaf: broadleaf(),
    cluster: broadleaf(96),
    canopy: canopy(),
    crown: canopy(1),
    cushion: cushion(0.34),
    pillow: cushion(0.59),
    shadow: new T.PlaneGeometry().rotateX(-PI / 2),
  };
}
export function contactMap() {
  const n = 64,
    p = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const r = (((i + 0.5) * 2) / n - 1) ** 2 + (((j + 0.5) * 2) / n - 1) ** 2;
      const k = (j * n + i) * 4;
      p[k] = p[k + 1] = p[k + 2] = 255;
      p[k + 3] = Math.round(255 * Math.max(0, 1 - r) ** 2);
    }
  const t = new T.DataTexture(p, n, n);
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
