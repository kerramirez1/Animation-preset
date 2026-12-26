import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { cast, createCharacter } from './src/index.mjs';
import { createProduction } from './production/runtime.mjs';
import { inspectScene, requireDelivery } from './production/inspect.mjs';
import { validateScene } from './production/plan.mjs';

const v2 = { style: 'hybrid', cutout: { version: 1 } };
const story = (cutout = v2.cutout) => ({
  world: 'farmland',
  duration: 2,
  stability: { version: 1 },
  polish: { version: 1, characters: 'hybrid', cutout },
  characters: [{ id: 'nico' }],
  sequence: [{ time: 0, camera: 'dialogue', focus: 'nico' }],
});
test('only validated, versioned cutout settings opt a hybrid story into depth', () => {
  assert.doesNotThrow(() => validateScene(story()));
  for (const bad of [
    null,
    {},
    { version: 2 },
    { headDepth: NaN },
    { headDepth: Infinity },
    { headDepth: -0.1 },
    { bodyDepth: 0.7 },
    { ink: '#xx0022' },
    { ink: '#ffffff' },
    { maxHeadPitch: 90 },
    { maxHeadYaw: 0 },
    { maxBodyYaw: 26 },
    { foo: 1 },
    { enabled: 1 },
  ]) {
    const value = bad === null || !Object.keys(bad).length ? bad : { version: 1, ...bad };
    assert.throws(() => validateScene(story(value)), /cutout/);
    assert.throws(() => createCharacter('nico', { style: 'hybrid', cutout: value }), /cutout/);
  }
  assert.throws(() => createCharacter('nico', { cutout: v2.cutout }), /cutout/);
});

test('one closed ink backing follows each jaw and releases on last use only', () => {
  const old = [
    undefined,
    { style: 'hybrid' },
    { style: 'hybrid', cutout: { version: 1, enabled: false } },
  ].map((o) => createCharacter('nico', o));
  const actors = ['nico', 'sol', 'bruno', 'nico'].map((id, i) =>
    createCharacter(id, i === 3 ? { ...v2, cutout: { version: 1, headDepth: 0.08 } } : v2),
  );
  try {
    for (const a of old) assert.equal(a.head.getObjectByName('Cutout ink'), undefined);
    for (const a of actors) {
      const back = a.head.getObjectByName('Cutout ink'),
        paper = a.head.getObjectByName('Face surface');
      assert.ok(
        back?.isMesh &&
          !back.castShadow &&
          back.userData.visualOnly &&
          back.material.isMeshBasicMaterial,
      );
      assert.equal(back.parent.children.length, 2);
      assert.equal(paper.material.name, 'Portrait paper');
      const shape = back.geometry.parameters.shapes;
      assert.ok(Math.abs(shape.curves[1].v2.x - 0.489 * 0.815 * a.profile.jaw) < 1e-7);
      assert.ok(
        Math.abs(
          new T.Box3()
            .setFromBufferAttribute(paper.geometry.attributes.position)
            .getSize(new T.Vector3()).z,
        ) < 1e-6,
      );
      const dz = new T.Vector3(0, 0, -1).applyMatrix4(back.matrix).z - back.matrix.elements[14];
      assert.ok(Math.abs(dz + (a === actors[3] ? 0.08 : 0.1)) < 1e-6);
    }
    const b = actors[0].head.getObjectByName('Cutout ink'),
      c = actors[3].head.getObjectByName('Cutout ink');
    assert.equal(b.geometry, c.geometry);
    assert.equal(b.material, c.material);
    let released = 0;
    for (const asset of [b.material, b.geometry]) asset.addEventListener('dispose', () => released++);
    for (const a of actors.slice(0, 3)) a.dispose();
    assert.equal(released, 0);
    actors[3].dispose();
    assert.equal(released, 2);
  } finally {
    for (const a of [...old, ...actors]) a.dispose();
  }
});

