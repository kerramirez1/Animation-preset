// Run the actual standalone module graph, including the unchanged boot script, without network access.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { root, read } from '../build-imports.mjs';

import { renderEpisode } from '../build-episode.mjs';
const take = process.argv[2];
if (!['Post', 'Section', 'Harbor', 'Instrument'].includes(take))
  throw Error('Use Post, Section, Harbor or Instrument');
const folder = 'Episode-Connected' + take;
const source = read(folder + '/index.html');
if (source !== (await renderEpisode(folder))) throw Error('Rebuild ' + folder + ' first');
const out = resolve(root, '../output/Connected', take),
  tmp = mkdtempSync(join(tmpdir(), 'connected-'));

const benchmark = process.argv.includes('--benchmark');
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
        '<pre id="proof"></pre><script type="module">import {createPlayer,playbackMeter} from "production/render.mjs";import * as authored from "episode/main.mjs";const {episode,direct,assets}=authored;const el=document.getElementById("proof");try{el.textContent=JSON.stringify(await (' +
        (benchmark ? measurePlayback : review).toString() +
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
      ...(benchmark ? [] : ['--virtual-time-budget=9000000']),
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
  if (benchmark) {
    if (!report.intervals?.count) throw Error('No elapsed-time samples');
    writeFileSync(join(out, 'playback.json'), JSON.stringify(report, null, 2));
    console.log(take, report.intervals, report.droppedFrames);
  } else {
    for (const [key, data] of Object.entries(images)) {
      if (!/^[a-zA-Z0-9-]+\.(png|jpg)$/.test(key)) throw Error(key);
      writeFileSync(join(out, key), Buffer.from(data.split(',')[1], 'base64'));
    }
    const record = motion ? 'review.json' : 'stills.json';
    writeFileSync(join(out, record), JSON.stringify(report, null, 2));
    if (frames) {
      const replay = read('AI/custom-playback.html')
        .replaceAll('Connected /', 'Camera /')
        .replaceAll('Soundings /', 'Camera /')
        .replace('BUILD_ID', report.build)
        .replaceAll('TAKE', take)
        .replace('LAST', frames.length - 1)
        .replace('FRAMEDATA', () => JSON.stringify(frames));
      writeFileSync(join(out, 'motion.html'), replay);
    }
    {
      console.log(
        take,
        report.boot,
        report.warm,
        report.rendered,
        report.look.map((r) => r.status),
      );
      if (
        report.look.some((r) => r.status === 'FAIL') ||
        report.replays.some((r) => !r.paused || r.seek === false) ||
        (motion && report.rendered !== Math.ceil(report.boot.duration * report.fps))
      )
        throw Error('Review failed. Inspect review.json');
    }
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
  const report = {
    boot,
    images: {},
    seed: episode.seed,
    world: episode.world,
    lighting: episode.lighting,
    fps: episode.fps,
    shots: episode.sequence.filter((k) => k.camera),
    replays: [],
    curves: [],
    events: [],
    warm: {},
    reloads: [],
  };
  const gl = c.getContext('webgl2'),
    ext = gl.getExtension('WEBGL_debug_renderer_info');
  report.renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const jpg = () => c.toDataURL('image/jpeg', 0.91),
    capture = (id, t) => {
      p.seek(t);
      report.images[id + '.jpg'] = jpg();
    };
  const still = episode.title.endsWith('Instrument') ? 3.88 : episode.title.endsWith('Harbor') ? 4.32 : 0.4;
  p.size(1080, 1920);
  const s = p.load(episode),
    fps = episode.fps,
    N = s.count;
  // A fixed eye with exactly the same projected landmark span isolates perspective.
  if (episode.title.endsWith('Harbor')) {
    const before = s.seek(2.6).camera.clone(),
      after = s.seek(4.32).camera.clone();
    const worker = s.items.get('nico'),
      point = worker.root.localToWorld(worker.physical.center.clone());
    const span = (cam) =>
      Math.abs(point.clone().add({ x: 0, y: 1, z: 0 }).project(cam).y - point.clone().project(cam).y);
    const optical = before.clone();
    optical.zoom *= span(after) / span(before);
    optical.updateProjectionMatrix();
    report.optics = { initial: span(before), crane: span(after), optical: span(optical) };
    const compare = document.createElement('canvas'),
      q = createPlayer(compare, {
        assets,
        direct: (f) => {
          direct(f);
          f.camera.position.copy(optical.position);
          f.camera.quaternion.copy(optical.quaternion);
          f.camera.zoom = optical.zoom;
          f.camera.fov = optical.fov;
        },
      });
    q.size(360, 640);
    try {
      const { stability, polish, cameraPolicy, ...data } = episode;
      q.load({ ...data, sequence: [{ time: 0, camera: 'truck' }] });
      q.seek(4.32);
      report.images['optical.jpg'] = compare.toDataURL('image/jpeg', 0.92);
    } finally {
      q.dispose();
    }
  }
  const original = window.requestAnimationFrame;
  async function check() {
    window.requestAnimationFrame = (fn) => queueMicrotask(() => fn(performance.now()));
    try {
      report.look = (
        await p.lookCheck({
          stability: (x) => (report.stability = x),
          physics: (x) => (report.physics = x),
          polish: (x) => (report.polish = x),
        })
      ).map(({ image, ...r }) => r);
    } finally {
      window.requestAnimationFrame = original;
    }
  }
  await check();
  capture('full', still);
  const peak = episode.title.endsWith('Harbor') ? 5.5 : episode.title.endsWith('Instrument') ? 0.88 : 0.8;
  async function savePng(blob, key) {
    if (blob.type !== 'image/png' || !blob.size) throw Error('Invalid export ' + key);
    report.images[key + '.png'] = await new Promise((y, n) => {
      const r = new FileReader();
      r.onload = () => y(r.result);
      r.onerror = n;
      r.readAsDataURL(blob);
    });
  }
  if (!report.look.some((r) => r.status === 'FAIL')) {
    for (const [mode, count] of [
      ['sharp', 1],
      ['motion', 4],
    ]) {
      const first = Math.round(peak * fps);
      await p.frames((blob) => savePng(blob, mode), undefined, {
        first,
        last: first + 1,
        samples: count,
        adaptive: count > 1,
      });
    }
    for (const k of report.shots.filter((e) => e.cut || e.motion?.panel)) {
      const edge = Math.ceil((k.time + (k.motion?.edit ?? 0)) * fps);
      await p.frames((blob, i) => savePng(blob, 'edge-' + i), undefined, {
        first: edge - 1,
        last: edge + 1,
        samples: 4,
      });
    }
  }
  p.size(540, 960);
  capture('medium', still);
  p.size(360, 640);
  capture('phone', still);
  const buffer = new Uint8Array(4),
    sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, buffer);
  const measure = () => {
    p.seek(0);
    sync();
    const dt = [],
      cpu = [];
    for (let i = 0; i < 10; i++) {
      const t = performance.now();
      p.seek((i + 1) / fps);
      cpu.push(performance.now() - t);
      sync();
      dt.push(performance.now() - t);
    }
    return { ...p.stats(), cpu, dt };
  };
  report.warm = measure();
  for (const [j, k] of report.shots.entries()) {
    const m = k.motion ?? {},
      end = report.shots[j + 1]?.time ?? episode.duration,
      start = k.time + (m.hold ?? m.start ?? 0),
      stop = m.duration ? start + m.duration : end - (m.settle ?? 0);
    report.events.push(k.time, start, (stop + start) / 2, stop);
    if (m.panel) report.events.push(k.time + m.edit);
    capture('shot-' + j, (start + stop) / 2);
  }
  for (const k of episode.sequence.filter((k) => !k.camera))
    report.events.push(k.time, k.time + (k.duration ?? 0));
  for (const b of episode.blueprint) report.events.push(b.time, b.until);
  report.events = [...new Set(report.events)]
    .filter((t) => Number.isFinite(t) && t <= episode.duration)
    .sort((a, b) => a - b);
  if (exportMotion && !report.look.some((r) => r.status === 'FAIL')) {
    report.frames = [];
    let previous;
    for (let i = 0; i < N; i++) {
      const before = performance.now(),
        f = p.seek(i / fps),
        cam = f.camera;
      const cpu = performance.now() - before;
      sync();
      const ms = performance.now() - before;
      const eye = cam.position.clone(),
        prev = previous;
      const flow = [];
      for (const name of ['bollard', 'rail']) {
        const node = s.world.aerial?.solids.find((v) => v.kind === name)?.node;
        if (node) {
          const v = node.getWorldPosition(eye.clone()).project(cam);
          flow.push([v.x, v.y]);
        }
      }
      report.curves.push({
        i,
        t: i / fps,
        eye: eye.toArray(),
        rotation: cam.quaternion.toArray(),
        fov: cam.getEffectiveFOV(),
        ms,
        cpu,
        flow,
        speed: prev ? prev.distanceTo(eye) * fps : 0,
      });
      previous = eye;
      report.frames.push(jpg());
    }
    report.rendered = report.frames.length;
  }
  for (const t of [still, 0, still, 2.5]) {
    const i = Math.round(t * fps);
    p.seek(i / fps);
    const a = jpg();
    p.seek(i / fps);
    report.replays.push({ i, paused: a === jpg(), seek: report.frames ? report.frames[i] === a : null });
  }
  for (let i = 0; i < 2; i++) {
    p.load(episode);
    p.seek(0);
    report.reloads.push(p.stats());
  }
  p.dispose();
  return report;
}

