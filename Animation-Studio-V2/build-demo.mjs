// Optional offline viewers. Tests exercise the same pages entirely in memory.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { root, read, inline, studioImports } from './build-imports.mjs';
import { validateScene } from './production/runtime.mjs';

function page(template, imports, program, examples) {
  return read(template)
    .replace('<!-- import map -->', () => '<script type="importmap">' + inline({ imports }) + '</script>')
    .replace('<!-- examples -->', () =>
      '<script type="application/json" id="examples">' + inline(examples) + '</script>')
    .replace(/<!-- (?:program|demo) -->/, () => '<script type="module">' + program + '</script>')
    .replace('<!-- license -->', () => '<template>' + read('THREE-LICENSE.txt') + '</template>');
}

export function toolPages() {
  const { cast, world, director, production } = studioImports({ viewers: true });
  const samples = [
    'Episode-001', 'Episode-002', 'Episode-003', 'Route', 'Crossing',
    'Blue-Depths', 'Jeepney', 'Second-Look', 'Mystery-Box',
  ].map(name => validateScene(JSON.parse(read('Productions/' + name + '/scene.json'))));
  return {
    'Character-Studio.html': page('example/viewer.html', cast,
      read('example/demo.mjs').replaceAll('../src/', 'cast/')),
    'World-Lab.html': page('world/studio.html', world, 'import "world/lab.mjs";'),
    'Director.html': page('director/studio.html', director, 'import "director/editor.mjs";'),
    'Production.html': page('production/player.html', production,
      'import {boot} from "production/player.mjs";boot();', samples),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  mkdirSync(resolve(root, 'tools'), { recursive: true });
  for (const [file, html] of Object.entries(toolPages())) {
    writeFileSync(resolve(root, 'tools', file), html);
    console.log('Built tools/' + file);
  }
}
