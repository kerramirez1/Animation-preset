import { Box3 } from 'three';
import { createCharacter, frameCamera } from '../src/index.mjs';

// Halimbawa sa ibang animation na mayroon nang scene at OrthographicCamera.
// Gumawa ng mga tauhan isang beses lang sa simula ng shot.
export function createShot(scene, camera) {
  const courier = createCharacter('timo');
  const pilot = createCharacter('vera');
  scene.add(courier.root, pilot.root);
  pilot.root.position.set(1.06, 0, 0);

  function at(t) {
    // Ilipat ang buong root kasama ang mga paa. Panatilihing y=0 ang sahig.
    // Pag naglakad na ang tauhan, isama ang buong dinaanan sa camera bounds.
    courier.root.position.x = -1.28 + 0.106 * Math.sin(t * 1.2);
    courier.animate(t, 'wave', { yaw: 0.37, gaze: 1 });
    pilot.animate(t, 'talk', { yaw: -0.46, gaze: -1 });
  }
  // Isama sa sukat ang parehong tauhan at ang mga prop na naka-attach na.
  const bounds = new Box3();
  for (let frame = 0; frame <= 180; frame++) {
    at(frame / 60);
    bounds.expandByObject(courier.root);
    bounds.expandByObject(pilot.root);
  }
  at(0);
  function resize(width, height) {
    // Sa resize, itugma ang renderer.setSize(width,height) bago mag-render.
    if (width > 0 && height > 0)
      frameCamera(camera, bounds, width / height, 0.12);
  }
  function dispose() {
    courier.dispose();
    pilot.dispose();
  }
  return { at, resize, dispose };
}
