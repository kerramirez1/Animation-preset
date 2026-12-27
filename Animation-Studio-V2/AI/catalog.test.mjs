import test from 'node:test';
import assert from 'node:assert/strict';
import { registry } from '../production/registry.mjs';

test('catalog covers the live registry with sources, actual prop anchors and interaction constraints', async () => {
  const { catalog } = await import('./catalog.mjs');
  const entries = catalog();
  for (const [category, ids] of Object.entries(registry))
    assert.deepEqual(
      entries.filter((e) => e.category === category).map((e) => e.id),
      ids,
    );
  const get = (cat, id) => entries.find((e) => e.id === id && e.category === cat);
  assert.equal(get('worlds', 'sinkingShipInterior').source, 'world/below-deck.mjs');
  assert.equal(get('props', 'mango').source, 'production/food.mjs');
  assert.deepEqual(get('props', 'katana').anchors.sort(), ['grip', 'guard', 'tip']);
  assert.equal(get('actions', 'highFive').aliasOf, 'wave');
  assert.deepEqual(get('actions', 'chop').requires.link, ['choppingBoard']);
  assert.ok(get('props', 'kitchenKnife').actions.includes('chop'));
  assert.equal(get('characters', 'aya').preview, 'portraits/aya.png');
  assert.ok(get('worlds', 'dirtyKitchen').cleanProps.includes('riceCooker'));
  assert.ok(!get('dressing', 'clean').compatibleWorlds.includes('forest'));
});

test('Filipino and English queries distinguish sets, vehicles, props and moves', async () => {
  const { catalog } = await import('./catalog.mjs');
  const { search } = await import('./search.mjs');
  const rows = catalog();
  for (const query of [
    'loob ng barko',
    'Unti-unting pinapasok ng tubig ang loob ng barko',
    'flooding inside ship',
  ])
    assert.equal(search(rows, query, 'worlds')[0]?.id, 'sinkingShipInterior');
  assert.equal(search(rows, 'timbangan', 'props')[0]?.id, 'weighingScale');
  assert.equal(search(rows, 'kutsilyo sa kusina', 'props')[0]?.id, 'kitchenKnife');
  assert.equal(search(rows, 'dalawang kausap', 'cameras')[0]?.id, 'twoCharacterTracking');
  assert.equal(search(rows, 'sailingShip', 'vehicles')[0]?.category, 'vehicles');
  assert.equal(search(rows, 'highFive')[0]?.aliasOf, 'wave');
  assert.deepEqual(search(rows, 'zzz-walang-match-zzz'), []);
  assert.throws(() => search(rows, 'door', '__proto__'), /category/);
});

test('generated index reports invalid IDs, stale output, missing links and incompatible wiring', async () => {
  const { catalog } = await import('./catalog.mjs');
  const { artifacts, validate, stale } = await import('./generate.mjs');
  const entries = catalog();
  const files = artifacts(entries);
  const index = JSON.parse(files.get('AI/PRESET-INDEX.json'));
  assert.equal(index.workflow, 33);
  assert.equal(index.authoring.cameraPlan, 'AI/CAMERA-PLAN.md');
  assert.equal(index.authoring.cameraPlanTemplate, 'AI/CAMERA-PLAN-TEMPLATE.md');
  assert.equal(index.cameraDirection.source, 'user');
  assert.equal(index.cameraDirection.referenceVideoRequired, false);
  assert.equal(index.cameraDirection.beforeFinalSetSelection, true);
  assert.equal(index.categories.worlds.count, registry.worlds.length);
  assert.ok(index.categories.props.groups['Wall art'].includes('painting'));
  assert.equal(index.categories.props.guide, 'AI/OBJECTS.md');
  assert.equal(index.categories.props.sheet, 'Previews/Objects.jpg');
  const wallArt = entries.find((e) => e.category === 'props' && e.id === 'painting');
  assert.ok(
    validate(entries.map((e) => (e === wallArt ? { ...e, preview: undefined } : e))).some((issue) =>
      issue.includes('painting'),
    ),
  );
  assert.ok(index.dependencies['world/below-deck.mjs'].includes('world/ship-fittings.mjs'));
  assert.equal(JSON.parse(files.get('Catalog/objects.json')).length, registry.props.length);
  assert.deepEqual(
    stale(files, (path) => files.get(path)),
    [],
  );
  assert.deepEqual(
    stale(files, (path) => (path === 'Catalog/worlds.json' ? '[]' : files.get(path))),
    ['Catalog/worlds.json'],
  );
  const bad = entries.find((e) => e.id === 'chop');
  bad.requires = { ...bad.requires, link: ['missingBoard'] };
  entries[0].id = 'missingCharacter';
  entries[1].preview = 'portraits/missing.png';
  entries[2].source = '../private.mjs';
  const report = validate(entries).join(' ');
  for (const problem of ['missingBoard', 'missingCharacter', 'missing.png', 'private.mjs'])
    assert.ok(report.includes(problem), problem);
});

