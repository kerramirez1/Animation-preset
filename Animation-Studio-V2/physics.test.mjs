import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createProduction, registry, validateScene } from './production/runtime.mjs';
import { inspectScene, checkStoryCamera } from './production/inspect.mjs';
import { episode as flow, direct as ring } from './Episode-Flow/main.mjs';

test('preflight blocks a single detached frame after custom direction', () => {
  function direct(frame) {
    ring(frame);
    if (frame.time === 1) frame.items.get('bell').root.position.x += 0.5;
  }
  assert.throws(() => checkStoryCamera(flow, direct), /Physics.*[\s\S]*Frame 30.*contact/i);
});

test('semantic placement follows a rotated dining table on a moving deck and preserves scale', () => {
  const p = createProduction({
    world: 'sinkingShipInterior',
    duration: 3,
    props: [
      {
        id: 'meal',
        type: 'plate',
        at: [14, 1, -8],
        place: { relation: 'on', target: 'desk', offset: [0.3, 0, 0] },
      },
      { id: 'desk', type: 'table', yaw: 1.2, scale: 1.2 },
    ],
  });
  try {
    for (const t of [0, 2.8, 0.5]) {
      p.seek(t);
      const meal = p.items.get('meal'),
        desk = p.items.get('desk');
      const base = meal.root.localToWorld(meal.physical.base.clone());
      assert.ok(
        base.distanceTo(desk.asset.anchors.get('surface').localToWorld(new T.Vector3(0.3, 0, 0))) < 1e-5,
      );
      assert.equal(meal.root.scale.x, 1);
    }
  } finally {
    p.dispose();
  }
});

test('camera interpolation and physical motion agree on a first seek and after reverse seeking', () => {
  const doc = {
    world: 'lanternCourt',
    duration: 3,
    props: [{ id: 'apple', at: [-1, 2, 0], physical: { kind: 'dynamic', velocity: [1, 0, 0] } }],
    sequence: [{ time: 0, camera: 'wideStoryFollow', focus: 'apple' }],
  };
  const p = createProduction(doc),
    q = createProduction(doc);
  try {
    q.seek(2.8);
    assert.deepEqual(
      p.seek(0.45).camera.matrixWorld.toArray(),
      q.seek(0.45).camera.matrixWorld.toArray(),
    );
    assert.deepEqual(
      p.items.get('apple').root.matrixWorld.toArray(),
      q.items.get('apple').root.matrixWorld.toArray(),
    );
  } finally {
    p.dispose();
    q.dispose();
  }
});

test('the episode builder refuses a missing anchor without overwriting the last delivery', async () => {
  const { buildEpisode, renderEpisode } = await import('./build-episode.mjs');
  const { mkdtempSync, writeFileSync, readFileSync, unlinkSync, rmdirSync } = await import('node:fs');
  const { root } = await import('./build-imports.mjs');
  const { join, basename } = await import('node:path');
  const folder = mkdtempSync(join(root, 'Episode-PhysicsTest-'));
  const source = join(folder, 'main.mjs'),
    output = join(folder, 'index.html');
  try {
    writeFileSync(
      source,
      `export const episode={world:'lanternCourt',duration:.5,props:[{id:'crate',at:[0,0,0]}],
      sequence:[{time:0,camera:'wideStoryFollow',focus:'crate'}],
      blueprint:[{time:.173,needs:[{id:'crate',anchor:'absent'}]}]};
      export function direct(){}`,
    );
    writeFileSync(output, 'last delivery');
    await assert.rejects(buildEpisode(basename(folder)), /Physics Check.*[\s\S]*missing anchor absent/);
    assert.equal(readFileSync(output, 'utf8'), 'last delivery');
    assert.match(await renderEpisode(basename(folder), { diagnostic: true }), /DIAGNOSTIC PREVIEW/);
  } finally {
    unlinkSync(source);
    unlinkSync(output);
    rmdirSync(folder);
  }
});

