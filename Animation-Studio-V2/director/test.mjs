import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3, Vector3 } from 'three';
import {
  createCharacter,
  cast,
  directions,
  phonemes,
  actions,
  travelActions,
  props,
} from '../src/index.mjs';
import { blendPose, samplePose } from '../src/sequence.mjs';
import { movement, presets, reverseMovement } from '../Camera-Presets/Camera-Kit.mjs';
import { timeline, transitions, visibleBox } from './timeline.mjs';
import { createStage } from './stage.mjs';
import { compositor } from './compositor.mjs';

function projected(root, camera) {
  const b = visibleBox(root),
    screen = new Box3();
  for (const x of [b.min.x, b.max.x])
    for (const y of [b.min.y, b.max.y])
      for (const z of [b.min.z, b.max.z]) screen.expandByPoint(new Vector3(x, y, z).project(camera));
  return Math.max(...screen.max.toArray().slice(0, 2), -screen.min.x, -screen.min.y);
}

test('Travel stops at the requested displacement and keeps each stance foot planted', () => {
  for (const profile of cast) {
    const actor = createCharacter(profile.id);
    for (const id of travelActions) {
      const stance = new Map();
      for (let k = 0; k <= 90; k++) {
        actor.animate(k / 30, id);
        for (const { foot } of [actor.left, actor.right]) {
          const pos = foot.getWorldPosition(new Vector3());
          if (pos.y > 1e-6) {
            stance.delete(foot);
            continue;
          }
          if (stance.has(foot))
            assert.ok(stance.get(foot).distanceTo(pos) < 1e-6, profile.id + ' ' + id);
          stance.set(foot, pos);
        }
      }
    }
    actor.animate(2, 'walkTravel', { duration: 2, travel: [1.33, -0.74] });
    assert.ok(actor.body.position.distanceTo(new Vector3(1.33, 0, -0.74)) < 1e-6);
    actor.dispose();
  }
});

test('Default drift uses parallax for a turn and leaves authored orbit moves alone', () => {
  const stage = createStage();
  function position(direction, camera, t) {
    const shot = timeline([{ actor: 'nico', camera, direction, duration: 3, framing: 'auto' }]);
    return stage.stage(shot.at(t).incoming, 16 / 9).camera.position.clone();
  }
  try {
    for (const camera of ['cinematicDrift', 'orbit']) {
      for (const t of [0, 1.5, 3]) {
        const shift = position('back', camera, t).distanceTo(position('front', camera, t));
        assert.ok(camera === 'cinematicDrift' && t === 1.5 ? shift > .15 : shift < 1e-6);
      }
    }
  } finally { stage.dispose(); }
});

test('Orbit and route cameras keep both leads and every extra facing the viewer', () => {
  const stage = createStage();
  try {
    for (const camera of ['orbit', 'castRoute', 'worldRoute']) {
      const shots = timeline([{ world: 'city', actor: 'nico', partner: 'aya', crowd: 3,
        direction: 'back', camera, action: 'turnAround', duration: 3 }]);
      for (const time of [0, 1.5, 2.9, 0]) {
        const frame = stage.stage(shots.at(time).incoming, 9 / 16);
        const faces = [];
        frame.scene.updateMatrixWorld(true);
        frame.scene.traverseVisible((part) => {
          if (part.name === 'Face surface') faces.push(part);
        });
        assert.equal(faces.length, camera === 'worldRoute' ? 3 : 5);
        for (const part of faces) {
          const direction = frame.camera.position.clone().sub(part.getWorldPosition(new Vector3())).normalize();
          assert.ok(direction.dot(new Vector3(0, 0, 1).transformDirection(part.matrixWorld)) > .94, camera);
        }
      }
    }
  } finally { stage.dispose(); }
});