test('offline visual preview embeds current data, keeps example images local and escapes script delimiters', async () => {
  const { catalog } = await import('./catalog.mjs');
  const { artifacts } = await import('./generate.mjs');
  const entries = catalog();
  entries[0].role = '</script><b>sample</b>';
  const html = artifacts(entries).get('Previews/index.html');
  assert.ok(html?.includes('id="results"'));
  assert.doesNotMatch(html, /<\/script><b>|https?:\/\//);
  const rows = JSON.parse(html.match(/<script type="application\/json" id="data">(.+?)<\/script>/)[1]);
  assert.equal(rows.length, entries.length);
  assert.equal(rows[0].role, entries[0].role);
  assert.equal(rows.find((e) => e.id === 'aya').preview, 'portraits/aya.png');
  assert.equal(rows.find((e) => e.id === 'sinkingShipInterior').preview, 'Below-Deck.png');
});

test('story queries match foods, rooms, physical features and actions in Filipino', async () => {
  const { catalog } = await import('./catalog.mjs');
  const { search } = await import('./search.mjs');
  const rows = catalog();
  const ids = (query, cat) => search(rows, query, cat).map((e) => e.id);
  assert.ok(ids('pagkain', 'props').includes('adobo'));
  assert.ok(!ids('pagkain', 'props').includes('fork'));
  assert.ok(ids('hagdan', 'props').includes('ladder'));
  assert.equal(ids('pagbangon', 'actions')[0], 'getUp');
  assert.equal(ids('pinto ng barko', 'worlds')[0], 'sinkingShipInterior');
  assert.equal(ids('pinto ng barko', 'props')[0], 'watertightDoor');
  assert.ok(ids('kalan', 'worlds').includes('dirtyKitchen'));
});

test('current authoring guides resolve local links and exclude superseded inputs', async () => {
  const { guideIssues } = await import('./generate.mjs');
  assert.deepEqual(guideIssues(), []);
  const broken = guideIssues(() => '[outdated](../missing-file.md) Ref-5 00:12');
  assert.ok(broken.some((line) => line.includes('missing-file.md')));
  assert.ok(broken.some((line) => line.includes('Retired')));
});

test('v32 flags obsolete video gates in entry points and accepts the optional plan format', async () => {
  const { guideIssues } = await import('./generate.mjs');
  const { read } = await import('../build-imports.mjs');
  const replacements = new Map([
    ['AI/WORKFLOW.md', 'Hingin at hintayin ang mga video para sa camera.'],
    ['AI/CAMERA-PLAN.md', 'Wait for the user’s current videos.'],
    ['Camera-Presets/PROMPT-PARA-SA-AGENT.txt', 'Hintayin at panoorin ang video ng kasalukuyang episode.'],
    ['AI/CAMERA-PLAN-TEMPLATE.md', 'Hindi kailangan ng reference video.'],
  ]);
  const issues = guideIssues((path) => replacements.get(path) ?? read(path));
  for (const path of replacements.keys()) {
    assert.equal(issues.some((issue) => issue === 'Obsolete camera input in ' + path),
      !path.endsWith('TEMPLATE.md'), path);
  }
});
