import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createProduction, validateScene } from './production/runtime.mjs';
import { inspectScene, requireDelivery } from './production/inspect.mjs';
import { captionLayout, renderFrames } from './production/render.mjs';

const cue = (mode = 'locked', extra = {}) => ({
  time: 0,
  camera: 'wideStoryFollow',
  focus: 'nico',
  motion: { mode },
  ...extra,
});
const scene = (shots = [cue()], extra = {}) => ({
  world: 'farmland',
  stability: { version: 1 },
  duration: 2,
  characters: [{ id: 'nico' }],
  sequence: shots,
  ...extra,
});
const aim = ({ camera }) => {
  camera.position.set(0, 1.5, 6);
  camera.lookAt(0, 1.5, 0);
  camera.fov = 55;
};
function pose(f) {
  return [...f.camera.matrixWorld.elements, f.camera.fov, f.camera.zoom];
}
test('lock holds for ten seconds of idle, speech and gestures even with a drifting custom lens', () => {
  const doc = scene(
    [
      cue(),
      { time: 3, action: 'talk', talk: 0.8 },
      { time: 6, action: 'wave' },
      { time: 8, action: 'idle' },
    ],
    { duration: 10 },
  );
  const p = createProduction(doc, {
    direct(f) {
      aim(f);
      f.camera.position.x += Math.sin(f.time);
      f.camera.zoom = 1 + 0.1 * f.time;
    },
  });
  try {
    const first = pose(p.seek(0));
    for (const i of [120, 299, 1, 80, 249, 0]) assert.deepEqual(pose(p.frame(i)), first);
    assert.equal(p.seek(3).stability.mode, 'locked');
  } finally {
    p.dispose();
  }
});

test('one caption slot across moving obstacles, adjacent narration and reverse seeks', () => {
  const doc = scene([cue()], {
    props: [{ id: 'marker', type: 'box', scale: 0.4 }],
    captions: [
      { time: 0, duration: 1, text: 'One' },
      { time: 1, duration: 1, text: 'Two' },
    ],
  });
  const p = createProduction(doc, {
    direct(f) {
      aim(f);
      f.items.get('marker').root.position.set(0, f.time < 0.5 ? 0 : 3, 1);
    },
  });
  try {
    const slots = [0, 0.8, 1.8, 0.1].map((t) => captionLayout(p, p.seek(t)).y);
    assert.equal(new Set(slots).size, 1);
    assert.ok(p.seek(0.1).stability.captionY);
  } finally {
    p.dispose();
  }
});

test('follow ignores small motion, eases through a walk and reversal, and settles without recentering', () => {
  const doc = scene(
    [
      cue('dampedFollow'),
      { time: 0.1, action: 'wave' },
      { time: 1, action: 'walk', move: [2.6, 0, 0], duration: 1.6 },
      { time: 3, action: 'idle' },
      { time: 4, action: 'walk', move: [-0.7, 0, 0], duration: 1.7 },
    ],
    { duration: 7 },
  );
  const x = (p, t) => p.seek(t).camera.position.x;
  const p = createProduction(doc, { direct: aim });
  try {
    const mid = x(p, 2),
      end = x(p, 6.9);
    assert.equal(x(p, 0), x(p, 0.6));
    assert.ok(mid > x(p, 0) + 0.2);
    assert.ok(x(p, 3.4) > end + 1);
    assert.ok(Math.abs(x(p, 3.5) - x(p, 3.99)) < 1e-6);
    assert.equal(x(p, 2), mid);
    assert.ok(Math.abs(x(p, 2.99) - x(p, 3.01)) < 0.015);
  } finally {
    p.dispose();
  }
});