test('All directions, phonemes and blended actions have finite, seekable transforms', () => {
  const a = createCharacter('nico');
  assert.equal(directions.length, 8);
  assert.equal(actions.length, 90);
  for (const direction of directions)
    for (const phoneme of phonemes) {
      a.animate(0.22, 'talk', { direction, phoneme, effects: { puff: 1 } });
      assert.ok(a.head.matrixWorld.elements.every(Number.isFinite));
    }
  for (const action of actions) {
    const pose = samplePose(a.profile, 0.75, action),
      rest = samplePose(a.profile, 0.75, 'idle');
    a.pose(blendPose(pose, rest, 0.35));
    assert.ok(a.right.hand.matrixWorld.elements.every(Number.isFinite), action);
  }
  assert.throws(() => a.pose({ direction: 'sideways' }));
  assert.throws(() => a.pose({ phoneme: 'invalid' }));
  assert.throws(() => a.animate(0, 'run', { travel: [NaN, 1] }));
  a.dispose();
});

test('Automatic framing protects the head at all 28 heights and three aspect ratios', () => {
  const world = createStage();
  for (const { id: actor } of cast)
    for (const camera of ['push', 'punch', 'arc', 'follow', 'lead']) {
      const t = timeline([{ actor, camera, action: 'wave' }]);
      for (const ratio of [9 / 16, 1, 16 / 9])
        for (const time of [0, 1.5, 3]) {
          const shot = world.stage(t.at(time).incoming, ratio);
          assert.ok(projected(shot.actor.head, shot.camera) < 1, actor + ' ' + camera);
        }
    }
  world.dispose();
});

test('Full framing covers moving bodies, directions and attached props', () => {
  const world = createStage();
  for (const [i, action] of actions.entries()) {
    const t = timeline([{ actor: cast[i % 28].id, camera: 'follow', action, framing: 'full' }]);
    for (const ratio of [9 / 16, 1, 16 / 9])
      for (let k = 0; k <= 9; k++) {
        const f = world.stage(t.at(k / 3).incoming, ratio);
        assert.ok(projected(f.actor.root, f.camera) < 0.9, action);
      }
  }
  world.dispose();
});

test('Transitions use two scenes only in the overlap and remain seekable', () => {
  for (const transition of transitions) {
    const t = timeline([{ duration: 1 }, { duration: 1, transition, overlap: 0.3 }]);
    const cut = transition === 'cut' || transition === 'matchCut';
    assert.equal(t.duration, cut ? 2 : 1.7);
    assert.equal(Boolean(t.at(0.85).outgoing), !cut);
    assert.ok(Math.abs(t.at(0.85).mix - (cut ? 1 : 0.5)) < 1e-6);
    assert.equal(t.at(0.04).incoming.clip.index, 0);
    assert.equal(t.at(300).incoming.clip.index, 1);
    assert.equal(t.at(-1).incoming.time, 0);
  }
});
test('Match cut aligns two different actors and camera angles at the edit', () => {
  const world = createStage(),
    t = timeline([
      { actor: 'nico', camera: 'arc' },
      { actor: 'kid', camera: 'push', transition: 'matchCut' },
    ]);
  for (const frame of [t.clips[0].sample(3), t.clips[1].sample(3)]) {
    const { actor, camera } = world.stage(frame, 9 / 16);
    const pos = actor.head.getWorldPosition(new Vector3()).project(camera);
    assert.ok(Math.hypot(pos.x, pos.y) < 1e-6);
  }
  world.dispose();
});

test('Prop contacts are independent of playback order and release holds the object still', () => {
  const world = createStage();
  for (const prop of props) {
    const t = timeline([{ action: 'putDown', prop }]);
    const at = (time) => world.stage(t.at(time).incoming, 1).actor.propTarget?.matrixWorld.clone();
    const end = at(3);
    at(0.13);
    if (prop !== 'none') {
      assert.ok(end.equals(at(2.7)), prop);
      assert.ok(end.equals(at(3)), prop);
    } else assert.equal(end, undefined);
  }
  const pickup = timeline([{ action: 'pickUp' }]);
  const propAt = (t) => world.stage(pickup.at(t).incoming, 1).actor.propTarget.position.clone();
  assert.ok(propAt(0).equals(propAt(0.85)));
  assert.ok(propAt(3).y > propAt(0).y + 0.4);
  world.dispose();
});

