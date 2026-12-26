import * as T from 'three';
import { random } from './land.mjs';

export const weathers = ['clear', 'overcast', 'rain', 'storm', 'snow', 'wind', 'dust'];
export const moods = ['morning', 'goldenHour', 'sunset', 'night', 'candlelight', 'fluorescent'];
export const wet = (w) => w.weather === 'rain' || w.weather === 'storm';
export function seaLevel(x, z, t, amplitude) {
  return (
    amplitude *
    (0.71 * Math.sin(0.48 * x + 0.66 * z - 1.54 * t) + 0.29 * Math.sin(0.91 * x - 0.41 * z - 1.96 * t))
  );
}
export function weatherRig(w, root, sun, hemi) {
  const storm = w.weather === 'storm',
    snow = w.weather === 'snow',
    rain = wet(w),
    dust = w.weather === 'dust';
  const overcast = rain || w.weather === 'overcast';
  const intensity = sun.intensity,
    fill = hemi.intensity;
  if (overcast) {
    sun.color.set(0xd0e0ff);
    hemi.color.set(0xabc7f1);
  }
  if (snow) hemi.groundColor.set(0xacbbdd);
  if (!rain && !snow && !dust && w.weather !== 'wind') {
    if (overcast) sun.intensity *= 0.49;
    return null;
  }
  const r = random(801, 3, w.seed);
  const count = storm ? 1580 : rain ? 1024 : snow ? 796 : 215;
  const geom = rain
    ? new T.BoxGeometry(0.012, storm ? 0.49 : 0.293, 0.012)
    : snow
      ? new T.IcosahedronGeometry(0.024, 0)
      : new T.OctahedronGeometry(dust ? 0.021 : 0.061);
  const mat = new T.MeshBasicMaterial({
    color: snow ? 0xffffff : rain ? 0xb7deff : dust ? 0xffbe79 : 0x9ba44e,
    transparent: true,
    opacity: rain ? 0.42 : 0.81,
    depthWrite: false,
  });
  const field = new T.InstancedMesh(geom, mat, count),
    o = new T.Object3D();
  field.name = 'Weather · ' + w.weather;
  field.frustumCulled = false;
  const points = Array.from({ length: count }, () => [r() * 28, r() * 16, r() * 28, 0.61 + r() * 0.88]);
  const ripple = rain
    ? new T.InstancedMesh(
        new T.RingGeometry(0.092, 0.108, 12).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({
          color: 0xc8eaff,
          transparent: true,
          opacity: 0.39,
          depthWrite: false,
        }),
        93,
      )
    : null;
  if (ripple) {
    ripple.frustumCulled = false;
    root.add(ripple);
  }
  root.add(field);
  const wrap = (a, m) => a - m * Math.floor(a / m);
  const breeze = storm ? 5.36 : rain ? 2.2 : snow ? 0.52 : 3.27;
  return {
    at(x, y, z, t) {
      // Low-amplitude, isolated lightning pulses. No rapid flashing.
      const phase = wrap(t + 3.37, 12.5),
        glow = storm ? Math.exp(-((phase - 6) ** 2) / 0.039) : 0;
      sun.intensity = intensity * ((storm ? 0.31 : rain ? 0.53 : 1) + glow * 1.42);
      hemi.intensity = fill * (1 + 0.38 * glow);
      for (let i = 0; i < count; i++) {
        const [a, h, c, q] = points[i],
          time = t * q;
        const X = x + wrap(a + time * breeze - x, 28) - 14,
          Z = z + wrap(c + Math.sin(a + time) * 0.44 - z, 28) - 14;
        const Y = y + wrap(h - time * (rain ? 11 : snow ? 0.92 : 0.26) - y, 16) - 8;
        // Keep precipitation outside the roof, glass and cabin.
        const sheltered =
          (w.room && Math.abs(X) < 6.15 && Math.abs(Z) < 5.56) ||
          ((w.interior || w.journey) && Math.abs(X) < 7.2 && Z >= 0 && Z < 12.3) ||
          (w.house && Math.abs(X) < 8.1 && Z >= -12 && Z < 13) ||
          (w.cutaway && Y < 0) ||
          (w.vehicle && Math.abs(X) < 1.6 && Math.abs(Z) < 2.2);
        o.position.set(X, Y, Z);
        o.rotation.set(0, rain ? 0 : time, rain ? Math.atan(breeze / 11) : a + time);
        o.scale.setScalar(
          sheltered || Y < (w.marine ? seaLevel(X, Z, t, w.amplitude) : w.height(X, Z)) ? 0 : q,
        );
        o.updateMatrix();
        field.setMatrixAt(i, o.matrix);
        if (ripple && i < ripple.count) {
          const p = wrap(time * 1.57, 1);
          o.position.y = w.marine
            ? seaLevel(X, Z, t, w.amplitude) + 0.026
            : w.lane(X, Z) < w.halfWidth
              ? w.street(X, Z) + 0.023
              : w.height(X, Z) + 0.05;
          o.scale.setScalar(sheltered || w.sea || w.cutaway ? 0 : p * 1.44);
          o.rotation.set(0, 0, 0);
          o.updateMatrix();
          ripple.setMatrixAt(i, o.matrix);
        }
      }
      field.instanceMatrix.needsUpdate = true;
      if (ripple) ripple.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const mesh of [field, ripple])
        if (mesh) {
          mesh.geometry.dispose();
          mesh.material.dispose();
          mesh.dispose();
        }
    },
  };
}
