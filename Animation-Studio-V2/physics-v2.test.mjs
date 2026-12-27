import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { BoxGeometry, Mesh, MeshBasicMaterial } from 'three';
import { createProduction } from './production/runtime.mjs';
import { inspectScene, requireDelivery } from './production/inspect.mjs';
import { physicsCheck, requirePhysics } from './production/physics-check.mjs';

const person = { id: 'nico' };
const sea = { world: 'openSea', duration: 0.4, fps: 30, characters: [person] };
const issues = (doc, direct) => inspectScene(doc, { direct }).physics.issues;
const unsupported = (list, id = 'nico') =>
  list.find((e) => e.type === 'unsupported character' && e.id === id && e.severity === 'CRITICAL');

function deck(scene, y = 0) {
  const slab = new Mesh(new BoxGeometry(5, 0.2, 4), new MeshBasicMaterial());
  slab.name = 'Boardwalk';
  slab.position.y = y - 0.1;
  scene.add(slab);
  return slab;
}

test('V2 blocks standing on deep water and refuses a forged ground even with contact decals', () => {
  const report = inspectScene(sea);
  assert.equal(report.physics.version, 2);
  assert.equal(unsupported(report.physics.issues).surface, 'water');
  assert.throws(() => requireDelivery(report), /Physics Check/);
  const result = issues(
    { ...sea, characters: [{ ...person, physical: { support: false } }] },
    ({ world, items }) => {
      world.ground = () => 2.4;
      items.get('nico').root.position.y = 2.4;
    },
  );
  assert.ok(unsupported(result));
});

test('V2 requires actual visible support and checks both soles after direction', () => {
  for (const invalid of ['hidden', 'transparent', 'shadow', 'disabled', 'hole']) {
    let slab;
    const findings = issues(sea, ({ scene }) => {
      slab ??= deck(scene);
      if (invalid === 'hidden') slab.visible = false;
      if (invalid === 'transparent') slab.material.opacity = 0;
      if (invalid === 'shadow') slab.name = 'Contact nico L';
      if (invalid === 'disabled') slab.material.colorWrite = false;
      if (invalid === 'hole') slab.position.x = 2.5;
    });
    assert.ok(unsupported(findings), invalid);
  }
});

test('V2 accepts a real deck, intentional shallow wading and swimming but catches a departing deck', () => {
  let slab;
  assert.ok(
    !unsupported(
      issues(sea, ({ scene }) => {
        slab ??= deck(scene);
      }),
    ),
  );
  slab = undefined;
  const moved = issues(sea, ({ scene, time }) => {
    slab ??= deck(scene);
    slab.position.x = time >= 0.2 ? 8 : 0;
  });
  assert.equal(unsupported(moved).firstFrame, 6);
  slab = undefined;
  const shallow = issues(
    { ...sea, characters: [{ ...person, physical: { surfaceRole: 'wade' } }] },
    ({ scene, items }) => {
      slab ??= deck(scene, -0.32);
      items.get('nico').root.position.y = -0.32;
    },
  );
  assert.ok(!shallow.some((e) => e.severity === 'CRITICAL'), JSON.stringify(shallow));
  const swim = issues({ ...sea, sequence: [{ time: 0, actor: 'nico', action: 'swimForward' }] });
  assert.ok(!swim.some((e) => e.severity === 'CRITICAL'), JSON.stringify(swim));
});

test('V2 checks props regardless of support flag and rejects decorative overrides', () => {
  for (const physical of [{ support: false }, { kind: 'decorative' }]) {
    const result = issues({ ...sea, characters: [], props: [{ id: 'crate', physical }] });
    assert.ok(
      result.some((e) => e.id === 'crate' && e.severity === 'CRITICAL'),
      JSON.stringify(result),
    );
  }
});

test('Parola regression stays runnable without any private files or the full episode', () => {
  const marks = [
    ['villager1', -2.35, 2.4, -4.4],
    ['villager2', 2.8, 0.85, -4.4],
    ['villager3', -0.55, 2.4, -4.2],
  ];
  const cast = marks.map(([id, x, , z]) => ({ id, model: 'nico', at: [x, 0, z] }));
  const result = inspectScene(
    { ...sea, weather: 'storm', characters: cast },
    {
      direct({ world, items }) {
        world.ground = (x) => (x > 1.8 ? 0.85 : 2.4);
        for (const [id, , y] of marks) items.get(id).root.position.y = y;
      },
    },
  );
  for (const [id] of marks) {
    const error = unsupported(result.physics.issues, id);
    assert.equal(error.surface, 'water');
    assert.equal(error.lastFrame, result.physics.frames - 1);
    assert.ok(result.physics.supports.find((s) => s.id === id).unsupported > 0);
  }
  assert.throws(() => requirePhysics(result.physics), /Physics Check/);
});