test('invalid motion, missing subjects, contradictory locks and unexplained cuts are rejected', () => {
  for (const motion of [
    { mode: 'orbitForever' },
    { mode: 'locked', response: 0.4 },
    { mode: 'dampedFollow', deadzone: [1, 0.1] },
    { mode: 'actionTracking', strength: NaN },
    { mode: 'dampedFollow', axes: 'z' },
    { mode: 'twoShotHold' },
    { mode: 'detailInsert', anchor: 'image' },
  ])
    assert.throws(() => validateScene(scene([cue('locked', { motion })])), RangeError);
  const unexplained = inspectScene(scene([cue(), cue('locked', { time: 1, cut: true })]), {
    direct: aim,
  });
  assert.throws(() => requireDelivery(unexplained), /cutReason/);
  assert.throws(() => validateScene(scene([cue('dampedFollow', { focus: 'absent' })])), /focus/);
  assert.throws(
    () => validateScene(scene([cue()], { stability: { version: 1, maxJerk: Infinity } })),
    RangeError,
  );
});

test('connected authored movement carries velocity through the marker, impact shake stays deliberate', () => {
  const doc = scene(
    [
      cue('controlledPan'),
      cue('gentleArc', { time: 1 }),
      cue('impactShake', { time: 2, cut: true, reason: 'Impact' }),
    ],
    { duration: 3 },
  );
  const p = createProduction(doc, {
    direct(f) {
      aim(f);
      f.camera.position.x += f.time < 2 ? 0.3 * f.time : 0.03 * Math.sin(12 * f.time);
    },
  });
  try {
    const x = (t) => p.seek(t).camera.position.x;
    const l = x(0.99),
      mid = x(1),
      r = x(1.01);
    assert.ok(mid - l > 0.002 && Math.abs(r + l - 2 * mid) < 1e-5);
    assert.ok(Math.abs(x(2.1) - x(2.3)) > 0.01);
    p.seek(0.25);
    assert.equal(x(1), mid);
  } finally {
    p.dispose();
  }
});

test('same-subject cut is flagged and caption lines do not count as cuts', () => {
  const doc = scene([cue(), cue('locked', { time: 1, cut: true, reason: 'Flashback' })], {
    captions: [
      { time: 0.1, duration: 0.45, text: 'One' },
      { time: 0.6, duration: 0.3, text: 'Two' },
    ],
  });
  const r = inspectScene(doc, {
    direct(f) {
      aim(f);
      if (f.time >= 1) f.camera.position.x += 0.05;
    },
  });
  assert.equal(r.stability.microCuts, 1);
  assert.equal(r.stability.shots, 2);
  assert.equal(r.stability.cuts, 1);
  assert.equal(r.stability.lockedSeconds, 2);
  assert.ok(
    r.stability.findings.some(
      (e) => e.code === 'microCut' && e.frame === 30 && e.severity === 'WARNING',
    ),
  );
});

test('final audit distinguishes camera jitter, safety corrections and sudden body displacement', () => {
  const doc = scene([cue('controlledPan')], {
    stability: { version: 1, maxCorrection: 0.15 },
    duration: 0.9,
  });
  const result = inspectScene(doc, {
    direct(f) {
      aim(f);
      f.camera.position.z = 2;
      f.camera.position.x += 0.02 * Math.cos(f.time * 70);
      if (f.time >= 0.4) f.items.get('nico').root.position.x += 1.2;
    },
  });
  const r = result.stability;
  assert.ok(r.peakJerk > 10 && r.reversals > 2);
  for (const code of ['jitter', 'correction', 'positionSnap'])
    assert.ok(
      r.findings.some((e) => e.code === code),
      code,
    );
  assert.throws(() => requireDelivery(result), /stability blocked/);
});

const insert = {
  camera: 'insert',
  focus: 'art',
  motion: { mode: 'detailInsert', anchor: 'image', coverage: 0.55 },
};
test('detail shot measures the actual artwork, rejects missing geometry and blocks a foreground obstruction', () => {
  const art = { id: 'art', type: 'painting', at: [0, 1, 0] };
  const doc = scene([cue(), { ...insert, time: 1, cut: true, reason: 'Inspect signature' }], {
    characters: [{ id: 'nico', at: [-2, 0, 0] }],
    props: [art],
  });
  const p = createProduction(doc, { direct: aim });
  try {
    const f = p.seek(1.3);
    assert.ok(f.stability.detail.width > 0.5 && f.stability.detail.width < 0.62);
    assert.ok(
      p.items
        .get('art')
        .asset.anchors.get('image')
        .getWorldPosition(new Vector3())
        .project(f.camera)
        .length() < 1.1,
    );
  } finally {
    p.dispose();
  }
  const noAnchor = scene([{ ...insert, time: 0, motion: { ...insert.motion, anchor: 'notThere' } }], {
    props: [art],
  });
  assert.throws(() => inspectScene(noAnchor, { direct: aim }), /anchor/i);
  const blocked = inspectScene(
    { ...doc, props: [art, { id: 'block', type: 'painting', at: [0, 1, 0.55] }] },
    { direct: aim },
  );
  assert.ok(blocked.stability.findings.some((e) => e.code === 'occludedDetail'));
  assert.throws(() => requireDelivery(blocked), /occludedDetail/);
});

