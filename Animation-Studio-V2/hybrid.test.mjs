import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { cast, createCharacter } from './src/index.mjs';
import { createProduction } from './production/runtime.mjs';
import { inspectScene, requireDelivery } from './production/inspect.mjs';
import { validateScene } from './production/plan.mjs';

const hybrid = { style: 'hybrid' };

test('empty eye sockets fail review even when the portrait is still facing the lens', () => {
  const report = inspectScene(story({ duration: 1 }), {
    direct({ items, camera }) {
      camera.position.set(0, 2.5, 8);
      camera.lookAt(0, 2, 0);
      const eye = items.get('nico').actor.head.getObjectByName('Eye socket');
      eye.traverse((node) => {
        if (node.isMesh) node.visible = false;
      });
    },
  });
  assert.ok(report.polish.findings.some((f) => f.code === 'face' && f.severity === 'CRITICAL'));
});

test('automatic blinks and earrings follow the episode clock across action changes', () => {
  const actor = createCharacter('sol', hybrid);
  try {
    const read = (localTime) => {
      actor.animate(localTime, 'idle', { episodeTime: 1.465, tilt: 0, expression: 'shock' });
      const socket = actor.head.getObjectByName('Eye socket');
      const visible = [];
      socket.traverseVisible((n) => {
        if (n.isMesh) visible.push(n.scale.y);
      });
      return [actor.head.getObjectByName('Earring').rotation.x, ...visible];
    };
    assert.deepEqual(read(1.465), read(0));
  } finally {
    actor.dispose();
  }
});

test('wide eyes close to solid ink at phone size, including mirrored blinks and directed gaze', () => {
  for (const id of ['bruno', 'aya']) {
    const actor = createCharacter(id, hybrid);
    try {
      for (const blink of [0, 0.65, 0.98, 1, 0]) {
        actor.animate(0.7, 'talk', { expression: 'shock', blink, facing: -1, bodyTurn: 0.78 });
        actor.faceCamera(camera());
        actor.aimEyes(new T.Vector3(1, 1, 1));
        for (const eye of actor.head.getObjectsByProperty('name', 'Eye socket')) {
          const ink = new T.Box3();
          eye.traverseVisible((part) => {
            if (part.isMesh && part.material.color.r < 0.1) ink.expandByObject(part);
          });
          assert.ok(ink.getSize(new T.Vector3()).y >= 0.018, id + ' blink ' + blink);
          if (blink > 0.9) {
            let white = false;
            eye.traverseVisible((n) => {
              if (n.isMesh && n.material.color.r > 0.1) white = true;
            });
            assert.equal(white, false, 'no exposed sclera during a closed blink');
          }
        }
      }
    } finally {
      actor.dispose();
    }
  }
});
const at = (node) => node.getWorldPosition(new T.Vector3());
function camera(x = 0, y = 1.5, z = 6) {
  const c = new T.PerspectiveCamera(40, 9 / 16, 0.01, 100);
  c.position.set(x, y, z);
  c.lookAt(0, 1.4, 0);
  c.updateMatrixWorld();
  return c;
}

const story = (overrides = {}) => ({
  world: 'farmland',
  duration: 2,
  stability: { version: 1 },
  polish: { version: 1, characters: 'hybrid' },
  characters: [{ id: 'nico' }],
  sequence: [{ time: 0, camera: 'dialogue', focus: 'nico' }],
  ...overrides,
});

test('the episode routes outfits and shapes through one shell, retaining prop anchors and crowd detail', () => {
  const doc = story({
    characters: [
      { id: 'nico', costume: 'businessSuit', bodyShape: 'slim' },
      { id: 'sol', at: [1, 0, 0] },
      { id: 'ben', costume: 'businessSuit', bodyShape: 'heavy', at: [-1, 0, 0] },
    ],
    crowds: [{ id: 'guests', formation: 'groupReaction', at: [3, 0, -4], count: 2 }],
  });
  const p = createProduction(doc, { shadows: false });
  try {
    p.seek(0.2);
    const wear = (id) => p.items.get(id).actor.garment;
    const span = (g) => new T.Box3().setFromObject(g.surface).getSize(new T.Vector3()).x;
    assert.ok(span(wear('ben')) > span(wear('nico')));
    assert.ok(
      wear('guests_1').surface.geometry.attributes.position.count <
        wear('nico').surface.geometry.attributes.position.count,
    );
    assert.ok(wear('sol').anchors.has('wrench'));
    assert.ok(wear('nico').anchors.has('tie'));
    assert.notEqual(wear('sol').surface.material.map, wear('nico').surface.material.map);
    assert.equal(
      p.items.get('nico').actor.torso.children.filter((c) => c.name === 'Wardrobe').length,
      0,
    );
  } finally {
    p.dispose();
  }
  assert.throws(
    () => validateScene(story({ characters: [{ id: 'nico', bodyShape: 'other' }] })),
    /bodyShape/,
  );
  assert.throws(
    () => validateScene(story({ polish: { version: 1, characters: 'wrong' } })),
    /characters/,
  );
});

