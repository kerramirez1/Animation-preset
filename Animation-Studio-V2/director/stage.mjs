import * as T from 'three';
import { cast, createCharacter, makeProp, retain } from '../src/index.mjs';
import { coursePreview } from '../src/course-preview.mjs';
import { curve } from '../Camera-Presets/Camera-Kit.mjs';
import { supportsExtras } from '../world/locations.mjs';
import { viewAt } from '../world/routes.mjs';
import { createWorld } from '../world/engine.mjs';
import { course, swimmingActions } from '../src/adventure.mjs';
import { fitFrame, visibleBox, actorShot, suggestedProps, ramps } from './timeline.mjs';
import { ease } from '../src/ink.mjs';

const handoffs = {
  pickUp: [0.43, 1],
  putDown: [0, 0.44],
  grab: [0.52, 1],
  give: [0, 0.66],
  receive: [0.17, 1],
};
const dual = ['carry', 'holdTwoHands', 'pour', 'read', 'dig', 'pullRope', 'push', 'pull'];

// The prop stays parented to body. Before pickup and after release we use a
// cached contact transform, so the same frame works when played in reverse.
export function propMotion(actor, clip, prop, partner = null) {
  const { action, duration } = clip;
  const holder = new T.Group();
  actor.body.add(holder);
  holder.add(prop);
  const l = actor.left.hand,
    r = actor.right.hand;
  const delta = new T.Vector3();
  function bind(t) {
    const u = t / duration;
    holder.position.copy(r.position);
    holder.rotation.copy(r.rotation);
    if (dual.includes(action)) {
      delta.subVectors(r.position, l.position);
      holder.position.lerp(l.position, 0.5);
      holder.rotation.z = Math.atan2(delta.y, delta.x);
      if (action === 'pour') holder.rotation.z += r.rotation.z * 0.55;
      if (action === 'dig' || action === 'pullRope') holder.rotation.z += Math.PI / 2;
      if (action === 'pullRope') holder.rotation.z = 0;
    }
    if (action === 'pressButton') {
      holder.position.set(
        1.01,
        actor.profile.legs + 0.59,
        0.52 - 0.075 * (ease(0.32, 0.46, u) - ease(0.51, 0.67, u)),
      );
      holder.rotation.set(0, 0, 0);
    }
    if (action === 'openDoor' || action === 'closeDoor') {
      const angle = (action === 'openDoor' ? ease(0.26, 0.84, u) : 1 - ease(0.26, 0.84, u)) * 1.35;
      holder.rotation.set(0, Math.PI + angle, 0);
    }
  }
  const [start, end] = handoffs[action] ?? [0, 1];
  const contact = (u) => {
    const t = u * duration;
    actor.animate(t, action, clip.sample(clip.start + t).controls);
    bind(t);
    return { position: holder.position.clone(), rotation: holder.rotation.clone() };
  };
  const before = start > 0 ? contact(start) : null,
    after = end < 1 ? contact(end) : null;
  actor.propTarget = holder;
  return {
    at(t) {
      const saved = t < duration * start ? before : t > duration * end ? after : null;
      if (saved) {
        holder.position.copy(saved.position);
        holder.rotation.copy(saved.rotation);
      } else bind(t);
      if (partner && ['give', 'receive'].includes(action)) {
        const beat = action === 'give' ? ease(0.55, 1, t / duration) : ease(0, 0.24, t / duration);
        partner.animate(beat * duration, action === 'give' ? 'receive' : 'give', {
          duration,
          facing: -1,
          gaze: 0.8,
        });
        const point = partner.right.hand.getWorldPosition(delta);
        const weight =
          action === 'give' ? ease(0.52, 0.67, t / duration) : 1 - ease(0.11, 0.26, t / duration);
        holder.position.lerp(actor.body.worldToLocal(point), weight);
        holder.rotation.z = T.MathUtils.lerp(holder.rotation.z, -partner.right.hand.rotation.z, weight);
      }
      holder.updateWorldMatrix(true, true);
    },
    dispose() {
      holder.removeFromParent();
      holder.remove(prop);
      delete actor.propTarget;
    },
  };
}

