// Run the actual standalone module graph, including the unchanged boot script, without network access.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { root, read } from '../build-imports.mjs';
import { cases, stage } from './aerial-scenes.mjs';
const source = read('Episode-Flow/index.html'),
  out = resolve(root, '../output/Connected/Before'),
  tmp = mkdtempSync(join(tmpdir(), 'baseline-')),
  motion = false;
const browser =
  process.env.BROWSER_PATH || join(process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe');
try {
  const file = join(tmp, 'review.html');
  const html = source
    .replace(
      '<head>',
      '<head><meta http-equiv="Content-Security-Policy" content="connect-src &apos;none&apos;">',
    )
    .replace(
      '</body>',
      () =>
        '<pre id="proof"></pre><script type="module">import {createPlayer} from "production/render.mjs";import {installAerialSet} from "world/aerial.mjs";const stage=' +
        stage.toString() +
        ',block=(kind,at,size,color)=>({kind,at,size,color});const el=document.getElementById("proof");try{el.textContent=JSON.stringify(await (' +
        review.toString() +
        ')(createPlayer,stage,' +
        JSON.stringify(cases) +
        ',' +
        motion +
        '))}catch(e){el.textContent=JSON.stringify({error:e.message.slice(0,360)})}</script></body>',
    );
  writeFileSync(file, html);
  const dom = execFileSync(
    browser,
    [
      '--headless',
      '--no-first-run',
      '--disable-background-networking',
      '--disable-extensions',
      '--enable-unsafe-swiftshader',
      '--use-angle=swiftshader',
      '--host-resolver-rules=MAP * ~NOTFOUND',
      '--user-data-dir=' + join(tmp, 'profile'),
      '--virtual-time-budget=900000',
      '--dump-dom',
      pathToFileURL(file).href,
    ],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 90000000,
      timeout: 1200000,
      windowsHide: true,
    },
  );
  const payload = dom.match(/<pre id="proof">([^<]+)<\/pre>/)?.[1];
  if (!payload)
    throw Error('No proof returned from offline preview. ' + dom.match(/<p id="status".*?>(.*?)<\/p>/)?.[1]);
  const { images, frames, error, ...report } = JSON.parse(
    payload.replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>'),
  );
  if (error) throw Error(error);
  report.build = createHash('sha256').update(source).digest('hex');
  mkdirSync(out, { recursive: true });
  for (const [key, data] of Object.entries(images)) {
    if (!/^[a-zA-Z0-9-]+\.(png|jpg)$/.test(key)) throw Error(key);
    writeFileSync(join(out, key), Buffer.from(data.split(',')[1], 'base64'));
  }
  writeFileSync(join(out, 'review.json'), JSON.stringify(report, null, 2));
  console.log(Object.keys(images));
} finally {
  rmSync(tmp, { recursive: true, force: true, maxRetries: 8, retryDelay: 400 });
}
async function review(createPlayer, stage, cases) {
  const images = {},
    samples = [],
    canvas = document.createElement('canvas');
  for (const name of ['stableHold', 'quickPush', 'truck', 'dampedFollow', 'Landing', 'Section']) {
    const doc = {
      seed: 42,
      lighting: 'morning',
      ...(cases[name] ?? {
        world: 'farmland',
        duration: 2,
        fps: 30,
        characters: [{ id: 'nico' }],
        stability: { version: 1, strict: true },
        sequence: [
          {
            time: 0,
            camera: name === 'dampedFollow' ? 'wideStoryFollow' : name,
            focus: 'nico',
            ...(name === 'truck' || name === 'dampedFollow'
              ? { motion: { mode: name === 'truck' ? 'controlledPan' : name } }
              : {}),
          },
          ...(name === 'dampedFollow' ? [{ time: 0, actor: 'nico', move: [1, 0, 0], duration: 1.5 }] : []),
        ],
      }),
    };
    const c = document.createElement('canvas'),
      p = createPlayer(c, { direct: (f) => stage(name, f) });
    p.size(360, 640);
    try {
      p.load(doc);
      const gl = c.getContext('webgl2'),
        renderer = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
      for (const t of [0, 0.35, 1, 1.95]) {
        const { camera } = p.seek(t);
        images[name + '-' + Math.round(t * 100) + '.jpg'] = c.toDataURL('image/jpeg', 0.92);
        samples.push({
          name,
          t,
          renderer,
          doc,
          size: [360, 640],
          eye: camera.position.toArray(),
          q: camera.quaternion.toArray(),
          fov: camera.getEffectiveFOV(),
          near: camera.near,
          far: camera.far,
        });
      }
    } catch (e) {
      throw Error(name + ' ' + e.message);
    } finally {
      p.dispose();
    }
  }
  return { images, samples };
}
