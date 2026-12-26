import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createProduction, validateScene } from './production/runtime.mjs';
import { inspectScene, requireDelivery } from './production/inspect.mjs';
import { captionLayout } from './production/render.mjs';
const scene = (extra = {}) => ({
  world: 'farmland',
  duration: 3,
  stability: { version: 1 },
  polish: { version: 1 },
  characters: [{ id: 'nico' }],
  sequence: [{ time: 0, camera: 'wideStoryFollow', focus: 'nico' }],
  ...extra,
});
function aim({ camera }) {
  camera.position.set(0, 1.8, 9);
  camera.lookAt(0, 1.8, 0);
  camera.fov = 50;
}
function sample(doc, check, direct = aim) {
  const p = createProduction(doc, { direct, shadows: false });
  try {
    check(p);
  } finally {
    p.dispose();
  }
}
test('portrait captions keep words and voice timing in readable stable bands', () => {
  const text = 'The visitor stepped closer, but the fresh paint on the frame was already dripping.';
  const d = scene({
    captions: [{ time: 0, clip: 0, text, duration: 2.3, highlight: 'paint' }],
    audio: [{ id: 'voice', time: 0.5, duration: 2.4, kind: 'narration' }],
  });
  const doc = validateScene(d);
  assert.equal(doc.captions[0].time, 0.5);
  assert.ok(doc.captions.length >= 2);
  assert.equal(doc.captions.map((c) => c.text).join(' '), text);
  assert.equal(doc.captions.filter((c) => c.highlight).length, 1);
  assert.ok(Math.abs(doc.captions.at(-1).time + doc.captions.at(-1).duration - 2.8) < 1e-6);
  sample(d, (p) => {
    for (const c of p.doc.captions) {
      const a = captionLayout(p, p.seek(c.time + 0.001));
      assert.ok(a.lines.length <= 2 && a.fontHeight >= 0.03);
      assert.ok(a.y - a.height / 2 >= 0.1 && a.y + a.height / 2 <= 0.79);
      assert.equal(a.y, captionLayout(p, p.seek(c.time + c.duration - 0.001)).y);
      assert.ok(c.text.split(' ').length <= 8);
    }
  });
  assert.throws(() => validateScene({ ...d, polish: { version: 7 } }));
});

test('the performer looks toward a measured prop socket before touching it, then releases cleanly', () => {
  const d = scene({
    props: [
      {
        id: 'art',
        type: 'painting',
        at: [0.63, 1.48, 0.55],
        physical: { anchors: { wet: [0, 0.1, 0] } },
      },
    ],
    sequence: [
      { time: 0, camera: 'wideStoryFollow', focus: 'nico' },
      { time: 0.5, action: 'reach', target: 'art', anchor: 'wet', duration: 1.6, hand: 'R' },
    ],
  });
  sample(d, (p) => {
    const row = p.items.get('nico'),
      node = p.items.get('art').asset.anchors.get('wet');
    const dist = (t) => {
      p.seek(t);
      return row.actor.right.hand
        .getWorldPosition(new Vector3())
        .distanceTo(node.getWorldPosition(new Vector3()));
    };
    const gap = dist(0.44);
    assert.ok(gap > 0.1 && row.eyeTarget?.distanceTo(node.getWorldPosition(new Vector3())) < 1e-5);
    assert.ok(dist(1.25) < 0.02);
    assert.ok(dist(2.5) > 0.1);
    assert.ok(dist(1.25) < 0.02);
  });
});