function measurePlayback(createPlayer, episode, direct, assets) {
  const canvas = document.createElement('canvas');
  const player = createPlayer(canvas, { direct, assets });
  const gl = canvas.getContext('webgl2'),
    pixel = new Uint8Array(4);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  try {
    player.size(360, 640);
    player.load(episode);
    const meter = playbackMeter(episode, 0);
    const joins = episode.sequence
      .filter((k) => k.camera && k.time)
      .map((k) => ({ time: k.time, preset: k.camera, samples: [] }));
    for (let i = 0; i < 6; i++) {
      player.seek(i / episode.fps);
      sync();
    }
    const origin = performance.now();
    let previous = -1;
    // This loop measures an elapsed-time software player, with readback. No virtual clock.
    for (let n = 0; n < 1000; n++) {
      const start = performance.now(),
        time = Math.min((start - origin) / 1000, episode.duration);
      player.seek(time);
      const cpu = performance.now() - start;
      sync();
      meter.sample(start, time, cpu);
      for (const join of joins)
        if (Math.abs(join.time - time) < 0.15 || (previous < join.time && time >= join.time))
          join.samples.push({ time, cpu, ms: performance.now() - start });
      previous = time;
      if (time >= episode.duration) break;
    }
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const report = meter.report();
    return {
      ...report,
      joins,
      renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      stats: player.stats(),
      size: [360, 640],
      elapsed: previous,
      method: 'Wall clock with synchronous readback. No display vsync or phone.',
    };
  } finally {
    player.dispose();
  }
}