test('All camera presets reverse exactly and accept deterministic ramps', () => {
  for (const id of Object.keys(presets)) {
    const opts = {
      duration: 3,
      ramp: [
        [0, 0],
        [0.4, 0.7],
        [1, 1],
      ],
    };
    const a = movement(id, opts),
      b = reverseMovement(id, opts);
    for (const t of [0, 0.5, 2, 3]) assert.ok(a.at(t).matrixWorld.equals(b.at(3 - t).matrixWorld));
  }
  assert.throws(() =>
    movement('push', {
      ramp: [
        [0, 0],
        [0.5, 0.9],
        [0.6, 0.3],
        [1, 1],
      ],
    }),
  );
});

test('Reject malformed shot data before rendering. Sample discrete and numeric keys separately', () => {
  for (const data of [
    [],
    [null],
    [{ actor: 'prototype' }],
    [{ camera: 'unknown' }],
    [{ duration: Infinity }],
    [{ duration: 0 }],
    [{ tracks: { phoneme: [[0, 'no']] } }],
    [
      {
        tracks: {
          gaze: [
            [0, 1],
            [0, 0],
          ],
        },
      },
    ],
    [{ tracks: { focus: [[0, -1]] } }],
    [{ travel: [1, Infinity] }],
    [{ reverse: 'true' }],
    [{ unknown: 'field' }],
  ]) {
    assert.throws(() => timeline(data));
  }
  const t = timeline([
    {
      tracks: {
        phoneme: [
          [0, 'AA'],
          [2, 'SIL'],
        ],
        focus: [
          [0, 1],
          [2, 5],
        ],
        puff: [[0, 1]],
      },
    },
  ]);
  assert.equal(t.at(1).incoming.lens.focus, 3);
  assert.equal(t.at(1).incoming.controls.phoneme, 'AA');
  assert.equal(t.at(2).incoming.controls.phoneme, 'SIL');
  assert.equal(t.at(1).incoming.controls.effects.puff, 1);
  assert.throws(() => t.at(NaN));
});

test('Director grades connected night shots with their world lighting and clears it at the station', () => {
  const stage = createStage();
  const sequence = timeline([
    { world: 'village', camera: 'worldRoute' },
    { world: 'village', camera: 'worldRoute', transition: 'dayToNight' },
    { action: 'read' },
  ]);
  const overlap = sequence.at(2.8);
  const day = stage.stage(overlap.outgoing, 1).lighting;
  const night = stage.stage(overlap.incoming, 1).lighting;
  assert.equal(day.dark, false);
  assert.equal(night.dark, true);
  assert.ok(night.exposure < day.exposure);
  assert.equal(stage.stage(overlap.outgoing, 1).lighting, day);
  assert.equal(stage.stage(sequence.at(6).incoming, 1).lighting, undefined);
  stage.dispose();
});

test('Compositor restores caller target after failed or successful passes', () => {
  const original = { width: 576, height: 1024 };
  let current = original,
    passes = 0;
  const renderer = {
    getRenderTarget: () => current,
    setRenderTarget: (b) => {
      current = b;
    },
    render: () => {
      passes++;
    },
  };
  const fx = compositor(renderer),
    world = createStage();
  const state = timeline([{ camera: 'push' }, { camera: 'rack' }]).at(2.8);
  fx.draw(state, world.stage);
  assert.equal(current, original);
  assert.ok(passes >= 3);
  renderer.render = () => {
    throw Error('interrupted');
  };
  assert.throws(() => fx.draw(state, world.stage), /interrupted/);
  assert.equal(current, original);
  fx.dispose();
  world.dispose();
});