test('weight and temperament affect anticipation and lift while the grip stays attached', () => {
  function lift(mass, temperament) {
    const d = scene({
      characters: [{ id: 'nico', temperament }],
      props: [{ id: 'pail', type: 'paintBucket', at: [0.44, 0, 0.4], physical: { mass } }],
      sequence: [...scene().sequence, { time: 0.4, action: 'pickUp', duration: 1.6, target: 'pail' }],
    });
    return (() => {
      let result;
      sample(d, (p) => {
        const a = p.items.get('nico'),
          pail = p.items.get('pail');
        p.seek(0.31);
        const before = a.options.lean;
        p.seek(0.96);
        const down = a.options.bounce;
        p.seek(2.25);
        const h = a.actor.right.hand.getWorldPosition(new Vector3());
        assert.ok(h.distanceTo(pail.asset.anchors.get('grip').getWorldPosition(new Vector3())) < 0.03);
        result = { before, down, y: h.y, fingers: a.options.grip };
      });
      return result;
    })();
  }
  const light = lift(0.25, 'quiet'),
    heavy = lift(9, 'bold');
  assert.ok(heavy.y < light.y - 0.04 && heavy.down < light.down);
  assert.ok(heavy.before > light.before && heavy.fingers > light.fingers);
});

test('a crowd reacts in sequence, redirects attention and returns to a resting pose', () => {
  const d = scene({
    crowds: [
      {
        id: 'guests',
        formation: 'groupReaction',
        count: 5,
        time: 0.45,
        at: [-3, 0, -3],
        lookAt: 'nico',
        response: 'surprise',
      },
    ],
  });
  const doc = validateScene(d);
  assert.equal(new Set(doc.characters.slice(1).map((c) => c.temperament)).size, 3);
  assert.ok(doc.sequence.some((e) => e.time > 0 && e.lookAt?.startsWith('guests')));
  assert.ok(doc.sequence.some((e) => e.action === 'stepBack' && e.move));
  assert.ok(doc.sequence.some((e) => e.time > 1 && e.action === 'idle'));
  assert.deepEqual(validateScene(d).sequence, doc.sequence);
});

test('story evidence covers actual hand and prop contact, expression, narration, state and visible part over time', () => {
  const d = scene({
    characters: [{ id: 'nico', emotion: 'stern' }],
    props: [
      {
        id: 'art',
        type: 'painting',
        at: [0.7, 1.53, 0.58],
        physical: { anchors: { wet: [0, 0.05, 0] } },
      },
    ],
    sequence: [
      ...scene().sequence,
      { time: 0.4, action: 'reach', target: 'art', anchor: 'wet', duration: 1.8, hand: 'R' },
      { time: 0.5, actor: 'art', state: 'wet' },
    ],
    audio: [{ id: 'vo', kind: 'narration', time: 0, duration: 2.5 }],
    captions: [{ time: 0, text: 'Wet paint', duration: 2.4 }],
    blueprint: [
      {
        time: 1.16,
        until: 1.46,
        clip: 'vo',
        line: 'paint',
        needs: [
          { id: 'nico', emotion: 'stern' },
          { id: 'art', anchor: 'wet', touchBy: 'nico', hand: 'R', state: 'wet', inFrame: true },
        ],
      },
    ],
  });
  const valid = inspectScene(d, { direct: aim });
  assert.ok(valid.polish.checkpoints >= 9);
  assert.deepEqual(
    valid.polish.findings.filter((f) => f.severity === 'CRITICAL'),
    [],
  );
  const fail = inspectScene(d, {
    direct(f) {
      aim(f);
      if (f.time > 1.24 && f.time < 1.4) f.items.get('art').root.position.x += 0.45;
    },
  });
  assert.ok(fail.polish.findings.some((e) => e.code === 'contact'));
  assert.throws(() => requireDelivery(fail), /contact/);
  const wrong = structuredClone(d);
  wrong.blueprint[0].needs[0].emotion = 'angry';
  wrong.blueprint[0].needs[1].part = 'Wet sheen';
  wrong.blueprint[0].line = 'missing word';
  const issues = inspectScene(wrong, { direct: aim }).polish.findings;
  for (const code of ['expression', 'environment', 'story'])
    assert.ok(
      issues.some((f) => f.code === code),
      code,
    );
});

