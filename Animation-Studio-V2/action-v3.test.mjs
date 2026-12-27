import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspectScene, requireDelivery } from './production/inspect.mjs';
import { episode, direct } from './Episode-Flow/main.mjs';
import { actionCheck } from './production/action-check.mjs';
import { createProduction } from './production/runtime.mjs';
import { recipesV3, performRecipe, groupCues, driveFeature } from './production/action-recipes.mjs';

const run = {
  actionId: 'run',
  actorId: 'nico',
  verb: 'run',
  sourcePhrase: 'ran up the rocks',
  startTime: 0,
  endTime: 1.8,
};
const map = (...actions) => ({ version: 3, required: actions.map((x) => x.actionId), actions });
const scene = (beat = run, x = 0.2) => ({
  duration: 2,
  world: 'lanternCourt',
  characters: [{ id: 'nico', at: [-1, 0, 0] }],
  sequence: [{ actor: 'nico', time: 0, action: 'run', move: [x - 1, 0, 0], duration: 1.8 }],
  actionMap: map({ ...beat, offscreenReason: 'Measure travel separately' }),
});
test('Lighthouse regression: a tiny run, a missing barrel and an empty gesture cannot pass', () => {
  const r = inspectScene(scene());
  assert.equal(r.actions.status, 'BLOCKED');
  assert.throws(() => requireDelivery(r), /Action/);
  for (const verb of ['carry', 'grab', 'ignite', 'lock', 'drop', 'break', 'crash']) {
    const d = scene({ ...run, verb, targetId: 'barrel' });
    d.props = [{ id: 'barrel', type: 'barrel', at: [2, 0, 2] }];
    assert.notEqual(inspectScene(d).actions.rows[0].status, 'PASS', verb);
  }
});
test('full travel, missing IDs, legacy and incomplete coverage', () => {
  const d = scene(run, 3);
  assert.equal(inspectScene(d).actions.rows[0].status, 'PASS');
  assert.equal(inspectScene(d, { stride: 3 }).actions.complete, false);
  d.actionMap.actions = [];
  assert.throws(() => inspectScene(d), /actionMap/);
  delete d.actionMap;
  assert.equal(inspectScene(d).actions.status, 'LEGACY');
});
test('Flow verifies a real carry and shake after direction', () => {
  const p = createProduction(episode, { direct });
  try {
    const audit = actionCheck(p);
    for (let i = 0; i < p.count; i++) audit.read(p.frame(i), i);
    const r = audit.summary();
    assert.equal(r.warnings.length,0,"the hand-held bell swings while Nico stays planted");
    assert.equal(r.status, 'PASS', JSON.stringify(r.rows));
  } finally {
    p.dispose();
  }
});

import { Object3D, Mesh, BoxGeometry, MeshBasicMaterial } from 'three';
import { carrySequence } from './production/action-recipes.mjs';
import { requireReview } from './build-episode.mjs';
import { validateActionMap } from './production/action-map.mjs';
import { registry } from './production/registry.mjs';
import { activeCues } from './production/audio.mjs';

test('load stays with both hands and lands beside the destination after reversing', () => {
  const z = 0.56;

  const { actions, sequence, required } = carrySequence({
    id: 'test',
    actor: 'nico',
    target: 'box',
    to: [0.4, 0, 0],
    landing: [0.4, 0, z],
    time: 0,
    sourcePhrase: 'move load',
  });
  const d = {
    stability: { version: 1 },
    cameraPolicy: 'story',
    world: 'lanternCourt',
    duration: 6,
    characters: [{ id: 'nico', at: [-0.8, 0, 0] }],
    props: [{ id: 'box', type: 'barrel', scale: 1, at: [-0.8, 0, z], physical: { mass: 8 } }],
    sequence: [{ time: 0, camera: 'stableHold', focus: 'nico', reason: 'show action' }, ...sequence],
    actionMap: { version: 3, actions, required },
  };

  const r = inspectScene(d);
  assert.equal(r.actions.status, 'PASS');
  assert.equal(r.physics.status, 'PASS');
  assert.equal(r.actions.rows[1].samples, r.actions.rows[1].heldFrames);
  const p = createProduction(d);
  try {
    const at = (t) => {
      p.seek(t);
      return p.items.get('box').root.position.toArray();
    };
    const end = at(5.9);
    assert.ok(Math.abs(end[0] - 0.4) < 0.02);
    assert.ok(at(0.01)[0] < 0);
    assert.deepEqual(at(5.9), end);
  } finally {
    p.dispose();
  }
});

