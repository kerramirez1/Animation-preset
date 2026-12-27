import {actionReview} from './action-review.mjs';
import { registry } from './registry.mjs';
import { planConnections } from '../world/connection-plan.mjs';
import { createPlayer, record, playbackMeter } from './render.mjs';
import { audioMixer } from './audio.mjs';
import { contactSheet, outputReview } from './look-check.mjs';
import { drawPhysics } from './debug-physics.mjs';
const $ = (id) => document.getElementById(id);
function status(text, error = false) {
  $('status').textContent = text;
  $('status').dataset.error = String(error);
}
function download(file, name) {
  const url = URL.createObjectURL(file),
    link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const label = (id) =>
  id.replace(/[A-Z]/g, (x) => ' ' + x.toLowerCase()).replace(/^./, (c) => c.toUpperCase());
const audio = audioMixer();
let player,
  production,
  time = 0,
  playing = false,
  origin,
  request,
  recording,
  busy = false,
  current = -1,
  shots = [];

let meter;
let checking, report = [];
let physicsReport;
const actions=actionReview({
  diagnostic:!!document.querySelector('#diagnostic'),
  available:()=>!audio.missing(production.doc).length,
  jump:(t,silent,done)=>task(()=>{
    setSilent(silent);
    show(t);
    done?.();
  }),
  save:data=>download(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'action-review.json')
});
function setSilent(value){
  $('silentReview').checked=value;
  player.silentReview(value);
  if(value)togglePhysics(false);
  audio.stop();
}
function togglePhysics(enabled) {
  $('showPhysics').checked = enabled;
  $('physicsLegend').hidden = $('proxies').hidden = !enabled;
}
function showFindings(result) {
  const list = $('physicsFindings');
  list.replaceChildren();
  for (const issue of result.issues) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.critical = String(issue.severity === 'CRITICAL');
    button.textContent = [
      issue.severity, 'F' + issue.firstFrame, issue.timestamp.toFixed(3) + ' s',
      issue.id, issue.type, issue.surface, issue.actual, issue.suggestedRepair,
    ].filter(Boolean).join(' · ');
    button.onclick = () => task(() => {
      togglePhysics(true);
      show(issue.timestamp);
      status('Physics V2 · F' + issue.firstFrame + ' · ' + issue.id + ' · ' + issue.actual, issue.severity === 'CRITICAL');
      $('view').scrollIntoView({block: 'nearest'});
    });
    list.append(button);
  }
}
function resetReview() {
  actions.reset();
  physicsReport=undefined;
  $('physicsFindings').replaceChildren();
  $('physicsStatus').removeAttribute('title');
  $('physicsStatus').textContent='Run look check to inspect physics across the full timeline.';
  report = [];
  $('filmstrip').replaceChildren();
  $('results').hidden = true;
  $('checkSummary').textContent = 'Review 20 samples plus blueprint frames before portrait export.';
}
function reviewFrames(rows) {
  actions.finish(rows);
  report = rows;
  const count = (status) => rows.filter((row) => row.status === status).length;
  $('checkSummary').textContent = count('PASS') + ' passed · ' + count('WARNING') +
    ' with warnings · ' + count('FAIL') + ' failed';
  const strip = $('filmstrip');
  function inspect(row) {
    const { metrics: m, profile: p } = row;
    const details = $('checkDetails');
    details.dataset.grade = row.status;
    details.textContent = [
      'Frame ' + (row.index + 1), row.status, ...row.issues,
      'Brightness ' + m.brightness.toFixed(1), 'Shadows ' + m.shadows.toFixed(1) + '%',
      'Contrast ' + m.contrast.toFixed(1), 'Dark pixels ' + m.darkArea.toFixed(1) + '%',
      ...(p.shadows ? ['Lower third ' + m.lowerShade.toFixed(1) + '% vs center ' + m.centerShade.toFixed(1) + '%'] : []),
      'Saturation ' + m.saturation.toFixed(1) + '%', 'Clipped whites ' + m.highlights.toFixed(2) + '%',
      'Outside shadow map ' + m.clipped.toFixed(2) + '%',
      ...(m.faceLight == null ? [] : ['Face brightness ' + m.faceLight.toFixed(1)]),
    ].join(' · ');
    $('targets').textContent = p.name + ' guide · Brightness ' + p.brightness.join('–') +
      (p.shadows ? ' · Shadows ' + p.shadows.join('–') + '%' : '') +
      ' · Saturation ' + p.saturation.join('–') + '% · Contrast ' + p.contrast.join('–') +
      ' · Dark pixels ' + p.darkArea.join('–') + '% · Clipped whites under 1%';
    [...strip.children].forEach((b, i) => b.setAttribute('aria-current', String(rows[i] === row)));
  }
  for (const row of rows) {
    const button = document.createElement('button');
    button.style.width = Math.max(126, 150 * row.image.width / row.image.height) + 'px';
    button.dataset.grade = row.status;
    button.append(row.image, '#' + (row.index + 1) + ' ' + row.status);
    button.title = [row.time.toFixed(2) + ' s', ...row.issues].join(' · ');
    button.onclick = () => task(() => { show(row.time); inspect(row); });
    strip.append(button);
  }
  $('results').hidden = false;
  inspect(rows[0]);
  strip.scrollLeft = 0;
}
function checkLook() {
  if (checking) return checking.abort();
  task(async () => {
    setSilent(false);
    const restore = time;
    resetReview();
    const controller = new AbortController();
    checking = controller;
    const button = $('check'), bar = $('checkProgress');
    button.disabled = false;
    button.textContent = 'Cancel check';
    bar.hidden = false;
    try {
      const rows = await player.lookCheck({
        actions(result){actions.draw(result,production)},
        physics(result) {
          physicsReport=result;
          showFindings(result);
          $('physicsStatus').textContent='Physics V2 '+result.status+' · '+result.frames+' frames · '+
            result.issues.length+' findings · '+result.repairs.length+' repairs';
        },
        stability(result) {
          const count=result.findings.filter(e=>e.severity!=='INFO').length;
          $('physicsStatus').textContent+=' · Camera '+result.shots+' shots · '+count+' findings';
          $('physicsStatus').title=result.findings.map(e=>'#'+e.frame+' '+e.code+' '+e.repair).join('\n');
        },
        polish(result) {
          $('physicsStatus').textContent+=' · Story '+result.checkpoints+' checks · '+result.findings.length+' findings';
          if(result.cutout)$('physicsStatus').textContent+=' · Cutout '+result.cutout.samples+' samples';
          $('physicsStatus').title+='\n'+result.findings.map(e=>'#'+e.frame+' '+e.code+' '+e.repair).join('\n');
        },
        signal: controller.signal,
        speech: (doc, t) => audio.speech(doc, t),
        progress(i, count) {
          bar.max = count;
          bar.value = i - 1;
          $('checkSummary').textContent = 'Checking frame ' + i + ' of ' + count + '…';
        },
      });
      reviewFrames(rows);
    } catch (e) {
      $('checkSummary').textContent = e.name === 'AbortError' ? 'Look check cancelled.' :
        'Look check failed. ' + e.message;
    } finally {
      checking = null;
      bar.hidden = true;
      button.textContent = 'Run look check';
      show(restore);
    }
  });
}
function confirmOutput() {
  if (document.querySelector('#diagnostic')) {
    status('Diagnostic preview only. Build a verified episode for delivery.',true);
    return false;
  }
  if (physicsReport?.version !== 2 || !physicsReport.complete || physicsReport.status==='CRITICAL' || !report.length) {
    status('Run and pass Physics and Look Check before export.',true);
    if (!physicsReport) checkLook();
    return false;
  }
  if(actions.silent()){status('Exit silent review before export.',true);return false}
  if(production.doc.actionMap&&!actions.confirmed()){
    status('Review each silent stage and activity flag at 9:16 and load required audio before export.',true);return false;
  }
  const decision = outputReview(production.doc,$('view').width/$('view').height,report);
  if (!decision.ready) {
    status(decision.message,true);
    if (!report.length) checkLook();
    else $('results').scrollIntoView({block:'nearest'});
    return false;
  }
  if (!decision.confirm) return true;
  const note = report.length ? $('checkSummary').textContent : 'Lighting and motion have not been checked yet.';
  return window.confirm(note + '\nContinue with output? Choose Cancel to review first.');
}
function lock(disabled) {
  for (const control of document.querySelectorAll('button,select,input')) control.disabled = disabled;
  if (recording) $('movie').disabled = false;
}
function pause() {
  if (meter) {
    const stats = meter.report();
    $('pacing').hidden = !stats.intervals;
    $('pacing').querySelector('pre').textContent = JSON.stringify(stats,null,2);
    meter = undefined;
  }
  cancelAnimationFrame(request);
  audio.stop();
  playing = false;
  $('play').textContent = 'Play';
}
function show(t) {
  time = Math.min(production.doc.duration, Math.max(0, t));
  const frame = player.seek(time, audio.speech(production.doc, time));
  if ($('showPhysics').checked) drawPhysics($('proxies'),production,frame,physicsReport,$('view'));
  if (playing && !actions.silent()) audio.update(production, time, frame.camera);
  $('seek').value = time;
  $('readout').textContent = time.toFixed(2) + ' / ' + production.doc.duration.toFixed(2) + ' s';
  $('counter').textContent =
    Math.min(production.count, 1 + Math.floor(time * production.doc.fps)) + ' / ' + production.count;
  const next = shots.findLastIndex((s) => s.time <= time);
  if (next !== current) {
    current = next;
    [...$('cuts').children].forEach((li, i) =>
      li.firstChild.setAttribute('aria-current', String(i === current)),
    );
  }
  if (production.world.plan) {
    const { position: p, plan } = production.world;
    const { link } = p;
    $('segment').textContent = label(link.a.id) + ' → ' + label(link.b.id);
    $('distance').textContent = Math.round(p.s) + ' / ' + Math.round(plan.length) + ' m';
    $('coverage').value = p.s / plan.length;
    const style = production.doc.sequence.findLast((e) => e.camera && e.time <= time)?.camera;
    $('travel').textContent =
      label(link.type.replace(/Connector$/, '')) +
      ' · ' +
      label(!style || style === 'worldRoute' ? link.travel : style);
  }
  const missing = audio.missing(production.doc);
  const warning =
    frame.warnings[0] ?? (missing.length ? 'Missing audio files · ' + missing.join(', ') : '');
  if (warning !== $('status').textContent) status(warning, !!warning);
}
function stopRecording() {
  if (recording) recording.stop();
}
function tick(now) {
  if (!playing) return;
  try {
    const start=performance.now();
    show((now - origin) / 1000);
    meter?.sample(now,time,performance.now()-start);
    if (time >= production.doc.duration) {
      pause();
      stopRecording();
      return;
    }
    request = requestAnimationFrame(tick);
  } catch (e) {
    pause();
    stopRecording();
    status(e.message, true);
  }
}
function play() {
  if (playing) return;
  if (time >= production.doc.duration) time = 0;
  meter = playbackMeter(production.doc);
  $('pacing').hidden = true;
  playing = true;
  origin = performance.now() - time * 1000;
  $('play').textContent = 'Pause';
  request = requestAnimationFrame(tick);
}
async function task(fn) {
  if (busy || recording) return;
  pause();
  busy = true;
  lock(true);
  status('Loading…');
  try {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await fn();
  } catch (e) {
    status(e.message, true);
  } finally {
    busy = false;
    lock(false);
  }
}
function load(input, index = -1) {
  setSilent(false);
  const next = player.load(input, index >= 0);
  resetReview();
  production = next;
  $('pacing').hidden = true;
  const doc = production.doc;
  if ($('example')) $('example').selectedIndex = index;
  $('title').textContent = doc.title ?? 'Custom production';
  $('meta').textContent =
    [doc.world, doc.lighting, doc.weather].map(label).join(' · ') + ' · ' + doc.fps + ' fps';
  $('seek').max = doc.duration;
  $('route').hidden = !next.world.plan;
  $('timelineTitle').textContent = next.world.plan ? 'Route & camera' : 'Camera timeline';
  if (next.world.plan) {
    const { stops } = next.world.plan;
    $('meta').textContent = stops.map((s) => label(s.id)).join(' → ') + ' · ' + doc.fps + ' fps';
  }
  shots = doc.sequence.filter((e) => e.camera);
  if (!shots.length || shots[0].time > 0)
    shots.unshift({
      time: 0,
      camera: doc.characters.length && !doc.locations ? 'cinematicDrift' : 'worldRoute',
    });
  if (next.world.plan) {
    const { stops, length } = next.world.plan;
    shots = [
      ...shots,
      ...stops.map((n) => ({ time: (doc.duration * n.s) / length, camera: n.id })),
    ].sort((a, b) => a.time - b.time);
  }
  $('cuts').replaceChildren();
  const cues = $('storyCues');
  const timeline = [
    ...doc.captions.map(c => [c.time, c.text]),
    ...doc.reactions.map(c => [c.time, c.actor + ' · ' + label(c.emotion)]),
    ...doc.overlays.map(c => [c.time, label(c.type) + ' · ' + c.target]),
  ].sort((a,b) => a[0] - b[0]);
  cues.hidden = !timeline.length;
  cues.replaceChildren(new Option('Jump to a story cue', ''));
  for (const [at, title] of timeline)
    cues.add(new Option(at.toFixed(2) + ' s · ' + title, String(at)));
  cues.onchange = () => {
    if (!cues.value) return;
    const at = Number(cues.value);
    cues.selectedIndex = 0;
    task(() => show(at));
  };
  current = -1;
  for (const shot of shots) {
    const li = document.createElement('li'),
      button = document.createElement('button'),
      stamp = document.createElement('span');
    stamp.textContent = shot.time.toFixed(2) + ' s';
    button.append(stamp, label(shot.camera));
    button.onclick = () => {
      pause();
      show(shot.time);
    };
    li.append(button);
    $('cuts').append(li);
  }
  show(0);
}
async function movie() {
  if (recording) {
    stopRecording();
    return;
  }
  if (!confirmOutput()) return;
  try {
    pause();
    show(0);
    recording = record($('view'), production.doc.fps, audio.stream());
    lock(true);
    $('movie').textContent = 'Stop & save';
    play();
    const blob = await recording.done;
    download(blob, 'episode.webm');
    status('Recording saved');
  } catch (e) {
    status(e.message, true);
  } finally {
    pause();
    recording = null;
    lock(false);
    $('movie').textContent = 'Record WebM';
  }
}
let saving;
async function sequence() {
  if (saving || recording || busy || !confirmOutput()) return;
  const controller = (saving = new AbortController());
  const button = $('cancel');
  const restore = time;
  pause();
  lock(true);
  try {
    const parent = await window.showDirectoryPicker({ mode: 'readwrite' });
    const name = 'Frames-' + Date.now() + '-' + crypto.randomUUID().slice(0, 8);
    const folder = await parent.getDirectoryHandle(name, { create: true });
    button.hidden = false;
    button.disabled = false;
    button.onclick = () => controller.abort();
    let saved = 0;
    status('Rendering frame 1 of ' + production.count);
    await player.frames(
      async (blob, i) => {
        if (i !== saved) throw Error('Frame numbering mismatch');
        const file = await folder.getFileHandle('frame-' + String(i).padStart(6, '0') + '.png', {
          create: true,
        });
        const stream = await file.createWritable();
        try {
          await stream.write(blob);
          await stream.close();
        } catch (error) {
          await stream.abort().catch(() => {});
          throw error;
        }
        status('Saved ' + ++saved + ' / ' + production.count + ' frames');
      },
      controller.signal,
      { samples:$('sampling').value==='sharp'?1:4, adaptive:$('sampling').value==='adaptive', speech: (doc, t) => audio.speech(doc, t) },
    );
    if (saved !== production.count) throw Error('Frame sequence incomplete');
    status('Saved ' + saved + ' frames in ' + name);
  } catch (e) {
    status(
      e.name === 'AbortError'
        ? 'Export cancelled. Any completed frames remain in the selected folder.'
        : e.message,
      e.name !== 'AbortError',
    );
  } finally {
    saving = null;
    button.hidden = true;
    button.onclick = null;
    lock(false);
    try {
      player.seek(restore, audio.speech(production.doc, restore));
    } catch (e) {
      status(e.message, true);
    }
  }
}
function routeBuilder() {
  const from = $('fromPlace'),
    to = $('toPlace'),
    link = $('connector'),
    style = $('travelCamera');
  for (const select of [from, to])
    for (const id of registry.worlds) select.add(new Option(label(id), id));
  from.value = 'forest';
  to.value = 'rivers';
  for (const [select, ids] of [
    [link, registry.connectors],
    [style, registry.travelPresets],
  ]) {
    select.add(new Option('Automatic', 'auto'));
    for (const id of ids) select.add(new Option(label(id.replace(/Connector$/, '')), id));
  }
  const config = () => ({
    locations: [from.value, to.value],
    connections: [{ type: link.value, ...(style.value === 'auto' ? {} : { travel: style.value }) }],
  });
  function recommend() {
    const { links, length } = planConnections(config());
    $('suggestion').textContent =
      label(links[0].type) + ' · ' + label(links[0].travel) + ' · ' + length + ' m';
  }
  for (const select of [from, to, link, style]) select.onchange = recommend;
  recommend();
  let saved;
  $('previewRoute').onclick = () =>
    task(() => {
      if (!production) throw Error('Load an episode first');
      const { lighting, weather, seed, fps } = production.doc;
      const previous = { doc: production.doc, index: $('example').selectedIndex, time };
      load({
        ...config(),
        lighting,
        weather,
        seed,
        fps,
        title: label(from.value) + ' to ' + label(to.value),
      });
      saved ??= previous;
      $('returnScene').hidden = false;
      status('Route ready. Press Play or choose a stop.');
    });
  $('returnScene').onclick = () =>
    task(() => {
      if (!saved) return;
      load(saved.doc, saved.index);
      show(saved.time);
      saved = undefined;
      $('returnScene').hidden = true;
    });
  return () => {
    saved = undefined;
    $('returnScene').hidden = true;
  };
}
function setupLibrary() {
  const examples = JSON.parse($('examples').textContent);
  const exitRoute = routeBuilder();
  for (const [i, sample] of examples.entries()) $('example').add(new Option(sample.title, String(i)));
  $('example').onchange = () => {
    const i = $('example').selectedIndex;
    task(() => {
      load(examples[i], i);
      exitRoute();
    });
  };
  $('open').onclick = () => $('file').click();
  $('file').onchange = () =>
    task(async () => {
      const file = $('file').files[0];
      $('file').value = '';
      if (!file || file.size > 1024 * 1024) throw Error('Select a scene JSON up to 1 MB');
      load(JSON.parse(await file.text()));
      exitRoute();
    });
  $('save').onclick = () =>
    download(
      new Blob([JSON.stringify(production.doc, null, 2)], { type: 'application/json' }),
      'scene.json',
    );
  return examples[0];
}