test('V2 checks travel across missing walkway sections, not just the endpoints', () => {
  let installed = false;
  const result = issues(
    {
      ...sea,
      characters: [{ id: 'nico', at: [-2, 0, 0] }],
      duration: 2,
      sequence: [{ time: 0, actor: 'nico', action: 'walk', move: [2, 0, 0], duration: 2 }],
    },
    ({ scene }) => {
      if (installed) return;
      for (const x of [-3.5, 3.5]) deck(scene).position.x = x;
      installed = true;
    },
  );
  const error = unsupported(result);
  assert.ok(error.firstFrame > 0 && error.lastFrame < 59);
});

test('an idle passenger must travel with a moving deck, even when it is wide', () => {
  for (const follows of [false, true]) {
    let slab;
    const findings = issues(sea, ({ scene, time, items }) => {
      slab ??= deck(scene, 1);
      slab.position.x = time;
      items.get('nico').root.position.set(follows ? time : 0, 1, 0);
    });
    assert.equal(
      findings.some((e) => e.type === 'moving support drift'),
      !follows,
    );
    assert.ok(!unsupported(findings));
  }
});

test('V2 does not allow a renamed crate, a forged base or swimming on land to certify a shot', () => {
  assert.throws(
    () => inspectScene({ ...sea, props: [{ id: 'crate', physical: { surfaceRole: 'coast' } }] }),
    /surfaceRole/,
  );
  assert.throws(
    () =>
      inspectScene({ ...sea, characters: [{ id: 'nico', physical: { surfaceRole: 'watercraft' } }] }),
    /surfaceRole/,
  );
  const fake = issues({
    world: 'lanternCourt',
    duration: 0.4,
    props: [{ id: 'crate', physical: { base: [0, -2, 0] } }],
  });
  assert.ok(fake.some((e) => e.type === 'unsupported prop'));
  const dry = issues({
    ...sea,
    world: 'lanternCourt',
    sequence: [{ time: 0, actor: 'nico', action: 'swimIdle' }],
  });
  assert.ok(dry.some((e) => e.type === 'invalid swimming'));
});

test('V2 checks jump endpoints and grounded takeoff, including reverse seeks', () => {
  const doc = {
    ...sea,
    duration: 1,
    sequence: [{ time: 0, actor: 'nico', action: 'jump', duration: 1 }],
  };
  let slab;
  assert.ok(
    !unsupported(
      issues(doc, ({ scene }) => {
        slab ??= deck(scene);
      }),
    ),
  );
  assert.ok(unsupported(issues(doc)));
  const p = createProduction(sea);
  try {
    const check = physicsCheck(p);
    for (const i of [6, 7, 2, 0, 1]) check.read(p.frame(i), i);
    assert.equal(unsupported(check.summary().issues).firstFrame, 0);
  } finally {
    p.dispose();
  }
});

// The personal episode stays outside the preset distribution. The synthetic cases above always run.
const local = new URL('./Episode-Parola/main.mjs', import.meta.url);
test(
  'Parola catches the three original false passes and confirms a solid reef at the mayor',
  {
    skip: !existsSync(local) && 'Local Episode-Parola is unavailable',
  },
  async () => {
    const { episode, assets, direct } = await import(local.href);
    const p = createProduction(episode, { assets, direct });
    try {
      for (const [i, id] of [
        [684, 'villager1'],
        [738, 'villager2'],
        [789, 'villager3'],
        [1125, 'mayor'],
        [684, 'villager1'],
      ]) {
        const check = physicsCheck(p);
        check.read(p.frame(i), i);
        const error = unsupported(check.summary().issues, id);
        if (id === 'mayor') assert.equal(error, undefined);
        else {
          assert.equal(error?.firstFrame, i);
          assert.equal(error.surface, 'water');
        }
      }
    } finally {
      p.dispose();
    }
  },
);