function setDesign(scene) {
  const shapes = new Set(),
    paints = new Map();
  function geometry(shape) {
    shapes.add(shape);
    return shape;
  }
  const cube = geometry(new T.BoxGeometry()),
    circle = geometry(new T.CylinderGeometry(1, 1, 1, 48));
  function piece(color, x, y, z, w, h, d, geo = cube) {
    if (!paints.has(color)) paints.set(color, new T.MeshBasicMaterial({ color }));
    const mesh = new T.Mesh(geo, paints.get(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    scene.add(mesh);
    return mesh;
  }
  const dark = 0x23414a,
    gold = 0xe0ae66,
    glass = 0xfbe1ae;
  scene.background = new T.Color(0xa3cdd1);
  scene.add(new T.HemisphereLight(0xfff8f3, 0xe4d5dc, 1.88));
  const sun = new T.DirectionalLight(0xffedce, 2.05);
  sun.position.set(-4, 7, 5);
  scene.add(sun);
  piece(0x87b4b3, 0, 3, -7, 80, 18, 0.18);
  piece(0x426871, 0, 0.58, -6.8, 80, 1.2, 0.19);
  piece(gold, 0, 1.21, -6.68, 80, 0.045, 0.18);
  for (let i = -5; i <= 5; i++) {
    const x = i * 4.3;
    piece(dark, x, 3.3, -6.81, 3.71, 3.66, 0.23);
    piece(glass, x, 3.3, -6.67, 3.5, 3.47, 0.13);
    for (const offset of [-0.62, 0.62]) piece(dark, x + offset, 3.3, -6.56, 0.061, 3.46, 0.12);
    piece(dark, x, 4, -6.55, 3.56, 0.074, 0.12);
    piece(0x335b61, x, 1.48, -6.5, 3.94, 0.16, 0.47);
    piece(0x335b61, x + 2.15, 3.5, -5.3, 0.27, 7, 0.42);
    piece(gold, x + 2.15, 1.27, -5.3, 0.33, 0.12, 0.48);
  }
  const floor = new T.Group(),
    opening = new T.Group(),
    tunnel = new T.Group();
  scene.add(floor, opening, tunnel);
  floor.add(piece(0xd8b08a, 0, -0.06, 0, 90, 0.12, 90));
  for (let i = -7; i < 17; i++) {
    floor.add(piece(0xb48868, 0, 0.001, i, 44, 0.002, 0.014));
    floor.add(piece(0xc49a77, i * 1.6, 0.001, 0, 0.015, 0.002, 44));
  }
  for (const s of [-1, 1]) {
    opening.add(piece(dark, 1.04 * s, 0, 0, 0.12, 2.96, 0.16));
    opening.add(piece(gold, 0.965 * s, 0, 0.079, 0.033, 2.96, 0.04));
    opening.add(piece(dark, 0, 1.48 * s, 0, 2.2, 0.12, 0.16));
  }
  tunnel.add(piece(0x784b36, 0, -1.25, -0.85, 36, 2.5, 0.2));
  tunnel.add(piece(0x445959, 0, -0.08, -0.53, 36, 0.16, 0.92));
  tunnel.add(piece(0x423239, 0, -2.62, -0.6, 36, 0.24, 2.6));
  for (let i = -7; i <= 7; i++) tunnel.add(piece(0x603827, i * 1.5, -1.3, -0.69, 0.14, 2.44, 0.1));
  function setShot(c, scale) {
    const below = c.camera === 'undergroundReveal';
    floor.visible = !below && !swimmingActions.includes(c.action);
    tunnel.visible = below;
    tunnel.scale.setScalar(scale);
    opening.visible = ['door', 'windowThrough'].includes(c.camera);
    opening.scale.setScalar(scale);
    const window = c.camera === 'windowThrough';
    opening.position.set(0, (window ? 1.72 : 1.48) * scale, (window ? 3 : 2.6) * scale);
    const level = below ? -2.5 * scale : 0;
    shadow.position.y = level + 0.005;
    secondShadow.position.y = level + 0.005;
    return level;
  }
  const secondShadow = piece(0xb18a70, 0, 0.005, 0, 0.76, 0.006, 0.32, circle);
  const shadow = piece(0xb18a70, 0, 0.005, 0, 0.76, 0.006, 0.32, circle);
  // Clock at the end of the concourse.
  for (const [size, color, z] of [
    [0.88, dark, -5.7],
    [0.81, gold, -5.62],
    [0.73, 0xfff2cf, -5.54],
  ])
    piece(color, 0, 5.15, z, size, 0.1, size, circle).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    piece(dark, 0.61 * Math.sin(a), 5.15 + 0.61 * Math.cos(a), -5.45, 0.035, 0.102, 0.03).rotation.z =
      -a;
  }
  piece(dark, 0.16, 5.27, -5.4, 0.046, 0.46, 0.025).rotation.z = -0.94;
  piece(dark, -0.21, 5.32, -5.4, 0.04, 0.59, 0.025).rotation.z = 0.89;
  return {
    shadow,
    secondShadow,
    setShot,
    dispose() {
      for (const x of [...shapes, ...paints.values()]) x.dispose();
    },
  };
}

// Reuse a cast and prop pool across both render passes. Each pass is rendered
// immediately, before the next pose mutates the shared scene.
export function createStage() {
  const scene = new T.Scene(),
    design = setDesign(scene),
    actors = new Map(),
    items = new Map();
  const station = scene.children.slice(),
    worlds = new Map();
  const background = scene.background;
  let environment;
  // Keep both sides of a dissolve resident. Only the current pass owns the scene lights.
  function location(c) {
    const mood = c.night || c.transition === 'dayToNight' ? 'night' : c.mood;
    const key = c.world + '/' + c.seed + '/' + mood + '/' + c.weather;
    environment?.root.removeFromParent();
    environment = null;
    const original = c.world === 'station';
    for (const part of station) part.visible = original;
    if (!original) {
      environment =
        worlds.get(key) ??
        createWorld({ preset: c.world, seed: c.seed, shadows: true, mood, weather: c.weather });
      worlds.delete(key);
      worlds.set(key, environment);
      if (worlds.size > 2) {
        const oldest = worlds.keys().next().value;
        worlds.get(oldest).dispose();
        worlds.delete(oldest);
      }
      scene.add(environment.root);
    }
    scene.fog = environment?.fog ?? null;
    scene.background = environment?.fog.color ?? background;
  }
  const obstacles = coursePreview(scene);
  const shots = new WeakMap(),
    release = [];
  const partners = new Map();
  let actor, partner, attachment, last;
  const extras = [];
  function castParent() {
    return environment?.set?.mount ?? scene;
  }
  function faceCast(camera) {
    actor?.faceCamera(camera);
    partner?.faceCamera(camera);
    for (const extra of extras) if (extra.root.parent) extra.faceCamera(camera);
  }
  function backgroundCast(c, t) {
    if (!environment || !c.crowd) return;
    const w = environment.model;
    if (!supportsExtras(c.world)) return;
    for (let i = 0; i < c.crowd; i++) {
      const a = (extras[i] ??= createCharacter(cast[(i + 2) % cast.length].id));
      if (!a.root.parent) castParent().add(a.root);
      const side = i % 2 ? 1 : -1,
        row = Math.floor(i / 2);
      const X = (w.sea || w.room ? 1.43 : 2.04) + (row % 2) * 0.46;
      const z = w.sea
        ? 2.45 - row * 0.99
        : w.room
          ? 2.32 - row * 1.19
          : -1.85 - Math.floor(row / 3) * 1.77;
      const x =
        c.world === 'trainStation'
          ? 0.22 + (i % 3) * 1.12
          : side * (w.room || w.sea ? X : 1.36 + (row % 3) * 1.14);
      const depth = c.world === 'trainStation' ? -0.88 - Math.floor(i / 3) * 1.39 : z;
      a.root.position.set(x, environment.ground(x, depth), depth);
      a.root.rotation.y = -side * 0.5;
      a.animate(t + 0.39 * i, 'listen', { duration: c.duration, gaze: -side * 0.55 });
      a.root.scale.setScalar(0.78 + 0.041 * (i % 4));
      a.root.name = 'Extra ' + (i + 1);
    }
  }
  function routeShot(c) {
    const keys = ramps[c.ramp];
    const retime = keys
      ? curve(
          keys.map((k) => k[0]),
          keys.map((k) => k[1]),
        )
      : (u) => u;
    const camera = new T.PerspectiveCamera(),
      ahead = new T.PerspectiveCamera();
    return (frame, ratio) => {
      const u = frame.time / c.duration;
      const t = retime(c.reverse ? 1 - u : u);
      viewAt(environment.model, t, ratio, camera);
      camera.focus = frame.lens.focus ?? 10;
      camera.userData.aperture = frame.lens.aperture ?? 0;
      environment.update(camera.position, t * c.duration, t, frame.lens.cue);
      backgroundCast(c, t * c.duration);
      if (actor) {
        if (!environment.set) {
          // Keep cast ahead of a travelling camera on a streamed route.
          const ahead = camera.getWorldDirection(new T.Vector3());
          ahead.y = 0;
          ahead.normalize().multiplyScalar(5).add(camera.position);
          for (const a of [actor, partner])
            if (a) {
              const p = a.root.position;
              p.x = ahead.x + (partner ? (a === actor ? -1.16 : 1.16) : 0);
              p.z = ahead.z;
              p.y = environment.ground(p.x, p.z);
            }
        }
        const box = visibleBox(actor.root);
        if (partner) box.union(visibleBox(partner.root));
        if (c.framing !== 'authored') {
          const center = box.getCenter(new T.Vector3());
          camera.lookAt(center);
          camera.updateMatrixWorld(true);
          camera.focus = camera.position.distanceTo(center);
          fitFrame(camera, box);
        }
        if (frame.lens.focus != null) camera.focus = frame.lens.focus;
      }
      const next = Math.min(1, u + 1 / c.duration);
      environment.prepare(
        viewAt(environment.model, retime(c.reverse ? 1 - next : next), ratio, ahead).position,
      );
      faceCast(camera);
      return { scene, camera, actor, partner, lighting: environment.lighting };
    };
  }
  function stage(frame, ratio) {
    const c = frame.clip;
    if (last !== c) {
      attachment?.dispose();
      attachment = null;
      actor?.root.removeFromParent();
      partner?.root.removeFromParent();
      actor = partner = null;
      for (const a of extras) a.root.removeFromParent();
      location(c);
      if (c.camera === 'worldRoute') {
        obstacles.root.visible = false;
        if (!shots.has(c)) shots.set(c, routeShot(c));
        last = c;
        return shots.get(c)(frame, ratio);
      }
      if (!actors.has(c.actor)) actors.set(c.actor, createCharacter(c.actor));
      actor = actors.get(c.actor);
      castParent().add(actor.root);
      actor.root.position.set(0, 0, 0);
      if (c.partner !== 'none') {
        if (!partners.has(c.partner)) partners.set(c.partner, createCharacter(c.partner));
        partner = partners.get(c.partner);
        castParent().add(partner.root);
        const gap = ['give', 'receive'].includes(c.action) ? 1.02 : 1.33;
        actor.root.position.x = -gap;
        partner.root.position.set(gap, 0, c.camera === 'subjectSwitch' ? -1 : 0);
      }
      if (!shots.has(c))
        shots.set(c, c.camera === 'castRoute' ? routeShot(c) : actorShot(actor, c, partner));
      if (environment) {
        const w = environment.model;
        const z = w.cutaway ? -1.34 : w.interior || w.journey ? 2.4 : 0;
        actor.root.position.z = z;
        if (partner) partner.root.position.z += z;
        // Reserve the other lane for the parked truck. Keep both dialogue
        // anchors together so handoffs and camera focus share this offset.
        const laneOffset =
          w.preset === 'harvestCheckpoint' ? -1.84 : w.preset === 'gravelRun' ? -2.85 : 0;
        actor.root.position.x += laneOffset;
        if (partner) partner.root.position.x += laneOffset;
      } else {
        const level = design.setShot(c, shots.get(c).scale);
        actor.root.position.y = level;
        if (partner) partner.root.position.y = level;
      }
      const item = c.prop === 'auto' ? (suggestedProps[c.action] ?? 'none') : c.prop;
      if (item !== 'none') {
        if (!items.has(item)) {
          const prop = makeProp(item);
          items.set(item, prop);
          release.push(retain(prop));
        }
        attachment = propMotion(actor, c, items.get(item), partner);
      }
      last = c;
    }
    if (c.camera === 'worldRoute') return shots.get(c)(frame, ratio);
    if (c.camera !== 'castRoute')
      environment?.set?.seek(frame.time, frame.time / c.duration, frame.lens.cue);
    actor.animate(frame.time, c.action, frame.controls);
    const swim = swimmingActions.includes(c.action);
    const openWater = swim && environment && (environment.model.sub || c.world === 'openSea');
    if (environment) {
      const p = actor.root.position;
      p.y = openWater
        ? (environment.model.sub ? -2.5 : 0) - course(actor.profile).water * actor.profile.height
        : environment.ground(p.x + actor.body.position.x, p.z + actor.body.position.z);
      if (partner) {
        const q = partner.root.position;
        q.y = environment.ground(q.x, q.z);
      }
    }
    const active = obstacles.at(actor, openWater ? 'idle' : c.action, frame.time);
    design.shadow.visible = !environment && !active;
    design.secondShadow.visible = !environment && !!partner && !swim;
    if (partner) {
      if (!attachment || !['give', 'receive'].includes(c.action))
        partner.animate(frame.time, 'listen', { duration: c.duration, facing: -1, gaze: 0.8 });
      design.secondShadow.position.set(
        partner.root.position.x,
        partner.root.position.y + 0.005,
        partner.root.position.z,
      );
    }
    attachment?.at(frame.time);
    if (c.camera === 'castRoute') return shots.get(c)(frame, ratio);
    backgroundCast(c, frame.time);
    const camera = shots.get(c)(frame, ratio, attachment);
    design.shadow.position.x = actor.root.position.x + actor.body.position.x;
    design.shadow.position.z = actor.body.position.z;
    environment?.update(
      camera.position,
      frame.time,
      environment.set ? frame.time / c.duration : undefined,
      frame.lens.cue,
    );
    faceCast(camera);
    return { scene, camera, actor, partner, lighting: environment?.lighting };
  }
  function dispose() {
    attachment?.dispose();
    for (const a of [...actors.values(), ...partners.values(), ...extras]) {
      a.root.removeFromParent();
      a.dispose();
    }
    extras.length = 0;
    partners.clear();
    for (const free of release) free();
    for (const world of worlds.values()) world.dispose();
    worlds.clear();
    obstacles.dispose();
    design.dispose();
    scene.clear();
    items.clear();
    actors.clear();
  }
  return { stage, dispose };
}
