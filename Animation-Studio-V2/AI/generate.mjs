import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve, posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { read, root, inline } from '../build-imports.mjs';
import { search } from './search.mjs';
import { registry } from '../production/registry.mjs';
import { objectPack } from '../production/object-pack.mjs';
import { catalog } from './catalog.mjs';
import { hints } from './terms.mjs';
import { recipes } from './recipes.mjs';

const json = (value) => JSON.stringify(value, null, 2) + '\n';
function fileOK(path) {
  return (
    typeof path === 'string' &&
    /^[\w./-]+$/.test(path) &&
    !path.startsWith('/') &&
    !path.split('/').includes('..') &&
    statSync(resolve(root, path), { throwIfNoEntry: false })?.isFile()
  );
}

export function validate(rows) {
  const errors = new Set(),
    seen = new Set(),
    files = new Set();
  function check(group, id) {
    if (!Object.hasOwn(registry, group) || !registry[group].includes(id))
      errors.add('Invalid ID ' + group + '/' + id);
  }
  for (const [group, tags] of Object.entries(hints))
    for (const id of Object.keys(tags)) check(group, id);
  for(const name of Object.keys(recipes))check(...name.split('/'));
  for (const row of rows) {
    const { category, id, aliasOf, source, preview, requires } = row;
    const key = category + '/' + id;
    check(category, id);
    if (seen.has(key)) errors.add('Duplicate ' + key);
    seen.add(key);
    if (aliasOf) check(category, aliasOf);
    if (category === 'props' && objectPack.has(id)) {
      const recipe = objectPack.get(id);
      if (preview !== 'Previews/objects/' + id + '.webp') errors.add('Missing object preview ' + id);
      if (row.group !== recipe.group || row.placement !== recipe.placement || source !== recipe.source)
        errors.add('Incorrect object metadata ' + id);
      if (row.sizeM?.length !== 3 || !row.sizeM.every((n) => Number.isFinite(n) && n > 0))
        errors.add('Invalid object dimensions ' + id);
    }
    for (const prop of [
      ...(requires?.target ?? []),
      ...(requires?.link ?? []),
      ...(row.cleanProps ?? []),
    ])
      check('props', prop);
    for (const world of row.compatibleWorlds ?? []) check('worlds', world);
    for (const action of row.actions ?? []) check('actions', action);
    files.add(source);
    if (preview) files.add(preview);
    if (category === 'characters' || category === 'costumes') {
      if (!row.hybrid?.parts || row.hybrid.guide !== 'AI/HYBRID-CHARACTERS.md')
        errors.add('Missing hybrid instructions ' + key);
      else {
        files.add(row.hybrid.sheet);
        files.add(row.hybrid.guide);
        const depth=row.hybrid.cutout;
        if(depth?.guide!=='AI/CUTOUT-DEPTH.md'||depth.preview!=='Previews/Cutout-Review/Directions.jpg')
          errors.add('Missing cutout guide or preview '+key);
        else {
          files.add(depth.guide);
          files.add(depth.preview);
        }
      }
    }
  }
  for (const [category, ids] of Object.entries(registry))
    for (const id of ids)
      if (!seen.has(category + '/' + id)) errors.add('Missing ' + category + '/' + id);
  for (const path of files) if (!fileOK(path)) errors.add('Invalid source or preview ' + path);
  return [...errors];
}