test('an overlap exemption applies to only its pair and interval', () => {
  const doc = {
    world: 'lanternCourt',
    duration: 0.5,
    props: [
      { id: 'crate', at: [0, 0, 0] },
      { id: 'apple', at: [0, 0, 0] },
    ],
    exceptions: [
      {
        type: 'overlap',
        id: 'crate',
        other: 'apple',
        start: 0,
        end: 0.2,
        reason: 'Reveal the contents',
      },
    ],
  };
  const issues = inspectScene(doc).physics.issues;
  const hit = issues.find((i) => i.type === 'penetration' && i.id === 'crate' && i.other === 'apple');
  assert.equal(hit.firstFrame, 7);
  assert.ok(issues.filter((e) => e.other === 'scenery').every((e) => e.firstFrame === 0));
});

test('late changes to ownership, grip, scale and cloned identities block delivery', () => {
  for (const [type, edit] of [
    [
      'ownership',
      ({ items }) => {
        items.get('nico').held = null;
      },
    ],
    [
      'scale',
      ({ items }) => {
        items.get('bell').root.scale.multiplyScalar(2);
      },
    ],
    ['duplicate', ({ scene, items }) => scene.add(items.get('bell').root.clone())],
    [
      'transform',
      ({ items }) => {
        items.get('nico').actor.right.hand.position.x = NaN;
      },
    ],
  ]) {
    const doc = {
      world: 'lanternCourt',
      duration: 0.25,
      characters: [{ id: 'nico' }],
      props: [{ id: 'bell' }],
      sequence: [{ time: 0, action: 'holdOneHand', target: 'bell' }],
    };
    const result = inspectScene(doc, {
      direct(frame) {
        if (frame.time === 0.1) edit(frame);
      },
    });
    assert.ok(
      result.physics.issues.some((e) => e.type === type),
      type,
    );
  }
});

test('thrown props keep their identity and land past the launch point on reverse playback', () => {
  const p = createProduction({
    duration: 3,
    world: 'lanternCourt',
    characters: [{ id: 'nico' }],
    props: [{ id: 'apple', physical: { velocity: [1, 2, 2], restitution: 0.1 } }],
    sequence: [
      { time: 0, action: 'holdOneHand', target: 'apple' },
      { time: 0.5, action: 'throw', target: 'apple', duration: 1 },
      { time: 1.5, action: 'idle' },
    ],
  });
  try {
    const apple = p.items.get('apple');
    p.seek(2.8);
    const end = apple.root.position.clone();
    assert.ok(end.z > 1 && end.y < 0.1);
    p.seek(0.75);
    assert.equal(apple.owner, 'nico');
    p.seek(2.8);
    assert.deepEqual(apple.root.position, end);
  } finally {
    p.dispose();
  }
});

test('market serving stack uses a compatible alternative without resizing', () => {
  const p = createProduction({
    duration: 0.5,
    world: 'palengke',
    props: [
      { id: 'desk', type: 'table', at: [0, 0, 0] },
      { id: 'small', type: 'plate', scale: 0.15, at: [3, 0, 0] },
      { id: 'plate', place: { relation: 'on', target: 'small', alternatives: ['desk'] } },
      { id: 'fruit', type: 'mango', scale: 0.65, place: { relation: 'on', target: 'plate' } },
    ],
  });
  try {
    p.seek(0.2);
    assert.equal(p.items.get('plate').support.target.desc.id, 'desk');
    assert.equal(p.items.get('plate').root.scale.x, 1);
    assert.ok(p.items.get('fruit').physical.world.min.y > 1);
  } finally {
    p.dispose();
  }
});

test('two handed grips detect a split even if the midpoint stays correct', () => {
  const doc = {
    duration: 0.5,
    world: 'lanternCourt',
    characters: [{ id: 'nico' }],
    props: [{ id: 'crate' }],
    sequence: [{ time: 0, action: 'carry', target: 'crate' }],
  };
  const { physics } = inspectScene(doc, {
    direct({ items }) {
      const actor = items.get('nico').actor;
      actor.left.hand.position.x -= 0.35;
      actor.right.hand.position.x += 0.35;
    },
  });
  assert.ok(physics.issues.some((i) => i.type === 'contact'));
});