test('natural low reach recovers gradually, retaining deterministic bucket contacts', () => {
  const doc = scene(
    [
      cue(),
      { time: 0, action: 'holdOneHand', target: 'pail', hand: 'R' },
      { time: 0.6, action: 'putDown', target: 'pail', duration: 0.7 },
      { time: 1.32, action: 'idle' },
      { time: 1.7, action: 'pickUp', target: 'pail', duration: 1.35 },
    ],
    { duration: 3.1, props: [{ id: 'pail', type: 'paintBucket', at: [0.45, 0, 0.4] }] },
  );
  const p = createProduction(doc, { direct: aim });
  try {
    const a = p.items.get('nico'),
      bucket = p.items.get('pail');
    const head = (t) => {
      p.seek(t);
      return a.actor.head.getWorldPosition(new Vector3());
    };
    const home = head(0.5),
      low = head(0.92),
      recovery = head(1.18);
    assert.ok(low.y < home.y - 0.16 && recovery.y > low.y && recovery.y < home.y - 0.03);
    assert.ok(head(0.92).distanceTo(low) < 1e-6);
    assert.ok(Math.abs(a.options.lean) < 0.38, 'knees should take part of the weight');
    for (const t of [0.55, 2.95, 2.75]) {
      p.seek(t);
      assert.ok(
        a.actor.right.hand
          .getWorldPosition(new Vector3())
          .distanceTo(bucket.asset.anchors.get('grip').getWorldPosition(new Vector3())) < 0.025,
      );
    }
  } finally {
    p.dispose();
  }
});

test('every catalog camera has a mobile recipe, valid mode, usage and bilingual search terms', async () => {
  const { catalog } = await import('./AI/catalog.mjs');
  const { search } = await import('./AI/search.mjs');
  const entries = catalog();
  for (const e of entries.filter((k) => ['cameras', 'travelPresets'].includes(k.category))) {
    for (const key of [
      'mode',
      'avoid',
      'subjects',
      'mobile',
      'duration',
      'transition',
      'anchors',
      'example',
      'damping',
      'deadzone',
      'framing',
    ])
      assert.ok(e.direction?.[key], e.id + ' ' + key);
  }
  for (const [q, id] of [
    ['pagsusuri ng ebidensiya', 'insert'],
    ['tahimik na eksena', 'dialogue'],
    ['naglalakad na character', 'wideStoryFollow'],
    ['paghabol', 'chase'],
    ['malungkot na ending', 'emotionalEnding'],
  ])
    assert.equal(search(entries, q, 'cameras')[0]?.id, id, q);
});

test('a resting hand blends into a surprise pose without jumping on the first action frame', () => {
  const p = createProduction(scene([cue(), { time: 0.5, action: 'surprise' }]), { direct: aim });
  try {
    const hand = (t) => {
      p.seek(t);
      return p.items.get('nico').actor.left.hand.position.clone();
    };
    assert.ok(hand(0.49999).distanceTo(hand(0.5)) < 0.01);
  } finally {
    p.dispose();
  }
});

test('full preflight catches a non-repeatable authored path and reports camera evidence', () => {
  let n = 0;
  const doc = scene([cue('slowPush')], { duration: 0.5 });
  const r = inspectScene(doc, {
    direct(f) {
      aim(f);
      f.camera.position.x += 0.001 * n++;
    },
  });
  assert.ok(r.stability.findings.some((e) => e.code === 'nonDeterministic'));
  assert.throws(() => requireDelivery(r), /nonDeterministic/);
});

