// Read-only comparison in episode time. No output files or production exports.
// Time CPU sampling separately from the slower full audit. Warm-up is a single seek.
// At the restorer entrance the original horizontal offset is measured in world X.
// The planned fit vector is camera-local and excludes intentional follow motion.
import { episode, direct } from '../Episode-Museum-Fake/main.mjs';
import { variant, directVariant } from './museum-fixture.mjs';
import { createProduction } from '../production/runtime.mjs';
import { inspectScene, requireDelivery } from '../production/inspect.mjs';
import { captionLayout } from '../production/composition.mjs';
import { Vector3 } from 'three';
for (const stable of [false, true]) {
  let before;
  const play = stable ? directVariant(direct) : direct;
  const p = createProduction(stable ? variant(episode) : episode, {
    shadows: false,
    direct(f) {
      play(f);
      before = f.camera.position.clone();
    },
  });
  try {
    const start = performance.now();
    p.seek(0);
    const ready = performance.now();
    let last,
      capY,
      peak = 0,
      caps = 0,
      dx = 0,
      fitX = 0,
      delta = 0,
      jump = 0,
      headStep = 0,
      collision = 0,
      guardMin = 99;
    for (let i = 0; i < p.count; i++) {
      const f = p.frame(i),
        c = f.camera,
        t = f.time;
      const h = p.items.get('guard').actor.head.getWorldPosition(new Vector3());
      const x = h.clone().project(c).x / 2;
      if (t >= 3.6 && t < 4.5) {
        headStep = Math.max(headStep, h.distanceTo(last.h));
        guardMin = Math.min(guardMin, h.y);
      }
      if (i === Math.ceil(6.88 * p.doc.fps)) jump = Math.abs(x - last.x) * 100;
      if (t >= 38.25 && t < 40.9) {
        const y = captionLayout(p, f)?.y;
        if (capY && y !== capY) caps++;
        capY = y;
        dx = Math.max(dx, Math.abs(c.position.x - before.x));
        fitX = Math.max(fitX, Math.abs(f.stability?.correction.x ?? c.position.x - before.x));
        if (last.t >= 38.25) peak = Math.max(peak, c.position.distanceTo(last.eye) * p.doc.fps);
      }
      if (t >= 14 && t < 17) delta += c.position.distanceTo(last.eye);
      last = { t, h, x, eye: c.position.clone() };
      if (f.repairs.some((r) => r.id === 'camera')) collision++;
    }
    const end = performance.now();
    console.log({
      stable,
      frames: p.count,
      firstSeekMs: ready - start,
      msPerFrame: (end - ready) / p.count,
      captionSwitches: caps,
      worldXDelta: dx,
      fitX,
      peakSpeed: peak,
      reactionTravel: delta,
      headShiftPercent: jump,
      maxHeadStep: headStep,
      collisionFrames: collision,
      guardMin,
    });
  } finally {
    p.dispose();
  }
}
const report = inspectScene(variant(episode), { direct: directVariant(direct) });
console.log(
  JSON.stringify(
    { stability: report.stability, notes: report.notes, physicsIssues: report.physics.issues },
    null,
    2,
  ),
);
requireDelivery(report);
console.log('Museum fixture passed full delivery checks');