function start(direct, episode, assets) {
  const initial = episode ? {...episode,cameraPolicy:'story'} : setupLibrary();
  player = createPlayer($('view'), { direct, assets });
  if (typeof window.showDirectoryPicker === 'function') {
    $('frames').hidden = false;
    $('frames').onclick = sequence;
  }
  const resize = () => player.size(...$('format').value.split(',').map(Number));
  resize();
  $('format').onchange = () =>
    task(() => {
      resize();
      resetReview();
      show(time);
    });
  $('play').onclick = () => (playing ? pause() : play());
  // Coalesce slider events. Use a smaller buffer only while dragging.
  let scrub,restore,dragging=false;
  function settle(){
    cancelAnimationFrame(scrub);
    clearTimeout(restore);
    if(!dragging)return;
    dragging=false;
    player.previewSize(...$('format').value.split(',').map(Number));
    show($('seek').valueAsNumber);
  }
  $('seek').oninput = () => {
    pause();
    cancelAnimationFrame(scrub);
    if(!production.doc.polish)return show($('seek').valueAsNumber);
    if(!dragging){
      dragging=true;
      const [w,h]=$('format').value.split(',').map(Number);
      const divisor=Math.max(w,h)>960?4:2;
      player.previewSize(w/divisor,h/divisor);
    }
    scrub=requestAnimationFrame(()=>show($('seek').valueAsNumber));
    clearTimeout(restore);
    restore=setTimeout(settle,180);
  };
  $('seek').onchange=settle;
  $('seek').onblur=settle;
  $('audio').onclick = () => $('sounds').click();
  $('sounds').onchange = () =>
    task(async () => {
      const files = Array.from($('sounds').files);
      $('sounds').value = '';
      resetReview();
      const hashes=JSON.parse(decodeURIComponent(document.body.dataset.audio??'%7B%7D'));
      await audio.load(files,hashes);
      show(time);
      if (!$('status').textContent) status('Audio loaded');
    });
  $('still').onclick = () =>
    task(async () => {
      if (!confirmOutput()) return;
      show(time);
      download(await player.png(), 'frame-' + Math.round(time * production.doc.fps) + '.png');
      status('Frame saved');
    });
  $('check').onclick = checkLook;
  $('silentReview').onchange=()=>{pause();setSilent(actions.silent());show(time)};
  $('showPhysics').onchange=()=>{
    if(actions.silent())setSilent(false);
    togglePhysics($('showPhysics').checked);
    show(time);
  };
  $('sheet').onclick = () =>
    task(async () => {
      download(await player.png(contactSheet(report)), 'lighting-check.png');
      status('Contact sheet saved');
    });
  $('movie').onclick = movie;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pause();
      stopRecording();
    }
  });
  window.addEventListener('pagehide', (e) => {
    pause();
    stopRecording();
    saving?.abort();
    checking?.abort();
    if (!e.persisted) {
      audio.dispose();
      player.dispose();
    }
  });
  $('view').addEventListener('webglcontextlost', () => {
    pause();
    stopRecording();
    saving?.abort();
    checking?.abort();
    status('Graphics context lost. Reload to resume.', true);
  });
  task(() => load(initial, 0));
}
export function boot(direct, episode, assets) {
  try {
    start(direct, episode, assets);
  } catch (e) {
    lock(true);
    status('WebGL 2 could not start. ' + e.message, true);
  }
}
