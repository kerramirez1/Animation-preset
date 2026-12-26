import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Vector3 } from 'three';
import { createProduction, validateScene, registry } from './production/runtime.mjs';
import { inspectScene, requireDelivery } from './production/inspect.mjs';
const probe = (width = 0.24) => ({
  id: 'labProbe',
  placement: 'hand',
  anchors: ['tip', 'grip'],
  draw({ box, anchor }) {
    box(0xdfaf52, 0, 0.1, 0, width, 0.2, 0.12);
    anchor('tip', width / 2, 0.1, 0);
    anchor('grip', 0, 0.08, 0);
  },
});
const propDoc = {
  world: 'farmland',
  duration: 1,
  props: [{ id: 'reader', type: 'labProbe', at: [0, 0, 0] }],
  sequence: [{ time: 0, camera: 'stableHold', focus: 'reader' }],
  stability: { version: 1 },
};
test('session-local definitions resolve before validation and do not cross sessions or serialize code', () => {
  const options = (w) => ({ assets: { props: [probe(w)] } });
  assert.throws(() => validateScene(propDoc), /type/);
  const doc = validateScene(propDoc, options(0.25));
  const a = createProduction(JSON.parse(JSON.stringify(doc)), options(0.25)),
    b = createProduction(doc, options(0.8));
  try {
    const read = (p) => {
      p.seek(0.45);
      return p.items.get('reader');
    };
    assert.ok(Math.abs(read(a).physical.size.x - 0.25) < 1e-5);
    assert.ok(Math.abs(read(b).physical.size.x - 0.8) < 1e-5);
    const item = read(b);
    a.dispose();
    assert.equal(read(b), item);
    assert.ok(item.asset.anchors.get('tip').parent);
    assert.ok(!registry.props.includes('labProbe'));
    assert.throws(() => createProduction(doc), /type/);
  } finally {
    a.dispose();
    b.dispose();
  }
});

test('malformed or conflicting recipes and invalid geometry fail before playback', () => {
  for (const props of [
    [probe(), probe()],
    [{ ...probe(), id: 'apple' }],
    [{ ...probe(), id: '../script' }],
    [{ ...probe(), draw: 'run()' }],
    [{ ...probe(), unexpected: 7 }],
    [{ ...probe(), anchors: ['tip', 'tip'] }],
  ])
    assert.throws(() => validateScene(propDoc, { assets: { props } }), /assets/);
  for (const bad of [
    probe(0),
    probe(-1),
    probe(NaN),
    { ...probe(), anchors: ['missing'] },
    { ...probe(), draw: () => {} },
  ]) {
    assert.throws(
      () => createProduction(propDoc, { assets: { props: [bad] } }),
      /geometry|dimension|anchor|scale|position/i,
    );
  }
  assert.throws(() => validateScene({ ...propDoc, assets: {} }), /scene/);
  assert.throws(
    () =>
      validateScene(
        { ...propDoc, props: [{ type: 'labProbe', scale: -1 }] },
        { assets: { props: [probe()] } },
      ),
    /scale/,
  );
});

const room = {
  id: 'tidalLab',
  size: [14, 6, 26],
  entry: [0, 0, 10],
  draw({ box }) {
    box(0x39707a, 0, 2, -4, 3, 4, 0.22);
  },
};
const roomDoc = {
  ...propDoc,
  world: 'tidalLab',
  characters: [{ id: 'nico' }],
  props: [],
  sequence: [{ time: 0, camera: 'droneEstablishing', focus: 'nico', motion: { elevation: 16, distance: 9 } }],
};
test('sealed lab uses independent measured walls, entry, floor and ceiling, without stock tiles', () => {
  const assets = { worlds: [room] };
  const p = createProduction(
    { ...roomDoc, sequence: [{ time: 0, camera: 'stableHold', focus: 'nico' }] },
    { assets },
  );
  try {
    p.seek(0.2);
    const w = p.world;
    assert.equal(w.tiles.size, 0);
    assert.equal(w.ground(1, 2), 0);
    assert.equal(w.blocked(7, 1, 0), true);
    assert.equal(w.blocked(0, 5.95, 1), true);
    assert.equal(w.blocked(0, 1, 0), false);
    assert.deepEqual(w.set.anchors.get('entry').position.toArray(), [0, 0, 10]);
    p.environment.refresh();
    assert.ok(p.environment.query(new Box3(new Vector3(-1, 1, -4.1), new Vector3(1, 2, -3.9))).length);
  } finally {
    p.dispose();
  }
  assert.throws(
    () => createProduction(roomDoc, { assets: { worlds: [{ ...room, size: [-2, 0, 3] }] } }),
    /size/,
  );
});

