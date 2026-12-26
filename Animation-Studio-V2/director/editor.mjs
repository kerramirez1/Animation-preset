import * as T from 'three';
import { actions, directions, expressions, props, cast } from '../src/index.mjs';
import { presets } from '../Camera-Presets/Camera-Kit.mjs';
import { timeline, defaults, framing, ramps, transitions } from './timeline.mjs';
import { compositor } from './compositor.mjs';
import { locations, supportsExtras } from '../world/locations.mjs';
import { moods, weathers } from '../world/weather.mjs';
import { catalog, title } from '../world/land.mjs';
import { createStage } from './stage.mjs';

const $ = (id) => document.getElementById(id);
const status = (message) => {
  $('status').textContent = message;
};
const formats = { vertical: [1080, 1920], wide: [1920, 1080], square: [1440, 1440] };
const label = (s) => s.replace(/([A-Z])/g, ' $1').replace(/^./, (x) => x.toUpperCase());
const initial = [
  { action: 'walkTravel', camera: 'follow', duration: 2, framing: 'full' },
  { action: 'doubleTake', camera: 'pushAndDrift', duration: 1.6, expression: 'confused' },
  { action: 'pressButton', camera: 'insert', duration: 1.5, transition: 'whipPan' },
  {
    action: 'surprise',
    camera: 'reactionCutIn',
    expression: 'shock',
    duration: 1.2,
    transition: 'flash',
    overlap: 0.18,
  },
  {
    action: 'stepBack',
    camera: 'orbitPullOut',
    duration: 2.5,
    transition: 'dayToNight',
    expression: 'nervous',
  },
];
function download(blob, name) {
  if (!blob) throw Error('Export failed. Please try again.');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  status('Exported ' + name);
}
function start() {
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.shadowMap.enabled = true;
  const mat = $('mat'),
    fx = compositor(renderer),
    world = createStage();
  mat.append(renderer.domElement);
  let data = initial.map((c) => ({ ...defaults, ...c })),
    track = timeline(data);
  let index = 0,
    time = 0,
    playing = false,
    last,
    dirty = false;
  for (const id of ['station', ...catalog, ...locations]) $('world').add(new Option(title(id), id));
  const fields = Object.keys(defaults).filter((id) => id !== 'gaze');
  for (const [id, values] of Object.entries({
    actor: cast.map((c) => c.id),
    partner: ['none', ...cast.map((c) => c.id)],
    direction: ['auto', ...directions],
    action: actions,
    prop: ['auto', ...props],
    expression: ['auto', ...expressions],
    mood: moods,
    weather: weathers,
    camera: ['worldRoute', 'castRoute', ...Object.keys(presets)],
    framing,
    ramp: Object.keys(ramps),
    transition: transitions,
  }))
    for (const key of values)
      $(id).add(new Option(id === 'actor' ? cast.find((c) => c.id === key).name : label(key), key));
  const routeOption = $('camera').querySelector('option[value="worldRoute"]');
  routeOption.textContent = 'World route (no lead)';
  const actionTitle = (c) => (c.camera === 'worldRoute' ? title(c.world) : label(c.action));
  const render = () => {
    const state = track.at(time),
      c = state.incoming.clip;
    fx.draw(state, world.stage);
    $('title').textContent = c.index + 1 + ' · ' + actionTitle(c) + ' / ' + label(c.camera);
    $('seek').value = time;
    $('read').textContent = time.toFixed(2) + ' / ' + track.duration.toFixed(2) + ' s';
    for (const shot of track.clips) {
      $('strip').children[shot.index].querySelector('i').style.width =
        100 * T.MathUtils.clamp((time - shot.start) / shot.duration, 0, 1) + '%';
    }
  };
  function resize() {
    const [w, h] = formats[$('format').value];
    const scale = Math.min(mat.clientWidth / w, mat.clientHeight / h);
    if (!scale) return;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.setSize(Math.max(1, Math.floor(w * scale)), Math.max(1, Math.floor(h * scale)));
    render();
  }
  function play(v) {
    playing = v;
    last = null;
    $('play').textContent = v ? 'Pause' : 'Play';
  }
  function select(i, seek = true) {
    index = i;
    const c = track.clips[i];
    for (const id of fields) {
      if (typeof c[id] === 'boolean') $(id).checked = c[id];
      else $(id).value = c[id];
    }
    $('keys').value = JSON.stringify({ tracks: c.tracks ?? {}, travel: c.travel }, null, 2);
    $('shot').textContent = 'Shot ' + (i + 1);
    routeOption.disabled = c.world === 'station';
    $('camera').querySelector('option[value="castRoute"]').disabled = routeOption.disabled;
    for (const id of ['mood', 'weather', 'crowd']) $(id).disabled = routeOption.disabled;
    $('crowd').disabled = !supportsExtras(c.world);
    $('crowd').title = supportsExtras(c.world)
      ? 'Background performers'
      : 'No standing area for extras in this set';
    $('mood').disabled ||= c.night || c.transition === 'dayToNight';
    for (const id of ['actor', 'partner', 'action', 'expression', 'direction', 'prop', 'framing'])
      $(id).disabled = c.camera === 'worldRoute';
    $('transition').disabled = !i;
    $('overlap').disabled = !i || ['cut', 'matchCut'].includes(c.transition);
    $('left').disabled = !i;
    $('right').disabled = i === data.length - 1;
    $('remove').disabled = data.length === 1;
    for (const [k, b] of [...$('strip').children].entries())
      b.setAttribute('aria-current', String(k === i));
    if (seek) {
      play(false);
      time = c.start + c.fade;
      render();
    }
  }
  function rebuild(i, seek = true) {
    $('seek').max = track.duration;
    $('strip').replaceChildren();
    for (const c of track.clips) {
      const b = document.createElement('button'),
        s = document.createElement('span');
      b.textContent = actionTitle(c);
      s.textContent = label(c.actor) + ' · ' + c.duration + ' s';
      b.style.flexGrow = c.duration;
      b.append(s, document.createElement('i'));
      b.onclick = () => select(c.index);
      $('strip').append(b);
    }
    select(i, seek);
  }
  function change(next, i = index, preserve = false) {
    try {
      const compiled = timeline(next);
      if (
        new Blob([JSON.stringify({ version: 2, format: 'vertical', shots: next }, null, 2)]).size >
        1024 * 1024
      )
        throw Error('Keep the exported sequence under 1 MB. Split long sequences into separate files.');
      const local = time - track.clips[index].start;
      data = next;
      track = compiled;
      dirty = true;
      play(false);
      rebuild(i, false);
      const c = track.clips[i];
      time = c.start + (preserve ? T.MathUtils.clamp(local, c.fade, c.duration) : c.fade);
      render();
      status('');
      return true;
    } catch (e) {
      status(e.message);
      return false;
    }
  }
  function patch(values) {
    const next = data.slice();
    next[index] = { ...data[index], ...values };
    return change(next, index, true);
  }
  for (const id of fields)
    $(id).onchange = () => {
      const el = $(id);
      if (!el.checkValidity() || el.value === '') {
        el.reportValidity();
        status('Check ' + id);
        return;
      }
      const value =
        el.type === 'checkbox'
          ? el.checked
          : typeof defaults[id] === 'number'
            ? Number(el.value)
            : el.value;
      const values = { [id]: value };
      if (
        id === 'world' &&
        value === 'station' &&
        ['worldRoute', 'castRoute'].includes($('camera').value)
      )
        values.camera = defaults.camera;
      if (!patch(values)) select(index, false);
    };
  $('apply').onclick = () => {
    try {
      const value = JSON.parse($('keys').value);
      if (
        !value ||
        Array.isArray(value) ||
        typeof value !== 'object' ||
        Object.keys(value).some((k) => !['tracks', 'travel'].includes(k))
      )
        throw Error('Use an object with tracks and optional travel.');
      if (patch({ tracks: value.tracks ?? {}, travel: value.travel })) status('Keys applied');
    } catch (e) {
      status(e.message);
    }
  };
  $('speech').onclick = () => {
    const c = data[index],
      d = c.duration;
    $('keys').value = JSON.stringify(
      {
        travel: c.travel,
        tracks: {
          ...c.tracks,
          phoneme: ['MBP', 'AA', 'L', 'O', 'SIL'].map((v, i) => [(i * d) / 5, v]),
          gaze: [
            [0, -0.7],
            [d, 0.8],
          ],
        },
      },
      null,
      2,
    );
    status('Choose Apply keys to use the example.');
  };
  for (const id of ['add', 'duplicate', 'remove', 'left', 'right'])
    $(id).onclick = () => {
      const next = data.slice();
      let i = index;
      if (id === 'remove') {
        if (!confirm('Remove shot ' + (i + 1) + '?')) return;
        next.splice(i, 1);
        i = Math.min(i, next.length - 1);
      } else if (id === 'left' || id === 'right') {
        i += id === 'left' ? -1 : 1;
        [next[index], next[i]] = [next[i], next[index]];
      } else
        next.splice(
          ++i,
          0,
          id === 'add' ? { ...defaults, actor: data[index].actor } : structuredClone(data[index]),
        );
      if (change(next, i))
        $('strip').children[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
  $('seek').oninput = () => {
    play(false);
    time = +$('seek').value;
    render();
  };
  $('seek').onchange = () => select(track.at(time).incoming.clip.index, false);
  $('play').onclick = () => {
    if (time >= track.duration) time = 0;
    play(!playing);
  };
  $('start').onclick = () => select(0);
  $('format').onchange = () => {
    dirty = true;
    resize();
  };
  $('save').onclick = () => {
    download(
      new Blob([JSON.stringify({ version: 2, format: $('format').value, shots: data }, null, 2)], {
        type: 'application/json',
      }),
      'sequence.json',
    );
    dirty = false;
  };
  $('open').onclick = () => $('file').click();
  $('file').onchange = async () => {
    const file = $('file').files[0];
    if (!file) return;
    $('file').value = '';
    play(false);
    try {
      if (file.size > 1024 * 1024) throw Error('Sequence exceeds 1 MB');
      const next = JSON.parse(await file.text());
      if (next?.version !== 2 || typeof next.format !== 'string' || !Object.hasOwn(formats, next.format))
        throw Error('Choose a Director v2 sequence');
      timeline(next.shots);
      if (dirty && !confirm('Replace the unsaved sequence?')) return;
      if (change(next.shots, 0)) {
        $('format').value = next.format;
        resize();
        dirty = false;
        status('Sequence loaded');
      }
    } catch (e) {
      status(e.message);
    }
  };
  $('still').onclick = () => {
    play(false);
    $('still').disabled = true;
    try {
      renderer.setPixelRatio(1);
      renderer.setSize(...formats[$('format').value], false);
      render();
      const name = 'frame-' + time.toFixed(3) + '.png';
      renderer.domElement.toBlob((blob) => {
        $('still').disabled = false;
        if (blob) download(blob, name);
        else status('Could not export frame');
      });
    } catch (e) {
      $('still').disabled = false;
      status(e.message);
    } finally {
      resize();
    }
  };
  rebuild(0, false);
  resize();
  status('');
  const observer = new ResizeObserver(resize);
  observer.observe(mat);
  document.addEventListener('visibilitychange', () => {
    last = null;
  });
  renderer.domElement.addEventListener('webglcontextlost', () => {
    play(false);
    status('Graphics interrupted. Save the sequence and reopen Director.');
  });
  renderer.setAnimationLoop((ms) => {
    if (!playing || document.hidden) return;
    if (last != null)
      time = Math.min(track.duration, time + (ms - last) * 0.001 * Number($('speed').value));
    last = ms;
    try {
      const i = track.at(time).incoming.clip.index;
      if (i !== index) select(i, false);
      render();
      if (time >= track.duration) play(false);
    } catch (e) {
      play(false);
      status(e.message);
    }
  });
  window.addEventListener('pagehide', (e) => {
    if (e.persisted) return;
    observer.disconnect();
    renderer.setAnimationLoop(null);
    world.dispose();
    fx.dispose();
    renderer.dispose();
  });
}
try {
  start();
} catch (e) {
  status('Preview unavailable. Check WebGL 2. ' + e.message);
  console.error(e);
}
