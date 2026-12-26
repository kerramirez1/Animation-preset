import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Box3 } from 'three';
import { createWorld } from './world/engine.mjs';
import { createProduction, validateScene, registry } from './production/runtime.mjs';
import { inspectScene, requireDelivery } from './production/inspect.mjs';
import * as kit from './Camera-Presets/Camera-Kit.mjs';
const scene = (camera, extra = {}, cue = {}) => ({
  world: 'farmland',
  duration: 2,
  fps: 30,
  stability: { version: 1, strict: true },
  characters: [{ id: 'nico' }],
  sequence: [{ time: 0, camera, focus: 'nico', ...cue }],
  ...extra,
});
const pose = (c) => [...c.matrixWorld.elements, c.fov, c.zoom];

test('audit distinguishes a walled room, terrain and actual water coverage', async () => {
  const { auditWorld } = await import('./world/aerial.mjs');
  for (const preset of ['waitingRoom', 'farmland', 'openSea']) {
    const w = createWorld({ preset, radius: 1 });
    try {
      w.update(new Vector3(0, 6, 8), 0);
      const evidence = auditWorld(w);
      assert.ok(evidence.meshes > 0);
      assert.equal(evidence.status, preset === 'waitingRoom' ? 'INTERIOR_ONLY' : 'AERIAL_LIMITED');
      if (preset === 'openSea') assert.ok(evidence.water > 0);
    } finally {
      w.dispose();
    }
  }
});

const drones = [
  'droneEstablishing',
  'droneDive',
  'droneRise',
  'droneFollow',
  'droneOrbit',
  'droneFlyover',
  'dronePullAway',
  'birdEyeReveal',
  'droneDescentReveal',
  'verticalCrossSection',
  'droneThroughWindow',
  'droneLocationTransition',
];
test('twelve lab flights preserve a level horizon, fly in the named direction and replay', () => {
  for (const id of drones) {
    assert.ok(registry.cameras.includes(id), id);
    const rig = kit.movement(id),
      sample = (t) => rig.at(t, 9 / 16).clone();
    const a = sample(0),
      b = sample(rig.duration),
      mid = sample(0.5 * rig.duration);
    if (['droneRise', 'dronePullAway'].includes(id)) assert.ok(b.position.y > a.position.y);
    if (['droneDive', 'droneDescentReveal'].includes(id)) assert.ok(b.position.y < a.position.y);
    if (id === 'birdEyeReveal') assert.ok(b.getWorldDirection(new Vector3()).y < -0.98);
    if (id === 'droneOrbit') assert.ok(b.quaternion.angleTo(a.quaternion) > 0.2);
    assert.ok(Math.abs(new Vector3(1, 0, 0).applyQuaternion(mid.quaternion).y) < 1e-6);
    assert.deepEqual(pose(a), pose(sample(0)));
  }
});

test('production flights obey independent timing, altitude, orbit and continuous landings', () => {
  const p = createProduction(
    scene('droneDive', {
      duration: 4,
      sequence: [
        { time: 0, camera: 'droneDive', focus: 'nico', motion: { start: 0.15, duration: 1.4 } },
        { time: 2, camera: 'droneRise', focus: 'nico', motion: { elevation: 35, distance: 13 } },
      ],
    }),
    { shadows: false },
  );
  try {
    const camera = (t) => p.seek(t).camera.clone();
    const a = camera(0),
      b = camera(1.65);
    assert.deepEqual(pose(a), pose(camera(0.15)));
    assert.ok(a.position.y > b.position.y + 3);
    assert.deepEqual(pose(b), pose(camera(2)));
    assert.ok(camera(3.9).position.y > b.position.y + 3);
    assert.deepEqual(pose(a), pose(camera(0)));
  } finally {
    p.dispose();
  }
});

test('opening check blocks missing and glazed windows, verifies a built passage and restores a section', async () => {
  const doc = scene(
    'droneThroughWindow',
    { characters: [] },
    { focus: undefined, motion: { opening: 'windowOpening' } },
  );
  const missing = inspectScene(doc);
  assert.throws(() => requireDelivery(missing), /opening/i);
  const { installAerialSet } = await import('./world/aerial.mjs');
  function setup(kind, sealed = false) {
    return ({ world }) =>
      installAerialSet(world, 'test', {
        openings: [{ id: 'windowOpening', kind, at: [0, 3, 3], size: [2, 2], span: [6, 4], sealed }],
      });
  }
  const valid = inspectScene(doc, { direct: setup('window') });
  requireDelivery(valid);
  assert.throws(() => requireDelivery(inspectScene(doc, { direct: setup('window', true) })), /opening/i);
  const cut = scene(
    'verticalCrossSection',
    { characters: [] },
    { focus: undefined, motion: { opening: 'windowOpening' } },
  );
  const p = createProduction(cut, { direct: setup('section') });
  try {
    const open = (t) => {
      p.seek(t);
      return p.world.aerial.openings.get('windowOpening').panel.visible;
    };
    assert.equal(open(0.8), false);
    assert.equal(open(1.99), true);
    assert.equal(open(0.8), false);
  } finally {
    p.dispose();
  }
});

