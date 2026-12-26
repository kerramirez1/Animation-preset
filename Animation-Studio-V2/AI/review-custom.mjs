// Run the actual standalone module graph, including the unchanged boot script, without network access.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { root, read } from '../build-imports.mjs';
import { review as views } from './custom-views.mjs';
import { renderEpisode } from '../build-episode.mjs';
const take = process.argv[2];
if (!['Lab', 'Deck'].includes(take)) throw Error('Use Lab or Deck');
const folder = 'Episode-Soundings' + take;
const source = read(folder + '/index.html');
if (source !== (await renderEpisode(folder))) throw Error('Rebuild ' + folder + ' first');
const out = resolve(root, '../output/Soundings', take),
  tmp = mkdtempSync(join(tmpdir(), 'soundings-'));
const inspect = process.argv.includes('--views');
const motion = process.argv.includes('--motion');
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
        '<pre id="proof"></pre><script type="module">import {createPlayer} from "production/render.mjs";import {episode,direct,assets} from "episode/main.mjs";const el=document.getElementById("proof");try{el.textContent=JSON.stringify(await (' +
        (inspect ? views : review).toString() +
        ')(createPlayer,episode,direct,assets,' +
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
  const record = inspect ? 'views.json' : motion ? 'review.json' : 'stills.json';
  writeFileSync(join(out, record), JSON.stringify(report, null, 2));
  if (frames) {
    const replay = read('AI/custom-playback.html')
      .replace('BUILD_ID', report.build)
      .replaceAll('TAKE', take)
      .replace('LAST', frames.length - 1)
      .replace('FRAMEDATA', () => JSON.stringify(frames));
    writeFileSync(join(out, 'motion.html'), replay);
  }
  if (inspect) console.log(take, Object.keys(images));
  else {
    console.log(
      take,
      report.boot,
      report.warm,
      report.exported,
      report.look.map((r) => r.status),
    );
    if (
      report.look.some((r) => r.status === 'FAIL') ||
      report.replays.some((r) => !r.paused || r.seek === false) ||
      (motion && report.exported !== Math.ceil(report.boot.duration * report.fps))
    )
      throw Error('Review failed. Inspect review.json');
  }
} finally {
  rmSync(tmp, { recursive: true, force: true, maxRetries: 8, retryDelay: 400 });
}

async function review(createPlayer, episode, direct, assets, exportMotion) {
  const boot = {
    title: document.getElementById('title').textContent,
    status: document.getElementById('status').textContent,
    duration: Number(document.getElementById('seek').max),
  };
  if (boot.title !== episode.title || boot.duration !== episode.duration) throw Error(JSON.stringify(boot));
  const c = document.createElement('canvas'),
    p = createPlayer(c, { direct, assets });
  const lab = episode.world === 'tidalLab',
    report = {
      boot,
      images: {},
      seed: episode.seed,
      world: episode.world,
      lighting: episode.lighting,
      fps: episode.fps,
    };
  p.size(360, 640);
  const s = p.load(episode),
    gl = c.getContext('webgl2'),
    ext = gl.getExtension('WEBGL_debug_renderer_info');
  report.renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const still = lab ? 5.42 : 3.15;
  const jpg = () => c.toDataURL('image/jpeg', 0.92);
  const stats = () => {
    p.seek(still);
    const at = performance.now();
    for (let i = 0; i < 5; i++) {
      p.seek(still + i / 24);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    }
    return { ...p.stats(), frameMs: (performance.now() - at) / 5 || null };
  };
  report.warm = stats();
  const stills = lab ? [0.1, 1.7, 2.2, 3.2, 4.4, 5.45] : [0.1, 3, 6.4];
  for (const t of stills) {
    p.seek(t);
    report.images['shot-' + Math.round(t * 100) + '.jpg'] = jpg();
  }
  const original = window.requestAnimationFrame;
  window.requestAnimationFrame = (fn) => queueMicrotask(() => fn(performance.now()));
  try {
    const rows = await p.lookCheck();
    report.look = rows.map(({ image, ...row }) => row);
  } finally {
    window.requestAnimationFrame = original;
  }
  if (exportMotion && report.look.every((r) => r.status !== 'FAIL')) {
    report.frames = [];
    await p.frames(
      async (blob, i) => {
        if (blob.type !== 'image/png' || !blob.size) throw Error('Missing PNG ' + i);
        if (i === 0 || i === s.count - 1)
          report.images['frame-' + i + '.png'] = await new Promise((yes, no) => {
            const r = new FileReader();
            r.onload = () => yes(r.result);
            r.onerror = no;
            r.readAsDataURL(blob);
          });
        report.frames.push(jpg());
      },
      undefined,
      { samples: 1 },
    );
    report.exported = report.frames.length;
  }
  report.replays = [];
  for (const t of [still, 0, still, 2.5]) {
    p.seek(t);
    const ref = jpg();
    p.seek(t);
    const paused = ref === jpg();
    const index = Math.round(t * episode.fps);
    p.seek(index / episode.fps);
    report.replays.push({ t, index, paused, seek: report.frames ? report.frames[index] === jpg() : null });
  }
  for (const w of [360, 540, 1080]) {
    p.size(w, (w * 16) / 9);
    for (const t of [stills[0], still]) {
      p.seek(t);
      report.images['phone-' + w + '-' + Math.round(t * 100) + '.jpg'] = jpg();
    }
  }
  p.size(360, 640);
  report.reloads = [];
  for (let i = 0; i < 2; i++) {
    p.load(episode);
    report.reloads.push(stats());
  }
  p.dispose();
  return report;
}
