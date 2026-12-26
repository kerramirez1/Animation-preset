// Use absolute time. A fresh seek, a reverse seek and a render sample agree.
export const shots = [
  { time: 0, camera: 'cinematicDrift', focus: 'nico', aperture: 0.54 },
  { time: 3.2, camera: 'characterIntroduction', focus: 'nico', blend: 2.2, aperture: 0.86 },
  { time: 6, camera: 'cinematicDrift', focus: 'nico', blend: 2, exposure: 1.18, fade: 1.3 },
  { time: 8.5, camera: 'reactionShot', focus: 'nico', blend: 1.9, aperture: 1.05 },
];
export function direct({ camera, time }) {
  // Add a gentle arc to the base camera with no reset at shot boundaries.
  const target = camera
    .getWorldDirection(camera.position.clone())
    .multiplyScalar(camera.focus)
    .add(camera.position);
  const gain = Math.sin(time * 0.62);
  const wide = 0.5 + 0.5 * Math.cos(Math.PI * Math.min(time / 3.4, 1));
  camera.position.x += 0.49 * gain - wide * 1.48;
  camera.position.y += 0.056 * Math.cos(time * 0.62) + wide * 1.42;
  camera.position.z += wide * 2.46;
  target.x += wide * 0.65;
  target.y -= wide * 0.15;
  camera.lookAt(target);
  camera.focus = camera.position.distanceTo(target);
}
