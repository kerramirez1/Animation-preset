// Optional setup for an isolated copy of this project without an npm registry.
// Reuse only the two Three.js modules already embedded in the shipped Studio.
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const dir = 'node_modules/three';
if (existsSync(dir)) throw Error('Three.js already present. Keep the existing installation.');
const bundle = ['Episode-Flow/index.html', 'tools/Character-Studio.html', 'Camera-Presets/Camera-Lab.html']
  .find(file => existsSync(file));
if (!bundle) throw Error('No local Three.js bundle found. Run npm ci --ignore-scripts.');
const html = readFileSync(bundle,'utf8');
const map = JSON.parse(html.match(/<script type="importmap">(.*?)<\/script>/)[1]).imports;
const code = key => Buffer.from(map[key].split(',')[1], 'base64').toString('utf8');
const core = code('three-core');
const main = code('three').replaceAll('three-core','./three.core.js');
if (!core.includes("REVISION = '186'") || !main.includes('./three.core.js'))
  throw Error('Unexpected Three.js build');
mkdirSync(dir+'/build',{recursive:true});
writeFileSync(dir+'/build/three.core.js',core);
writeFileSync(dir+'/build/three.module.js',main);
writeFileSync(dir+'/package.json',JSON.stringify({
  name:'three',version:'0.186.0',type:'module',exports:'./build/three.module.js'
}));
console.log('Three.js runtime ready for npm test and npm run build.');