test('coat contact needs an authored reach, response and correct timing', () => {
  const b = {
    actionId: 'grab',
    actorId: 'nico',
    verb: 'grab',
    targetId: 'tomas',
    targetAnchor: 'coat',
    requiredReaction: 'tomas',
    startTime: 0,
    endTime: 1.6,
    sourcePhrase: 'grabbed coat',
  };
  const d = {
    world: 'lanternCourt',
    duration: 2,
    characters: [
      { id: 'nico', at: [-0.5, 0, 0] },
      { id: 'tomas', at: [0.5, 0, 0] },
    ],
    sequence: performRecipe('coatGrab', { actor: 'nico', target: 'tomas', duration: 1.6 }),
    actionMap: map(b),
  };
  const proof = inspectScene(d);
  assert.equal(proof.actions.status, 'PASS');
  assert.equal(proof.physics.status, 'PASS');
  assert.equal(inspectScene({ ...d, sequence: [] }).actions.status, 'BLOCKED');
  assert.equal(
    inspectScene({ ...d, actionMap: map({ ...b, impactTime: 1.4 }) }).actions.rows[0].status,
    'TIMING_MISMATCH',
  );
  assert.equal(
    inspectScene({ ...d, actionMap: map({ ...b, targetId: 'absent' }) }).actions.rows[0].status,
    'MISSING',
  );
});

test('crowd recipes are deterministic and every actor stage exists in the runtime', () => {
  const members = ['a', 'b', 'c'].map((actor, i) => ({ actor, to: [i, 0, 2] }));
  const scores = groupCues('surround', members);
  assert.deepEqual(scores, groupCues('surround', members));
  assert.equal(new Set(scores.map((s) => s.time)).size, 3);
  for (const r of Object.values(recipesV3)) {
    const node = new Object3D();
    if (r.feature) {
      driveFeature(r.id, node, 1);
      driveFeature(r.id, node, 0);
      assert.equal(node.position.length(), 0);
    }
    for (const e of performRecipe(r.id, {
      actor: 'a',
      target: 'b',
      into: 'c',
      to:
        r.id === 'changeDirection'
          ? [
              [1, 0, 0],
              [2, 0, 2],
            ]
          : [1, 0, 0],
    }))
      assert.ok(registry.actions.includes(e.action), r.id);
  }
});

test('flashes and split hull need actual geometry changes and persist on seek', () => {
  const b = {
    ...run,
    actorId: 'box',
    part: 'panel',
    verb: 'signal',
    count: 3,
    offscreenReason: 'feature unit test',
  };
  const d = { world: 'lanternCourt', duration: 2, props: [{ id: 'box', type: 'barrel' }] };
  function check(beat, recipe, amount = 1) {
    let part;
    return inspectScene(
      { ...d, actionMap: map(beat) },
      {
        direct({ items, time }) {
          if (!part) {
            part = new Mesh(new BoxGeometry(0.1, 0.1, 0.1), new MeshBasicMaterial());
            part.name = 'panel';
            items.get('box').root.add(part);
          }
          driveFeature(recipe, part, time, { duration: 1.5, amount });
          if (beat.persistUntil && time > 1.85) part.position.x = 0;
        },
      },
    ).actions.rows[0].status;
  }
  assert.equal(check(b, 'signalFlashes'), 'PASS');
  assert.equal(check({ ...b, count: 2 }, 'signalFlashes'), 'NO_RESULT');
  const split = { ...b, verb: 'break' };
  assert.equal(check(split, 'hullSplit'), 'PASS');
  assert.equal(check(split, 'hullSplit', 0), 'NO_RESULT');
  assert.equal(check({ ...split, persistUntil: 2 }, 'hullSplit'), 'CONTINUITY_ERROR');
});

test('freezing, deliberate stillness and captions have distinct review paths', () => {
  const d = {
    world: 'lanternCourt',
    duration: 4,
    characters: [{ id: 'nico' }],
    actionMap: map({ ...run, verb: 'show', endTime: 4 }),
  };
  const inspect = (stillness) => {
    const p = createProduction({ ...d, actionMap: { ...d.actionMap, stillness } });
    try {
      const ck = actionCheck(p);
      for (let i = 0; i < p.count; i++) ck.read(p.frame(i), i, { x: 0.5, y: 0.5, width: 2, height: 2 });
      return ck.summary();
    } finally {
      p.dispose();
    }
  };
  const result = inspect([]);
  assert.equal(result.rows[0].status, 'NOT_VISIBLE');
  const hold = { actorId: 'nico', startTime: 0, endTime: 4, reason: 'deliberate silence' };
  assert.ok(inspectScene(d).actions.warnings.length);
  assert.equal(inspect([hold]).warnings.length, 0);
  assert.throws(() => inspect([{ ...hold, reason: '' }]), /stillness/);
});

test('map integrity, revision invalidation and narration offsets', () => {
  const m = map(run);
  for (const change of [
    { startTime: NaN },
    { dependencies: ['missing'] },
    { requiredVisibility: false },
    { verb: 'anything' },
  ])
    assert.throws(() => validateActionMap(map({ ...run, ...change }), 2));
  const review = { version: 3, mobile: true, silent: true, revision: 'one', reviewed: ['run'] };
  requireReview(review, 'one', m);
  assert.throws(() => requireReview(review, 'two', m));
  const doc = { audio: [{ time: 1, id: 'voice', kind: 'narration', duration: 2, gain: 1 }] };
  assert.equal(activeCues(doc, 2)[0].offset, 1);
  assert.equal(activeCues(doc, 3).length, 0);
  assert.equal(activeCues(doc, 1.25)[0].offset, 0.25);
});