test('cinematic move has stationary handles and deterministic angular easing', async () => {
  const { cinematicMove } = await import('./Camera-Presets/Camera-Kit.mjs');
  const camera = cinematicMove({
    from: { eye: [0, 2, 5], target: [0, 1, 0] },
    to: { eye: [1, 2, 4], target: [0, 1, 0] },
    duration: 2,
    hold: 0.2,
    settle: 0.3,
  });
  assert.deepEqual(camera.sample(0.1).eye.toArray(), [0, 2, 5]);
  assert.deepEqual(camera.sample(1.8).eye.toArray(), [1, 2, 4]);
  assert.ok(camera.sample(0.21).eye.x < 0.0001);
  assert.ok(Math.abs(camera.sample(0.95).eye.x - 0.5) < 1e-6);
  assert.ok(camera.sample(0.95).rotation.angleTo(camera.sample(0.1).rotation) > 0);
  assert.throws(() => cinematicMove({ duration: 1, hold: 2 }), RangeError);
});

test('a run into a walk starts from the solved gait instead of a generic running pose', () => {
  const p = createProduction(
    scene([
      cue(),
      { time: 0, action: 'run', move: [1, 0, 0], duration: 0.85 },
      { time: 1, action: 'walk', move: [1.4, 0, 0], duration: 0.85 },
    ]),
    { direct: aim },
  );
  try {
    const hand = (t) => {
      p.seek(t);
      return p.items.get('nico').actor.left.hand.position.clone();
    };
    assert.ok(hand(0.99999).distanceTo(hand(1)) < 0.02);
  } finally {
    p.dispose();
  }
});

test('connected tracking markers do not reset the camera midway through travel', () => {
  const doc = scene(
    [
      cue('dampedFollow'),
      { time: 0.1, action: 'walk', duration: 2, move: [2.6, 0, 0] },
      cue('dampedFollow', { time: 1.3 }),
    ],
    { duration: 3 },
  );
  const p = createProduction(doc, { direct: aim });
  try {
    const x = (t) => p.seek(t).camera.position.x;
    assert.ok(Math.abs(x(1.299) - x(1.301)) < 0.01);
    assert.ok(x(1.4) > x(1.2));
  } finally {
    p.dispose();
  }
});

test('mobile margins constrain two people and caption slots throughout a crossing', () => {
  const doc = scene([cue('twoShotHold', { include: ['aya'] })], {
    stability: {
      version: 1,
      safeArea: { left: 0.13, right: 0.78, top: 0.15, bottom: 0.75 },
      captionSlots: [0.22, 0.69],
    },
    characters: [
      { id: 'nico', at: [-1, 0, 0] },
      { id: 'aya', at: [2.6, 0, 1] },
    ],
    captions: [{ time: 0, duration: 2, text: 'Across' }],
  });
  const p = createProduction(doc, {
    direct(f) {
      aim(f);
      f.items.get('aya').root.position.x -= 2.5 * f.time;
    },
  });
  try {
    const fixed = pose(p.seek(0));
    for (const t of [0, 0.9, 1.44, 1.95]) {
      const f = p.seek(t);
      assert.deepEqual(pose(f), fixed);
      const layout = captionLayout(p, f);
      assert.ok([0.22, 0.69].includes(layout.y));
      for (const row of p.items.values()) {
        const x = 0.5 + 0.5 * row.actor.head.getWorldPosition(new Vector3()).project(f.camera).x;
        assert.ok(x >= 0.13 && x <= 0.78);
      }
    }
  } finally {
    p.dispose();
  }
  for (const stability of [
    { safeArea: { left: 0.6, right: 0.59 } },
    { captionSlots: [] },
    { captionSlots: [0.95] },
  ])
    assert.throws(() => validateScene({ ...doc, stability: { version: 1, ...stability } }), RangeError);
  assert.throws(() => validateScene({ ...doc, cameraPolicy: 'unknown' }), RangeError);
});
test('frame skips and repeated offline writes match at 24, 30 and 60 Hz', async () => {
  for (const fps of [24, 30, 60]) {
    const p = createProduction(scene([cue('dampedFollow')], { fps, duration: 0.75 }), { direct: aim });
    try {
      const frames = [];
      const write = async () => {
        const run = [];
        await renderFrames(p, 9 / 16, (f) => run.push(pose(f)));
        frames.push(run);
      };
      await write();
      assert.deepEqual(pose(p.seek(0.5)), frames[0][fps / 2]);
      await write();
      assert.deepEqual(frames[0], frames[1]);
    } finally {
      p.dispose();
    }
  }
});

