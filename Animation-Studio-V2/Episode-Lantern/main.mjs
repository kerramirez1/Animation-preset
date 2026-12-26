import { environment } from './environment.mjs';
import { characters, actions, spar, beats, motion, impact } from './choreography.mjs';
import { bladeImpact } from '../production/blade-impact.mjs';
import { footShadows, stoneSeal } from '../production/stone-seal.mjs';
import { shots, film } from './camera.mjs';

export const episode = {
  version: 1,
  cameraPolicy: 'story',
  title: 'Ang Huling Parol · 2.5D',
  duration: 12,
  fps: 30,
  ...environment,
  characters,
  sequence: [...shots, ...actions].sort((a, b) => a.time - b.time),
  blueprint: beats.map((time) => ({
    time,
    world: environment.world,
    needs: [
      { id: 'river', type: 'katana', anchor: 'tip', heldBy: 'aya', inFrame: true },
      { id: 'flame', type: 'katana', anchor: 'tip', heldBy: 'nico', inFrame: true },
    ],
  })),
};
const stages = new WeakMap();
export function direct(frame) {
  spar(frame);
  const root = frame.world.set.root;
  if (!stages.has(root))
    stages.set(root, {
      flash: bladeImpact(root, environment.seed),
      seal: stoneSeal(root, 0, 0.83),
      shadows: characters.map(({ id }) => footShadows(root, frame.items.get(id).actor)),
    });
  const stage = stages.get(root);
  stage.seal(frame.time - beats.at(-1) - 0.06);
  for (const update of stage.shadows) update();
  const { d, i } = motion(frame.time);
  stage.flash(
    d,
    impact,
    ['river', 'flame'].map((id) => frame.items.get(id).root),
    i === 2 ? 1.5 : 1,
  );
  film(frame);
}
