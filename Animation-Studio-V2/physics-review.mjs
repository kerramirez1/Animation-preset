// Offline diagnostic contact sheet. Project real triangles with a CPU depth
// buffer. This deliberately does not grade WebGL light, textures or effects.
import * as T from 'three';
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { createProduction } from './production/runtime.mjs';

const width = 270,
  height = 480;
const columns = 5,
  stride = width * columns * 3 + 1;
const pixels = Buffer.alloc(stride * height * 2);
const depth = new Float64Array(width * height);
function render(frame, column, row) {
  const { scene, camera } = frame;
  depth.fill(Infinity);
  const vp = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const frustum = new T.Frustum().setFromProjectionMatrix(vp);
  const matrix = new T.Matrix4(),
    model = new T.Matrix4(),
    instance = new T.Matrix4();
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    light = new T.Vector3(-0.4, 0.7, 0.6).normalize();
  const u = new T.Vector3(),
    v = new T.Vector3(),
    color = new T.Color(),
    tint = new T.Color();
  const sphere = new T.Sphere();
  const offset = (y, x) => stride * (y + row * height) + 1 + (x + column * width) * 3;
  for (let y = 0; y < height; y++) pixels.fill(115, offset(y, 0), offset(y, width));
  function vertex(p, attr, i) {
    p.fromBufferAttribute(attr, i).applyMatrix4(matrix);
    p.x = (p.x + 1) * width * 0.5;
    p.y = (1 - p.y) * height * 0.5;
  }
  scene.traverseVisible((mesh) => {
    const m = mesh.material;
    if (!mesh.isMesh || !m.visible || !m.depthWrite || m.opacity < 0.55 || mesh.isSprite) return;
    const g = mesh.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const attr = g.attributes.position,
      idx = g.index;
    const end = Math.min(idx?.count ?? attr.count, g.drawRange.start + g.drawRange.count);
    for (let i = 0; i < (mesh.isInstancedMesh ? mesh.count : 1); i++) {
      model.copy(mesh.matrixWorld);
      if (mesh.isInstancedMesh) {
        mesh.getMatrixAt(i, instance);
        model.multiply(instance);
      }
      sphere.copy(g.boundingSphere).applyMatrix4(model);
      if (!frustum.intersectsSphere(sphere)) continue;
      matrix.multiplyMatrices(vp, model);
      color.set(m.color ?? 0xbbbbaa);
      if (mesh.instanceColor) {
        mesh.getColorAt(i, tint);
        color.multiply(tint);
      }
      color.convertLinearToSRGB();
      for (let j = g.drawRange.start; j < end; j += 3) {
        const ia = idx ? idx.getX(j) : j,
          ib = idx ? idx.getX(j + 1) : j + 1,
          ic = idx ? idx.getX(j + 2) : j + 2;
        vertex(a, attr, ia);
        vertex(b, attr, ib);
        vertex(c, attr, ic);
        if (Math.max(a.z, b.z, c.z) > 1 || Math.min(a.z, b.z, c.z) < -1) continue;
        const left = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x))),
          right = Math.min(width - 1, Math.max(a.x, b.x, c.x));
        const top = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y))),
          bottom = Math.min(height - 1, Math.max(a.y, b.y, c.y));
        if (left > right || top > bottom) continue;
        u.subVectors(b, a);
        v.subVectors(c, a);
        const det = u.x * v.y - v.x * u.y;
        if (
          Math.abs(det) < 1e-6 ||
          (det > 0 && m.side === T.FrontSide) ||
          (det < 0 && m.side === T.BackSide)
        )
          continue;
        const shade =
          g.attributes.normal?.count > ia
            ? 0.66 +
              0.34 *
                Math.max(
                  0,
                  tintVector
                    .fromBufferAttribute(g.attributes.normal, ia)
                    .transformDirection(model)
                    .dot(light),
                )
            : 1;
        tint.copy(color);
        if (m.vertexColors && g.attributes.color)
          tint.multiply(vertexColor.fromBufferAttribute(g.attributes.color, ia).convertLinearToSRGB());
        for (let y = top; y <= bottom; y++)
          for (let x = left; x <= right; x++) {
            const s = ((x - a.x) * v.y - (y - a.y) * v.x) / det,
              t = ((y - a.y) * u.x - (x - a.x) * u.y) / det;
            if (s < 0 || t < 0 || s + t > 1) continue;
            const z = a.z + s * u.z + t * v.z,
              k = y * width + x;
            if (z >= depth[k]) continue;
            depth[k] = z;
            const n = offset(y, x);
            pixels[n] = Math.min(255, tint.r * shade * 255);
            pixels[n + 1] = Math.min(255, tint.g * shade * 255);
            pixels[n + 2] = Math.min(255, tint.b * shade * 255);
          }
      }
    }
  });
}
const tintVector = new T.Vector3(),
  vertexColor = new T.Color();
for (const [row, [name, frames]] of [
  ['Flow', [0, 63, 147, 199, 269]],
  ['Lantern', [38, 39, 90, 326, 359]],
].entries()) {
  const { episode, direct } = await import('./Episode-' + name + '/main.mjs');
  const session = createProduction(episode, { direct, shadows: false });
  try {
    frames.forEach((i, col) => render(session.frame(i), col, row));
  } finally {
    session.dispose();
  }
}
function uint(value) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(value);
  return b;
}
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([uint(data.length), body, uint(crc32(body))]);
}
writeFileSync(
  'Physics-Review.png',
  Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk(
      'IHDR',
      Buffer.concat([uint(width * columns), uint(height * 2), Buffer.from([8, 2, 0, 0, 0])]),
    ),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ]),
);