test('Offline pages embed all local modules and referenced controls', async () => {
  const { toolPages } = await import('../build-demo.mjs');
  const pages = toolPages();
  for (const name of ['Director', 'Character-Studio']) {
    const html = pages[name + '.html'];
    const imports = JSON.parse(html.split('<script type="importmap">')[1].split('</script>')[0]).imports;
    const decode = (id) => Buffer.from(imports[id].split(',')[1], 'base64').toString();
    for (const key of Object.keys(imports)) {
      for (const m of decode(key).matchAll(/from ['"]([^'"]+)['"]/g)) {
        if (!key.startsWith('three')) assert.ok(Object.hasOwn(imports, m[1]), key + ' ' + m[1]);
      }
    }
    const code =
      name === 'Director'
        ? decode('director/editor.mjs')
        : html.split('<script type="module">')[1].split('</script>')[0];
    for (const m of code.matchAll(/\$\('([\w-]+)'\)/g))
      assert.ok(html.includes('id="' + m[1] + '"'), m[1]);
  }
});

test('Giving and receiving transfer the prop between the two hand sockets on a seek', () => {
  const world = createStage();
  for (const action of ['give', 'receive']) {
    const t = timeline([{ action, actor: 'timo', partner: 'aya', framing: 'full' }]);
    for (const time of [3, 0, 1.5, 0, 3]) {
      const { actor, partner, camera } = world.stage(t.at(time).incoming, 9 / 16);
      const point = actor.propTarget.getWorldPosition(new Vector3());
      if (time !== 1.5) {
        const owner = (time === 0) === (action === 'give') ? actor : partner;
        assert.ok(point.distanceTo(owner.right.hand.getWorldPosition(new Vector3())) < 1e-6);
      }
      assert.ok(projected(partner.root, camera) < 0.9);
    }
  }
  world.dispose();
});

test('Preview stage mounts each camera and restores the subject after a cutaway', () => {
  const world = createStage();
  for (const camera of Object.keys(presets)) {
    const t = timeline([{ camera }]);
    const { actor, camera: view } = world.stage(t.at(2).incoming, 9 / 16);
    assert.equal(actor.root.position.y < 0, camera === 'undergroundReveal');
    assert.ok(view.matrixWorld.elements.every(Number.isFinite));
  }
  world.dispose();
});

test('Checkpoint dialogue keeps the pair off the truck and preserves handoff spacing', () => {
  const stage = createStage();
  try {
    for (const world of ['harvestCheckpoint', 'gravelRun', 'gravelCheckpoint']) {
      const shot = timeline([
        {
          world,
          actor: 'vera',
          partner: 'timo',
          camera: 'dialogue',
          action: 'give',
          prop: 'pot',
          duration: 3,
        },
      ]);
      const { actor, partner, camera } = stage.stage(shot.at(1.5).incoming, 9 / 16);
      assert.ok(Math.abs(partner.root.position.x - actor.root.position.x - 2.04) < 1e-5);
      if (world === 'harvestCheckpoint') assert.ok(partner.root.position.x < 0);
      if (world === 'gravelRun') assert.ok(partner.root.position.x < -1.38);
      for (const person of [actor, partner]) {
        const p = person.root.position.clone();
        p.y += 1.4;
        assert.ok(Math.abs(p.project(camera).x) < 1);
      }
    }
  } finally {
    stage.dispose();
  }
});

test('Every packaged sequence can be sampled at 30 fps and then scrubbed backward', () => {
  const world = createStage();
  for (const name of [
    'Office',
    'Delivery',
    'After-hours',
    'Swimming',
    'Climbing',
    'World',
    'Homes',
    'Harvest',
    'World-Cast',
  ]) {
    const doc = JSON.parse(
      readFileSync(new URL('./examples/' + name + '.json', import.meta.url), 'utf8'),
    );
    const sequence = timeline(doc.shots);
    const ratio = doc.format === 'wide' ? 16 / 9 : 9 / 16;
    const frames = [];
    for (let i = 0; i <= Math.ceil(sequence.duration * 30); i++) {
      const state = sequence.at(i / 30);
      if (state.outgoing) world.stage(state.outgoing, ratio);
      const { camera } = world.stage(state.incoming, ratio);
      assert.ok(camera.matrixWorld.elements.every(Number.isFinite));
      frames.push(camera.matrixWorld.clone());
    }
    for (let i = frames.length - 1; i >= 0; i -= 9) {
      const shot = world.stage(sequence.at(i / 30).incoming, ratio);
      assert.ok(shot.camera.matrixWorld.equals(frames[i]), name + ' ' + i);
    }
  }
  world.dispose();
});