test('wind is absolute, contact shadows follow grounded feet and reuse their geometry', () => {
  const doc = scene({ polish: { version: 1, wind: 0.65 }, props: [{ type: 'curtain', at: [2, 0, 0] }] });
  sample(doc, (p) => {
    const frame = p.seek(0.2);
    const tree = frame.scene.getObjectByName('canopy');
    const start = tree.instanceMatrix.array.slice();
    const foot = frame.scene.getObjectByName('Contact nico L');
    assert.ok(foot?.visible);
    const cloth = p.items.get('curtain').root.getObjectByName('pleat');
    const angle = cloth.rotation.x;
    assert.equal(foot.geometry, frame.scene.getObjectByName('Contact nico R').geometry);
    p.seek(1.4);
    assert.notDeepEqual(tree.instanceMatrix.array, start);
    assert.notEqual(cloth.rotation.x, angle);
    p.seek(0.2);
    assert.deepEqual(tree.instanceMatrix.array, start);
    assert.equal(cloth.rotation.x, angle);
  });
  assert.throws(() => validateScene(scene({ polish: { version: 1, wind: NaN } })));
});

test('a successful touch leaves a timed paint trace and a missed touch blocks delivery', () => {
  const d = scene({
    props: [
      {
        id: 'art',
        type: 'painting',
        at: [0.63, 1.48, 0.55],
        physical: { anchors: { wet: [0, 0.1, 0] } },
      },
    ],
    sequence: [
      ...scene().sequence,
      {
        time: 0.5,
        action: 'reach',
        target: 'art',
        anchor: 'wet',
        duration: 1.6,
        hand: 'R',
        trace: '#0358aa',
        traceDuration: 0.8,
      },
    ],
  });
  sample(d, (p) => {
    const mark = (t) => p.seek(t).scene.getObjectByName('Contact trace').visible;
    assert.ok(!mark(0.4) && mark(1.4) && !mark(2.4) && mark(1.45));
  });
  d.props[0].at[0] = 4;
  const r = inspectScene(d, { direct: aim });
  assert.ok(r.polish.findings.some((f) => f.code === 'contact'));
  assert.throws(() => requireDelivery(r));
});

test('a curved pour conserves volume, reuses the stream and rejects overflow', () => {
  const d = scene({
    props: [
      { id: 'pot', fill: 0.8 },
      { id: 'cup', at: [0.56, 0.35, 0.6], fill: 0.1 },
    ],
    sequence: [
      ...scene().sequence,
      { time: 0, action: 'pour', target: 'pot', into: 'cup', amount: 0.6, duration: 2 },
    ],
  });
  sample(d, (p) => {
    const stream = p.seek(1).scene.getObjectByName('Pour stream');
    assert.ok(stream.visible && stream.geometry.attributes.position.count > 90);
    const data = stream.geometry.attributes.position.array.slice();
    assert.ok(Math.abs(p.items.get('pot').fill + p.items.get('cup').fill - 0.9) < 0.00001);
    p.seek(1.4);
    assert.notDeepEqual(stream.geometry.attributes.position.array, data);
    p.seek(1);
    assert.deepEqual(stream.geometry.attributes.position.array, data);
  });
  d.props[1].fill = 0.9;
  assert.throws(() => createProduction(d), /capacity/);
});

test('invalidating one edit replans only its connected take, without dropping captions', () => {
  const doc = scene({
    sequence: [
      ...scene().sequence,
      { time: 0.75, camera: 'dialogue', focus: 'nico' },
      { time: 1.5, camera: 'dialogue', focus: 'nico', cut: true, reason: 'New angle' },
    ],
    captions: [
      { time: 0.3, text: 'First', duration: 1 },
      { time: 1.6, text: 'After', duration: 1 },
    ],
  });
  let delta = 0;
  const calls = [];
  sample(
    doc,
    (p) => {
      const before = p.seek(1.7).camera.position.x;
      const slot = captionLayout(p, p.seek(0.6)).y;
      calls.length = 0;
      delta = 0.35;
      p.invalidateCameraPlan(2);
      const after = p.seek(1.7).camera.position.x;
      assert.ok(after > before + 0.1);
      assert.ok(calls.length > 30 && calls.every((t) => t >= 1.5));
      assert.equal(captionLayout(p, p.seek(0.6)).y, slot);
      assert.throws(() => p.invalidateCameraPlan(-2));
    },
    (f) => {
      calls.push(f.time);
      aim(f);
      if (f.time >= 1.5) f.camera.position.x += delta;
    },
  );
});

