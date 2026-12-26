import * as T from 'three';

// Bake the same vector panels in Node and WebGL. A tiny orthographic depth
// buffer preserves stitched lines, mirrored pieces and overlapping pockets.
// Rasterization only runs when the first wearer of this design is created.
const maps = new Map();
export function garmentMap(key, art, width, base, resolution) {
  if (maps.has(key)) return maps.get(key);
  const size = resolution * 2;
  const pixels = new Uint8Array(size * size * 4),
    depth = new Float32Array(size * size).fill(-Infinity);
  const color = new T.Color();
  function pigment(m) {
    color.copy(m.color);
    if (m.emissive) color.add(m.emissive);
    color.convertLinearToSRGB();
    return [color.r, color.g, color.b].map((c) => Math.round(Math.min(1, c) * 255));
  }
  const [r, g, b] = pigment(base);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = r;
    pixels[i + 1] = g;
    pixels[i + 2] = b;
    pixels[i + 3] = 255;
  }
  function triangle(a, b, c, rgb) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      ex = c.x - a.x,
      ey = c.y - a.y;
    const area = dx * ey - dy * ex;
    if (Math.abs(area) < 1e-6) return;
    const left = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x))),
      right = Math.min(size - 1, Math.floor(Math.max(a.x, b.x, c.x)));
    const low = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y))),
      high = Math.min(size - 1, Math.floor(Math.max(a.y, b.y, c.y)));
    for (let y = low; y <= high; y++)
      for (let x = left; x <= right; x++) {
        const u = ((x - a.x) * ey - (y - a.y) * ex) / area,
          v = ((y - a.y) * dx - (x - a.x) * dy) / area;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const k = y * size + x,
          z = a.z + u * (b.z - a.z) + v * (c.z - a.z);
        if (z < depth[k]) continue;
        depth[k] = z;
        pixels[k * 4] = rgb[0];
        pixels[k * 4 + 1] = rgb[1];
        pixels[k * 4 + 2] = rgb[2];
      }
  }
  art.updateMatrixWorld(true);
  const a = new T.Vector3(),
    b1 = new T.Vector3(),
    c = new T.Vector3();
  art.traverseVisible((node) => {
    if (!node.isMesh) return;
    const {
      index,
      attributes: { position },
    } = node.geometry;
    const rgb = pigment(node.material);
    function vertex(p, i) {
      p.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(node.matrixWorld);
      p.x = (0.5 + (0.5 * p.x) / width) * (size - 1);
      p.y = ((p.y + 0.14) / 1.12) * (size - 1);
      return p;
    }
    const count = index?.count ?? position.count;
    for (let i = 0; i < count; i += 3) triangle(vertex(a, i), vertex(b1, i + 1), vertex(c, i + 2), rgb);
  });
  // Downsample four subpixels per texel so thin ink strokes survive at phone size.
  const result = new Uint8Array(resolution * resolution * 4);
  for (let y = 0; y < resolution; y++)
    for (let x = 0; x < resolution; x++) {
      const i = (y * size + x) * 8,
        k = (y * resolution + x) * 4;
      for (let c = 0; c < 3; c++) {
        result[k + c] =
          (pixels[i + c] +
            pixels[i + c + 4] +
            pixels[i + c + size * 4] +
            pixels[i + c + size * 4 + 4] +
            2) >>
          2;
      }
      result[k + 3] = 255;
    }
  const map = new T.DataTexture(result, resolution, resolution);
  map.name = 'Garment ' + key;
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = true;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  maps.set(key, map);
  map.addEventListener('dispose', () => maps.delete(key));
  return map;
}