test('a turn leads with the eyes and preserves the same contacts on camera arcs and reverse seeks', () => {
  const doc = story({
    characters: [{ id: 'nico', costume: 'businessSuit' }],
    sequence: [
      ...story().sequence,
      { actor: 'nico', time: 0.2, bodyTurn: 1, fade: 0.44 },
      { actor: 'nico', time: 1.3, bodyTurn: -0.8, fade: 0.42 },
    ],
  });
  const p = createProduction(doc, { shadows: false });
  try {
    const a = p.items.get('nico').actor,
      g = a.garment;
    const read = (t) => {
      p.seek(t);
      a.faceCamera(camera());
      const socket = a.head.getObjectByName('Eye socket');
      return [
        socket.position.x,
        g.surface.parent.rotation.y,
        a.head.rotation.y,
        g.anchors.get('tie').rotation.z,
      ];
    };
    const before = read(0.1),
      lead = read(0.26),
      end = read(0.92);
    assert.ok(lead[0] > before[0] + 0.015 && Math.abs(lead[1] - before[1]) < 0.001);
    assert.ok(end[1] > 0.35 && end[1] <= 0.437 && end[2] > 0.075 && end[2] < 0.212);
    const hand = at(a.right.hand),
      foot = at(a.left.foot);
    a.faceCamera(camera(3));
    assert.ok(g.surface.parent.rotation.y < end[1]);
    assert.ok(hand.distanceTo(at(a.right.hand)) < 1e-6 && foot.distanceTo(at(a.left.foot)) < 1e-6);
    assert.ok(read(1.85)[1] < -0.2);
    assert.deepEqual(read(0.92), end);
    assert.notEqual(end[3], lead[3]);
  } finally {
    p.dispose();
  }
  assert.throws(
    () =>
      validateScene(
        story({ sequence: [...story().sequence, { time: 0.5, actor: 'nico', bodyTurn: 1.1 }] }),
      ),
    /bodyTurn/,
  );
});

test('the full wardrobe, two portraits and every cast member keep a valid outline and anchored moving parts', async () => {
  const { costumes } = await import('./production/appearance.mjs');
  const poses = ['walk', 'idle', 'talk', 'run', 'standUp', 'getUp', 'holdOneHand', 'reach', 'jump'];
  const options = [
    ...cast.map((a) => [a.id, {}]),
    ...costumes.map((costume) => ['nico', { costume }]),
    ...['jade', 'ember'].map((portrait) => ['sol', { portrait }]),
  ];
  for (const [i, [model, variant]] of options.entries()) {
    const a = createCharacter(model, { ...hybrid, ...variant });
    try {
      a.animate(0.3, poses[i % poses.length], { facing: i % 2 ? -1 : 1, bodyTurn: 0.78 });
      a.faceCamera(camera(-2, 2));
      const g = a.garment;
      const bounds = new T.Box3().setFromObject(g.surface);
      assert.ok(!bounds.isEmpty() && Number.isFinite(bounds.max.y), model);
      assert.ok(g.outline.parent === g.surface.parent && g.surface.material.map.image.data.length > 0);
      assert.ok(a.left.arm.material.isMeshBasicMaterial && a.right.leg.material.isMeshBasicMaterial);
      assert.equal(a.head.getObjectsByProperty('name', 'Eye socket').length, 2);
      if (variant.portrait) assert.ok(g.anchors.has('tails'));
      if (model === 'remy') assert.ok(g.anchors.has('cape'));
    } finally {
      a.dispose();
    }
  }
});

test('story review flags broken clothing, buried hands, missing ink, UV, shading and jumps before delivery', () => {
  const doc = story({ duration: 1 });
  const result = inspectScene(doc, {
    direct({ items, time, camera }) {
      camera.position.set(0, 1.5, 6);
      camera.lookAt(0, 1.4, 0);
      const actor = items.get('nico').actor;
      const { surface, outline } = actor.garment;
      outline.visible = time < 0.45;
      if (time > 0.3) {
        surface.geometry.attributes.uv.setX(12, 2.5);
        surface.geometry.attributes.uv.needsUpdate = true;
        surface.material.roughness = 0.15;
        surface.position.x = 0.07;
        actor.right.hand.position.set(0, actor.profile.legs + 0.35, 0);
      }
      surface.scale.x = time > 0.6 ? 0.12 : 1;
    },
  });
  const codes = result.polish.findings.map((f) => f.code);
  for (const expected of [
    'outline',
    'uv',
    'shading',
    'clothing',
    'limbIntersection',
    'silhouette',
    'temporal',
  ])
    assert.ok(codes.includes(expected), expected + ' missing from ' + codes);
  assert.throws(() => requireDelivery(result), /blocked delivery/);
});