function camera(ortho = false, x = 0, y = 2.1, z = 7) {
  const c = ortho
    ? new T.OrthographicCamera(-1.5, 1.5, 8 / 3, -8 / 3, 0.01, 200)
    : new T.PerspectiveCamera(38, 9 / 16, 0.01, 200);
  c.position.set(x, y, z);
  c.lookAt(0, 1.9, 0);
  c.updateMatrixWorld(true);
  return c;
}
function project(a, c) {
  const back = a.head.getObjectByName('Cutout ink');
  const p = (x, z) =>
    new T.Vector3(x, 0, z)
      .applyMatrix4(back.matrixWorld)
      .project(c)
      .multiply(new T.Vector3(9 / 16, 1, 0));
  const width = p(0.489, 0).distanceTo(p(-0.489, 0));
  return p(0, -1).sub(p(0, 0)).divideScalar(width);
}
test('neutral and eight projected directions survive mirrors, arcs, moving parents and both lenses', () => {
  for (const id of ['nico', 'sol', 'bruno']) {
    const a = createCharacter(id, v2);
    try {
      const stage = new T.Group();
      stage.add(a.root);
      stage.rotation.y = 0.32;
      a.root.rotation.y = -0.59;
      for (const c of [
        camera(),
        camera(false, 2, 4, 3.8),
        camera(false, -2.5, 0.8, 9),
        camera(true, 2, 4),
      ])
        for (const facing of [1, -1])
          for (const x of [0, 1, -1])
            for (const y of [0, 1, -1]) {
              a.pose({ headTurn: x, nod: y, facing, bodyTurn: -0.4, shapeSeed: 4 }).faceCamera(c);
              const d = project(a, c);
              assert.ok(x ? d.x * x * facing < -0.017 : Math.abs(d.x) < 0.002, id + ' x ' + [x, y, d.x]);
              assert.ok(y ? d.y * y > 0.014 : Math.abs(d.y) < 0.002, id + ' y ' + [x, y, d.y]);
              assert.ok(d.length() < 0.05);
            }
    } finally {
      a.dispose();
    }
  }
});

test('a body turn extends just one subtle garment hull and leaves grips, eye animation and the head independent', () => {
  const a = createCharacter('sol', v2),
    c = camera();
  try {
    for (const facing of [-1, 1]) {
      let before;
      for (const bodyTurn of [0, 1, -1]) {
        a.pose({ bodyTurn, headTurn: 0, facing, gripR: [0.45, 1, 0.35] }).faceCamera(c);
        const shift = a.garment.outline.userData.edgeNDC;
        assert.ok(shift?.isVector2);
        assert.ok(bodyTurn === 0 ? shift.length() < 1e-7 : shift.x * bodyTurn * facing < 0);
        assert.ok(project(a, c).length() < 1e-6);
        const state = [...a.right.hand.position.toArray(), ...a.left.foot.position.toArray()];
        if (before) assert.deepEqual(state, before);
        before = state;
      }
    }
    for (const expression of ['neutral', 'wink', 'shock']) {
      let previous;
      for (const t of [0, 1.715, 0.2]) {
        a.pose({ t, expression, gaze: t - 1, talk: t % 1, nod: -0.75, headTurn: 0.8 })
          .faceCamera(c)
          .aimEyes(new T.Vector3(t, 1, 2));
        const state = project(a, c).toArray();
        if (previous) assert.deepEqual(state, previous);
        previous = state;
      }
    }
  } finally {
    a.dispose();
  }
});

test('independent head cues ease on one clock through interrupted turns and shutter seeks', () => {
  const doc = story();
  doc.sequence.push(
    { time: 0.1, actor: 'nico', headTurn: 1, nod: -1, fade: 0.6 },
    { time: 0.42, actor: 'nico', headTurn: -1, nod: 0.6, fade: 0.45 },
  );
  let reference;
  for (const fps of [24, 30, 60]) {
    doc.fps = fps;
    const p = createProduction(doc, {
      shadows: false,
      direct: ({ camera, time }) => {
        camera.position.set(Math.sin(time), 2, 7);
        camera.lookAt(0, 1.9, 0);
      },
    });
    try {
      const read = (t) => {
        const f = p.seek(t);
        const a = p.items.get('nico').actor;
        return project(a, f.camera).toArray();
      };
      const start = read(0.1),
        mid = read(0.415),
        end = read(1);
      assert.ok(
        Math.abs(start[1]) < 1e-6 &&
          mid[0] < -0.008 &&
          mid[1] < -0.006 &&
          end[0] > 0.017 &&
          end[1] > 0.008,
      );
      assert.ok(Math.abs(read(0.421)[0] - mid[0]) < 0.001);
      for (const t of [1.6, 0.08, 0.415, 0.9, 0.115, 1.39]) read(t);
      assert.deepEqual(read(0.415), mid);
      if (reference) assert.ok(Math.hypot(mid[0] - reference[0], mid[1] - reference[1]) < 1e-5);
      reference = mid;
    } finally {
      p.dispose();
    }
  }
  doc.sequence[1].headTurn = -2;
  assert.throws(() => validateScene(doc), /headTurn/);
});