test('catalog exposes measured world scope, bilingual directions and usable flight examples', async () => {
  const { catalog } = await import('./AI/catalog.mjs');
  const { search } = await import('./AI/search.mjs');
  const list = catalog();
  for (const entry of list.filter((e) => e.category === 'worlds')) assert.ok(entry.aerial.status);
  for (const [i, id] of drones.entries()) {
    const d = list.find((e) => e.category === 'cameras' && e.id === id).direction;
    assert.ok(d.capability && d.anchors && d.fallback && d.mobile && d.clearance);
    assert.ok(
      registry.cameras.includes(d.fallback) || registry.travelPresets.includes(d.fallback),
      d.fallback,
    );
    const extra = i === 11 ? { locations: ['forest', 'farmland'] } : { world: 'farmland' };
    validateScene({
      ...extra,
      duration: 4,
      stability: { version: 1 },
      characters: i < 9 ? [{ id: 'nico' }] : [],
      sequence: [d.example],
    });
  }
  for (const [term, i] of Object.entries({
    'drone shot': 0,
    'overhead shot': 7,
    'mula sa itaas': 0,
    'pababang camera': 1,
    'paakyat na camera': 2,
    'drone na sumusunod': 3,
    'aerial view ng barko': 6,
    'kuha sa ibabaw ng lungsod': 0,
    'papasok sa bintana': 10,
    'mula sa ilalim ng lupa': 9,
    'papunta sa loob ng barko': 9,
  })) {
    assert.ok(
      search(list, term, 'cameras')
        .slice(0, 3)
        .some((e) => e.id === drones[i]),
      term,
    );
  }
});

test('safety detects thin structural intrusions, holes, absent roofs and unavailable ground or water', async () => {
  const { installAerialSet } = await import('./world/aerial.mjs');
  const cue = { focus: undefined, motion: { opening: 'entrance' } };
  const doc = scene('droneThroughWindow', { characters: [] }, cue);
  for (const kind of ['wall', 'ceiling', 'roof', 'building']) {
    const direct = ({ world }) =>
      installAerialSet(world, 'shell', {
        openings: [{ id: 'entrance', kind: 'door', at: [0, 3, 3], size: [2, 2], span: [5, 4] }],
        parts: [
          {
            kind,
            at: [0, kind === 'building' ? 2 : 3, 3.045],
            size: [3, kind === 'building' ? 1 : 3, 0.005],
          },
        ],
      });
    const report = inspectScene(doc, { direct });
    assert.ok(
      report.stability.findings.some(
        (f) => f.code === (kind === 'building' ? 'missingRoof' : 'camera_' + kind),
      ),
      kind,
    );
    assert.throws(() => requireDelivery(report));
  }
  for (const [name, world] of [
    ['Ground', 'farmland'],
    ['Water', 'openSea'],
  ]) {
    const direct = ({ world }) => {
      for (const tile of world.tiles.values())
        tile.getObjectByName(name)?.traverse((n) => (n.visible = false));
    };
    const r = inspectScene(scene('droneEstablishing', { world, characters: [] }, { focus: undefined }), {
      direct,
    });
    assert.ok(
      r.stability.findings.some((f) => f.code === 'missing' + name),
      name,
    );
  }
});

test('connected geography uses the shared route, stable endpoints and a bounded climb', () => {
  const doc = {
    duration: 2.5,
    world: 'forest',
    locations: ['forest', 'farmland'],
    connections: [{ length: 8 }],
    fps: 30,
    stability: { version: 1 },
    sequence: [{ time: 0, camera: 'droneLocationTransition', motion: { duration: 2.5 } }],
  };
  const p = createProduction(doc);
  try {
    const start = p.seek(0).camera.position.clone();
    assert.ok(p.seek(1.25).camera.position.y > start.y + 2);
    assert.ok(Math.abs(p.seek(2.5).camera.position.z + p.world.plan.length) < 0.001);
    assert.deepEqual(p.seek(0).camera.position, start);
  } finally {
    p.dispose();
  }
  requireDelivery(inspectScene(doc));
});

