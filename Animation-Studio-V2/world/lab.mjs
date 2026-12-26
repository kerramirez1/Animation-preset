import * as T from 'three';
import { catalog, categories, groupOf, title } from './land.mjs';
import { worldFinish } from './finish.mjs';
import { collections, locations } from './locations.mjs';
import { createWorld, moods, weathers } from './engine.mjs';
import { viewAt, sections, houseStops, checkpointTours } from './routes.mjs';

const $ = (id) => document.getElementById(id);
const ui = [
  'drawer',
  'collection',
  'filter',
  'count',
  'name',
  'group',
  'mode',
  'format',
  'frame',
  'view',
  'loading',
  'pad',
  'transport',
  'hint',
  'play',
  'restart',
  'seek',
  'clock',
  'stops',
  'mood',
  'weather',
  'seed',
  'detail',
  'speed',
  'shuffle',
  'info',
  'status',
  'save',
];
const el = Object.fromEntries(ui.map((k) => [k, $(k)]));
function status(message, error = false) {
  el.status.textContent = message;
  el.status.dataset.error = String(error);
}
function fail(error) {
  el.loading.hidden = false;
  el.loading.textContent = 'Preview unavailable. Check WebGL 2 support and reload. ' + error.message;
  status(error.message, true);
}
function start() {
  const renderer = new T.WebGLRenderer({ canvas: el.view, antialias: true });
  const finish = worldFinish(renderer);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(),
    ahead = new T.PerspectiveCamera();
  const narrow = matchMedia('(max-width:800px)');
  const keys = new Set(),
    feet = new T.Vector3(),
    rotation = new T.Euler(0, 0, 0, 'YXZ');
  let world,
    preset = 'journey',
    playing = false,
    u = 0,
    duration = 30,
    last = 0,
    seconds = 0,
    aspect = 1,
    dirty = true,
    drag;
  let stops = [],
    lost = false;
  const buttons = new Map();
  const groups = {
    'Featured route': ['journey'],
    ...collections,
    Interior: categories.Interior,
    ...categories,
  };
  const colors = [
    '#f5c880',
    '#f5dfb5',
    '#9ccf77',
    '#e69863',
    '#5bc8e9',
    '#89a7db',
    '#debb79',
    '#e0f6fc',
    '#71dcb4',
    '#ca8771',
    '#db9bea',
    '#73acfa',
    '#ba9d90',
    '#fb8055',
  ];
  function list() {
    const q = el.filter.value.trim().toLowerCase();
    buttons.clear();
    el.collection.replaceChildren();
    for (const [n, [group, ids]] of Object.entries(groups).entries()) {
      const section = document.createElement('section'),
        heading = document.createElement('h3');
      heading.textContent = group;
      section.append(heading);
      for (const id of ids) {
        if (!(group + ' ' + title(id) + ' ' + id).toLowerCase().includes(q)) continue;
        const button = document.createElement('button');
        button.style.setProperty('--chip', colors[n % colors.length]);
        button.textContent = title(id);
        button.setAttribute('aria-pressed', id === preset);
        button.onclick = () => {
          if (!el.seed.reportValidity()) return;
          if (narrow.matches) el.drawer.open = false;
          build(id, true);
        };
        buttons.set(id, button);
        section.append(button);
      }
      if (section.childElementCount > 1) el.collection.append(section);
    }
    el.count.textContent = buttons.size + ' / ' + (catalog.length + locations.length);
    if (!buttons.size) el.collection.textContent = 'No matches. Try a category or clear the search.';
  }
  function resize() {
    const w = el.frame.clientWidth,
      h = el.frame.clientHeight;
    if (!w || !h) return;
    aspect = { wide: 16 / 9, vertical: 9 / 16, square: 1 }[el.format.value] ?? w / h;
    const height = Math.min(h, w / aspect);
    renderer.setPixelRatio(Math.min(devicePixelRatio, el.detail.value === '1' ? 1 : 2));
    renderer.setSize(Math.floor(height * aspect), Math.floor(height));
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  function setPlaying(v) {
    playing = v;
    el.play.textContent = v ? 'Pause' : u >= 1 ? 'Replay' : 'Play';
    dirty = true;
  }
  function seek(v) {
    u = v;
    seconds = u * duration;
    el.seek.value = String(u);
    el.clock.textContent = seconds.toFixed(1) + ' / ' + duration + ' s';
    const active = stops.findLastIndex(([, at]) => at <= u);
    for (const [i, b] of [...el.stops.children].entries())
      b.setAttribute('aria-current', String(i === active));
    if (u >= 1) setPlaying(false);
    dirty = true;
  }
  function controls() {
    const route = el.mode.value === 'route',
      walk = el.mode.value === 'walk';
    keys.clear();
    drag = null;
    setPlaying(false);
    el.transport.hidden = el.stops.hidden = !route;
    el.pad.hidden = el.hint.hidden = route;
    el.speed.disabled = !route;
    el.hint.textContent =
      'Drag to look around. Move with WASD, arrow keys or the on-screen pad.' +
      (walk ? '' : ' Q / E adjusts altitude.');
    for (const button of el.pad.children)
      button.disabled = walk && ['KeyQ', 'KeyE'].includes(button.dataset.key);
    if (route) {
      seek(u);
      return;
    }
    if (walk) {
      const w = world.model;
      if (w.house) {
        viewAt(w, u, aspect, camera);
        const { x, z } = camera.position;
        feet.set(x, world.ground(x, z), z);
        rotation.setFromQuaternion(camera.quaternion, 'YXZ');
      } else {
        const z = w.interior || w.journey ? 9 : 0;
        feet.set(0, world.ground(0, z), z);
        rotation.set(0, 0, 0);
      }
      camera.position.copy(feet);
      camera.position.y += 1.68;
    } else rotation.setFromQuaternion(camera.quaternion, 'YXZ');
    camera.fov = 67;
    camera.updateProjectionMatrix();
    el.view.focus({ preventScroll: true });
  }
  let pending = 0;
  function build(id, reset = false) {
    if (!el.seed.reportValidity()) return;
    const radius = Number(el.detail.value),
      seed = el.seed.valueAsNumber,
      mood = el.mood.value;
    cancelAnimationFrame(pending);
    el.loading.textContent = 'Building ' + title(id) + '…';
    el.loading.hidden = false;
    el.frame.setAttribute('aria-busy', 'true');
    el.mode.disabled = el.save.disabled = true;
    // Paint the loading state before generating the first ring of tiles.
    pending = requestAnimationFrame(() => {
      pending = requestAnimationFrame(() => {
        pending = 0;
        try {
          loadWorld(id, reset, radius, seed, mood);
        } catch (error) {
          if (!world) {
            fail(error);
            return;
          }
          status(error.message, true);
        } finally {
          el.mode.disabled = el.save.disabled = !world;
          el.frame.removeAttribute('aria-busy');
          if (world) el.loading.hidden = true;
        }
      });
    });
  }
  function loadWorld(id, reset, radius, seed, mood) {
    const next = createWorld({
      preset: id,
      seed,
      radius,
      mood,
      weather: el.weather.value,
      shadows: radius > 1,
    });
    try {
      const eye =
        reset || el.mode.value === 'route'
          ? viewAt(next.model, reset ? 0 : u, aspect, ahead).position
          : camera.position;
      next.update(eye, reset ? 0 : seconds);
    } catch (error) {
      next.dispose();
      throw error;
    }
    world?.dispose();
    world = next;
    preset = id;
    renderer.shadowMap.enabled = radius > 1;
    scene.add(world.root);
    scene.fog = world.fog;
    scene.background = world.fog.color;
    for (const [key, button] of buttons) button.setAttribute('aria-pressed', String(key === preset));
    el.group.textContent =
      groupOf(id) ??
      Object.keys(collections).find((k) => collections[k].includes(id)) ??
      'Featured route';
    el.name.textContent = title(id);
    stops = world.model.journey
      ? sections
      : world.model.checkpoint
        ? checkpointTours[id].stops
        : world.model.house
          ? houseStops
          : [
              ['Start', 0],
              ['Midpoint', 0.5],
              ['End', 1],
            ];
    duration = world.model.routeSeconds;
    el.stops.replaceChildren();
    for (const [name, t] of stops) {
      const button = document.createElement('button');
      button.textContent = name;
      button.onclick = () => {
        seek(t);
        setPlaying(false);
      };
      el.stops.append(button);
    }
    el.mode.options[1].disabled =
      !!world.model.location ||
      world.model.space ||
      world.model.sub ||
      ['openSea', 'floatingIslands', 'volcanicLandscape'].includes(preset);
    if (reset) {
      u = 0;
      el.mode.value = 'route';
    }
    if (reset || el.mode.value === 'route') controls();
    resize();
    status('');
  }
  function move(dt) {
    const pressed = (...ids) => Number(ids.some((key) => keys.has(key)));
    const dx = pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft');
    const dz = pressed('KeyS', 'ArrowDown') - pressed('KeyW', 'ArrowUp');
    const fly = el.mode.value === 'fly';
    const speed = (dt * (fly ? 10 : 4)) / Math.max(1, Math.hypot(dx, dz));
    const a = rotation.y,
      x = speed * (dx * Math.cos(a) + dz * Math.sin(a)),
      z = speed * (dz * Math.cos(a) - dx * Math.sin(a));
    if (fly) {
      camera.position.x += x;
      camera.position.z += z;
      camera.position.y += speed * (pressed('KeyE') - pressed('KeyQ'));
    } else {
      if (x || z) feet.copy(world.walk(feet, x, z));
      camera.position.copy(feet);
      camera.position.y += 1.68;
    }
    camera.rotation.copy(rotation);
  }
  function render() {
    if (el.mode.value === 'route') viewAt(world.model, u, aspect, camera);
    world.update(camera.position, seconds);
    finish.render(scene, camera, world.lighting);
    const { x, y, z } = camera.position;
    el.info.textContent =
      world.tiles.size + ' tiles  ·  XYZ  ' + [x, y, z].map((v) => v.toFixed(1)).join('  ');
    dirty = false;
  }
  function tick(now) {
    const dt = Math.min(0.08, (now - last) / 1000);
    last = now;
    if (pending || lost || !world || document.hidden) return;
    try {
      if (playing) seek(Math.min(1, u + (dt * Number(el.speed.value)) / duration));
      if (el.mode.value !== 'route') {
        move(dt);
        seconds += dt;
        dirty = true;
      }
      if (dirty) render();
      if (playing)
        world.prepare(viewAt(world.model, Math.min(1, u + 1.1 / duration), aspect, ahead).position);
    } catch (error) {
      renderer.setAnimationLoop(null);
      fail(error);
    }
  }
  el.save.onclick = () => {
    if (!world || lost) return;
    const name = preset + '-' + world.model.seed + '.png';
    const [width, height] = [
      Math.round(Math.min(1920, 1920 * aspect)),
      Math.round(Math.min(1920, 1920 / aspect)),
    ];
    try {
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
      render();
      el.view.toBlob((blob) => {
        if (!blob) {
          status('PNG export failed.', true);
          return;
        }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        status('Exported ' + name);
      }, 'image/png');
    } catch (error) {
      status(error.message, true);
    } finally {
      resize();
    }
  };
  el.filter.oninput = list;
  el.mode.onchange = controls;
  el.format.onchange = resize;
  el.weather.onchange = el.detail.onchange = el.mood.onchange = () => build(preset);
  el.seed.onchange = () => build(preset, true);
  el.shuffle.onclick = () => {
    el.seed.value = String(Math.floor(Math.random() * 2147483648));
    build(preset, true);
  };
  el.seek.oninput = () => {
    seek(el.seek.valueAsNumber);
    setPlaying(false);
  };
  el.play.onclick = () => {
    if (u >= 1) seek(0);
    setPlaying(!playing);
  };
  el.restart.onclick = () => {
    seek(0);
    setPlaying(true);
  };
  for (const button of el.pad.children) {
    button.onpointerdown = (e) => {
      button.setPointerCapture(e.pointerId);
      keys.add(button.dataset.key);
    };
    button.onlostpointercapture = () => keys.delete(button.dataset.key);
  }
  el.view.onpointerdown = (e) => {
    if (el.mode.value === 'route') return;
    drag = e;
    el.view.setPointerCapture(e.pointerId);
  };
  el.view.onpointermove = (e) => {
    if (drag?.pointerId !== e.pointerId) return;
    rotation.y -= (e.clientX - drag.clientX) * 0.005;
    rotation.x = T.MathUtils.clamp(rotation.x - (e.clientY - drag.clientY) * 0.005, -1.48, 1.48);
    drag = e;
  };
  el.view.onlostpointercapture = () => {
    drag = null;
  };
  window.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input,select,button,summary,a')) return;
    if (el.mode.value === 'route') {
      if (e.code === 'Space') {
        e.preventDefault();
        el.play.click();
      }
      return;
    }
    if (/^(Key[WASDQE]|Arrow(Up|Down|Left|Right))$/.test(e.code)) {
      e.preventDefault();
      keys.add(e.code);
    }
  };
  window.onkeyup = (e) => keys.delete(e.code);
  window.onblur = () => keys.clear();
  el.view.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    status('Graphics connection lost. Waiting for recovery…', true);
  });
  el.view.addEventListener('webglcontextrestored', () => {
    finish.clearMaps();
    lost = false;
    dirty = true;
    status('Preview restored');
  });
  narrow.onchange = () => {
    el.drawer.open = !narrow.matches;
  };
  el.drawer.querySelector('summary').onclick = (e) => {
    if (!narrow.matches) e.preventDefault();
  };
  narrow.onchange();
  for (const id of weathers) el.weather.add(new Option(title(id), id));
  for (const id of moods) el.mood.add(new Option(title(id), id));
  list();
  build(preset, true);
  new ResizeObserver(resize).observe(el.frame);
  renderer.setAnimationLoop(tick);
  window.addEventListener('pagehide', (e) => {
    if (e.persisted) return;
    cancelAnimationFrame(pending);
    renderer.setAnimationLoop(null);
    world?.dispose();
    finish.dispose();
    renderer.dispose();
  });
}
try {
  start();
} catch (error) {
  fail(error);
}
