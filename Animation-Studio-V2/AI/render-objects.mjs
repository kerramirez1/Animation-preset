// Offline renderer. Set BROWSER_PATH to a Chromium executable on non-Windows systems.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { studioImports, inline, root } from '../build-imports.mjs';
import { objectPack } from '../production/object-pack.mjs';

function render(T, library, prop, recipes) {
  const lib = library(42);
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(360, 300);
  r.debug.onShaderError = () => {
    throw Error('WebGL shader failed');
  };
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera();
  scene.background = new T.Color(0xe4eeec);
  const key = new T.DirectionalLight(0xffeddb, 2.22);
  key.position.set(-3, 5, 4);
  const fill = new T.DirectionalLight(0xe9f4ff, 1.31);
  fill.position.set(4, 3, -3);
  scene.add(key, fill, new T.HemisphereLight(0xffffff, 0xffe1cc, 1.71));
  const sheet = document.createElement('canvas');
  sheet.width = 1500;
  sheet.height = 140 * Math.ceil(recipes.size / 10);
  const ctx = sheet.getContext('2d');
  ctx.textAlign = 'center';
  ctx.font = 'bold 13px sans-serif';
  const images = {};
  let index = 0;
  for (const [id, recipe] of recipes) {
    const a = prop(lib, id);
    try {
      a.at(0, 0);
      scene.add(a.root);
      const bounds = new T.Box3().setFromObject(a.root),
        center = bounds.getCenter(new T.Vector3()),
        s = bounds.getSize(new T.Vector3());
      const dir =
        recipe.placement === 'wall' || s.z < s.x * 0.18
          ? [0.22, 0.15, 1]
          : s.y < 0.45 * Math.max(s.x, s.z)
            ? [0.34, 1, 0.62]
            : [0.51, 0.38, 1];
      camera.position
        .set(...dir)
        .normalize()
        .multiplyScalar(s.length() * 2)
        .add(center);
      camera.lookAt(center);
      camera.updateMatrixWorld();
      const view = bounds.applyMatrix4(camera.matrixWorldInverse),
        mid = view.getCenter(new T.Vector3()),
        size = view.getSize(new T.Vector3());
      const h = Math.max(size.x / 1.2, size.y) * 0.55;
      Object.assign(camera, {
        left: mid.x - 1.2 * h,
        right: mid.x + 1.2 * h,
        top: mid.y + h,
        bottom: mid.y - h,
        near: 0.001,
        far: 100,
      });
      camera.updateProjectionMatrix();
      r.render(scene, camera);
      images[id] = r.domElement.toDataURL('image/webp', 0.92).split(',')[1];
      const x = (index % 10) * 150,
        y = Math.floor(index / 10) * 140;
      ctx.fillStyle = '#f7faf9';
      ctx.fillRect(x, y, 150, 140);
      ctx.drawImage(r.domElement, x + 3, y, 144, 120);
      ctx.fillStyle = '#123744';
      ctx.fillText(id, x + 75, y + 134, 146);
      index++;
    } catch (error) {
      throw Error(id + ' ' + error.message);
    } finally {
      scene.remove(a.root);
      a.dispose();
    }
  }
  lib.dispose();
  r.dispose();
  return { images, sheet: sheet.toDataURL('image/jpeg', 0.94).split(',')[1] };
}

const browser =
  process.env.BROWSER_PATH ||
  join(process.env['ProgramFiles(x86)'] || '', 'Microsoft/Edge/Application/msedge.exe');
const temp = mkdtempSync(join(tmpdir(), 'studio-objects-'));
try {
  const file = join(temp, 'preview.html');
  writeFileSync(
    file,
    `<!doctype html><pre id="out"></pre><script type="importmap">${inline({ imports: studioImports().production })}</script>
 <script type="module">
 import * as T from 'three';
 import {library} from 'world/kit.mjs';
 import {prop} from 'production/props.mjs';
 import {objectPack} from 'production/object-pack.mjs';
 const out=document.getElementById('out');
 try{out.textContent=JSON.stringify((${render.toString()})(T,library,prop,objectPack))}
 catch(e){out.textContent=JSON.stringify({error:e.message.slice(0,240)})}
 </script>`,
  );
  const html = execFileSync(
    browser,
    [
      '--headless',
      '--no-first-run',
      '--disable-background-networking',
      '--disable-extensions',
      '--enable-unsafe-swiftshader',
      '--use-angle=swiftshader',
      '--user-data-dir=' + join(temp, 'profile'),
      '--virtual-time-budget=60000',
      '--dump-dom',
      pathToFileURL(file).href,
    ],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 45000000,
      timeout: 300000,
      windowsHide: true,
    },
  );
  const data = html.match(/<pre id="out">([^<]+)<\/pre>/)?.[1];
  if (!data) throw Error('No images returned. Check Chromium WebGL support and imports.');
  const { images, sheet, error } = JSON.parse(data);
  if (error) throw Error(error);
  const files = new Map();
  for (const id of objectPack.keys()) {
    const bytes = Buffer.from(images[id] || '', 'base64');
    if (!/^[a-zA-Z0-9]+$/.test(id) || bytes.toString('ascii', 8, 12) !== 'WEBP')
      throw Error('Invalid preview ' + id);
    files.set(id + '.webp', bytes);
  }
  const dir = join(root, 'Previews', 'objects');
  mkdirSync(dir, { recursive: true });
  for (const [name, bytes] of files) writeFileSync(join(dir, name), bytes);
  writeFileSync(join(root, 'Previews', 'Objects.jpg'), Buffer.from(sheet, 'base64'));
  console.log(files.size + ' object previews rendered');
} finally {
  rmSync(temp, { force: true, recursive: true, maxRetries: 6, retryDelay: 300 });
}