const smallDoc = {
  ...roomDoc,
  props: [{ id: 'reader', type: 'labProbe', at: [2, 0, 0] }],
  sequence: [{ time: 0, camera: 'stableHold', focus: 'nico' }],
};
const smallAssets = { worlds: [room], props: [probe()] };
test('delivery checks resolve trusted local assets and reject a hidden roof, floating support and invalid ownership graph', () => {
  const review = inspectScene(smallDoc, { assets: smallAssets });
  requireDelivery(review);
  const roof = inspectScene(smallDoc, {
    assets: smallAssets,
    direct({ world }) {
      world.set.root.getObjectByName('ceiling').visible = false;
    },
  });
  assert.throws(() => requireDelivery(roof), /ceiling|shell/i);
  const bad = { ...smallDoc, props: [{ ...smallDoc.props[0], at: [2, 1, 0] }] };
  assert.throws(() => requireDelivery(inspectScene(bad, { assets: smallAssets })), /support/);
  const loop = {
    ...smallDoc,
    props: ['a', 'b'].map((id, i) => ({
      id,
      type: 'labProbe',
      place: { relation: 'on', target: i ? 'a' : 'b' },
    })),
  };
  assert.throws(() => createProduction(loop, { assets: smallAssets }), /cycl|circular/i);
});

const door = {
  id: 'pressureGate',
  placement: 'floor',
  draw({ joint, anchor }) {
    const panel = joint(
      'gate',
      0,
      0,
      0,
      ({ box }) => box(0x688e96, 0.9, 1.5, 0, 1.8, 3, 0.12),
      (g, t, u) => (g.rotation.y = (-u * Math.PI) / 2),
    );
    anchor('door', 1.55, 1.3, 0.12, panel);
  },
};
const gateDoc = {
  ...smallDoc,
  characters: [],
  props: [{ type: 'pressureGate', id: 'gate', at: [-1, 0, 0] }],
  sequence: [
    { time: 0, camera: 'stableHold', focus: 'gate' },
    { time: 0, actor: 'gate', value: 1, duration: 0.9 },
  ],
};
test('door sweep uses the actual animated collider, detects stale proxy and catches a mid-swing obstruction', () => {
  const assets = { props: [door, probe()], worlds: [room] };
  requireDelivery(inspectScene(gateDoc, { assets }));
  const bad = { ...gateDoc, props: [...gateDoc.props, { type: 'labProbe', id: 'block', at: [0, 0, 1] }] };
  const report = inspectScene(bad, { assets });
  const hit = report.physics.issues.find((f) => f.id === 'gate' && f.other === 'block');
  assert.ok(hit && hit.firstFrame > 0 && hit.lastFrame < 28);
  const stale = inspectScene(gateDoc, {
    assets,
    direct({ items }) {
      items.get('gate').physical.panels.length = 0;
    },
  });
  assert.throws(() => requireDelivery(stale), /collider/);
});

test('offline imports reject a missing or nested module before writing any HTML', async () => {
  const { episodeModule } = await import('./build-episode.mjs');
  const known = new Set(['episode/custom-assets.mjs', 'production/runtime.mjs', 'camera-kit']);
  assert.match(
    episodeModule('import { assets } from "./custom-assets.mjs";', known),
    /episode\/custom-assets/,
  );
  for (const ref of [
    './missing.mjs',
    './nested/local.mjs',
    '../private.mjs',
    'https://invalid.invalid/test.mjs',
  ])
    assert.throws(() => episodeModule("import { assets } from '" + ref + "';", known), /offline module/);
});

