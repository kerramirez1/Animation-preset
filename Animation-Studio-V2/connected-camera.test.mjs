import test from 'node:test';
import assert from 'node:assert/strict';
import { createProduction, validateScene } from './production/runtime.mjs';
import { inspectScene, requireDelivery } from './production/inspect.mjs';
import { registry } from './production/registry.mjs';
import { shutterSamples } from './production/render.mjs';
import { directionFor } from './Camera-Presets/direction.mjs';
const shot = {
  time: 0,
  camera: 'deepParallaxTruck',
  focus: 'nico',
  motion: {
    eye: [
      [-1, 2.3, 10],
      [-0.94, 2.3, 10],
      [0.91, 2.3, 10],
      [1, 2.3, 10],
    ],
    aim: [
      [0, 2.3, 0],
      [0, 2.3, 0],
    ],
    lens: [44, 44],
    hold: 0.2,
    settle: 0.2,
  },
};
const scene = (key = shot) => ({
  world: 'farmland',
  duration: 2,
  fps: 30,
  seed: 42,
  characters: [{ id: 'nico' }],
  stability: { version: 1, strict: true },
  sequence: [key, { time: 1, actor: 'nico', action: 'wave' }],
});
const pose = (p, t, aspect = 9 / 16) => {
  const { camera: c } = p.seek(t, aspect);
  return [...c.position.toArray(), ...c.quaternion.toArray(), c.getEffectiveFOV()];
};
test('connected take holds, travels by distance through the gesture and reproduces subframes', () => {
  const p = createProduction(scene());
  try {
    assert.deepEqual(pose(p, 0), pose(p, 0.19));
    assert.deepEqual(pose(p, 1.81), pose(p, 1.98));
    const a = pose(p, 0.6),
      b = pose(p, 1),
      c = pose(p, 1.4);
    assert.ok(Math.abs(b[0]) < 0.001 && Math.abs(a[0] + 0.79297) < 0.001 && Math.abs(c[0] - 0.79297) < 0.001);
    assert.ok(pose(p, 1.001)[0] - b[0] > 0.002);
    const q = pose(p, 1.2321);
    pose(p, 0.42, 1);
    assert.deepEqual(pose(p, 1.2321), q);
  } finally {
    p.dispose();
  }
});
test('reject unsafe connected cues before planning', () => {
  for (const m of [
    { hold: 1.9 },
    {
      eye: [
        [0, 1, 1],
        [0, 1, 1],
      ],
    },
    { lens: [NaN, 40] },
    { aim: [] },
    { wiggle: 1 },
  ])
    assert.throws(() => validateScene(scene({ ...shot, motion: { ...shot.motion, ...m } })));
  assert.throws(() => validateScene(scene({ ...shot, camera: 'fakeCamera' })));
});

test('all twelve camera studies expose a selectable movement and an authoring record', () => {
  for (const id of [
    'connectedCraneReveal',
    'deepParallaxTruck',
    'foregroundPass',
    'speedRampTravel',
    'lowAltitudeRush',
    'occlusionWipe',
    'timeShiftWipe',
    'objectRelativeTrack',
    'macroClueReveal',
    'explodedViewReveal',
    'verticalCutawayDive',
    'verticalCutawayRise',
  ]) {
    assert.ok(registry.cameras.includes(id), id);
    const { example, keywords } = directionFor(id);
    assert.equal(example.camera, id);
    assert.ok(keywords.length > 1);
  }
});
test('hidden cuts partition the shutter independently of camera cue changes', () => {
  const doc = { fps: 30, duration: 2, sequence: [{ time: 0, camera: 'timeShiftWipe', motion: { edit: 1 } }] };
  assert.ok(shutterSamples(doc, 30, 8).every((t) => t.time >= 1));
  doc.sequence[0].motion.edit = 1.001;
  assert.ok(shutterSamples(doc, 30, 8).every((t) => t.time < 1.001));
});

