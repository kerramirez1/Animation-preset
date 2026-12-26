import * as T from 'three';
import { smooth, haulPose } from './land.mjs';
import { floorLevel } from './interiors.mjs';
import { HOME } from './buildings.mjs';

export const sections = [
  ['House', 0],
  ['Door', 0.14],
  ['Road', 0.23],
  ['Bridge', 0.39],
  ['Pass', 0.61],
  ['Shore', 0.86],
  ['Sea', 1],
];
const { sin, cos, PI } = Math;
const roadKeys = [
  [0, -9],
  [0.14, 0],
  [0.23, 11],
  [0.39, 38],
  [0.61, 80],
  [0.86, 129],
  [1, 161],
];
// Monotone cubic distance along the corridor. The camera, target and terrain
// share the same road centre function, including the approach to the bridge.
function distance(u) {
  const i = Math.min(
    roadKeys.length - 2,
    roadKeys.findLastIndex(([t]) => u >= t),
  );
  const slope = (k) => {
    if (k === 0 || k === roadKeys.length - 1) return 0;
    const [a, x] = roadKeys[k - 1],
      [b, y] = roadKeys[k],
      [c, z] = roadKeys[k + 1];
    return 2 / ((b - a) / (y - x) + (c - b) / (z - y));
  };
  const [a, x] = roadKeys[i],
    [b, y] = roadKeys[i + 1],
    t = (u - a) / (b - a);
  return (
    x + (y - x) * t * t * (3 - 2 * t) + (b - a) * t * (1 - t) * ((1 - t) * slope(i) - t * slope(i + 1))
  );
}
export function journey(w, u) {
  const d = distance(u),
    z = -d,
    x = w.center(z),
    fly = smooth(43, 69, d),
    sea = smooth(103, 141, d);
  const y = w.street(x, z) + 1.82 + fly * 5.1 + sea * 4.1;
  const ahead = 4 + 7 * smooth(0, 36, d) + 10 * fly;
  const Z = z - ahead;
  return {
    eye: [x, y, z],
    target: [
      w.center(Z) - 3 * smooth(138, 161, d),
      T.MathUtils.lerp(w.bed(Z) + 1.56 + fly * 2.1, 1.2, sea) + 4 * smooth(136, 161, d),
      Z,
    ],
    fov: 63 - 11 * smooth(0, 49, d),
    label: sections.findLast(([, v]) => v <= u)[0],
  };
}
export const houseStops = [
  ['Porch', 0],
  ['Door', 0.24],
  ['Living room', 0.4],
  ['Kitchen', 0.61],
  ['Bedroom', 1],
];
function houseTour(id, u) {
  const y = floorLevel(id),
    enter = smooth(0, 0.3, u);
  const z = -10.15 + 11.15 * enter + 0.07 * smooth(0.3, 0.56, u) + 5.74 * smooth(0.65, 1, u);
  const lounge = smooth(0.21, 0.4, u) - smooth(0.405, 0.61, u);
  const kitchen = smooth(0.405, 0.61, u) - smooth(0.61, 0.795, u);
  const bedroom = smooth(0.86, 1, u);
  return {
    eye: [
      0.55 * (1 - enter) - 0.17 * lounge + 0.15 * kitchen,
      y + 1.54 + (id === 'studioApartment' ? 1.23 : 0.38) * (1 - enter),
      z,
    ],
    target: [
      2.98 * lounge - 3 * kitchen + 1.68 * bedroom,
      y +
        1.46 +
        (id === 'studioApartment' ? 1.46 : 0.73) * (1 - enter) -
        0.24 * lounge -
        0.09 * kitchen -
        0.29 * bedroom,
      z + 3.38 - 0.58 * kitchen - 0.54 * bedroom,
    ],
    fov: 65 + 7 * enter,
  };
}
function indoors(id, u) {
  const h = HOME.base + 1.77;
  if (id === 'hallways') return { eye: [0, h, 10 - 14 * u], target: [0, h - 0.16, -9] };
  if (id === 'floors')
    return {
      eye: [-2.3 + 4.1 * u, h + HOME.rise, 9.86 - 3 * u],
      target: [-0.5 + u, h + HOME.rise - 0.3, 2],
    };
  if (id === 'staircases')
    return {
      eye: [4, h + HOME.rise * smooth(0.12, 0.86, u), 9 - 8 * u],
      target: [4 - 2 * smooth(0.61, 1, u), h + HOME.rise * smooth(0, 0.64, u), -1],
    };
  return {
    eye: [-3.5 + 3.5 * smooth(0, 0.6, u), h, 8.22 - 5.56 * smooth(0.47, 1, u)],
    target: [-1.3 + 1.92 * sin(u * PI), h - 0.25, 1],
  };
}
// Coordinates are relative to the active lane. Separate eye and focus
// splines keep the same landmarks framed while crossing the shoulder.
function tracking(keys, stops) {
  const curve = (start) =>
    new T.CatmullRomCurve3(keys.map((row) => new T.Vector3(...row.slice(start, start + 3))));
  const dolly = curve(0),
    focus = curve(3);
  return {
    stops,
    pose(u) {
      return { eye: dolly.getPoint(u).toArray(), target: focus.getPoint(u).toArray(), fov: 52 };
    },
  };
}
export const checkpointTours = {
  harvestCheckpoint: tracking(
    [
      [-22, 14.4, 18.8, 1.5, 2.48, -1.26],
      [-16, 9.4, 12.8, 1.45, 2.44, -1.51],
      [-13.2, 5.6, 5.4, 1.54, 2.54, -0.32],
      [-13.3, 3.38, 1.47, 1.69, 2.65, 1.4],
      [-6.52, 3.32, -2.74, 1.67, 2.82, -0.56],
      [-3.58, 3.39, -4.09, 1.67, 2.94, -1.27],
      [-2.31, 5.64, -2.75, 1.95, 3.84, 1.68],
      [-1.27, 5.81, 2.54, 2.41, 3.94, 2.66],
      [1.44, 6.95, 7.38, 5.01, 3.17, -2.66],
      [5.64, 5.92, 7.36, 5.38, 3.2, -7.56],
      [7.87, 3.92, 1.78, 5.23, 3.14, -7.5],
    ],
    [
      ['Harvest', 0],
      ['Hauler', 0.3],
      ['Cab', 0.47],
      ['Gravel', 0.68],
      ['Weigh station', 1],
    ],
  ),
  gravelRun: tracking(
    [
      [-1.32, 4.87, 13.67, 0, 2.88, 1.36],
      [-2.24, 3.22, 10.61, 0, 2.58, 1.69],
      [-4.76, 2.33, 8.93, 0, 2.16, 2.07],
      [-6.26, 2.12, 4.16, 0, 2.07, 1.23],
      [-6.46, 2.93, 0.46, 0, 2.74, -0.23],
      [-5.6, 3.12, -2.56, 0, 2.93, -2.01],
      [-4.31, 3.81, -6.95, 0, 2.86, -2.14],
      [-1.84, 4.37, -9.61, 0, 2.86, -1.84],
      [-0.06, 4.52, -9.63, 0, 2.75, -1.02],
      [1.21, 3.4, -8.45, 0, 2.68, -1.98],
      [2.28, 2.44, -7.42, 0, 2.73, -2.61],
    ],
    [
      ['Approach', 0],
      ['Dust', 0.2],
      ['Treads', 0.32],
      ['Driver side', 0.5],
      ['Arrival', 1],
    ],
  ),
  gravelCheckpoint: tracking(
    [
      [-1.36, 9.6, 15.61, 0.21, 2.02, -8.63],
      [0.09, 6.38, 8.51, 0.1, 2.14, -7.71],
      [1.14, 2.59, 5.78, 0.52, 1.23, 1.68],
      [0.93, 2.31, 2.52, 0.43, 2.08, -6.47],
      [-1.15, 3.57, 1.08, 0.08, 2.22, -6.1],
      [-3.19, 2.68, -1.97, -0.29, 2.15, -6.18],
      [-3.21, 4.51, -7.76, 0.01, 2.56, -10.85],
      [-1.05, 3.87, -9.36, 1.85, 2.94, -14.39],
      [0.52, 3.17, -13.63, 3.61, 3.31, -22.28],
      [3.81, 2.76, -17.14, 7.3, 2.62, -23.18],
      [4.92, 2.87, -19.88, 11.48, 4.18, -22.46],
    ],
    [
      ['Dirt road', 0],
      ['Tracks', 0.2],
      ['Patrol', 0.4],
      ['Barrier', 0.62],
      ['Wheat', 1],
    ],
  ),
};
import { locationView } from './locations.mjs';
export function viewAt(w, t, aspect, camera = new T.PerspectiveCamera()) {
  if (!Number.isFinite(t) || !Number.isFinite(aspect) || aspect <= 0)
    throw RangeError('Invalid route sample');
  const u = T.MathUtils.clamp(t, 0, 1),
    id = w.preset;
  let pose;
  if (w.location) pose = locationView(w, u);
  else if (w.journey) pose = journey(w, u);
  else if (w.checkpoint) {
    pose = checkpointTours[id].pose(u);
    if (id === 'gravelRun') {
      const { z } = haulPose(u);
      pose.eye[2] += z;
      pose.target[2] += z;
    }
  } else if (w.house) pose = houseTour(id, u);
  else if (w.interior) pose = indoors(id, u);
  else if (w.underground)
    pose = { eye: [0.42 * sin(5 * u), 3.02, 11 - u * 47], target: [0, 3.16, 1 - u * 47], fov: 65 };
  else if (w.sub)
    pose = {
      eye: [sin(4 * u), -4.39 + 0.34 * sin(u * 7), 9 - 24 * u],
      target: [1.3, -5.96, -3 - 24 * u],
    };
  else if (id === 'oasis' || id === 'frozenLake') {
    const distance = 15 - 6.6 * u;
    pose = {
      eye: [distance * sin(u * 1.26 - 0.72), 11.6 - 4.3 * u, distance * cos(u * 1.26 - 0.72)],
      target: [0, 0.23, -1.62],
      fov: 57,
    };
  } else if (w.space || id === 'floatingIslands')
    pose = { eye: [8 * sin(u * 4), 6 + 4 * u, 15 - 22 * u], target: [-1, 6.4, -18 - 9 * u] };
  else if (id === 'openSea')
    pose = { eye: [9 + 9 * cos(PI * u), 3 + 3 * u, 1 + 6 * sin(PI * u)], target: [9, 1.4, -6] };
  else if (id === 'waterfalls')
    pose = { eye: [-0.84 * sin(u * PI), 4.1 + 1.3 * u, 1.26 - 11.74 * u], target: [5.08, 4.18, -11] };
  else if (w.urban || w.grid) {
    const z = 10 - 45 * u;
    pose = {
      eye: [0.74 * sin(6 * u), 3.44 + 3.3 * smooth(0.48, 1, u), z],
      target: [1.7 * sin(6 * u), 3.41, z - 12],
      fov: 66,
    };
  } else if (id === 'volcanicLandscape') {
    const a = u * 1.35 - 0.35;
    pose = {
      eye: [12 - 25 * cos(a), 9.6 + 11.4 * u, -21 - 25 * sin(a)],
      target: [12, 9 + 4 * u, -21],
      fov: 58,
    };
  } else {
    const z = 10 - 32 * u,
      x = w.road ? w.center(z) : 2.13 * sin(5 * u);
    const elevated = ['mountains', 'canyon', 'glacier'].includes(id);
    const y = Math.max(w.height(x, z), 0) + (elevated ? 9 : 5.7) + 2.26 * sin(PI * u);
    const tx = w.road ? w.center(z - 14) : 0;
    pose = {
      eye: [x, y, z],
      target: [tx, elevated ? 5 : 1.32, z - 14],
    };
  }
  camera.position.fromArray(pose.eye);
  camera.lookAt(...pose.target);
  camera.near = 0.055;
  camera.far = 300;
  camera.aspect = aspect;
  camera.fov = (pose.fov ?? 57) + (aspect < 0.8 ? 9 : 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return camera;
}
