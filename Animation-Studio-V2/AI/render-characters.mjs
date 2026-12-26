// Regenerate only the contact sheets. The actor art and rig live in src/.
import { writeFileSync, mkdtempSync, rmSync, mkdirSync, readdirSync } from 'node:fs';
import { review } from './cutout-review.mjs';
import { lightReview, reviewStory } from './cutout-story.mjs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { root, studioImports, inline, encode, read } from '../build-imports.mjs';
import { sheets, labelHeight } from './character-sheets.mjs';

function render(T, createCharacter, cast, dress, costumes, library, sheets, labelHeight) {
  const lib = library(42);
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.debug.onShaderError = () => {
    throw Error('Character shader failed');
  };
  const scene = new T.Scene();
  const light = new T.DirectionalLight(0xfff0c8, 1.65);
  light.position.set(-4, 6, 3);
  scene.add(light, new T.HemisphereLight(0xfff5de, 0xe1dbda, 1.7));
  const camera = new T.PerspectiveCamera(33, 9 / 16, 0.02, 150);
  const sample = (model, costume) => ({ model, costume });
  function sheet(rows, { columns, width: w, height: h }) {
    r.setSize(w * 2, h * 2);
    const canvas = document.createElement('canvas');
    canvas.width = w * columns;
    canvas.height = (h + labelHeight) * Math.ceil(rows.length / columns);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#182433';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = '600 16px Segoe UI, sans-serif';
    ctx.fillStyle = '#fffaf1';
    ctx.textAlign = 'center';
    for (const [i, { model, costume, turn, label }] of rows.entries()) {
      const a = createCharacter(model, { style: 'hybrid', costume, cutout: { version: 1 } });
      scene.add(a.root);
      const release = dress(lib, a, costume, []);
      try {
        const gesture = turn ?? (i % 2 === 0 ? -0.27 : 0.27);
        const angle = turn ? 1.75 : 0;
        a.animate(0.54, 'idle', { gaze: gesture * 0.8, bodyTurn: gesture });
        const y = a.profile.height * (a.profile.legs + 0.396);
        camera.position.set(angle, y + (turn ? 0.44 : 0), 6.38 * a.profile.height);
        camera.lookAt(0, y, 0);
        camera.updateMatrixWorld();
        a.faceCamera(camera);
        const bounds = new T.Box3().setFromObject(a.root);
        const view = bounds.clone().applyMatrix4(camera.matrixWorldInverse);
        const size = view.getSize(new T.Vector3());
        if (!turn && rows.length > 6) {
          camera.aspect = w / h;
          const mid = view.getCenter(new T.Vector3());
          camera.position.y += mid.y;
          camera.position.x += mid.x;
          camera.position.z =
            (Math.max(size.x / camera.aspect, size.y) * 0.56) / Math.tan((camera.fov * Math.PI) / 360) +
            bounds.max.z;
          camera.updateProjectionMatrix();
          camera.updateMatrixWorld();
          a.faceCamera(camera);
        }
        scene.background = new T.Color(i % 2 ? 0xe9e4d8 : 0xd4e2dd);
        r.render(scene, camera);
        const x = (i % columns) * w,
          b = Math.floor(i / columns) * (h + labelHeight);
        ctx.drawImage(r.domElement, x, b, w, h);
        ctx.fillText(label ?? costume, x + w / 2, b + h + 22, w - 10);
      } finally {
        release();
        a.dispose();
      }
    }
    return canvas.toDataURL('image/jpeg', 0.94).split(',')[1];
  }
  const trio = [sample('nico', 'original'), sample('sol', 'original'), sample('bruno', 'businessSuit')];
  try {
    return {
      Hybrid: sheet(
        [0, -0.9].flatMap((turn) =>
          trio.map((row) => ({
            ...row,
            turn,
            label: row.model + ' / ' + row.costume + (turn ? ' / turn' : ' / front'),
          })),
        ),
        { columns: 3, width: 360, height: 640 },
      ),
      [sheets.characters.name]: sheet(
        cast.map((a) => ({ ...sample(a.id, 'original'), label: a.id })),
        sheets.characters,
      ),
      [sheets.costumes.name]: sheet(
        costumes.map((id) => sample('nico', id)),
        sheets.costumes,
      ),
    };
  } finally {
    lib.dispose();
    r.dispose();
  }
}