test('seated alignment follows scaled chairs, then a moving vehicle', () => {
  for (const [type, scale, action] of [
    ['chair', 0.83, 'sitOnChair'],
    ['officeChair', 1.23, 'sitOnChair'],
    ['sedan', 1, 'drive'],
  ]) {
    const p = createProduction({
      duration: 2,
      world: 'lanternCourt',
      characters: [{ id: 'nico' }],
      props: [{ id: 'ride', type, scale, at: [-1, 0, 0] }],
      sequence: [
        { time: 0, actor: 'ride', move: [1, 0, 0], duration: 2 },
        { time: 0, action, target: 'ride', duration: 0.5 },
      ],
    });
    try {
      for (const t of [1.7, 0.6, 1.7]) {
        p.seek(t);
        const seat = p.items.get('ride').asset.anchors.get('seat').getWorldPosition(new T.Vector3());
        assert.ok(Math.abs(p.items.get('nico').root.position.x - seat.x) < 0.001);
      }
    } finally {
      p.dispose();
    }
  }
});

test('loose cargo slides down a listing deck and a breakable can rewind past impact', () => {
  const p = createProduction({
    duration: 3,
    world: 'sinkingShipInterior',
    props: [
      { id: 'crate', at: [0, 0, 0], physical: { kind: 'dynamic', friction: 0.005 } },
      { id: 'cup', at: [1, 1, 1], physical: { kind: 'breakable', breakSpeed: 1 } },
    ],
  });
  try {
    const crate = p.items.get('crate'),
      cup = p.items.get('cup');
    p.seek(2.8);
    const at = crate.root.position.clone();
    assert.ok(at.x < -0.1 && at.x > -4);
    assert.equal(cup.contact, 'broken');
    p.seek(0.02);
    assert.ok(cup.root.visible);
    p.seek(2.8);
    assert.deepEqual(crate.root.position, at);
  } finally {
    p.dispose();
  }
});

test('a moving door and a carried blade each collide with a nearby solid', () => {
  const door = {
    duration: 1,
    world: 'lanternCourt',
    characters: [{ id: 'nico', at: [0.9, 0, 0.87] }],
    props: [{ id: 'door', at: [0, 0, 0] }],
    sequence: [{ time: 0, actor: 'door', value: 1, duration: 1 }],
  };
  const collision = inspectScene(door).physics.issues.find(
    (i) => i.type === 'penetration' && i.other === 'door',
  );
  assert.ok(collision && collision.firstFrame > 0);
  const blade = {
    duration: 0.5,
    world: 'lanternCourt',
    characters: [{ id: 'nico' }],
    props: [
      { id: 'tool', type: 'katana' },
      { id: 'crate', at: [0.33, 2, 0.55] },
    ],
    sequence: [{ time: 0, action: 'holdOneHand', target: 'tool' }],
  };
  assert.ok(inspectScene(blade).physics.issues.some((i) => i.id === 'tool' && i.other === 'crate'));
});

test('a carried box cannot pass a doorway narrower than its physical width', () => {
  const doc = {
    duration: 2,
    world: 'lanternCourt',
    characters: [{ id: 'nico', at: [0, 0, -2] }],
    props: [
      { id: 'crate', scale: 2.1 },
      ...[-1, 1].map((sign, i) => ({
        id: 'wall' + i,
        type: 'crate',
        at: [sign * 8.55, 0, 0],
        physical: { size: [16, 4, 0.25] },
      })),
    ],
    sequence: [{ time: 0, action: 'carry', target: 'crate', navigate: true, move: [0, 0, 2] }],
  };
  assert.throws(() => createProduction(doc), /No clear navigation|Blocked navigation/);
});

test('a camera orbit crossing a narrow wall is rejected between frames', () => {
  const wall = new T.Mesh(new T.BoxGeometry(0.02, 3, 1), new T.MeshBasicMaterial());
  wall.position.set(0, 1.5, 3);
  try {
    const result = inspectScene(
      { world: 'lanternCourt', duration: 0.5 },
      {
        direct({ scene, camera, time }) {
          if (!wall.parent) scene.add(wall);
          camera.position.set(time < 0.2 ? -0.3 : 0.3, 1, 3);
          camera.lookAt(0, 1, 0);
        },
      },
    );
    assert.ok(result.physics.issues.some((e) => e.id === 'camera' && e.type === 'swept collision'));
  } finally {
    wall.geometry.dispose();
    wall.material.dispose();
  }
});

