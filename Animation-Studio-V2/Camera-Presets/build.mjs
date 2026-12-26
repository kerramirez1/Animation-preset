import { cameraGuide } from './guide.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const read = (p) => readFileSync(p.startsWith('node_modules/')&&!existsSync(p)?'../'+p:p, 'utf8');
const encode = (s) =>
  'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
const imports = {
  'three-core': encode(read('node_modules/three/build/three.core.js')),
  three: encode(
    read('node_modules/three/build/three.module.js').replaceAll(
      './three.core.js',
      'three-core',
    ),
  ),
};
imports['camera-kit']=encode(read('Camera-Kit.mjs'));
const guide = cameraGuide(read('STORY-CAMERA.md'));
imports['camera-guide']=encode('export default '+JSON.stringify(guide));
imports.calibration=encode(read('lab/markers.mjs').replace("'../Camera-Kit.mjs'","'camera-kit'"));
function build(template, script, name, modules) {
  const html = read(template)
    .replace(
      '<!-- modules -->',
      () =>
        '<script type="importmap">' +
        JSON.stringify({ imports: modules }) +
        '</script>',
    )
    .replace(
      '<!-- program -->',
      () =>
        '<script type="module">' +
        read(script) +
        '</script>',
    )
    .replace(
      '<!-- notice -->',
      () => '<template>' + read('THREE-LICENSE.txt') + '</template>',
    );
  writeFileSync(name, html);
  console.log('Built ' + name);
}
build('lab/template.html','lab/play.mjs','Camera-Lab.html',imports);
