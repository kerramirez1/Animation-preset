// Opsyon para sa offline editing. Kunin ang dalawang build file mula sa lokal na lab.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const base='node_modules/three';
if(existsSync(base))throw Error('May node_modules/three na. Walang binago.');
const html=readFileSync('Camera-Lab.html','utf8');
const {imports}=JSON.parse(html.split('<script type="importmap">')[1].split('</script>')[0]);
const decode=id=>Buffer.from(imports[id].split(',')[1],'base64').toString('utf8');
const core=decode('three-core'),mod=decode('three').replaceAll("'three-core'","'./three.core.js'").replaceAll('"three-core"','"./three.core.js"');
if(!core.includes("REVISION = '186'")||!mod.includes('./three.core.js'))throw Error('Check the original r186 lab.');
mkdirSync(base+'/build',{recursive:true});
writeFileSync(base+'/build/three.core.js',core);
writeFileSync(base+'/build/three.module.js',mod);
writeFileSync(base+'/package.json',JSON.stringify({name:'three',version:'0.186.0',type:'module',main:'./build/three.module.js'}));
writeFileSync(base+'/LICENSE',readFileSync('THREE-LICENSE.txt'));
console.log('Restored the two Three.js r186 runtime files locally.');