const imports = studioImports().production;
const benchmark = process.argv.includes('--benchmark');
const story = process.argv.includes('--story');
const lighting = process.argv.includes('--lighting');
const diagnostic = benchmark || story || lighting || process.argv.includes('--review');
if (story)
  for (const file of readdirSync(join(root, 'Episode-Flow')).filter((s) => s.endsWith('.mjs'))) {
    imports['episode/' + file] = encode(
      read('Episode-Flow/' + file)
        .replaceAll("from './", "from 'episode/")
        .replaceAll("from '../Camera-Presets/Camera-Kit.mjs'", "from 'camera-kit'"),
    );
  }
const destination = diagnostic ? join(root, 'Previews', 'Cutout-Review') : join(root, 'Previews');
const renderSheet = story ? reviewStory : lighting ? lightReview : diagnostic ? review : render;
const parameters = story
  ? 'createPlayer,episode,direct'
  : lighting
    ? 'createPlayer'
    : `T,createCharacter,cast,dress,costumes,library,${diagnostic ? benchmark : inline(sheets)},${labelHeight}`;
const dir = mkdtempSync(join(tmpdir(), 'character-preview-'));
try {
  const file = join(dir, 'index.html');
  writeFileSync(
    file,
    `<!doctype html><pre id="out"></pre><script type="importmap">${inline({ imports })}</script>
 <script type="module">
 import * as T from 'three';
 import {createCharacter,cast} from 'cast/index.mjs';
 import {dress,costumes} from 'production/appearance.mjs';
 import {library} from 'world/kit.mjs';
 ${story ? "import {episode,direct} from 'episode/main.mjs';" : ''}
 ${story || lighting ? "import {createPlayer} from 'production/render.mjs';" : ''}
 const output=document.getElementById('out');
 try{
 ${story ? 'window.requestAnimationFrame=f=>setTimeout(f,1);' : ''}
 output.textContent=JSON.stringify(await (${renderSheet.toString()})(${parameters}))}
 catch(e){output.textContent=JSON.stringify({error:e.message.slice(0,400)})}
 </script>`,
  );
  const html = execFileSync(
    process.env.BROWSER_PATH ||
      join(process.env['ProgramFiles(x86)'] || '', 'Microsoft/Edge/Application/msedge.exe'),
    [
      '--headless',
      '--no-first-run',
      '--disable-extensions',
      '--disable-background-networking',
      '--enable-unsafe-swiftshader',
      '--use-angle=swiftshader',
      '--user-data-dir=' + join(dir, 'profile'),
      ...(benchmark ? [] : ['--virtual-time-budget=120000']),
      '--dump-dom',
      pathToFileURL(file).href,
    ],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 40000000,
      timeout: 540000,
      windowsHide: true,
    },
  );
  const data = JSON.parse(html.match(/<pre id="out">([^<]+)<\/pre>/)?.[1] || '{}');
  if (data.error) throw Error(data.error);
  mkdirSync(destination, { recursive: true });
  if (benchmark) {
    if (!data.rows?.length) throw Error('Missing benchmark');
    writeFileSync(join(destination, 'performance.json'), JSON.stringify(data.rows, null, 2) + '\n');
    console.table(data.rows);
  }
  if (data.errors?.length) throw Error(data.errors.join('\n'));
  if (story) {
    console.log(JSON.stringify(data.out));
    if (
      !data.out?.length ||
      data.out.some((d) => !d.matches || d.fail.length || (d.flow && (!d.blocked || !d.png)))
    )
      throw Error('Cutout story verification failed');
  }
  if (lighting) console.log('Portrait widths', data.sizes);
  const names = story
    ? ['Motion']
    : lighting
      ? ['Lighting']
      : diagnostic
        ? benchmark
          ? []
          : ['Comparison', 'Directions', 'Acting', 'Mobile']
        : ['Hybrid', sheets.characters.name, sheets.costumes.name];
  for (const name of names) {
    const bytes = Buffer.from(data[name] ?? '', 'base64');
    if (bytes[0] !== 255 || bytes[1] !== 216) throw Error('Missing preview ' + name);
    writeFileSync(join(destination, name + '.jpg'), bytes);
    console.log('Updated ' + name + '.jpg');
  }
} finally {
  if (dirname(dir) === tmpdir() && dir.startsWith(join(tmpdir(), 'character-preview-')))
    rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 400 });
}