test('the new template opts into polish and keeps the bell contact during its reaction', async () => {
  const { episode, direct } = await import('./Episode-Flow/main.mjs');
  assert.equal(episode.polish.version, 1);
  const r = inspectScene(episode, { direct });
  assert.ok(r.polish.checkpoints > 3);
  requireDelivery(r);
});

test('detail photography uses bounded focus blur while paper faces keep their mask', () => {
  const doc = scene({
    characters: [],
    props: [{ type: 'painting', at: [0, 1, 0] }],
    sequence: [
      {
        time: 0,
        camera: 'insert',
        focus: 'painting',
        motion: { mode: 'detailInsert', anchor: 'image' },
      },
    ],
  });
  sample(doc, (p) => {
    const f = p.seek(0.5);
    assert.ok(f.camera.userData.aperture > 0 && f.camera.userData.aperture <= 0.32);
    assert.equal(f.lighting.polish, true);
    assert.ok(f.camera.focus > 0.35);
  });
});

test('Filipino searches surface an actionable recipe with a live preset ID', async () => {
  const { catalog } = await import('./AI/catalog.mjs');
  const { search } = await import('./AI/search.mjs');
  const entries = catalog();
  for (const [category, q, id] of [
    ['actions', 'hawakan ang pintura', 'reach'],
    ['formations', 'reaksyon ng mga bisita', 'groupReaction'],
    ['actions', 'magbuhos ng tubig', 'pour'],
    ['actions', 'buhatin ang mabigat', 'lift'],
  ]) {
    const e = search(entries, q, category)[0];
    assert.equal(e?.id, id);
    assert.ok(e.polish?.use && e.polish?.check);
  }
});

test('caption breaks keep a short preposition with its noun', () => {
  const text = 'She checked the fresh paint on the frame.';
  const doc = validateScene(scene({ captions: [{ time: 0, text, duration: 3 }] }));
  assert.equal(doc.captions.at(-1).text, 'on the frame.');
});

test('rendered lighting jumps are reported between nearby samples except across cuts', async () => {
  const { continuityIssues } = await import('./production/look-check.mjs');
  const a = { time: 0.3, metrics: { brightness: 60, saturation: 48, shadows: 22 } };
  const b = { time: 0.55, metrics: { brightness: 42, saturation: 23, shadows: 58 } };
  assert.ok(continuityIssues(a, b, []).length >= 2);
  assert.deepEqual(continuityIssues(a, b, [{ cut: true, time: 0.4 }]), []);
  assert.deepEqual(continuityIssues(a, { ...b, time: 2 }, []), []);
});

test('portrait review shows the paint source, touch, reaction, then a true detail insert', () => {
  const doc = {
    title: 'Studio polish test',
    world: 'farmland',
    duration: 4.5,
    stability: { version: 1 },
    polish: { version: 1, wind: 0.45 },
    characters: [{ id: 'nico', costume: 'student', temperament: 'quiet' }],
    props: [
      { id: 'stand', type: 'table', at: [1.55, 0, 0.345], scale: 0.91 },
      {
        id: 'art',
        type: 'painting',
        scale: 0.76,
        physical: { anchors: { paint: [-0.585, 0.78, 0.07] } },
        place: { relation: 'on', target: 'stand', anchor: 'surface' },
      },
    ],
    sequence: [
      { time: 0, camera: 'dialogue', focus: 'nico', include: ['art'], motion: { mode: 'locked' } },
      {
        time: 0.6,
        action: 'reach',
        target: 'art',
        anchor: 'paint',
        hand: 'R',
        duration: 2,
        trace: '#1888df',
      },
      { time: 2.6, action: 'idle', emotion: 'suspicious' },
      {
        time: 3.1,
        camera: 'insert',
        motion: { mode: 'detailInsert', anchor: 'paint', size: [0.43, 0.32], coverage: 0.64 },
        focus: 'art',
        reason: 'Check the painting',
        cut: true,
      },
    ],
    captions: [
      { time: 0, text: 'Hinawakan niya ang basang pintura.', duration: 3, highlight: 'pintura' },
      { time: 3.12, text: 'Totoo ba?', duration: 1.3 },
    ],
    blueprint: [
      {
        time: 1.5,
        until: 1.8,
        needs: [
          { id: 'art', anchor: 'paint', touchBy: 'nico', hand: 'R', part: 'Trace paint', inFrame: true },
        ],
      },
    ],
  };
  function aim(f) {
    f.camera.position.set(0.55, 1.8, 9);
    f.camera.lookAt(0.8, 1.9, 0);
    f.camera.fov = 46;
  }
  const report = inspectScene(doc, { direct: aim });
  requireDelivery(report);
  assert.equal(report.polish.findings.length, 0);
  assert.equal(report.stability.violations, 0);
});

