import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Texture, Vector3 } from 'three';
import { library } from './world/kit.mjs';
import { registry } from './production/registry.mjs';
import { prop } from './production/props.mjs';
import { describe } from './production/spatial.mjs';
import { createProduction } from './production/runtime.mjs';

test('a wall painting can be picked up, re-skinned, damaged and rewound without losing its anchors', () => {
  const lib = library(42);
  const art = prop(lib, 'painting');
  const texture = new Texture();
  try {
    for (const key of ['grip', 'attachment', 'leftGrip', 'rightGrip', 'image', 'base'])
      assert.ok(art.anchors.has(key), key);
    const frame = art.anchors.get('image');
    assert.throws(() => art.setArtwork('not a texture'), /texture/i);
    art.setArtwork(texture);
    assert.equal(frame.children[0].material.map, texture);
    art.phase('broken');
    assert.ok(art.root.getObjectByName('broken').visible);
    art.phase('intact');
    assert.equal(art.root.getObjectByName('broken').visible, false);
    assert.equal(art.anchors.get('image'), frame);
    art.setArtwork(null);
    assert.equal(frame.children[0].visible, false);
    assert.throws(() => art.phase('invalid'), /phase/);
  } finally {
    art.dispose();
    texture.dispose();
    lib.dispose();
  }
});

test('all expansion groups build measurable, seekable props with stable anchors and physics', async () => {
  const { objectPack } = await import('./production/object-pack.mjs');
  const lib = library(42),
    groups = new Set();
  try {
    for (const [id, recipe] of objectPack) {
      assert.ok(registry.props.includes(id), id);
      groups.add(recipe.group);
      const asset = prop(lib, id);
      const physical = describe({ asset, root: asset.root, desc: { type: id } });
      assert.ok(
        physical.size.toArray().every((n) => Number.isFinite(n) && n > 0),
        id,
      );
      assert.equal(physical.shape, 'obb');
      for (const key of [
        'grip',
        'base',
        ...(['ceiling', 'wall'].includes(recipe.placement) ? ['attachment'] : []),
      ])
        assert.ok(
          asset.anchors.get(key)?.getWorldPosition(new Vector3()).toArray().every(Number.isFinite),
          id + ' ' + key,
        );
      const sample = (u) => {
        asset.at(2 * u, u);
        const snap = [];
        asset.root.updateMatrixWorld(true);
        asset.root.traverseVisible((o) => {
          if (o.isInstancedMesh) {
            assert.ok(o.instanceMatrix.array.every(Number.isFinite), id);
            snap.push(o.id, ...o.matrixWorld.elements);
          }
        });
        assert.ok(snap.length && snap.every(Number.isFinite), id);
        return snap;
      };
      for (const phase of recipe.phases ?? [null]) {
        if (phase) asset.phase(phase);
        const start = sample(0);
        sample(1);
        assert.deepEqual(sample(0), start, id);
      }
      asset.dispose();
    }
    assert.ok(groups.size >= 15);
    assert.ok(objectPack.size >= 150);
  } finally {
    lib.dispose();
  }
});

test('new props are searchable by role and Filipino terms with a dedicated WebP per object', async () => {
  const { objectPack } = await import('./production/object-pack.mjs');
  const { catalog } = await import('./AI/catalog.mjs');
  const { search } = await import('./AI/search.mjs');
  const { readFileSync } = await import('node:fs');
  const rows = catalog();
  for (const [term, id] of [
    ['larawan ng pamilya', 'familyPortrait'],
    ['plorera', 'vase'],
    ['landscape painting', 'painting'],
    ['sirang upuan', 'brokenChair'],
    ['singsing sa kasal', 'weddingRing'],
  ])
    assert.equal(search(rows, term, 'props')[0]?.id, id, term);
  assert.equal(search(rows, '', 'props', 'wall art').length, 10);
  assert.throws(() => search(rows, '', 'props', 'nonexistent'), /group/i);
  for (const [id, recipe] of objectPack) {
    const item = rows.find((e) => e.category === 'props' && e.id === id);
    assert.equal(item.group, recipe.group);
    assert.equal(item.source, recipe.source);
    assert.equal(item.placement, recipe.placement);
    assert.ok(item.sizeM.every((v) => v > 0));
    assert.equal(item.preview, 'Previews/objects/' + id + '.webp');
    const bytes = readFileSync(new URL(item.preview, import.meta.url));
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', id);
  }
});

test('a mounted painting keeps its identity through cue changes and backward seeks', () => {
  const p = createProduction({
    world: 'lanternCourt',
    duration: 3,
    props: [
      {
        id: 'support',
        type: 'crackedWall',
        yaw: 0.47,
        physical: { anchors: { hook: [0, 0.85, 0.094] } },
      },
      {
        id: 'art',
        type: 'painting',
        place: { relation: 'attached', target: 'support', anchor: 'hook' },
      },
    ],
    sequence: [
      { time: 1, actor: 'art', phase: 'cracked' },
      { time: 2, actor: 'art', phase: 'broken' },
    ],
  });
  try {
    const asset = p.items.get('art').asset;
    for (const [t, phase] of [
      [2.4, 'broken'],
      [1.5, 'cracked'],
      [0, 'intact'],
    ]) {
      p.seek(t);
      const hook = p.items.get('support').asset.anchors.get('hook').getWorldPosition(new Vector3());
      assert.ok(hook.distanceTo(asset.anchors.get('attachment').getWorldPosition(new Vector3())) < 1e-5);
      assert.ok(asset.root.getObjectByName(phase).visible);
    }
  } finally {
    p.dispose();
  }
});

test('breakable artwork shows damaged parts on impact and restores the default on rewind', () => {
  const p = createProduction({
    world: 'lanternCourt',
    duration: 3,
    props: [{ id: 'painting', at: [1, 2, 0], physical: { kind: 'breakable', breakSpeed: 1 } }],
  });
  try {
    const art = p.items.get('painting');
    p.seek(2);
    assert.ok(art.broken);
    assert.ok(art.root.visible && art.root.getObjectByName('broken').visible);
    p.seek(0);
    assert.ok(!art.broken && art.root.getObjectByName('intact').visible);
  } finally {
    p.dispose();
  }
});

test('two-hand carry uses the midpoint of both picture rails and releases from the captured pose', async () => {
  const { handContact } = await import('./production/contacts.mjs');
  const p = createProduction({
    world: 'lanternCourt',
    duration: 3,
    characters: [{ id: 'nico' }],
    props: [{ id: 'painting' }],
    sequence: [
      { actor: 'nico', time: 0, action: 'carry', target: 'painting' },
      { actor: 'nico', time: 1.5, action: 'release', target: 'painting' },
    ],
  });
  try {
    const art = p.items.get('painting'),
      actor = p.items.get('nico');
    p.seek(1.49);
    assert.equal(actor.held.object, art);
    assert.ok(handContact(actor).distance < 0.04, 'hand contact error ' + handContact(actor).distance);
    const held = art.root.position.clone();
    p.seek(1.501);
    assert.ok(held.distanceTo(art.root.position) < 0.04);
    p.seek(2.8);
    assert.ok(art.root.position.y < held.y - 0.1);
    p.seek(1.49);
    assert.ok(art.root.position.distanceTo(held) < 1e-6);
  } finally {
    p.dispose();
  }
});
