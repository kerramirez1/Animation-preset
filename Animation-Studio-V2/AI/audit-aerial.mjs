import { writeFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { registry } from '../production/registry.mjs';
import { createWorld } from '../world/engine.mjs';
import { auditWorld } from '../world/aerial.mjs';

const evidence = {};
for (const preset of registry.worlds) {
  const world = createWorld({ preset, seed: 42, radius: 1 });
  try {
    world.update(new Vector3(0, 6, 8), 0);
    evidence[preset] = auditWorld(world);
  } finally {
    world.dispose();
  }
}
writeFileSync(new URL('./aerial-evidence.json', import.meta.url), JSON.stringify(evidence, null, 2) + '\n');
console.log('Audited', Object.keys(evidence).length, 'registered worlds');