async function study(name) {
  return import('./Episode-Connected' + name + '/main.mjs');
}
async function fault(name, change, code) {
  const { episode, direct, assets } = await study(name),
    doc = structuredClone(episode);
  const patch = change(doc);
  const r = inspectScene(doc, {
    assets,
    direct(f) {
      direct(f);
      patch?.(f);
    },
  });
  assert.ok(
    r.stability.findings.some((f) => f.code === code && f.severity === 'CRITICAL'),
    code,
  );
  assert.throws(() => requireDelivery(r));
}
test('depth checks reject a narrow, translucent or reflective wipe', async () => {
  for (const mode of ['width', 'opacity', 'metalness'])
    await fault(
      'Post',
      () =>
        ({ world }) => {
          const panel = world.aerial.anchors.get('post');
          if (mode === 'width') panel.scale.x = 0.15;
          else
            panel.traverse((n) => {
              if (n.isMesh) n.material[mode] = mode === 'opacity' ? 0.45 : 1;
            });
        },
      'wipeCoverage',
    );
});
test('swept camera detects a blocked corridor', async () =>
  fault(
    'Post',
    () =>
      ({ world }) => {
        world.aerial.anchors.get('post').position.z = 5;
      },
    'travelClearance',
  ));
test('section requires a roof and a usable opening', async () => {
  await fault(
    'Section',
    () =>
      ({ world }) => {
        world.aerial.solids.find((x) => x.kind === 'roof').node.visible = false;
      },
    'sectionShell',
  );
  await fault(
    'Section',
    () =>
      ({ world }) => {
        world.aerial.openings.get('lowerDeck').sealed = true;
      },
    'opening',
  );
});
test('unsupported mechanisms and missing features fail before playback', async () => {
  const { episode, direct, assets } = await study('Instrument');
  for (const [index, key] of [
    [2, 'joint'],
    [0, 'anchor'],
  ]) {
    const doc = structuredClone(episode);
    doc.sequence.filter((s) => s.camera)[index].motion[key] = 'absent';
    assert.throws(() => {
      const p = createProduction(doc, { direct, assets });
      try {
        p.seek(3.3);
      } finally {
        p.dispose();
      }
    }, /joint|anchor/i);
  }
});

test('a single connected search returns every camera study with its editable module', async () => {
  const { catalog } = await import('./AI/catalog.mjs');
  const { search } = await import('./AI/search.mjs');
  const matches = search(catalog(), 'connected', 'cameras');
  for (const name of ['Post', 'Harbor', 'Section', 'Instrument']) {
    const { episode } = await study(name);
    for (const { camera } of episode.sequence) {
      if (!camera || ['stableHold', 'reactionPunch'].includes(camera)) continue;
      const row = matches.find((entry) => entry.id === camera);
      assert.equal(row?.direction.study, 'Episode-Connected' + name + '/camera.mjs', camera);
    }
  }
});

test('all technical studies pass full delivery with real direction and package their local modules', async () => {
  const { renderEpisode } = await import('./build-episode.mjs');
  const { catalog } = await import('./AI/catalog.mjs');
  const { search } = await import('./AI/search.mjs');
  const rows = catalog(),
    seen = new Set();
  for (const name of ['Post', 'Harbor', 'Section', 'Instrument']) {
    const { episode, direct, assets } = await study(name);
    const result = inspectScene(episode, { direct, assets });
    requireDelivery(result);
    assert.equal(result.physics.complete, true);
    assert.equal(result.stability.strict, true);
    const page = await renderEpisode('Episode-Connected' + name);
    assert.match(page, /production\/connected-camera\.mjs/);
    assert.match(page, /episode\/camera\.mjs/);
    assert.match(page, /id="sampling"/);
    for (const [j, key] of episode.sequence.filter((e) => e.camera).entries()) {
      const id = key.camera;
      if (['stableHold', 'reactionPunch'].includes(id)) continue;
      seen.add(id);
      assert.ok(search(rows, id, 'cameras').some((row) => row.id === id));
      const row = rows.find((e) => e.category === 'cameras' && e.id === id);
      assert.ok(row.direction.example.motion && row.cue);
      if (key.motion?.panel) assert.equal(result.stability.connected[j + 1].minCoverage, 1);
    }
  }
  assert.equal(seen.size, 12);
});
test('seeking restores hidden time changes, shell and mechanical reassembly', async () => {
  for (const name of ['Post', 'Section', 'Instrument']) {
    const { episode, direct, assets } = await study(name),
      p = createProduction(episode, { direct, assets });
    try {
      if (name === 'Post') {
        const visible = (t) => {
          p.seek(t);
          return p.world.aerial.anchors.get('sign').visible;
        };
        assert.deepEqual([visible(2), visible(0), visible(4), visible(0.1)], [true, false, true, false]);
      } else if (name === 'Section') {
        const visible = (t) => {
          p.seek(t);
          return p.world.aerial.openings.get('lowerDeck').panel.visible;
        };
        assert.deepEqual([visible(0.4), visible(0), visible(3.8), visible(0)], [false, true, false, true]);
      } else {
        const cap = (t) => {
          p.seek(t);
          return p.items.get('capsule').root.getObjectByName('cap').position.y;
        };
        const closed = cap(0);
        assert.ok(cap(4) > closed + 0.19);
        assert.equal(cap(5), closed);
        assert.equal(cap(0), closed);
      }
    } finally {
      p.dispose();
    }
  }
});
test('camera timings survive preview-rate changes, replanning and reverse seeks', async () => {
  const { episode, direct, assets } = await study('Harbor');
  const sessions = [24, 30].map((fps) => createProduction({ ...episode, fps }, { direct, assets }));
  try {
    for (const t of [6.51, 4.45, 0.125, 1.25, 2.675, 7.95]) {
      const [a, b] = sessions.map((p) => pose(p, t));
      assert.ok(
        a.every((x, i) => Math.abs(x - b[i]) < 0.001),
        t + ' s',
      );
    }
    const p = sessions[0],
      a = pose(p, 6.07);
    p.invalidateCameraPlan(1.15);
    assert.deepEqual(pose(p, 6.07), a);
  } finally {
    sessions.forEach((p) => p.dispose());
  }
});
test('motion shutter is sharp on holds and bounded on travel', async () => {
  const { motionShutter } = await import('./production/render.mjs');
  const p = createProduction(scene());
  try {
    assert.equal(motionShutter(p, 2, 9 / 16), 0);
    const moving = motionShutter(p, 30, 9 / 16);
    assert.ok(moving > 0 && moving <= 0.42);
  } finally {
    p.dispose();
  }
});

