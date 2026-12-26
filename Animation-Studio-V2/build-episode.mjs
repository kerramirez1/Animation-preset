import { writeFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateScene } from './production/runtime.mjs';
import { checkStoryCamera } from './production/inspect.mjs';
import { root, read, encode, inline, studioImports } from './build-imports.mjs';

// Check static module specifiers against the exact bundle before loading the entry point.
export function episodeModule(source, known) {
  // Skip dialogue, templates and comments. Authoring uses static, literal imports only.
  const token = /\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\.|[^\x60\\])*\x60|\bimport\s*\(|(\b(?:from|import)\s*)(['"])([^'"\r\n]+)\2/g;
  return source.replace(token, (raw, prefix, quote, path) => {
    if (!prefix) {
      if (/^import\s*\(/.test(raw)) throw Error('Dynamic offline module import is unsupported');
      return raw;
    }
    const id = path.replace(/^\.\//, 'episode/')
      .replace(/^\.\.\/src\//, 'cast/')
      .replace(/^\.\.\/(world|production)\//, '$1/')
      .replace(/^\.\.\/Camera-Presets\/Camera-Kit\.mjs$/, 'camera-kit');
    if (!known.has(id)) throw Error('Missing offline module ' + path);
    return prefix + quote + id + quote;
  });
}

// Only trusted local JavaScript belongs in an episode folder.
export async function renderEpisode(folder, {diagnostic=false}={}) {
  if (typeof folder !== 'string' || !/^Episode-[a-zA-Z0-9_-]{1,64}$/.test(folder))
    throw Error('Choose a local Episode-name folder');
  const episodeImports = studioImports().production;
  const files = readdirSync(resolve(root, folder)).filter((f) => f.endsWith('.mjs'));
  const known = new Set([...Object.keys(episodeImports), ...files.map(f => 'episode/' + f)]);
  for (const file of files)
    episodeImports['episode/' + file] = encode(episodeModule(read(folder + '/' + file), known));
  const { episode, direct, assets } = await import(pathToFileURL(resolve(root, folder, 'main.mjs')).href);
  if (typeof direct !== 'function') throw TypeError('Export a direct function from main.mjs');
  const doc = validateScene({...episode,cameraPolicy:'story'}, {assets});
  if (!diagnostic) checkStoryCamera(doc,direct,assets);
  return read('production/player.html')
    .replace('<!-- diagnostic -->',diagnostic?'<strong id="diagnostic">DIAGNOSTIC PREVIEW · Export disabled</strong>':'')
    .replace(/<!-- library -->[\s\S]*?<!-- end library -->/g, '')
    .replace('<!-- examples -->', '')
    .replace('<!-- import map -->', () =>
      '<script type="importmap">' + inline({ imports: episodeImports }) + '</script>')
    .replace('<!-- program -->', () =>
      '<script type="module">import {boot} from "production/player.mjs";' +
      (assets ? 'import {episode, direct, assets} from "episode/main.mjs";boot(direct, episode, assets);'
              : 'import {episode, direct} from "episode/main.mjs";boot(direct, episode);') + '</script>')
    .replace('<!-- license -->', () => '<template>' + read('THREE-LICENSE.txt') + '</template>');
}

export async function buildEpisode(folder) {
  const standalone = await renderEpisode(folder);
  writeFileSync(resolve(root, folder, 'index.html'), standalone);
  console.log('Built ' + folder + '/index.html');
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[3]==='--diagnostic') {
    const folder=process.argv[2];
    const preview=await renderEpisode(folder,{diagnostic:true});
    writeFileSync(resolve(root,folder,'diagnostic.html'),preview);
    console.warn('DIAGNOSTIC ONLY · '+folder+'/diagnostic.html · no delivery built');
  } else await buildEpisode(process.argv[2] ?? 'Episode-Flow');
  if (!process.argv[2]) {
    const { generate } = await import('./AI/generate.mjs');
    generate();
  }
}
