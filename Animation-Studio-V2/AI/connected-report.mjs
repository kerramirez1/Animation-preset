import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { root } from '../build-imports.mjs';
import { Vector3 } from 'three';
import { createProduction } from '../production/runtime.mjs';
import { renderEpisode } from '../build-episode.mjs';

const out = resolve(root, '../output/Connected');
const file = (p) => readFileSync(join(out, p), 'utf8');
const text = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const stats = [];
const pct = (list, u) => list.slice().sort((a, b) => a - b)[Math.max(0, Math.ceil(list.length * u) - 1)];
const datum = (v) => (Number.isFinite(v) ? v.toFixed(2) : '—');
const before = JSON.parse(file('Before/review.json'));
const cards = [];
const studio = '../../Animation-Studio-V2/';
for (const [take, label] of Object.entries({
  Harbor: 'Geography & parallax',
  Post: 'Covered edits',
  Section: 'Two levels',
  Instrument: 'Follow & reveal',
})) {
  const folder = 'Episode-Connected' + take,
    home = studio + folder + '/';
  const r = JSON.parse(file(take + '/review.json'));
  const source = await renderEpisode(folder);
  if (
    createHash('sha256').update(source).digest('hex') !== r.build ||
    source !== readFileSync(resolve(root, folder, 'index.html'), 'utf8')
  )
    throw Error('Rebuild and render ' + take);
  const playback = file(take + '/motion.html');
  if (!playback.includes(r.build) || r.look.some((k) => k.status === 'FAIL'))
    throw Error('Stale or failed proof ' + take);
  const frames = JSON.parse(playback.match(/const frames = (\[.*?\]),\s*ctx =/s)?.[1]);
  if (frames.length !== r.curves.length || frames.length !== Math.ceil(r.boot.duration * r.fps))
    throw Error('Incomplete replay ' + take);
  const list = r.curves.slice(4),
    ms = list.map((k) => k.ms),
    cpu = list.map((k) => k.cpu);
  const motion = r.curves.map((k) => k.speed),
    peak = Math.max(...motion, 1);
  const joins = r.shots.slice(1).map((k) => ({
    time: k.time,
    peak: Math.max(...r.curves.filter((v) => Math.abs(k.time - v.t) < 0.1).map((v) => v.ms)),
  }));
  const timing = ms.some((t) => t > 0);
  const row = {
    timing: timing ? 'Scripted' : 'UNVERIFIED',
    take,
    build: r.build,
    renderer: r.renderer,
    frames: frames.length,
    warnings: r.look.filter((l) => l.status === 'WARNING').length,
    median: pct(ms, 0.5),
    p95: pct(ms, 0.95),
    cpu: pct(cpu, 0.5),
    over30: ms.filter((n) => n > 1000 / 30).length,
    over60: ms.filter((n) => n > 1000 / 60).length,
    joins,
  };
  if (!timing) for (const k of ['median', 'p95', 'cpu', 'over30', 'over60']) row[k] = null;
  const live = existsSync(join(out, take, 'playback.json'))
    ? JSON.parse(file(take + '/playback.json'))
    : null;
  if (live && live.build !== r.build) throw Error('Stale playback timing ' + take);
  if (!r.replays.every((k) => k.paused && k.seek)) throw Error('Non-deterministic playback ' + take);
  row.playback = live;
  const speed = live?.intervals;
  const realTime = speed
    ? '<p>360 × 640 software playback • median ' +
      datum(speed.median) +
      ' ms • p95 ' +
      datum(speed.p95) +
      ' ms • CPU submission ' +
      datum(live.submission.median) +
      ' ms • ' +
      live.droppedFrames +
      ' skipped timeline frames. <a href="' +
      take +
      '/playback.json">Playback log</a></p>'
    : '<p>Playback timing unverified.</p>';
  row.look = { passed: r.look.filter((k) => k.status === 'PASS').length, warnings: row.warnings, failed: 0 };
  row.edges = Object.keys(r.shots).flatMap((j) => {
    const k = r.shots[j],
      edit = k.motion?.edit;
    if (!k.cut && edit === undefined) return [];
    const i = Math.ceil((k.time + (edit ?? 0)) * r.fps);
    return [i - 1, i];
  });
  row.optics = r.optics;
  if (r.optics && Math.abs(r.optics.crane - r.optics.optical) > 0.0001)
    throw Error('Optical comparison has a different projected span');
  if (take === 'Harbor') {
    const truck = r.curves.filter((v) => v.t >= 1.25 && v.t <= 2.6);
    // Select two actual set features in the image instead of assuming the first rail is visible.
    const { episode, direct } = await import('../Episode-ConnectedHarbor/main.mjs');
    const session = createProduction(episode, { direct });
    try {
      row.landmarks = [truck[0], truck.at(-1)].map(({ t, eye }) => {
        const { camera } = session.seek(t);
        if (camera.position.distanceTo(new Vector3(...eye)) > 1e-5) throw Error('Stale camera curve');
        const nodes = session.world.aerial.solids;
        const project = (kind, x) => {
          const node = nodes.find((v) => v.kind === kind && v.node.position.x === x).node;
          const screen = node.getWorldPosition(new Vector3()).project(camera);
          if (screen.toArray().some((v) => Math.abs(v) > 1)) throw Error('Off-screen landmark ' + kind);
          return [(screen.x + 1) / 2, (1 - screen.y) / 2];
        };
        return { t, near: project('cap', -1.6), far: project('rail', 2) };
      });
      row.truckFlow = ['near', 'far'].map((k) => Math.abs(row.landmarks[0][k][0] - row.landmarks[1][k][0]));
      if (row.truckFlow[0] <= row.truckFlow[1]) throw Error('Expected deeper foreground parallax');
    } finally {
      session.dispose();
    }
  }
  for (const filename of [
    'sharp.png',
    'motion.png',
    'full.jpg',
    'medium.jpg',
    'phone.jpg',
    ...row.edges.map((i) => 'edge-' + i + '.png'),
  ])
    if (!existsSync(join(out, take, filename))) throw Error('Missing ' + take + ' ' + filename);
  if (readFileSync(join(out, take, 'sharp.png')).equals(readFileSync(join(out, take, 'motion.png'))))
    throw Error('No shutter difference ' + take);
  stats.push(row);
  const eventTimes = [...new Set([...r.events, (frames.length - 1) / r.fps])].sort((a, b) => a - b);
  const events = eventTimes.map((t) => {
    const i = Math.min(frames.length - 1, Math.round(t * r.fps));
    const cells = [-12, -6, -2, -1, 0, 1, 2, 6, 12].flatMap((d) => {
      const k = i + d;
      if (!frames[k]) return [];
      const path = take + '/f' + k + '.jpg';
      writeFileSync(join(out, path), Buffer.from(frames[k].split(',')[1], 'base64'));
      return [
        '<figure><img loading="lazy" src="' +
          path +
          '" alt="Frame ' +
          k +
          '"><figcaption>' +
          k +
          (d === 0 ? ' •' : '') +
          '</figcaption></figure>',
      ];
    });
    return '<div><b>' + t.toFixed(3) + ' s</b><div class="strip">' + cells.join('') + '</div></div>';
  });
  const issues = [...new Set(r.look.flatMap((l) => l.issues))];
  const beforeName = { Harbor: 'truck', Post: 'stableHold', Section: 'Section', Instrument: 'dampedFollow' }[
    take
  ];
  const lines = r.shots
    .map((k, i) => '<li><span>' + k.time.toFixed(2) + ' s</span> ' + text(k.camera) + '</li>')
    .join('');
  const sheet = (key, desc) =>
    '<figure><a href="' +
    take +
    '/' +
    key +
    '"><img loading="lazy" src="' +
    take +
    '/' +
    key +
    '" alt="' +
    desc +
    '"></a><figcaption>' +
    desc +
    '</figcaption></figure>';
  const plot = motion
    .map((v, i) =>
      [((i * 440) / (motion.length - 1)).toFixed(2), (100 - (v * 95) / peak).toFixed(1)].join(','),
    )
    .join(' ');
  cards.push(`<article id="${take}"><p class="eyebrow">STUDY 0${cards.length + 1} / ${r.boot.duration} s</p><h2>${label}</h2>
 <div class="pair"><div><iframe loading="lazy" src="${take}/motion.html" title="${take} at full and half speed"></iframe></div>
 <div><h3 class="stock">Stock • ${beforeName}</h3><p>Four baseline samples. Different staging.</p><div class="strip">${[0, 35, 100, 195].map((i) => '<img alt="Before ' + i / 100 + ' seconds" src="Before/' + beforeName + '-' + i + '.jpg">').join('')}</div>
 <ol>${lines}</ol>
 <button type="button" data-stock="${beforeName}">Play baseline samples</button>
 <h3>Travel speed • ${datum(peak)} m/s peak</h3>
 <svg role="img" aria-label="Camera speed in metres per second" viewBox="0 0 440 105"><polyline points="${plot}" stroke="#54e0bf" stroke-width="2" fill="none"/></svg>
 <div class="links"><a href="${home}index.html">Standalone</a> <a href="${take}/review.json">Findings</a> ${['main', 'camera', 'environment', 'choreography', ...(take === 'Instrument' ? ['custom-assets'] : [])].map((k) => '<a href="' + home + k + '.mjs">' + k + '</a>').join(' ')}</div>
 </div></div>
 <div class="strip">${sheet('phone.jpg', '360 × 640')}${sheet('medium.jpg', '540 × 960')}${sheet('full.jpg', '1080 × 1920')}${sheet('sharp.png', 'Sharp PNG')}${sheet('motion.png', 'Motion PNG')}</div>
 <p>${r.look.length} Look Check frames • ${row.warnings} warnings • ${text(issues.join(', ') || 'No warnings')}</p>
 ${r.optics ? '<h3>Same projected span • different perspective</h3><div class="strip">' + sheet('optical.jpg', 'Optical pullback') + sheet('phone.jpg', 'Physical crane') + '</div><p>Projected lateral travel • near ' + datum(row.truckFlow[0] * 100) + '% of frame width • far ' + datum(row.truckFlow[1] * 100) + '%</p>' : ''}
 ${row.edges.length ? '<div class="strip">' + row.edges.map((i) => sheet('edge-' + i + '.png', 'Edit frame ' + i)).join('') + '</div>' : ''}
 ${realTime}
 ${timing ? `<p>GPU sync median / p95 • ${datum(row.median)} / ${datum(row.p95)} ms. CPU median • ${datum(row.cpu)} ms. Over 30 / 60 fps budgets • ${row.over30} / ${row.over60} of ${ms.length} samples.</p>` : ''}
 <details><summary>Frame sheets • ${events.length} events</summary>${events.join('')}</details></article>`);
}
writeFileSync(join(out, 'metrics.json'), JSON.stringify(stats, null, 2));
writeFileSync(
  join(out, 'index.html'),
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Connected camera • Studio V2</title>
<style>*{box-sizing:border-box}body{margin:auto;max-width:1010px;padding:clamp(14px,4vw,48px);background:#0d1923;color:#f5f0de;font:16px/1.5 system-ui}h1,h2{line-height:1.1;letter-spacing:-.04em;margin:.28em 0 .75em}h1{font-size:clamp(38px,7vw,78px)}h2{font-size:clamp(28px,4vw,46px)}h3{font-size:16px}p{color:#b9cad2}.eyebrow,span,a{color:#63ddbf}.eyebrow{letter-spacing:.17em;font-size:13px}a{display:inline-block;padding:.4em .3em;overflow-wrap:anywhere}article{border-top:1px solid #426273;margin-top:40px;padding-top:24px}.pair{display:grid;grid-template-columns:minmax(0,380px) minmax(0,1fr);gap:24px}iframe{background:#101921;width:100%;height:710px;border:none;border-radius:14px}.strip{display:flex;gap:6px;overflow-x:auto;padding:8px 0}figure{margin:0;flex:1;min-width:92px}figure a{padding:0}img{width:100%;border-radius:5px}.strip>img{width:24%;object-fit:contain}figcaption{font:13px system-ui;color:#bed0d7}svg{width:100%;background:#162733}summary{cursor:pointer;color:#f0c675;padding:16px 0}@media(max-width:715px){.pair{grid-template-columns:100%}iframe{height:min(700px,170vw)}.strip figure{min-width:112px}}</style>
<header><p class="eyebrow">ANIMATION STUDIO V2 / VERTICAL 9:16</p><h1>Connected camera</h1>
<p>${stats.reduce((s, v) => s + v.frames, 0)} frames • 24 fps offline previews • ${before.samples.length} baseline samples</p>
<p>Original technical studies. Reference calibration and real phone playback remain unverified. A dash indicates frozen virtual time. The software playback test uses elapsed time and GPU readback. The seek sweep measures frame rendering separately. Target budgets are 33.33 ms at 30 fps and 16.67 ms at 60 fps.</p>
<nav>${stats.map((x) => '<a href="#' + x.take + '">' + x.take + '</a>').join(' ')}<a href="metrics.json">Metrics</a> <a href="Before/review.json">Baseline</a> <a href="${studio}AI/CONNECTED-CAMERA.md">Gabay</a></nav></header>
${cards.join('')}<script>
for(const button of document.querySelectorAll('[data-stock]')){
 const stills=button.parentElement.querySelectorAll('.strip img');
 const preview=document.createElement('img');preview.hidden=true;preview.alt='Stock framing at four sampled times';preview.style.maxWidth='180px';button.after(preview);
 button.onclick=()=>{button.disabled=true;preview.hidden=false;
 [0,350,1000,1950].forEach((t,i)=>setTimeout(()=>{preview.src=stills[i].src;if(i===3)button.disabled=false},t))};
}
</script></html>`,
);
console.log(stats.map((r) => [r.take, r.frames, r.warnings, r.p95]));