test('a legacy lab sample cannot become a connected delivery without planning', () => {
  const doc = scene({ time: 0, camera: 'deepParallaxTruck' });
  delete doc.stability;
  const result = inspectScene(doc);
  assert.throws(() => requireDelivery(result), /connected camera/i);
});
test('named panel must release the landing subject', async () => {
  await fault(
    'Post',
    () =>
      ({ world, time }) => {
        if (time > 1.8 && time < 2.25) world.aerial.anchors.get('post').scale.x = 6;
      },
    'hiddenLanding',
  );
});
test('cached handles have zero speed, rotation and lens velocity across uncut joins', async () => {
  for (const name of ['Post', 'Harbor', 'Instrument', 'Section']) {
    const { episode, direct, assets } = await study(name),
      p = createProduction(episode, { direct, assets });
    try {
      for (const k of episode.sequence.filter((e) => e.camera && e.time > 0 && !e.cut)) {
        const left = pose(p, k.time - 1e-5),
          center = pose(p, k.time),
          right = pose(p, k.time + 1e-5);
        for (const other of [left, right]) {
          assert.ok(
            Math.hypot(...center.slice(0, 3).map((v, i) => v - other[i])) < 1e-5,
            k.camera + ' position',
          );
          assert.ok(
            Math.abs(1 - Math.abs(center.slice(3, 7).reduce((sum, v, i) => sum + v * other[i + 3], 0))) <
              1e-7,
            k.camera + ' angle',
          );
          assert.ok(Math.abs(center[7] - other[7]) < 1e-5, k.camera + ' lens');
        }
      }
    } finally {
      p.dispose();
    }
  }
});

test('a path below the measured terrain cannot pass travel clearance', async () => {
  await fault(
    'Post',
    (doc) => {
      for (const shot of doc.sequence.filter((k) => k.camera)) {
        for (const point of shot.motion.eye) point[1] = 0.86;
        for (const point of shot.motion.aim) point[1] = 0.55;
      }
    },
    'travelClearance',
  );
});

test('the actual shed and terrain leave the crate visible before and after each wipe', async () => {
  const { Raycaster, Vector3 } = await import('three');
  const { episode, direct } = await study('Post');
  const p = createProduction(episode, { direct });
  try {
    for (const t of [0, 0.4, 0.71, 1.65, 2.2, 2.8, 3.09, 4.02, 4.79]) {
      const { camera, scene } = p.seek(t),
        crate = p.items.get('crate');
      const meshes = [];
      scene.traverseVisible((m) => {
        if (m.isMesh && m.material.depthWrite) meshes.push(m);
      });
      const d = crate.root.localToWorld(crate.physical.center.clone()).sub(camera.position);
      const hit = new Raycaster(camera.position, d.normalize()).intersectObjects(meshes, false)[0];
      let node = hit?.object;
      while (node && node !== crate.root) node = node.parent;
      assert.ok(node, 'hidden at ' + t + ' s by ' + hit?.object.parent.name);
    }
  } finally {
    p.dispose();
  }
});
