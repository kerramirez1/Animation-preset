import { coursePreview } from '../src/course-preview.mjs';
import { createSequence } from '../src/sequence.mjs';
import * as T from 'three';
import {
  createCharacter,
  cast,
  actions, directions, props, bodyActions, interactions, reactions, swimmingActions, climbingActions,
  expressions,
  makeProp,
  motionBounds,
  frameCamera,
} from '../src/index.mjs';

const $ = (id) => document.getElementById(id);
const timed=new Set([...bodyActions,...interactions,...reactions,...swimmingActions,...climbingActions]);
const stage = $('stage'),
  status = $('status');

function start() {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera();
  const obstacles=coursePreview(scene);
  const sun = new T.DirectionalLight(0xffedce, 2.05);
  sun.position.set(-4, 7, 5);
  scene.add(new T.HemisphereLight(0xfff8f3, 0xe4d5dc, 1.88), sun);
  let actor,
    action = 'idle',
    expression = 'auto',
    sequence,
    bounds,
    seconds = 0,
    previous;
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let facing = 0, detach = null;
  const items = new Map();
  const actors = [true, false].flatMap((hasRole) =>
    ['male', 'female'].flatMap((gender) =>
      cast.filter((p) => !p.story && !!p.role === hasRole && p.gender === gender)
        .map((p) => createCharacter(p.id)),
    ),
  );
  actors.push(...cast.filter(p => p.story).map(p => createCharacter(p.id)));
  for(const id of directions)$('view').add(new Option(id,id));
  for(const id of props.slice(5))$('prop').add(new Option(id,id));
  const picker = $('character');
  for (const [index,a] of actors.entries()) {
    const p = a.profile;
    const label = p.story ? p.role : p.name + (p.role ? ' · '+p.role : '');
    picker.add(new Option(String(index+1).padStart(2,'0')+'  '+label,p.id));
  }
  for (const key of [...actions,'sequence'])
    $('mode').add(new Option(key==='sequence' ? 'Smooth sequence' : key[0].toUpperCase()+key.slice(1),key));
  const point = new T.Vector3();
  const controls = [...document.querySelectorAll('input[type=range]:not(#playhead)')];
  function button(container, label, value, callback, thumb) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.value = value;
    if (thumb) b.append(thumb);
    b.append(label);
    b.addEventListener('click', callback);
    $(container).append(b);
  }
  function select(container, value) {
    for (const b of $(container).children)
      b.setAttribute('aria-pressed', String(b.dataset.value === value));
  }
  function dimensions() {
    const w = stage.clientWidth,
      h = stage.clientHeight;
    if (!w || !h) return;
    // Panatilihin ang parehong aspect ratio ng camera at ng canvas kahit mag-rotate ang telepono.
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    frameCamera(camera, bounds, w / h, 0.102);
    draw();
  }
  function options() {
    const o = { expression, autoBlink:$('blink').checked, view:$('view').value,
      facing, shapeSeed:+$('seed').value, stomp:+$('stomp').value };
    if(directions.includes(o.view)){o.direction=o.view;o.view='bodyFront'}
    if (+$('lean').value) o.lean = +$('lean').value * Math.PI/180;
    if (+$('tilt').value) o.tilt = +$('tilt').value * Math.PI/180;
    if (+$('turn').value || facing) o.gaze = +$('turn').value || .92;
    return o;
  }
  function draw() {
    // Iisang oras ang gamitin ng buong katawan. Huwag magpalit ng pose sa gitna ng render.
    const overrides = options();
    if (sequence) {
      sequence.at(seconds, overrides);
      $('playhead').value = seconds;
      $('elapsed').textContent = seconds.toFixed(2);
    } else actor.animate(timed.has(action)?Math.min(3,seconds):seconds, action, overrides);
    if(!sequence){$('playhead').value=seconds;$('elapsed').textContent=seconds.toFixed(2)}
    const adventure=obstacles.at(actor,action,seconds);
    $('shadow').hidden=adventure;
    $('floor').hidden=adventure;
    renderer.render(scene, camera);
    point.copy(actor.body.position);point.y=0;
    point.applyMatrix4(actor.root.matrixWorld).project(camera);
    $('shadow').style.left = 50 + point.x * 50 + '%';
    $('shadow').style.top = 50 - point.y * 50 + '%';
    $('shadow').style.width =
      (100 * actor.profile.height) / (camera.right - camera.left) + '%';
    $('floor').style.height = 57 + point.y * 50 + '%';
    const time = seconds.toFixed(1) + ' s';
    if ($('time').textContent !== time) $('time').textContent = time;
  }
  function cue(next, move) {
    const changed = next !== actor;
    detach?.();
    detach = null;
    actor?.root.removeFromParent();
    actor = next;
    scene.add(actor.root);
    action = move;
    picker.value=actor.id;
    $('mode').value=action;
    $('stomp').disabled=action!=='march';
    if(changed) $('prop').value=actor.profile.prop || 'none';
    const prop = $('prop').value;
    if (prop !== 'none') {
      if (!items.has(prop)) items.set(prop,makeProp(prop));
      detach = actor.attach($('view').value==='bodySide' ? 'L' : 'R',items.get(prop));
    }
    const groupIndex=Math.floor(actors.indexOf(actor)/10);
    select('collections',String(groupIndex));
    for(const [i,b] of [...$('actors').children].entries())
      b.hidden=Math.floor(i/10)!==groupIndex;
    seconds = 0;
    // Isama ang lahat ng hakbang at kumpas, kahit ang pose na pinakamalayo ang kamay.
    actor.root.position.x = 0;
    sequence = action === 'sequence' ? createSequence(actor) : null;
    $('scrub').hidden = !sequence && !timed.has(action);
    $('playhead').max=sequence?8:3;
    const o=options();
    bounds = sequence ? sequence.bounds(30,o) : motionBounds(actor, action, 3, 60, o);
    previous = undefined;
    $('name').textContent = actor.profile.name;
    $('role').textContent = actor.profile.role;
    $('index').textContent =
      'No. ' + String(actors.indexOf(actor) + 1).padStart(2, '0');
    select('actors', actor.id);
    select('actions', action);
    dimensions();
  }
  function thumbnail(a) {
    const image = document.createElement('img');
    image.alt = '';
    scene.add(a.root);
    const box = new T.Box3().setFromObject(a.head, true);
    box.min.y -= 0.12;
    frameCamera(camera, box, 1, 0.038);
    renderer.render(scene, camera);
    image.src = renderer.domElement.toDataURL('image/png');
    a.root.removeFromParent();
    return image;
  }
  function tick(ms) {
    if (!paused && previous != null && !document.hidden) {
      seconds += Math.min((ms - previous) / 1000, 0.1) * Number($('speed').value);
      if ((sequence||timed.has(action)) && seconds >= (sequence?.duration??3)) {
        seconds = sequence?.duration??3;
        paused = true;
        $('toggle').textContent = 'Play';
      }
      draw();
    }
    previous = ms;
  }
  function refresh() {
    const angle=+$('light').value*Math.PI/180;
    sun.position.set(8*Math.cos(angle),-8*Math.sin(angle),5);
    stage.classList.toggle('guides',$('guides').checked);
    for(const id of ['light','tilt','lean']) $(id+'Val').textContent=$(id).value+'°';
    $('stompVal').textContent=Number($('stomp').value).toFixed(2);
    $('seedVal').textContent='#'+$('seed').value;
    $('speedVal').textContent = Number($('speed').value).toFixed(2) + '×';
    $('turnVal').textContent = Math.round(Number($('turn').value) * 100) + '%';
    $('toggle').textContent = paused ? 'Play' : 'Pause';
    draw();
  }
  function save() {
    const label = actor.id + '-' + action +
      (expression === 'auto' ? '' : '-' + expression.replaceAll(' ', '-'));
    const b = new T.Box3().setFromObject(actor.root, true);
    const v = b.getSize(new T.Vector3());
    // Bigyan ng espasyo ang buong silweta, kabilang ang paa, sombrero at anumang prop.
    const ratio = v.x / v.y;
    const width = Math.round(Math.min(1800, 1800 * ratio));
    const height = Math.round(Math.min(1800, 1800 / ratio));
    $('save').disabled = true;
    try {
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
      obstacles.root.visible=false;
      frameCamera(camera, b, width / height, 0.071);
      renderer.render(scene, camera);
      renderer.domElement.toBlob((blob) => {
        $('save').disabled = false;
        if (!blob) {
          status.textContent = 'PNG export failed. Try again.';
          return;
        }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = label + '.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        status.textContent = '';
      }, 'image/png');
    } catch {
      $('save').disabled = false;
      status.textContent = 'PNG export failed. Try again.';
    } finally {
      dimensions();
    }
  }
  renderer.setSize(180, 180, false);
  for (const a of actors)
    button('actors', a.profile.name, a.id, () => cue(a, action), thumbnail(a));
  for (const name of actions)
    button('actions', name, name, () => cue(actor, name));
  button('actions', 'Smooth sequence · 8 s', 'sequence', () => cue(actor, 'sequence'));
  $('playhead').oninput = () => {
    paused = true;
    seconds = Number($('playhead').value);
    refresh();
  };
  function setFace(name) {
    expression = name;
    select('expressions', name);
    $('autoFace').setAttribute('aria-pressed', String(name === 'auto'));
    draw();
  }
  for (const name of expressions)
    button('expressions', name, name, () => setFace(name));
  $('autoFace').onclick = () => setFace('auto');
  $('blink').onchange = draw;
  stage.insertBefore(renderer.domElement, stage.querySelector('.grain'));
  renderer.domElement.addEventListener('webglcontextlost', () => {
    paused = true;
    status.textContent = 'Graphics interrupted. Reopen this file to resume.';
  });
  $('save').onclick = save;
  $('restart').onclick = () => {
    seconds = 0;
    draw();
  };
  $('toggle').onclick = () => {
    if (paused && (sequence||timed.has(action)) && seconds >= (sequence?.duration??3)) seconds = 0;
    previous = undefined;
    paused = !paused;
    refresh();
  };
  for (const control of controls) control.oninput = refresh;
  function reframe(){
    const time=seconds;
    cue(actor,action);
    seconds=time;
    refresh();
  }
  picker.onchange=()=>cue(actors.find(a=>a.id===picker.value),action);
  $('mode').onchange=()=>cue(actor,$('mode').value);
  $('view').onchange=$('prop').onchange=reframe;
  $('guides').onchange=refresh;
  for (const b of $('facing').children) b.onclick=()=>{
    facing=Number(b.dataset.value);
    select('facing',String(facing));
    reframe();
  };
  for(const id of ['stomp','lean','tilt','seed','turn']) $(id).onchange=reframe;
  $('reset').onclick = () => {
    $('view').value='bodyFront';
    $('prop').value=actor.profile.prop || 'none';
    $('guides').checked=false;
    facing=0;
    select('facing','0');
    for (const c of controls) c.value = c.defaultValue;
    $('blink').checked = true;
    setFace('auto');
    reframe();
  };
  function collection(index) {
    cue(actors[10 * index], action);
  }
  for (const b of $('collections').children)
    b.onclick = () => collection(Number(b.dataset.value));
  collection(1);
  refresh();
  new ResizeObserver(dimensions).observe(stage);
  status.textContent = '';
  renderer.setAnimationLoop(tick);
  window.addEventListener('pagehide',e=>{if(!e.persisted)obstacles.dispose()});
}
try {
  start();
} catch (error) {
  status.textContent =
    'Could not open the studio. Try Chrome or Edge with WebGL 2 enabled.';
  console.error(error);
}