test('new story template keeps its bell grip through the hybrid turn and clean review', async () => {
  const { episode, direct } = await import('./Episode-Flow/main.mjs');
  assert.equal(episode.polish.characters, 'hybrid');
  assert.ok(episode.sequence.some((e) => e.bodyTurn));
  const result = inspectScene(episode, { direct });
  assert.equal(result.physics.status, 'PASS');
  assert.deepEqual(result.polish.findings, []);
  requireDelivery(result);
});

test('agents can find a hybrid outfit by action, see its anchor and open the matching guide and preview', async () => {
  const { catalog } = await import('./AI/catalog.mjs');
  const { search } = await import('./AI/search.mjs');
  const rows = catalog();
  const sol = search(rows, 'mekaniko liyabe', 'characters')[0];
  assert.equal(sol.id, 'sol');
  assert.ok(sol.hybrid.parts.includes('wrench'));
  const suit = search(rows, 'pormal na kurbata', 'costumes')[0];
  assert.equal(suit.id, 'businessSuit');
  assert.equal(suit.hybrid.guide, 'AI/HYBRID-CHARACTERS.md');
  for (const e of rows.filter((r) => ['characters', 'costumes'].includes(r.category))) {
    assert.match(e.hybrid.sheet, /^Previews\/Hybrid-/);
    assert.match(e.hybrid.use, /bodyTurn/);
  }
});

test('the running arm clears the shirt and the earring, hem and tie settle deterministically', () => {
  const doc = story({
    characters: [{ id: 'sol' }],
    sequence: [
      { camera: 'dialogue', focus: 'sol', time: 0 },
      { time: 0, actor: 'sol', action: 'walk', bodyTurn: 0 },
      { time: 1, actor: 'sol', action: 'run', bodyTurn: 0.63 },
    ],
  });
  const r = inspectScene(doc, {
    direct({ camera, time }) {
      camera.position.set(Math.sin(time) * 2, 1.8, 6.2);
      camera.lookAt(0, 1.5, 0);
    },
  });
  assert.deepEqual(
    r.polish.findings.filter((f) => f.code === 'limbIntersection'),
    [],
  );
  const a = createCharacter('sol', hybrid);
  try {
    const read = (t) => {
      a.animate(t, 'run');
      return [a.head.getObjectByName('Earring').rotation.x, a.garment.surface.rotation.z];
    };
    const first = read(0.24),
      later = read(0.44);
    assert.notEqual(first[0], later[0]);
    assert.notEqual(first[1], later[1]);
    assert.deepEqual(first, read(0.24));
  } finally {
    a.dispose();
  }
});

test('a helmet has an ink brim and never erases a mirrored face, while wet fabric stays matte', () => {
  const doc = story({
    characters: [{ id: 'sol', costume: 'engineer', state: 'wet', accessories: ['backpack'] }],
    sequence: [{ time: 0, camera: 'dialogue', focus: 'sol', actor: 'sol', direction: 'left' }],
  });
  const p = createProduction(doc, { shadows: false });
  try {
    p.seek(0.3);
    const actor = p.items.get('sol').actor;
    const gear = actor.head.getObjectByName('Headgear');
    assert.ok(gear.getObjectByName('Ink brim'));
    assert.equal(actor.garment.surface.material.roughness, 1);
    assert.equal(actor.head.getObjectsByProperty('name', 'Eye socket').length, 2);
    assert.ok(actor.torso.getObjectByName('Backpack'));
  } finally {
    p.dispose();
  }
});

test('rounded shirt has depth, a continuous rim and visible reusable clothing art', () => {
  const classic = createCharacter('nico'),
    a = createCharacter('nico', hybrid),
    b = createCharacter('nico', hybrid);
  try {
    assert.equal(classic.garment, undefined);
    assert.ok(a.garment, 'expected curved clothing');
    const { surface, outline } = a.garment;
    const size = new T.Box3().setFromObject(surface).getSize(new T.Vector3());
    assert.ok(size.z > 0.32 && size.z < size.x && size.y > 0.8);
    assert.ok(outline.visible && outline.material.side === T.BackSide && !outline.castShadow);
    const map = surface.material.map;
    assert.equal(map, b.garment.surface.material.map);
    assert.ok(map.image.width >= 512 && new Set(map.image.data).size > 12);
    assert.equal(surface.geometry, b.garment.surface.geometry);
    let disposed = 0;
    map.addEventListener('dispose', () => disposed++);
    a.dispose();
    assert.equal(disposed, 0);
    b.dispose();
    assert.equal(disposed, 1);
  } finally {
    a.dispose();
    b.dispose();
    classic.dispose();
  }
});