// Only local static imports matter for this map. External packages stay in package.json.
function dependencies(entries) {
  const map = {};
  const todo = new Set(entries.map((e) => e.source));
  for (const file of todo) {
    if (!fileOK(file)) throw Error('Missing local module ' + file);
    const imports = read(file).matchAll(
      /^\s*(?:import|export)\s+(?:[^;'"]+?\s+from\s+)?['"](\.[^'"]+\.mjs)['"]/gm,
    );
    map[file] = [...new Set(Array.from(imports, (m) => posix.join(posix.dirname(file), m[1])))].sort();
    for (const target of map[file]) todo.add(target);
  }
  return map;
}

export function artifacts(entries) {
  const errors = validate(entries);
  if (errors.length) throw Error(errors.join('\n'));
  const files = new Map(),
    categories = {};
  for (const category of Object.keys(registry)) {
    if (!/^[A-Za-z]+$/.test(category)) throw Error('Invalid category ' + category);
    const rows = entries.filter((e) => e.category === category);
    const file = 'Catalog/' + (category === 'props' ? 'objects' : category) + '.json';
    files.set(file, json(rows));
    categories[category] = { file, count: rows.length };
    if (category === 'props') {
      const groups = Object.create(null);
      for (const row of rows) {
        if (row.group) (groups[row.group] ??= []).push(row.id);
      }
      Object.assign(categories.props, {
        guide: 'AI/OBJECTS.md',
        sheet: 'Previews/Objects.jpg',
        groups,
      });
    }
  }
  const index = {
    workflow: 33,
    entry: 'AI/START-HERE.md',
    cameraDirection: {
      source: 'user',
      referenceVideoRequired: false,
      beforeFinalSetSelection: true,
    },
    authoring: {
      template: 'Episode-Flow/main.mjs',
      workflow: 'AI/WORKFLOW.md',
      acting: 'AI/ACTION-DIRECTOR.md',
      physics: 'AI/PHYSICS-V2.md',
      cameraPlan: 'AI/CAMERA-PLAN.md',
      cameraPlanTemplate: 'AI/CAMERA-PLAN-TEMPLATE.md',
      polish: 'AI/STORY-POLISH.md',
      camera: 'AI/CAMERA-STABILITY.md',
      connected: 'AI/CONNECTED-CAMERA.md',
      characters: 'AI/HYBRID-CHARACTERS.md',
      cutout: 'AI/CUTOUT-DEPTH.md',
    },
    total: entries.length,
    categories,
    dependencies: dependencies(entries),
  };
  files.set('AI/PRESET-INDEX.json', json(index));
  files.set(
    'Previews/index.html',
    read('AI/preview.html')
      .replaceAll('\r\n', '\n')
      .replace('/* search */', () => search.toString().replaceAll('\r\n', '\n'))
      .replace('<!-- entries -->', () => inline(entries)),
  );
  files.set('production/presets.json', json(registry));
  return files;
}
const disk = (file) => (existsSync(resolve(root, file)) ? read(file) : undefined);
// Catch retired workflow instructions without rejecting references to playback or export.
const obsoleteCameraInputs = [
  /workflow v3[01]\b|six phases of v31\b/i,
  /(?<!huwag )(?:hintayin|hingin|panoorin|gamitin) (?:at \w+ )?ang (?:mga )?(?:reference |camera )?video\b/i,
  /(?<!never )(?<!not )(?:wait for|study|use|ask for) (?:the )?(?:user['’]s |current |episode |reference )*videos?\b/i,
  /(?:sa video timecode|timecode ng video|file at timecode|from the current episode videos)\b/i,
];
export function guideIssues(load = read) {
  const issues = [];
  const guides = [
    'AI/START-HERE.md',
    'AI/WORKFLOW.md',
    'AI/ACTION-DIRECTOR.md',
    'AI/PHYSICS-V2.md',
    'AI/CAMERA-PLAN.md',
    'AI/CAMERA-PLAN-TEMPLATE.md',
    'AI/FILE-MAP.md',
    'AI/CAMERA-STABILITY.md',
    'AI/CONNECTED-CAMERA.md',
    'AI/AERIAL.md',
    'AI/STORY-POLISH.md',
    'AI/HYBRID-CHARACTERS.md',
    'AI/CUTOUT-DEPTH.md',
    'AI/OBJECTS.md',
    'AI/ADAPTATION-RULES.md',
    'AI/CUSTOM-ASSETS.md',
    'AI/STYLE-GUIDE.md',
    'AI/QUALITY-CHECKLIST.md',
    'AI-PRODUCTION-RULES.md',
    'AI-ANIMATION-GUIDE.md',
    'Camera-Presets/README.md',
    'Camera-Presets/PROMPT-PARA-SA-AGENT.txt',
    'Camera-Presets/STORY-CAMERA.md',
    'Episode-Flow/README.md',
  ];
  for (const guide of guides) {
    const text = load(guide);
    if (obsoleteCameraInputs.some((pattern) => pattern.test(text)))
      issues.push('Obsolete camera input in ' + guide);
    if (/Ref-\d|Reels-Lighting-Comparison|Connected-World-Review/.test(text))
      issues.push('Retired reference in ' + guide);
    for (const [, href] of text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
      if (/^https?:\/\//.test(href)) continue;
      const path = posix.join(posix.dirname(guide), href);
      if (path.startsWith('../') || !existsSync(resolve(root, path)))
        issues.push(guide + ' missing ' + path);
    }
  }
  return issues;
}
export function stale(files, load = disk) {
  return [...files.keys()].filter((file) => load(file)?.replaceAll('\r\n', '\n') !== files.get(file));
}

export function generate(check = false) {
  const entries = catalog(),
    files = artifacts(entries),
    changed = stale(files);
  if (check && changed.length)
    throw Error('Stale or missing files. Run npm run catalog\n' + changed.join('\n'));
  for (const file of changed) {
    const path = resolve(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, files.get(file));
  }
  const errors = guideIssues();
  if (errors.length) throw Error(errors.join('\n'));
  console.log(
    entries.length +
      ' entries, ' +
      Object.keys(registry).length +
      ' categories, ' +
      changed.length +
      ' updated.',
  );
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    if (process.argv.slice(2).some((a) => a !== '--check'))
      throw Error('Usage: node AI/generate.mjs [--check]');
    generate(process.argv.includes('--check'));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
