// Review only previously rendered frames. Never resample the scene to make a contact sheet.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { root } from '../build-imports.mjs';

const take = process.argv[2];
if (!['Lab', 'Deck'].includes(take)) throw Error('Use Lab or Deck');
const { episode } = await import('../Episode-Soundings' + take + '/main.mjs');
const events = [];
for (const cue of episode.sequence) {
  const { time, duration, camera, actor, action, handoff } = cue;
  const add = (t, label) => events.push([Math.ceil(t * episode.fps - 1e-7), label]);
  if (camera) add(time, camera);
  if (action || cue.value !== undefined || cue.move) {
    const name = action ?? actor;
    add(time, name + ' start');
    if (handoff) add(time + duration * 0.6, 'Handoff');
    if (actor === 'kit') add(time + duration * 0.19, 'Latch clear');
    if (actor === 'gate') add(time + duration * 0.5, 'Gate midpoint');
    if (action === 'pickUp') add(time + duration * 0.29, 'Acquire');
    if (action === 'putDown') add(time + duration * 0.45, 'Release');
    add(time + duration, name + ' end');
  }
}
function inspect(events) {
  const offsets = [-12, -6, -2, -1, 0, 1, 2, 6, 12];
  const sheet = document.createElement('canvas'),
    x = sheet.getContext('2d');
  sheet.width = 9 * 126;
  sheet.height = events.length * 270;
  x.fillStyle = '#102231';
  x.fillRect(0, 0, sheet.width, sheet.height);
  x.font = 'bold 14px sans-serif';
  const samples = events.map(([at, name], j) => {
    x.fillStyle = '#ffdb83';
    x.fillText(name + ' / ' + at, 6, j * 270 + 15);
    return {
      name,
      at,
      frames: offsets.map((d, i) => {
        const k = at + d;
        if (!images[k]) return null;
        x.fillStyle = d ? 'white' : '#ffdb83';
        x.fillText((d > 0 ? '+' : '') + d + '   f' + k, i * 126 + 8, 270 * j + 35);
        x.drawImage(images[k], i * 126, 270 * j + 41, 126, 224);
        return k;
      }),
    };
  });
  // Deterministic timestamp sweep through the review controls at both speeds.
  const playback = [];
  for (const speed of [1, 0.5]) {
    get(speed === 1 ? 'fast' : 'slow').click();
    draw(0);
    run();
    const seen = new Set();
    for (let frame = 0; frame < images.length; frame++) {
      const elapsed = ((frame + 0.1) * 1000) / (24 * speed);
      cancelAnimationFrame(handle);
      tick(start + elapsed);
      const index = Number(slider.value);
      if (Number(slider.value) !== frame) throw Error('Frame ' + frame);
      seen.add(index);
    }
    stop();
    playback.push({ speed, frames: seen.size });
  }
  return { build: document.querySelector('meta[name="studio-build"]').content, samples, playback, sheet: sheet.toDataURL('image/jpeg', 0.91) };
}
const folder = resolve(root, '../output/Soundings', take);
const original = readFileSync(join(folder, 'motion.html'), 'utf8');
const browser =
  process.env.BROWSER_PATH || join(process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe');
const tmp = mkdtempSync(join(tmpdir(), 'inspect-motion-'));
try {
  const file = join(tmp, 'events.html');
  writeFileSync(
    file,
    original.replace(
      '</html>',
      () =>
        '<pre id="results"></pre><script>window.addEventListener("load",()=>{try{get("results").textContent=JSON.stringify((' +
        inspect.toString() +
        ')(' +
        JSON.stringify(events.sort((a, b) => a[0] - b[0])) +
        '))}catch(e){get("results").textContent=JSON.stringify({error:e.message})}})</script></html>',
    ),
  );
  const dom = execFileSync(
    browser,
    [
      '--headless',
      '--no-first-run',
      '--disable-background-networking',
      '--host-resolver-rules=MAP * ~NOTFOUND',
      '--disable-extensions',
      '--user-data-dir=' + join(tmp, 'profile'),
      '--virtual-time-budget=60000',
      '--dump-dom',
      pathToFileURL(file).href,
    ],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 45000000,
      timeout: 180000,
      windowsHide: true,
    },
  );
  const raw = dom.match(/<pre id="results">([^<]+)<\/pre>/)?.[1];
  if (!raw) throw Error('Missing motion evidence');
  const { sheet, ...eventsReport } = JSON.parse(raw);
  if (!sheet) throw Error(eventsReport.error);
  writeFileSync(join(folder, 'events.jpg'), Buffer.from(sheet.split(',')[1], 'base64'));
  writeFileSync(join(folder, 'events.json'), JSON.stringify(eventsReport, null, 2));
  console.log(take, eventsReport.samples.length, eventsReport.playback);
} finally {
  rmSync(tmp, { recursive: true, force: true, maxRetries: 8, retryDelay: 400 });
}