test('lab and deck use local recipes in the real standalone export and delivery path', async () => {
  const { renderEpisode } = await import('./build-episode.mjs');
  for (const name of ['Episode-SoundingsLab', 'Episode-SoundingsDeck']) {
    const { episode, direct, assets } = await import('./' + name + '/main.mjs');
    assert.throws(() => validateScene(episode));
    requireDelivery(inspectScene(episode, { direct, assets }));
    const html = await renderEpisode(name);
    const { imports } = JSON.parse(html.match(/<script type="importmap">(.+?)<\/script>/s)[1]);
    for (const key of ['episode/custom-assets.mjs', 'world/room-kit.mjs', 'production/local-assets.mjs'])
      assert.match(imports[key], /^data:text\/javascript/);
    assert.ok(!html.includes('id="diagnostic"'));
  }
});

test('probe stays above the support, follows the grip through a cut and lowers without a snap', async () => {
  const { episode, assets, direct } = await import('./Episode-SoundingsLab/main.mjs');
  const p = createProduction(episode, { assets, direct });
  try {
    const r = p.items.get('meter'),
      grip = r.asset.anchors.get('grip'),
      get = (t) => {
        p.seek(t);
        return grip.getWorldPosition(new Vector3());
      };
    const resting = get(0);
    assert.equal(r.support.target, p.items.get('bench'));
    const peak = get(5.62);
    assert.equal(p.items.get('vera').held.object, r);
    assert.ok(peak.distanceTo(p.items.get('vera').actor.left.hand.getWorldPosition(new Vector3())) < 0.001);
    let prev = get(3.45);
    for (let i = 83; i < 180; i++) {
      const point = get(i / 24);
      assert.ok(point.y >= resting.y - 0.001, 'below support at ' + i);
      assert.ok(point.distanceTo(prev) < 0.082, 'snap at ' + i);
      prev = point;
    }
    assert.equal(r.support.target, p.items.get('bench'));
    assert.ok(prev.distanceTo(resting) < 1e-6);
    assert.ok(get(5.62).distanceTo(peak) < 1e-6);
  } finally {
    p.dispose();
  }
});

test('invalid room geometry, double-negative scales and leaving the closed camera volume are rejected', () => {
  const broken = {
    ...room,
    draw({ box }) {
      box(0x123456, 0, 2, 0, -1, -2, 1);
    },
  };
  assert.throws(
    () => createProduction(smallDoc, { assets: { ...smallAssets, worlds: [broken] } }),
    /dimension/,
  );
  const badProp = {
    ...probe(),
    draw({ box, anchor }) {
      box(0x123456, 0, 1, 0, -1, -2, 1);
      anchor('tip', 0, 0, 0);
    },
  };
  assert.throws(
    () => createProduction(smallDoc, { assets: { ...smallAssets, props: [badProp] } }),
    /dimension/,
  );
  const s = createProduction(smallDoc, { assets: smallAssets });
  try {
    assert.equal(s.world.blocked(0, 7, 2), true);
    assert.equal(s.world.blocked(8, 2, 2), true);
  } finally {
    s.dispose();
  }
});

test('wrong owner and a hidden required subject each block delivery', async () => {
  const { episode, assets, direct: film } = await import('./Episode-SoundingsLab/main.mjs');
  for (const fault of ['owner', 'hidden']) {
    const report = inspectScene(episode, {
      assets,
      direct(frame) {
        film(frame);
        if (frame.time >= 5.8 && frame.time < 6.1) {
          if (fault === 'owner') frame.items.get('vera').held = null;
          else frame.items.get('meter').root.visible = false;
        }
      },
    });
    assert.throws(() => requireDelivery(report), /contact|visibility|environment|ownership|blueprint/i);
    assert.ok(report.physics.issues.some((f) => f.type === (fault === 'owner' ? 'ownership' : 'blueprint')));
  }
});