test('the shot review catches a changed object, rushed action and a caption that reads too quickly', () => {
  const d = scene({
    props: [{ id: 'urn', type: 'box', at: [1.4, 0, 0] }],
    captions: [{ time: 0, duration: 0.25, text: 'Everyone started to run' }],
    sequence: [
      ...scene().sequence,
      { time: 0.1, action: 'wave', duration: 0.09 },
      { time: 0.2, action: 'idle' },
      { time: 0.9, actor: 'urn', state: 'wet' },
      { time: 1.55, actor: 'urn', state: 'dry' },
    ],
    blueprint: [{ time: 1, until: 2, needs: [{ id: 'urn', state: 'wet' }] }],
  });
  const report = inspectScene(d, { direct: aim });
  const issues = report.polish.findings;
  assert.ok(issues.some((f) => f.code === 'objectState' && f.severity === 'CRITICAL'));
  assert.ok(issues.some((f) => f.code === 'timing' && f.severity === 'WARNING'));
  assert.ok(issues.some((f) => f.code === 'acting' && f.severity === 'WARNING'));
  assert.throws(() => requireDelivery(report), /objectState/);
});

test('changing a live beat requires a fresh review and invalid trace configurations are rejected', () => {
  sample(scene(), (p) => {
    const version = p.cameraRevision;
    p.invalidateCameraPlan(0.8);
    assert.ok(p.cameraRevision > version);
  });
  for (const edit of [{ highlight: 'wala' }, { highlight: 'two words' }])
    assert.throws(() => validateScene(scene({ captions: [{ time: 0, text: 'Narito', ...edit }] })));
  assert.throws(() =>
    validateScene(
      scene({
        props: [{ id: 'urn', type: 'box' }],
        sequence: [
          ...scene().sequence,
          {
            action: 'reach',
            time: 1,
            target: 'urn',
            hand: 'R',
            anchor: 'grip',
            duration: 1,
            trace: 'bad',
          },
        ],
      }),
    ),
  );
  assert.throws(() =>
    validateScene(
      scene({ blueprint: [{ time: 0.5, until: 1, needs: [{ id: 'nico', state: 'wet', hand: 'R' }] }] }),
    ),
  );
  assert.throws(() => validateScene(scene({ characters: [{ id: 'nico', temperament: 'loud' }] })));
  assert.throws(() =>
    validateScene(
      scene({
        props: [{ id: 'a', type: 'cup', fill: 0.5 }],
        sequence: [
          ...scene().sequence,
          { time: 0.5, action: 'pour', target: 'a', into: 'a', amount: 0.1 },
        ],
      }),
    ),
  );
});

test('an empty group cannot count as visible evidence, and an active prop change must stay on screen', () => {
  const d = scene({
    props: [{ id: 'clue', type: 'painting', at: [1, 0, 0] }],
    blueprint: [{ time: 1, until: 1.4, needs: [{ id: 'clue', part: 'grip' }] }],
  });
  const result = inspectScene(d, { direct: aim });
  assert.ok(result.polish.findings.some((f) => f.code === 'environment'));
  assert.throws(() => requireDelivery(result), /environment/);
});