test('Directional keys take the short turn across the front', () => {
  const t = timeline([
    {
      tracks: {
        direction: [
          [0, 'frontLeft'],
          [2, 'frontRight'],
        ],
      },
    },
  ]);
  assert.equal(t.at(1).incoming.controls.direction, 0);
});

test('Climbers keep diagonal contacts fixed across each step and both hands on the bar', () => {
  const point = (m) => m.getWorldPosition(new Vector3());
  for (const p of cast) {
    const a = createCharacter(p.id);
    for (const action of ['climbLadder', 'climbDown', 'climbRope', 'climbWall']) {
      for (let step = 0; step < 8; step++) {
        const left = (step % 2 === 0) !== (action === 'climbDown');
        const pair = left ? [a.left.hand, a.right.foot] : [a.right.hand, a.left.foot];
        a.animate(step / 8, action, { duration: 1 });
        const start = pair.map(point);
        for (const fraction of [0.25, 0.5, 0.75, 1]) {
          a.animate((step + fraction) / 8, action, { duration: 1 });
          pair.forEach((joint, i) =>
            assert.ok(point(joint).distanceTo(start[i]) < 1e-6, p.id + ' ' + action + ' ' + joint.name),
          );
        }
      }
    }
    for (const action of ['hang', 'hangSwing', 'pullUp']) {
      a.animate(0, action);
      const l = point(a.left.hand),
        r = point(a.right.hand);
      for (let i = 1; i <= 32; i++) {
        a.animate((i * 3) / 32, action);
        assert.ok(l.distanceTo(point(a.left.hand)) < 1e-6);
        assert.ok(r.distanceTo(point(a.right.hand)) < 1e-6);
      }
    }
    a.dispose();
  }
});

test('Swimmers move around their hips, dive below water and surface on cue', () => {
  const a = createCharacter('nico');
  const hips = (action, u, options = {}) => {
    a.animate(u, action, { duration: 1, ...options });
    return a.pelvis.getWorldPosition(new Vector3());
  };
  assert.ok(hips('swimFast', 1).x > hips('swimForward', 1).x);
  assert.ok(hips('swimUnderwater', 0.5).y < hips('swimForward', 0.5).y);
  assert.ok(hips('dive', 1).y < hips('dive', 0).y);
  assert.ok(hips('surface', 1).y > hips('surface', 0).y);
  assert.ok(hips('sink', 1).y < hips('sink', 0).y - 1.8);
  for (const direction of ['left', 'right']) {
    const end = hips('swimForward', 1, { direction, travel: [2, 0.5] });
    assert.ok(Math.abs(end.x - (direction === 'left' ? -2 : 2)) < 1e-6);
    assert.ok(Math.abs(end.z - 0.5) < 1e-6);
  }
  assert.throws(() => hips('swimFast', 1, { travel: [Infinity, 0] }));
  a.dispose();
});

test('Water and climbing scenery resets on a cut and is independent of frame order', () => {
  const world = createStage();
  const t = timeline([{ action: 'swimForward' }, { action: 'climbRope' }, { action: 'idle' }]);
  const at = (time) => world.stage(t.at(time).incoming, 9 / 16);
  const start = at(0.7),
    environment = start.scene.getObjectByName('Adventure scenery');
  const first = start.camera.matrixWorld.clone();
  assert.ok(environment.visible);
  assert.ok(at(4).scene.getObjectByName('Adventure scenery').visible);
  assert.equal(at(7).scene.getObjectByName('Adventure scenery').visible, false);
  assert.ok(first.equals(at(0.7).camera.matrixWorld));
  world.dispose();
  assert.equal(environment.parent, null);
});