test('projected front rim stays balanced and lower rim survives perspective at phone sizes', () => {
  const a = createCharacter('nico', v2);
  try {
    for (const z of [3, 5, 7, 11, 18]) {
      const c = camera(false, 0, 1.96, z);
      function span(name) {
        const m = a.head.getObjectByName(name),
          pos = m.geometry.attributes.position;
        const box = new T.Box3();
        for (let i = 0; i < pos.count; i++)
          box.expandByPoint(
            new T.Vector3()
              .fromBufferAttribute(pos, i)
              .applyMatrix4(m.matrixWorld)
              .project(c)
              .multiply(new T.Vector3(180, 320, 1)),
          );
        return box;
      }
      function chin(nod) {
        a.pose({ nod }).faceCamera(c);
        const b = span('Cutout ink'),
          f = span('Face surface'),
          w = b.max.x - b.min.x;
        const edge = f.min.y - b.min.y;
        assert.ok(edge >= 1 && edge / w < 0.08);
        if (!nod)
          assert.ok(
            edge / w > 0.02 && edge / w <= 0.041 && Math.abs(edge - b.max.y + f.max.y) < 0.003 * w,
          );
        return edge / w;
      }
      assert.ok(chin(-1) - chin(0) > (z === 3 ? 0.012 : 0.018));
    }
  } finally {
    a.dispose();
  }
});

test('inspection and export reject detached ink, reversed depth, lost accessories and hidden paper', () => {
  const doc = story();
  doc.duration = 0.4;
  doc.characters[0].accessories = ['helmet', 'glasses'];
  const result = inspectScene(doc, {
    direct({ items, camera, time }) {
      camera.position.set(0, 2, 8);
      camera.lookAt(0, 1.8, 0);
      const a = items.get('nico').actor;
      const back = a.head.getObjectByName('Cutout ink');
      if (!back) return;
      if (back.parent.children.length === 2) back.parent.add(back.clone());
      back.matrix.elements[10] = -0.1;
      a.head.getObjectByName('Headgear').position.x = 0.81;
      a.head.getObjectByName('Face surface').visible = false;
    },
  });
  const issues = result.polish.findings;
  for (const code of ['cutoutOutline', 'cutoutDepth', 'cutoutAccessory', 'cutoutFace'])
    assert.ok(
      issues.some((f) => f.code === code && f.id === 'nico' && f.expected && f.repair),
      code,
    );
  assert.throws(() => requireDelivery(result), /cutout/);
});

test('new episodes inherit cutout, inspect projected thickness and keep the actual bell grip stable', async () => {
  const { episode, direct } = await import('./Episode-Flow/main.mjs');
  assert.equal(episode.polish.cutout?.version, 1);
  const r = inspectScene(episode, { direct });
  assert.ok(r.polish.cutout.samples >= episode.duration * episode.fps);
  assert.ok(r.polish.cutout.maxShift > 0.005 && r.polish.cutout.minRim360 >= 0.9);
  requireDelivery(r);
});