test('bad metadata, cyclic support, invalid actions and unscoped exceptions fail closed', () => {
  for (const physical of [
    { mass: NaN },
    { mask: -1 },
    { shape: 'compound', parts: [] },
    { size: [1, 0, 1] },
  ])
    assert.throws(() => validateScene({ props: [{ id: 'crate', physical }] }));
  assert.throws(() =>
    validateScene({ exceptions: [{ type: 'overlap', id: '*', start: 0, end: 1, reason: 'all' }] }),
  );
  assert.throws(
    () =>
      createProduction({
        props: [
          { id: 'crate', place: { relation: 'on', target: 'plate' } },
          { id: 'plate', place: { relation: 'on', target: 'crate' } },
        ],
      }),
    /Cyclic/,
  );
  assert.throws(
    () =>
      createProduction({
        characters: [{ id: 'nico' }],
        props: [{ id: 'crate', physical: { interactions: ['push'] } }],
        sequence: [{ time: 0, action: 'pickUp', target: 'crate' }],
      }),
    /Unsupported interaction/,
  );
});

test('a camera cut never excuses a prop traversing a solid or floating', () => {
  const doc = {
    duration: 0.5,
    world: 'lanternCourt',
    props: [
      { id: 'crate', at: [0, 0, 0] },
      { id: 'apple', at: [-2, 0, 0] },
    ],
    sequence: [
      { time: 0, camera: 'wideStoryFollow', focus: 'crate' },
      { time: 0.2, camera: 'push', focus: 'crate', cut: true },
    ],
  };
  const { physics } = inspectScene(doc, {
    direct({ time, items }) {
      const fruit = items.get('apple').root;
      if (time >= 0.2) fruit.position.x = 2;
      if (time >= 0.3) fruit.position.y += 1;
    },
  });
  for (const type of ['swept collision', 'teleport', 'support'])
    assert.ok(
      physics.issues.some((e) => e.type === type && e.severity === 'CRITICAL'),
      type,
    );
});

test('the live catalog exposes finite measured space in every world', () => {
  const failures = [];
  for (const world of registry.worlds) {
    const p = createProduction({ world, duration: 0.25 }, { shadows: false });
    try {
      const f = p.frame(0);
      p.environment.refresh();
      const box = new T.Box3().setFromCenterAndSize(new T.Vector3(), new T.Vector3(12, 12, 12));
      const surfaces = p.environment.surfaces(box);
      assert.ok(Number.isFinite(p.environment.ground(0, 0)));
      assert.ok(f.camera.matrixWorld.elements.every(Number.isFinite));
      assert.ok(surfaces.every((s) => s.dimensions.toArray().every(Number.isFinite)));
    } catch (error) {
      failures.push([world, error.message]);
    } finally {
      p.dispose();
    }
  }
  assert.deepEqual(failures, []);
});

test('every registered actor, vehicle, prop and animal has finite local metadata', () => {
  for (const [list, human] of [
    [registry.characters, true],
    [[...registry.vehicles, ...registry.props, ...registry.animals], false],
  ]) {
    for (let start = 0; start < list.length; start += 24) {
      const group = list
        .slice(start, start + 24)
        .map((name, i) => (human ? { id: name } : { id: 'asset' + i, type: name }));
      const p = createProduction({ duration: 0.25, [human ? 'characters' : 'props']: group });
      try {
        for (const row of p.items.values()) {
          assert.ok(!row.physical.local.isEmpty(), row.desc.id);
          assert.ok(row.physical.size.toArray().every(Number.isFinite));
        }
      } finally {
        p.dispose();
      }
    }
  }
});