test('an impossible caption band and a true pose jump block delivery', () => {
  const doc = scene([cue()], {
    duration: 0.6,
    stability: { version: 1, captionSlots: [0.29] },
    captions: [{ text: 'Look at the painting closely', time: 0, duration: 0.55 }],
  });
  const report = inspectScene(doc, {
    direct(f) {
      aim(f);
      f.items.get('nico').actor.animate(f.time, 'idle', { lean: f.time > 0.3 ? 0.8 : -0.8 });
    },
  });
  assert.ok(report.stability.findings.some((f) => f.code === 'captionConflict'));
  assert.ok(report.stability.findings.some((f) => f.code === 'poseSnap' && f.severity === 'CRITICAL'));
  assert.throws(() => requireDelivery(report));
});
test('a foreground crossing reports obscured eyes separately from movement', () => {
  const doc = scene([cue()], {
    duration: 1,
    characters: [{ id: 'nico' }, { id: 'aya', at: [1, 0, 0.8] }],
  });
  const r = inspectScene(doc, {
    direct(f) {
      aim(f);
      f.items.get('aya').root.position.x = 1 - 2 * f.time;
    },
  });
  assert.ok(r.notes.some((n) => n.message.includes('eyes obscured')));
  assert.ok(!r.stability.findings.some((e) => e.code === 'positionSnap'));
});
test('stability exposes final corrections and resets cached lens on replan', () => {
  let angle = 0;
  const p = createProduction(scene([cue()], { duration: 0.5 }), {
    direct(f) {
      aim(f);
      f.camera.rotateY(angle);
    },
  });
  try {
    const x = p.frame(2).stability.final.rotation;
    angle = 0.1;
    assert.ok(p.frame(2).stability.final.rotation.angleTo(x) < 1e-6);
    p.invalidateCameraPlan();
    assert.ok(p.frame(2).stability.final.rotation.angleTo(x) > 0.09);
  } finally {
    p.dispose();
  }
  const r = inspectScene(scene([cue()], { duration: 0.5 }), {
    direct(f) {
      aim(f);
      f.camera.fov += f.time * 5;
    },
  });
  assert.ok(r.stability.maxFovCorrection > 1);
  assert.ok(r.stability.maxAxisCorrection.length === 3);
});

test('the planned moving lens cannot cross a thin wall between output frames', async () => {
  const { Mesh, BoxGeometry, MeshBasicMaterial } = await import('three');
  const wall = new Mesh(new BoxGeometry(0.02, 3, 1), new MeshBasicMaterial());
  wall.position.set(0, 1.5, 8);
  try {
    const result = inspectScene(scene([cue('controlledPan')], { duration: 0.5 }), {
      direct(f) {
        if (!wall.parent) f.scene.add(wall);
        aim(f);
        f.camera.position.set(f.time < 0.2 ? -0.3 : 0.3, 2, 8);
      },
    });
    assert.ok(result.physics.issues.some((e) => e.id === 'camera' && e.type === 'swept collision'));
    assert.throws(() => requireDelivery(result));
  } finally {
    wall.geometry.dispose();
    wall.material.dispose();
  }
});

test('tracking a moving prop does not depend on playback sampling order', () => {
  const doc = scene([cue('actionTracking', { focus: 'box' })], {
    props: [{ id: 'box', type: 'box' }],
    characters: [],
    duration: 2.5,
  });
  const p = createProduction(doc, {
    direct(f) {
      aim(f);
      f.items.get('box').root.position.x = Math.min(2.4, f.time * 1.5);
    },
  });
  try {
    const final = pose(p.seek(2.4));
    const start = pose(p.seek(0));
    assert.ok(final[12] > start[12] + 1);
    for (const t of [1.9, 1, 0.5, 1.7]) p.seek(t);
    assert.deepEqual(pose(p.seek(2.4)), final);
  } finally {
    p.dispose();
  }
});