test('live cast x costume matrix keeps both mirrored eyes and the shared shell in crowd detail', async () => {
  const { costumes, dress } = await import('./production/appearance.mjs');
  const { library } = await import('./world/kit.mjs');
  const lib = library(42),
    c = camera(false, 1.8, 2.5);
  let count = 0;
  try {
    for (const profile of cast)
      for (const costume of costumes) {
        const a = createCharacter(profile.id, { ...v2, costume, detail: 'crowd' });
        const undress = dress(lib, a, costume, []);
        try {
          for (const facing of [-1, 1]) {
            a.animate(0.48, 'listen', {
              bodyTurn: 0.83,
              headTurn: 0.74,
              blink: 0,
              expression: 'shock',
              facing,
            }).faceCamera(c);
            const g = a.garment;
            assert.ok(
              g.surface.material.map.image.data.length &&
                g.surface.matrix.equals(g.outline.matrix) &&
                g.outline.visible,
            );
            assert.ok(project(a, c).x * facing < -0.01, profile.id + '/' + costume);
            const eyes = a.head.getObjectsByProperty('name', 'Eye socket');
            assert.equal(eyes.length, 2);
            for (const eye of eyes) {
              let visible = false;
              eye.traverseVisible((n) => {
                if (n.isMesh && n.material.visible) visible = true;
              });
              assert.ok(visible);
            }
          }
          count++;
        } finally {
          undress();
          a.dispose();
        }
      }
  } finally {
    lib.dispose();
  }
  assert.equal(count, cast.length * costumes.length);
});
test('action samples, grips and planted feet stay put through camera arcs and costume changes', async () => {
  const { bodyShapes } = await import('./src/costumes.mjs');
  const { portraits } = await import('./src/lantern.mjs');
  const actions = [
    'holdOneHand',
    'holdTwoHands',
    'pickUp',
    'give',
    'receive',
    'drink',
    'eat',
    'think',
    'facepalm',
    'usePhone',
    'point',
    'reach',
    'sitDown',
    'standUp',
    'lieDown',
    'wakeUp',
    'kneel',
    'bendOver',
    'fall',
    'getUp',
    'walk',
    'run',
    'jump',
    'carry',
  ];
  const point = (n) => n.getWorldPosition(new T.Vector3());
  const cams = [camera(false, -3, 4), camera(false, 3, 0.9), camera(true)];
  for (const [i, profile] of cast.entries()) {
    const a = createCharacter(profile.id, {
      ...v2,
      portrait: portraits[i],
      bodyShape: bodyShapes[i % bodyShapes.length],
    });
    const prop = new T.Group(),
      detach = a.attach('R', prop);
    try {
      for (const action of actions)
        for (const [k, t] of [0.03, 0.38, 0.78].entries()) {
          a.animate(t, action, { facing: i % 2 ? 1 : -1, bodyTurn: k - 1 });
          const nodes = [prop, a.left.hand, a.right.hand, a.left.foot, a.right.foot];
          const prior = nodes.map(point);
          a.faceCamera(cams[k]);
          nodes.forEach((n, j) => assert.ok(prior[j].distanceTo(point(n)) < 1e-6));
          assert.ok(Number.isFinite(project(a, cams[k]).length()));
        }
    } finally {
      detach();
      a.dispose();
    }
  }
});

test('search and visual catalog connect Filipino and English terms to the cutout guide and comparison', async () => {
  const { catalog } = await import('./AI/catalog.mjs');
  const { search } = await import('./AI/search.mjs');
  const { validate, artifacts } = await import('./AI/generate.mjs');
  const rows = catalog();
  for (const category of ['characters', 'costumes'])
    for (const term of [
      'cutout',
      'directional outline',
      'makapal na outline',
      'lingon',
      'tingala',
      'yuko',
      'head depth',
      'body depth',
      'dark backing',
      'side thickness',
      'illustrated character',
      '2.5D character',
    ]) {
      const hit = search(rows, term, category)[0];
      assert.equal(hit?.hybrid.cutout.guide, 'AI/CUTOUT-DEPTH.md', term);
    }
  assert.deepEqual(validate(rows), []);
  const html = artifacts(rows).get('Previews/index.html');
  assert.match(html, /Cutout-Review\/Directions.jpg/);
  const copy = structuredClone(rows);
  delete copy.find((e) => e.category === 'characters').hybrid.cutout;
  assert.ok(validate(copy).some((e) => /cutout/i.test(e)));
});

test('mirror and temporal faults are visible at the final camera', () => {
  const doc = story();
  doc.duration = 0.8;
  doc.sequence.push({ time: 0, actor: 'nico', direction: 'left', headTurn: 1, fade: 0.28 });
  const result = inspectScene(doc, {
    direct({ camera, items, time }) {
      camera.position.set(1, 2, 8);
      camera.lookAt(0, 1.8, 0);
      const actor = items.get('nico').actor;
      actor.head.getObjectByName('Cutout ink').matrix.elements[8] =
        time >= 0.45 && time < 0.49 ? -0.07 : 0;
    },
  });
  for (const code of ['cutoutMirror', 'cutoutTemporal'])
    assert.ok(
      result.polish.findings.some((f) => f.code === code),
      JSON.stringify(result.polish.findings),
    );
});
test('motion bounds exclude decorative ink geometry from the authored path', async () => {
  const { motionBounds } = await import('./src/index.mjs');
  const a = createCharacter('nico', v2);
  try {
    const normal = motionBounds(a, 'walk', 1, 3);
    a.head.getObjectByName('Cutout ink').matrix.elements[12] = 12;
    assert.ok(motionBounds(a, 'walk', 1, 3).equals(normal));
  } finally {
    a.dispose();
  }
});

