import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('.', import.meta.url));
export const read = file => readFileSync(resolve(root, file), 'utf8');
export const encode = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
export const inline = data => JSON.stringify(data).replaceAll('<', '\\u003c');
const modules = dir => readdirSync(resolve(root, dir)).filter(f => f.endsWith('.mjs') && f !== 'test.mjs');

// Always package the current source. A standalone episode never reads a built viewer.
export function studioImports({ viewers = false } = {}) {
  const cast = {
    'three-core': encode(read('node_modules/three/build/three.core.js')),
    three: encode(read('node_modules/three/build/three.module.js').replaceAll('./three.core.js', 'three-core')),
  };
  for (const file of modules('src'))
    cast['cast/' + file] = encode(read('src/' + file).replaceAll("from './", "from 'cast/"));

  const world = { three: cast.three, 'three-core': cast['three-core'], 'cast/palette.mjs': cast['cast/palette.mjs'] };
  for (const file of ['postprocessing/Pass.js', 'postprocessing/UnrealBloomPass.js',
    'shaders/CopyShader.js', 'shaders/LuminosityHighPassShader.js']) {
    const id = 'vendor/three/' + file;
    world[id] = encode(read(id)
      .replace(/^\s*\* @three_import .*$/gm, '')
      .replaceAll("from './Pass.js'", "from 'vendor/three/postprocessing/Pass.js'")
      .replaceAll("from '../shaders/", "from 'vendor/three/shaders/"));
  }
  for (const file of modules('world')) {
    if (file === 'lab.mjs' && !viewers) continue;
    const id = 'world/' + file;
    world[id] = encode(read(id)
      .replaceAll("from './", "from 'world/")
      .replaceAll("from '../src/", "from 'cast/")
      .replaceAll("from '../vendor/", "from 'vendor/"));
  }
  const director = { ...cast, ...world, 'camera-kit': encode(read('Camera-Presets/Camera-Kit.mjs')) };
  delete director['world/lab.mjs'];
  for (const file of viewers ? modules('director') : ['timeline.mjs']) {
    const id = 'director/' + file;
    director[id] = encode(read(id)
      .replaceAll('../src/', 'cast/')
      .replaceAll('../world/', 'world/')
      .replaceAll('../Camera-Presets/Camera-Kit.mjs', 'camera-kit')
      .replaceAll("from './", "from 'director/"));
  }
  const production = { ...director };
  for (const file of modules('production')) {
    const id = 'production/' + file;
    production[id] = encode(read(id)
      .replaceAll("from './", "from 'production/")
      .replaceAll("from '../world/", "from 'world/")
      .replaceAll("from '../src/", "from 'cast/")
      .replaceAll("from '../director/", "from 'director/")
      .replaceAll("from '../Camera-Presets/Camera-Kit.mjs'", "from 'camera-kit'"));
  }
  return { cast, world, director, production };
}