test('reroute an obstructed approach as a whole and reject flights without the stability gate', async () => {
  const { installAerialSet } = await import('./world/aerial.mjs');
  const doc = scene('droneEstablishing');
  const p = createProduction(doc);
  const at = p.seek(0.8).camera.position.toArray();
  p.dispose();
  const direct = ({ world }) =>
    installAerialSet(world, 'obstacle', { parts: [{ kind: 'tree', at, size: [0.6, 2, 0.6] }] });
  const r = inspectScene(doc, { direct });
  requireDelivery(r);
  assert.match(r.stability.flights[1].repairs.join(' '), /tree/);
  delete doc.stability;
  assert.throws(() => requireDelivery(inspectScene(doc)), /stability/);
});

test('obscured table is rejected and a ceiling-limited overhead view stays inside the room', () => {
  const d = scene(
    'birdEyeReveal',
    { world: 'waitingRoom', characters: [], props: [{ id: 'desk', at: [0, 0, 0] }] },
    { focus: 'desk', motion: { distance: 8 } },
  );
  assert.throws(() => requireDelivery(inspectScene(d)), /aerialOcclusion/);
  delete d.sequence[0].motion.distance;
  const p = createProduction(d);
  try {
    for (const t of [0, 0.5, 1, 1.9]) assert.ok(p.seek(t).camera.position.y < 4.8);
  } finally {
    p.dispose();
  }
  requireDelivery(inspectScene(d));
});

test('held horizon across a yawed dive and onward orbit, sampled at 60 Hz', () => {
  const doc = scene('droneDive', {
    duration: 4,
    sequence: [
      { time: 0, camera: 'droneDive', focus: 'nico', motion: { yaw: 35 } },
      { time: 1.6, camera: 'droneOrbit', focus: 'nico', motion: { orbit: 30 } },
    ],
  });
  const p = createProduction(doc);
  try {
    let prior;
    for (let i = 0; i < 240; i++) {
      const c = p.seek(i / 60).camera;
      const right = new Vector3(1, 0, 0).applyQuaternion(c.quaternion);
      assert.ok(Math.abs(right.y) < 1e-5);
      if (prior) assert.ok(prior.angleTo(c.quaternion) < 0.06);
      prior = c.quaternion.clone();
    }
  } finally {
    p.dispose();
  }
});
test('staged diagnostics pass preflight using the real direct callback', async () => {
  const { cases, stage } = await import('./AI/aerial-scenes.mjs');
  for (const [name, doc] of Object.entries(cases)) {
    const result = inspectScene(doc, { direct: (f) => stage(name, f) });
    assert.ok(result.stability.flights[1], name);
    requireDelivery(result);
  }
});
test('aperture alternatives, measured passage and strict clearance on a hatch', async () => {
  const { installAerialSet } = await import('./world/aerial.mjs');
  const doc = scene(
    'verticalCrossSection',
    { characters: [] },
    { focus: undefined, motion: { opening: 'narrow' } },
  );
  const direct = ({ world }) =>
    installAerialSet(world, 'holes', {
      openings: [
        { id: 'narrow', kind: 'hatch', at: [-4, 5, 0], size: [0.2, 0.2], span: [2, 3], alternate: 'free' },
        { id: 'free', kind: 'hatch', at: [0, 5, 0], size: [1.4, 1.4], span: [4, 5] },
      ],
    });
  const result = inspectScene(doc, { direct });
  requireDelivery(result);
  const stats = result.stability.flights[1];
  assert.ok(stats.entered && stats.repairs[0].includes('narrow'));
  doc.sequence[0].motion.clearance = 0.8;
  assert.throws(() => requireDelivery(inspectScene(doc, { direct })), /opening/);
});

test('road follow holds altitude, respects deadzone and responds to anticipation on forward travel', async () => {
  const { cases } = await import('./AI/aerial-scenes.mjs');
  function course(anticipation, dz) {
    const d = structuredClone(cases.Car);
    Object.assign(d.sequence[0].motion, { anticipation, deadzone: [0.05, dz] });
    const p = createProduction(d);
    try {
      const a = p.seek(0).camera.position.clone();
      const m = p.seek(1).camera.position.clone();
      const b = p.seek(1.98).camera.position.clone();
      assert.deepEqual(p.seek(1).camera.position, m);
      return { a, m, b };
    } finally {
      p.dispose();
    }
  }
  const early = course(0.2, 0.02),
    late = course(0, 0.02),
    still = course(0, 0.27);
  assert.ok(early.b.z < early.a.z - 2);
  assert.ok(early.m.z < late.m.z - 0.1);
  assert.ok(Math.abs(early.b.y - early.a.y) < 0.01);
  assert.ok(still.b.distanceTo(still.a) < 0.01);
});