test('cutout validation blocks the frame writer before any output even on a plain hybrid scene', async () => {
  const { renderFrames } = await import('./production/render.mjs');
  const doc = story();
  doc.duration = 0.3;
  const p = createProduction(doc, {
    shadows: false,
    direct({ items, camera }) {
      camera.position.set(0, 2, 8);
      camera.lookAt(0, 1.8, 0);
      items.get('nico').actor.head.getObjectByName('Cutout ink').visible = false;
    },
  });
  let emitted = 0;
  try {
    await assert.rejects(
      renderFrames(p, 9 / 16, () => emitted++),
      /cutoutOutline/,
    );
    assert.equal(emitted, 0);
  } finally {
    p.dispose();
  }
});

test('handoff ownership, hugs and replanning preserve the original contacts on both sides of a turn', () => {
  const doc = {
    ...story(),
    world: 'lanternCourt',
    duration: 3.6,
    characters: [
      { id: 'nico', at: [-0.45, 0, 0] },
      { id: 'vera', at: [0.45, 0, 0] },
    ],
    props: [{ id: 'apple', at: [0, 1, 0.4] }],
    sequence: [
      ...story().sequence,
      {
        time: 0,
        actor: 'nico',
        action: 'give',
        target: 'apple',
        handoff: 'vera',
        duration: 2,
        bodyTurn: 0.45,
      },
      { time: 0, actor: 'vera', bodyTurn: -0.5 },
      { time: 2, actor: 'vera', action: 'release', target: 'apple' },
      { time: 2, actor: 'nico', action: 'hug', target: 'vera', duration: 1.6 },
    ],
  };
  const p = createProduction(doc, { shadows: false });
  try {
    const point = (n) => n.getWorldPosition(new T.Vector3());
    const n = p.items.get('nico'),
      v = p.items.get('vera'),
      fruit = p.items.get('apple');
    const read = (t) => {
      const f = p.seek(t);
      return {
        grip: point(fruit.asset.anchors.get('grip')),
        shift: project(v.actor, f.camera),
        cam: f.camera.matrixWorld.clone(),
      };
    };
    const before = read(1.199999),
      after = read(1.2);
    assert.ok(before.grip.distanceTo(after.grip) < 0.001);
    assert.equal(v.held.object, fruit);
    assert.ok(after.grip.distanceTo(point(v.actor.left.hand)) < 0.002);
    read(2.8);
    assert.ok(point(n.actor.right.hand).distanceTo(point(v.actor.left.hand)) < 0.03);
    p.invalidateCameraPlan(0.6);
    assert.deepEqual(read(1.199999), before);
    assert.equal(n.held.object, fruit);
  } finally {
    p.dispose();
  }
});

test('putting on and removing headgear preserves glasses, hair and mirrored socket clearance', async () => {
  const { dress } = await import('./production/appearance.mjs');
  const { library } = await import('./world/kit.mjs');
  const lib = library(42),
    a = createCharacter('sol', v2),
    c = camera();
  try {
    for (const facing of [-1, 1]) {
      a.pose({ headTurn: 0.95, nod: -0.8, facing }).faceCamera(c);
      const release = dress(lib, a, 'original', ['hat', 'glasses']);
      try {
        const hat = a.head.getObjectByName('Headgear');
        assert.ok(hat.visible && !a.headwear.visible);
        const glasses = a.head.getObjectByName('Wardrobe');
        const center = a.head.worldToLocal(
          new T.Box3().setFromObject(glasses).getCenter(new T.Vector3()),
        );
        assert.ok(center.z > 0.18 && center.z < 0.29, 'bridge z=' + center.z);
      } finally {
        release();
      }
      assert.ok(a.headwear.visible);
      assert.equal(a.head.getObjectByName('Headgear'), undefined);
    }
  } finally {
    a.dispose();
    lib.dispose();
  }
});