test('warning captures the background shift, and detects angular braking with a fixed eye', () => {
  const doc = scene([cue('controlledPan'), cue('locked', { time: 1, cut: true, reason: 'A memory' })]);
  const r = inspectScene(doc, {
    direct(f) {
      aim(f);
      f.camera.rotateY(0.4 * Math.min(0.5, f.time));
      if (f.time >= 1) f.camera.position.x += 0.06;
    },
  });
  const cut = r.stability.findings.find((e) => e.code === 'microCut');
  assert.ok(cut?.measured.backgroundShift > 0);
  assert.ok(r.stability.findings.some((e) => e.code === 'angularAcceleration'));
});

test('reels push lands independently of narration, holds, and a connected pull starts at that scale', () => {
  const doc = scene(
    [
      { time: 0, camera: 'storyPush', focus: 'nico', motion: { start: 0.2, duration: 0.9, amount: 0.18 } },
      { time: 5, camera: 'quickPullback', focus: 'nico', motion: { duration: 0.7, amount: -0.25 } },
    ],
    { duration: 8 },
  );
  const p = createProduction(doc, { direct: aim, shadows: false });
  try {
    const size = (t) => {
      const c = p.seek(t).camera;
      return new Vector3(0, 2, 0).project(c).y - new Vector3(0, 1, 0).project(c).y;
    };
    const ratio = (t) => size(t) / size(0);
    assert.equal(ratio(0.2), 1);
    assert.ok(Math.abs(ratio(0.65) - 1.09) < 1e-6);
    assert.ok(Math.abs(ratio(1.1) - 1.18) < 1e-6);
    assert.equal(size(1.1), size(5));
    assert.ok(Math.abs(ratio(7.9) - 0.885) < 1e-6);
    assert.ok(ratio(0.21) - 1 < 0.0001 && ratio(1.1) - ratio(1.09) < 0.0001);
    const before = pose(p.seek(0.6));
    p.seek(7);
    assert.deepEqual(pose(p.seek(0.6)), before);
  } finally {
    p.dispose();
  }
});

test('reels catalog exposes all short-form timings with valid ready-to-use examples', async () => {
  const { catalog } = await import('./AI/catalog.mjs');
  const { search } = await import('./AI/search.mjs');
  const entries = catalog();
  for (const id of [
    'quickPush',
    'reactionPunch',
    'storyPush',
    'detailReveal',
    'quickPullback',
    'cinematicReveal',
    'subjectTransfer',
    'stableHold',
    'actionTracking',
    'gentleArc',
  ]) {
    const row = search(entries, id, 'cameras').find((r) => r.id === id);
    assert.ok(row?.direction?.easing && row.direction.expected && row.direction.avoid, id);
    validateScene(
      scene([row.direction.example], {
        duration: 4,
        characters: [{ id: 'nico' }, { id: 'aya', at: [2, 0, 0] }],
      }),
    );
  }
});

test('reels final gate compares shared framing even across focus changes and preserves distinct cuts', () => {
  const check = (focus, turn = 0) =>
    inspectScene(
      scene([cue(), cue('locked', { time: 0.6, focus, cut: true, reason: 'Speaker reacts' })], {
        duration: 1.2,
        stability: { version: 1, strict: true },
        characters: [
          { id: 'nico', at: [-0.7, 0, 0] },
          { id: 'aya', at: [0.7, 0, 0] },
        ],
      }),
      {
        direct(f) {
          aim(f);
          if (f.time >= 0.6 && turn) {
            f.camera.position.set(5, 1.5, 5);
            f.camera.lookAt(0, 1.5, 0);
          }
        },
      },
    );
  for (const name of ['nico', 'aya']) {
    const report = check(name);
    assert.equal(report.stability.microCuts, 1);
    assert.throws(() => requireDelivery(report), /microCut/);
  }
  const valid = check('aya', 45);
  assert.equal(valid.stability.microCuts, 0);
  requireDelivery(valid);
});