test('a dynamic cup lands on a table, slides off and settles identically on reverse seek', () => {
  const p = createProduction({
    world: 'lanternCourt',
    duration: 3,
    props: [
      { id: 'desk', type: 'table', at: [0, 0, 0] },
      {
        id: 'cup',
        at: [-0.7, 2, 0],
        physical: { kind: 'dynamic', friction: 0.12, restitution: 0, velocity: [2.2, 0, 0] },
      },
    ],
  });
  try {
    const cup = p.items.get('cup');
    const base = (t) => {
      p.seek(t);
      return cup.root.localToWorld(cup.physical.base.clone());
    };
    assert.ok(Math.abs(base(0.55).y - 1) < 0.02);
    const end = base(2.7);
    assert.ok(Math.abs(end.y) < 0.02);
    base(0.27);
    assert.deepEqual(base(2.7), end);
  } finally {
    p.dispose();
  }
});

test('semantic loads follow a custom platform after direct and fail if support disappears', () => {
  const doc = {
    duration: 0.5,
    world: 'lanternCourt',
    props: [
      { id: 'table', at: [0, 0, 0] },
      { id: 'apple', place: { target: 'table', relation: 'on' } },
    ],
  };
  const p = createProduction(doc, {
    direct({ items, time }) {
      items.get('table').root.position.x = time * 2;
    },
  });
  try {
    p.seek(0.4);
    assert.ok(Math.abs(p.items.get('apple').root.position.x - 0.8) < 0.001);
  } finally {
    p.dispose();
  }
  const { physics } = inspectScene(doc, {
    direct({ items }) {
      items.get('table').root.visible = false;
    },
  });
  assert.ok(physics.issues.some((e) => e.type === 'attachment'));
});

test('a handoff preserves both grips through the transfer and release falls from the current hand', () => {
  const doc = {
    world: 'lanternCourt',
    duration: 2,
    characters: [
      { id: 'nico', at: [-0.45, 0, 0] },
      { id: 'vera', at: [0.45, 0, 0] },
    ],
    props: [{ id: 'apple', at: [0, 1, 0.4] }],
    sequence: [{ time: 0, action: 'give', target: 'apple', handoff: 'vera', duration: 2 }],
  };
  assert.deepEqual(inspectScene(doc).physics.issues, []);
  const release = {
    world: 'lanternCourt',
    duration: 2,
    characters: [{ id: 'nico' }],
    props: [{ id: 'bell' }],
    sequence: [
      { time: 0, action: 'holdOneHand', target: 'bell' },
      { time: 0.5, action: 'release', target: 'bell' },
    ],
  };
  const p = createProduction(release);
  try {
    const bell = p.items.get('bell');
    p.seek(0.49999);
    const grip = bell.root.position.clone();
    p.seek(0.5);
    assert.ok(grip.distanceTo(bell.root.position) < 0.001);
    p.seek(1.8);
    assert.equal(bell.contact, 'resting');
    p.seek(0.25);
    assert.equal(bell.owner, 'nico');
  } finally {
    p.dispose();
  }
  assert.deepEqual(inspectScene(release).physics.issues, []);
});

test('small errors are repaired once and larger ones remain blocking', () => {
  const doc = {
    world: 'lanternCourt',
    duration: 0.25,
    props: [
      { id: 'table', at: [0, 0, 0] },
      { id: 'apple', at: [0, 0.99, 0] },
    ],
  };
  const result = inspectScene(doc);
  assert.ok(result.physics.repairs.some((e) => e.type === 'surface alignment'));
  assert.equal(result.physics.status, 'PASS');
  doc.props[1].at[1] = 0.6;
  assert.ok(inspectScene(doc).physics.issues.some((e) => e.type === 'penetration'));
});

test('scenery provides usable deck surfaces, clearance and local marks without copying the source position', () => {
  const p = createProduction({
    duration: 3,
    world: 'sinkingShipInterior',
    props: [{ id: 'chair', at: [77, 2, 74], place: { relation: 'on', surface: 'floor' } }],
  });
  try {
    for (const t of [0, 2.7, 1]) {
      p.seek(t);
      const chair = p.items.get('chair');
      assert.ok(Math.abs(chair.root.position.x) < 4 && Math.abs(chair.root.position.z) < 8);
      assert.ok(Math.abs(chair.root.position.y + chair.physical.base.y) < 0.05);
    }
  } finally {
    p.dispose();
  }
});
