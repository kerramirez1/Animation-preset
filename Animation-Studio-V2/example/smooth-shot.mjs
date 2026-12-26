import { createCharacter, frameCamera } from '../src/index.mjs';
import { createSequence, speechKeys } from '../src/sequence.mjs';

// Uses an existing lit scene, front-facing orthographic camera, and renderer.
// The caller owns the render loop and may seek, scrub, or export exact frames.
export function createSmoothShot(scene, camera, renderer, {
  id = 'nico', width = 1080, height = 1920, fps = 60,
  keys = speechKeys, face = () => ({}),
} = {}) {
  const actor = createCharacter(id);
  scene.add(actor.root);
  const shot = createSequence(actor, keys);
  const bounds = shot.bounds(fps);
  function resize(w, h) {
    if (w <= 0 || h <= 0) return;
    renderer.setSize(w, h, false);
    frameCamera(camera, bounds, w / h, .12);
  }
  resize(width, height);
  function draw(t) {
    shot.at(t, face(t));
    renderer.render(scene, camera);
  }
  return {
    actor, draw, resize, duration: shot.duration,
    drawFrame: i => draw(i / fps),
    dispose: () => actor.dispose(),
  };
}