test('reels inspection measures final zoom and detects reversed or ineffective authored pushes', () => {
  for (const [delta, code] of [
    [1, 'zoomReversal'],
    [0, 'ineffectiveZoom'],
  ]) {
    const r = inspectScene(
      scene([cue('slowPush')], { duration: 1, stability: { version: 1, strict: true } }),
      {
        direct(f) {
          aim(f);
          f.camera.position.z += delta * f.time;
        },
      },
    );
    assert.ok(
      r.stability.findings.some((f) => f.code === code),
      code,
    );
    assert.throws(() => requireDelivery(r), /stability blocked/);
  }
  const r = inspectScene(scene([{ time: 0, camera: 'quickPush', focus: 'nico' }]), {
    direct(f) {
      aim(f);
      f.camera.position.z = 10;
    },
  });
  assert.ok(Math.abs(r.stability.moves[0].scaleChange - 0.16) < 0.001);
  assert.equal(r.stability.moves[0].duration, 0.6);
  assert.equal(r.stability.lockedSeconds, 1.4);
  assert.ok(r.camera.peakZoom > 0);
  requireDelivery(r);
});

test('reels gate rejects exposed room edges and excessive auto-retreat', () => {
  const doc = scene([{ time: 0, camera: 'stableHold', focus: 'nico' }], {
    world: 'waitingRoom',
    duration: 1,
  });
  const wide = inspectScene(doc, {
    direct(f) {
      aim(f);
      f.camera.position.z = 18;
    },
  });
  assert.ok(wide.stability.findings.some((f) => f.code === 'worldBoundary'));
  assert.throws(() => requireDelivery(wide), /worldBoundary/);
  const near = inspectScene(doc, {
    direct(f) {
      aim(f);
      f.camera.position.z = 2;
    },
  });
  assert.ok(near.stability.findings.some((f) => f.code === 'correction' && f.severity === 'CRITICAL'));
  assert.throws(() => validateScene({ ...doc, stability: { version: 1, setBounds: [0, 1] } }), /setBounds/);
});

test('reels tracking limits velocity, ignores gestures and preserves landing into a zoom', () => {
  const doc = scene(
    [
      {
        time: 0,
        camera: 'actionTracking',
        focus: 'nico',
        motion: { axes: 'x', maxSpeed: 1.5, maxAcceleration: 5, hysteresis: 0.65, anticipation: 0.1 },
      },
      { time: 0.1, action: 'wave' },
      { time: 0.7, action: 'walk', duration: 1.3, move: [2.2, 0, 0] },
      { time: 3.7, camera: 'quickPush', focus: 'nico' },
    ],
    { duration: 5 },
  );
  const p = createProduction(doc, { direct: aim, shadows: false });
  try {
    const x = (t) => p.seek(t).camera.position.x;
    const samples = Array.from({ length: 151 }, (_, i) => x(i / 30));
    assert.equal(samples[0], samples[12]);
    assert.ok(samples[110] - samples[0] > 0.5);
    const v = samples.slice(1).map((a, i) => (a - samples[i]) * 30);
    assert.ok(
      v.every((n) => n >= -1e-6 && n <= 1.501),
      JSON.stringify(v.map((n, i) => [i, n]).filter(([, n]) => n < -1e-6 || n > 1.501)),
    );
    assert.ok(v.slice(1).every((n, i) => Math.abs(n - v[i]) * 30 <= 5.01));
    assert.equal(samples[110], samples[145]);
    assert.equal(x(2), samples[60]);
  } finally {
    p.dispose();
  }
});

test('reels preview pacing separates render submission cost and skipped timeline frames near cuts', async () => {
  const { playbackMeter } = await import('./production/render.mjs');
  const meter = playbackMeter({ fps: 30, sequence: [{ time: 1, cut: true, camera: 'stableHold' }] }, 1);
  for (const [ms, t, cost] of [
    [0, 0, 500],
    [900, 0.9, 2],
    [933, 28 / 30, 3],
    [1000, 1, 11],
    [1033, 31 / 30, 4],
  ])
    meter.sample(ms, t, cost);
  const r = meter.report();
  assert.equal(r.droppedFrames, 1);
  assert.equal(r.intervals.median, 33);
  assert.equal(r.intervals.p95, 67);
  assert.equal(r.intervals.p99, 67);
  assert.equal(r.submission.max, 11);
  assert.equal(r.cuts[0].submission.max, 11);
  assert.equal(r.findings[0].code, 'framePacing');
});