test('hull-local attachment follows pitch, heave, scale and yaw without banking into the water', async () => {
  const { episode, assets, direct } = await import('./Episode-SoundingsDeck/main.mjs');
  const doc = structuredClone(episode);
  doc.props[0].yaw = 0.36;
  const p = createProduction(doc, { assets, direct });
  try {
    const boat = p.items.get('boat'),
      station = p.items.get('buoy'),
      deck = boat.asset.anchors.get('deckCenter');
    const at = (t) => {
      p.seek(t);
      const base = station.asset.anchors.get('attachment').getWorldPosition(new Vector3());
      const offset = deck.worldToLocal(base.clone());
      assert.ok(offset.distanceTo(new Vector3(...station.desc.place.offset)) < 1e-5);
      assert.ok(
        new Vector3(0, 1, 0)
          .transformDirection(deck.matrixWorld)
          .distanceTo(new Vector3(0, 1, 0).transformDirection(station.root.matrixWorld)) < 1e-6,
      );
      assert.ok(base.y > 0);
      return base;
    };
    const start = at(0);
    assert.ok(start.distanceTo(at(3)) > 1);
    at(6.3);
    assert.ok(start.distanceTo(at(0)) < 1e-7);
  } finally {
    p.dispose();
  }
});

test('absolute seeks reproduce camera, rig, anchor, joint and material state on the same objects', async () => {
  const { episode, assets, direct } = await import('./Episode-SoundingsLab/main.mjs');
  const p = createProduction(episode, { assets, direct });
  try {
    const root = p.items.get('kit').root,
      first = root.getObjectByName('lid').children[0];
    const sample = (t) => {
      const f = p.seek(t),
        snapshot = [];
      for (const row of p.items.values())
        row.root.traverse((n) =>
          snapshot.push([
            n.name,
            n.visible,
            n.matrixWorld.toArray().map((v) => +v.toFixed(7)),
            n.material?.opacity,
            n.material?.color?.getHex(),
          ]),
        );
      assert.equal(root.getObjectByName('lid').children[0], first);
      return [
        f.camera.matrixWorld.toArray(),
        snapshot,
        p.items.get('meter').owner,
        f.caption?.text,
        p.world.set.shell.map((n) => n.visible),
      ];
    };
    const times = [0, 1.4, 2.63, 4.68, 4.7, 5.6, 6.35, 7.25],
      frames = times.map(sample);
    for (const i of [6, 1, 1, 4, 0, 7, 3, 5, 2]) assert.deepEqual(sample(times[i]), frames[i]);
  } finally {
    p.dispose();
  }
});
test('local phases resolve on a seek and refuse undeclared or duplicate variants and pivots', () => {
  const variants = ({ variant }) => {
    variant('dry', ({ box }) => box(0x168984, 0, 0.1, 0, 0.38, 0.2, 0.3));
    variant('full', ({ box }) => box(0xc16939, 0, 0.15, 0, 0.38, 0.3, 0.3));
  };
  const recipe = { id: 'labProbe', placement: 'surface', phases: ['dry', 'full'], draw: variants };
  const assets = { props: [recipe] };
  const doc = { ...propDoc, sequence: [...propDoc.sequence, { time: 0.3, actor: 'reader', phase: 'full' }] };
  const p = createProduction(doc, { assets });
  try {
    const full = p.items.get('reader').root.getObjectByName('full');
    for (const t of [0.75, 0, 0.8]) {
      p.seek(t);
      assert.equal(full.visible, t >= 0.3);
    }
  } finally {
    p.dispose();
  }
  assert.throws(
    () =>
      validateScene(
        { ...doc, sequence: [...doc.sequence, { time: 0.4, actor: 'reader', phase: 'leak' }] },
        { assets },
      ),
    /phase/,
  );
  for (const draw of [
    (kit) => {
      variants(kit);
      variants(kit);
    },
    (kit) => {
      variants(kit);
      for (let i = 0; i < 2; i++)
        kit.joint(
          'x',
          0,
          0,
          0,
          () => {},
          () => {},
        );
    },
  ])
    assert.throws(() => createProduction(doc, { assets: { props: [{ ...recipe, draw }] } }), /Duplicate/);
});

test('offline module checks preserve dialogue and reject dynamic imports', async () => {
  const { episodeModule } = await import('./build-episode.mjs');
  const text = 'const note = "Return from \'the deck\'";';
  assert.equal(episodeModule(text, new Set()), text);
  assert.throws(() => episodeModule('const p = import("../outside.mjs");', new Set()), /offline module/);
});