test('adapted roof and floor use the production physics index even without an indoor mount', async () => {
  const { installAerialSet } = await import('./world/aerial.mjs');
  const p = createProduction(scene('droneEstablishing'), {
    direct: ({ world }) =>
      installAerialSet(world, 'studio', {
        parts: [{ kind: 'roof', at: [3, 7, 2], size: [3, 0.25, 3] }],
      }),
  });
  try {
    p.seek(0.3);
    p.environment.refresh();
    assert.ok(
      p.environment
        .query(new Box3(new Vector3(2.8, 6.9, 1.9), new Vector3(3.1, 7.1, 2.1)))
        .some((s) => Math.abs(s.box.max.y - 7.125) < 0.01),
    );
  } finally {
    p.dispose();
  }
});

test('screen coverage blocks a tiny clue and rejects an unverified void', () => {
  const clue = scene(
    'birdEyeReveal',
    { characters: [], props: [{ id: 'book', at: [0, 0, 0] }] },
    { focus: 'book', motion: { distance: 20 } },
  );
  assert.throws(() => requireDelivery(inspectScene(clue)), /subjectTooSmall/);
  const voidScene = scene('droneEstablishing', { world: 'space', characters: [] }, { focus: undefined });
  assert.throws(() => requireDelivery(inspectScene(voidScene)), /aerialWorld/);
});
test('hull anchors are measured on a scaled moving vessel and repeat on seek', async () => {
  const { cases } = await import('./AI/aerial-scenes.mjs');
  const { flightAnchor } = await import('./production/aerial.mjs');
  const p = createProduction(cases.Sailing);
  try {
    const ship = p.items.get('sailingShip');
    const at = (t, key) => {
      p.seek(t);
      return flightAnchor(p.world, ship, key);
    };
    const a = at(0, 'shipBow'),
      b = at(0, 'shipStern');
    assert.ok(Math.abs(a.distanceTo(b) - 4.6) < 0.01);
    assert.ok(at(1.7, 'shipBow').distanceTo(a) > 1);
    assert.deepEqual(at(0, 'shipBow'), a);
  } finally {
    p.dispose();
  }
});

test('hybrid carry, clothing outlines, caption band, ground and frame export stay coherent on ascent', () => {
  const doc = scene('droneRise', {
    polish: { version: 1, characters: 'hybrid', cutout: { version: 1 } },
    props: [{ id: 'crate' }],
    sequence: [
      { time: 0, camera: 'droneRise', focus: 'nico', motion: { distance: 18 } },
      { time: 0, action: 'carry', target: 'crate' },
    ],
    captions: [
      { time: 0, duration: 1, text: 'One' },
      { time: 1, duration: 1, text: 'Two' },
    ],
  });
  const p = createProduction(doc);
  try {
    const row = p.items.get('nico'),
      crate = p.items.get('crate');
    const a = p.frame(12),
      y = a.stability.captionY,
      first = pose(a.camera);
    for (const t of [1.4, 0.4, 1.8]) {
      const frame = p.seek(t);
      assert.equal(row.held.object, crate);
      assert.equal(frame.stability.captionY, y);
      assert.ok(row.actor.garment.outline.visible);
    }
    assert.deepEqual(pose(p.seek(0.4).camera), first);
  } finally {
    p.dispose();
  }
  const report = inspectScene(doc);
  assert.equal(report.physics.status, 'PASS');
  requireDelivery(report);
});

test('short beat trims only the default aerial movement and rejects an infeasible explicit move', () => {
  const d = scene('droneDive', { duration: 1.2 });
  assert.equal(validateScene(d).sequence[0].motion.duration, 1.2);
  assert.match(inspectScene(d).stability.flights[1].repairs.join(' '), /short/);
  d.sequence[0].motion = { duration: 1.35 };
  assert.throws(() => validateScene(d), /exceeds/);
  delete d.sequence[0].motion;
  assert.throws(() => validateScene({ ...d, duration: 0.5 }), /exceeds/);
});