test('reels Episode-Flow demonstrates a strict push, hold and pull with the real direction', async () => {
  const { episode, direct } = await import('./Episode-Flow/main.mjs');
  assert.equal(episode.stability.strict, true);
  const result = inspectScene(episode, { direct });
  requireDelivery(result);
  assert.ok(result.stability.moves.some((m) => m.scaleChange > 0.15));
  assert.ok(result.stability.moves.some((m) => m.scaleChange < -0.19));
  assert.ok(result.stability.lockedSeconds > 2);
});

test('reels transfer lands on the second speaker and an arc preserves the pivot on rewind', () => {
  const doc = scene(
    [
      { time: 0, camera: 'subjectTransfer', focus: 'nico', target: 'aya' },
      { time: 1.4, camera: 'gentleArc', focus: 'aya' },
    ],
    { duration: 3, characters: [{ id: 'nico' }, { id: 'aya', at: [1.5, 0, 0] }] },
  );
  const p = createProduction(doc, {
    direct(f) {
      aim(f);
      f.camera.position.z = 10;
    },
  });
  try {
    const start = pose(p.seek(0));
    const end = p.seek(1);
    assert.deepEqual(end.camera.userData.story.required, ['aya']);
    assert.ok(Math.abs(end.camera.position.x - start[12] - 1.5) < 0.01);
    const a = p.seek(1.4).camera.quaternion.clone(),
      b = pose(p.seek(2.9));
    assert.ok(a.angleTo(p.seek(2.9).camera.quaternion) > 0.14);
    p.seek(0);
    assert.deepEqual(pose(p.seek(2.9)), b);
  } finally {
    p.dispose();
  }
});

test('reels strict delivery flags angular stops and lens snaps with the offending frame', () => {
  const r = inspectScene(
    scene([cue('controlledPan')], { duration: 1, stability: { version: 1, strict: true } }),
    {
      direct(f) {
        aim(f);
        f.camera.position.z = 10;
        f.camera.rotateY(0.5 * Math.min(0.3, f.time));
        if (f.time >= 0.5) f.camera.zoom = 1.25;
      },
    },
  );
  assert.ok(r.stability.findings.some((f) => f.code === 'angularAcceleration' && f.severity === 'CRITICAL'));
  assert.ok(r.stability.findings.some((f) => f.code === 'lensSnap' && f.frame === 15));
  assert.throws(() => requireDelivery(r), /stability blocked/);
});

test('reels optical camera lab uses the same quintic scale envelope as production', async () => {
  const { movement } = await import('./Camera-Presets/Camera-Kit.mjs');
  const move = movement('storyPush');
  assert.equal(move.duration, 0.9);
  const scale = (t) => move.at(t, 9 / 16).projectionMatrix.elements[5];
  assert.ok(Math.abs(scale(0.225) / scale(0) - 1.0186328125) < 1e-6);
  assert.ok(Math.abs(scale(0.9) / scale(0) - 1.18) < 1e-6);
  assert.equal(scale(0.9), scale(8));
});

test('reels reject invalid timing, coerced scale, wrong direction and unexplained long moves', () => {
  for (const motion of [
    { amount: '0.2' },
    { amount: -0.15 },
    { duration: NaN },
    { start: 1.5, duration: 0.7 },
    { easing: 'linear' },
    { duration: 1.8 },
  ])
    assert.throws(
      () => validateScene(scene([{ time: 0, camera: 'storyPush', focus: 'nico', motion }])),
      RangeError,
    );
  validateScene(
    scene([
      {
        time: 0,
        camera: 'storyPush',
        focus: 'nico',
        motion: { duration: 1.8 },
        reason: 'Measured continuous reveal',
      },
    ]),
  );
});
