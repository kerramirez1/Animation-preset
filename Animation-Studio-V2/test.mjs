import test from 'node:test';
import { createShot } from './example/shot.mjs';
import assert from 'node:assert/strict';
import { Box3, Group, OrthographicCamera, Vector3 } from 'three';
import {
  cast,
  actions, swimmingActions, climbingActions,
  createCharacter,
  frameCamera,
  motionBounds,
} from './src/index.mjs';

test('All portraits retain a shaded, shadow-safe face when mirrored', async () => {
  const { ShaderLib } = await import('three');
  for (const member of cast) {
    const actor = createCharacter(member.id);
    try {
      const face = actor.head.getObjectByName('Face surface');
      assert.ok(face?.castShadow && !face.receiveShadow, member.id);
      const shader = { ...ShaderLib.standard, uniforms: {} };
      face.material.onBeforeCompile(shader);
      assert.match(shader.fragmentShader, /directionalLights\[0\]\.direction/);
      assert.match(shader.vertexShader, /modelViewMatrix\[0\]/);
      for (const direction of ['left', 'right', 'frontLeft', 'frontRight']) {
        actor.pose({ direction });
        actor.root.updateMatrixWorld(true);
        assert.equal(face.matrixWorld.determinant() < 0, /left/i.test(direction));
        assert.ok(face.visible);
      }
    } finally { actor.dispose(); }
  }
});

test('Side and away cues keep both eyes, moving the gaze instead of swapping faces', () => {
  const actor = createCharacter('nico');
  try {
    function eyes(options) {
      actor.pose(options);
      const found = [];
      actor.head.traverseVisible((part) => {
        if (part.name === 'Eye socket') found.push(part.getWorldPosition(new Vector3()));
      });
      assert.equal(found.length, 2);
      return found[0].add(found[1]).multiplyScalar(.5);
    }
    const center = eyes({ direction: 'front' });
    assert.ok(eyes({ direction: 'back' }).y > center.y);
    assert.ok(eyes({ view: 'bodySide' }).x > center.x);
    for (const d of [1, 2, 2.54, 3, 3.5]) {
      assert.ok(eyes({ direction: d }).x > center.x);
      assert.ok(eyes({ direction: 8 - d }).x < center.x);
    }
  } finally { actor.dispose(); }
});

test('The original balanced groups and every registered character keep distinct features', () => {
  assert.ok(cast.length >= 28);
  for (const group of [cast.slice(0,10),cast.slice(10,20)]) {
    assert.equal(group.filter(p=>p.gender==='male').length, 5);
    assert.equal(group.filter(p=>p.gender==='female').length, 5);
  }
  assert.ok(cast.slice(0,10).every(p=>p.role));
  assert.ok(cast.slice(10,20).every(p=>p.role===''));
  assert.equal(new Set(cast.map((p) => p.id)).size, cast.length);
  for (const gender of ['male', 'female'])
    assert.equal(cast.slice(0,20).filter((p) => p.gender === gender).length, 10);
  assert.equal(
    new Set(
      cast.map((p) => [p.gap, p.eye, p.lid, p.arch, p.jaw, p.mouth].join(',')),
    ).size,
    cast.length,
  );
});

function jointCenter(mesh, first) {
  const attr = mesh.geometry.attributes.position;
  const center = new Vector3();
  // Walong vertex sa palibot ng tubo. Ang average ang gitna ng dugtungan.
  for (let i = 0; i < 8; i++)
    center.add(
      new Vector3().fromBufferAttribute(attr, first ? i : attr.count - 8 + i),
    );
  return mesh.localToWorld(center.multiplyScalar(1 / 8));
}
function verifyJoints(actor) {
  for (const s of [actor.left, actor.right]) {
    for (const [mesh, first, joint] of [
      [s.arm, true, s.shoulder],
      [s.arm, false, s.hand],
      [s.leg, true, s.hip],
      [s.leg, false, s.sole],
    ]) {
      const offset = jointCenter(mesh, first).distanceTo(
        joint.getWorldPosition(new Vector3()),
      );
      assert.ok(offset < 1e-5, actor.id + ' gap ' + joint.name + ' ' + offset);
    }
    assert.ok(s.foot.position.y >= 0);
  }
}

test('All four endpoints stay joined during all actions, under nested transforms', () => {
  const parent = new Group();
  parent.position.set(-1.2, 3, 0.2);
  parent.scale.setScalar(0.733);
  parent.rotation.z = 0.262;
  for (const a of cast) {
    const actor = createCharacter(a.id);
    parent.add(actor.root);
    actor.root.rotation.y = 0.21;
    actor.root.scale.setScalar(1.56);
    for (const action of actions) {
      for (let i = 0; i < 72; i++) {
        actor.root.position.x = 0.009 * i;
        actor.animate(i / 24, action);
        verifyJoints(actor);
        const l = actor.left.foot.position.y,
          r = actor.right.foot.position.y;
        if (swimmingActions.includes(action)||climbingActions.includes(action)) {
          for(const y of [l,r]) assert.ok(y>=0 && y<=a.legs*.71,action);
          continue;
        }
        assert.equal(Math.min(l, r), 0);
        if (!['walk','march','walkForward','walkAway','walkTravel','stepBack','run','sprint','stumble','carry'].includes(action)) assert.equal(Math.max(l, r), 0);
      }
    }
    actor.dispose();
  }
  assert.equal(parent.children.length, 0);
});

test('Extreme keyframes stay attached and clamp the reach of the palms', () => {
  for (const a of cast) {
    const actor = createCharacter(a.id);
    for (const sign of [-1, 1]) {
      actor.pose({
        lean: sign * 0.31,
        tilt: -sign * 0.32,
        bounce: sign * 0.19,
        gripL: [-8, 4, 6],
        gripR: [4, 7, 11],
        footL: [-8, -1, 0],
        footR: [7, 0.36, -4],
      });
      verifyJoints(actor);
      for (const s of [actor.left, actor.right]) {
        const start = actor.body.worldToLocal(
          s.shoulder.getWorldPosition(new Vector3()),
        );
        assert.ok(start.distanceTo(s.hand.position) < 1.045001);
      }
    }
    actor.dispose();
  }
});

test('Sampled full-body framing covers portrait, square and landscape shots', () => {
  const camera = new OrthographicCamera();
  const box = new Box3();
  for (const a of cast) {
    const actor = createCharacter(a.id);
    for (const action of actions) {
      const bounds = motionBounds(actor, action, 3, 24);
      for (const aspect of [9 / 16, 1, 16 / 9]) {
        frameCamera(camera, bounds, aspect, 0.12);
        for (let i = 0; i < 24; i++) {
          actor.animate((i + 0.5) / 8, action);
          box.setFromObject(actor.root);
          for (const p of [box.min, box.max]) {
            p.project(camera);
            assert.ok(
              Math.max(Math.abs(p.x), Math.abs(p.y)) < 0.94 && Math.abs(p.z) < 1,
              a.id + ' ' + action,
            );
          }
        }
      }
    }
    actor.dispose();
  }
});

test('Actions are seekable. Attachments and disposal are independent between actors', () => {
  const a = createCharacter('sol'),
    b = createCharacter('sol'),
    tool = new Group();
  const detach = a.attach('L', tool);
  a.animate(0.75, 'point');
  const once = Array.from(a.left.arm.geometry.attributes.position.array);
  a.animate(2.1, 'wave');
  a.animate(0.75, 'point');
  assert.deepEqual(
    Array.from(a.left.arm.geometry.attributes.position.array),
    once,
  );
  assert.equal(tool.parent, a.left.hand);
  detach();
  assert.equal(tool.parent, null);
  assert.notEqual(a.left.arm.geometry, b.left.arm.geometry);
  let freed = 0;
  a.left.hand.children[0].geometry.addEventListener('dispose', () => freed++);
  a.dispose();
  assert.equal(freed, 0);
  b.animate(1.9, 'talk');
  verifyJoints(b);
  b.dispose();
  b.dispose();
  assert.equal(freed, 1);
});

test('Two actors share one shot without clipping or moving the camera each frame', () => {
  const scene = new Group();
  const cam = new OrthographicCamera();
  const shot = createShot(scene, cam);
  assert.equal(scene.children.length, 2);
  for (const [width, height] of [
    [1080, 1920],
    [1920, 1080],
  ]) {
    shot.resize(width, height);
    const projection = cam.projectionMatrix.clone();
    for (let i = 0; i < 240; i++) {
      shot.at(i / 60);
      const b = new Box3().setFromObject(scene);
      for (const p of [b.min, b.max]) {
        p.project(cam);
        assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1);
      }
      assert.ok(projection.equals(cam.projectionMatrix));
    }
  }
  shot.dispose();
  assert.equal(scene.children.length, 0);
});

test('Invalid controls fail before moving a joint', () => {
  assert.throws(() => createCharacter('__proto__'));
  const a = createCharacter('vera');
  const p = a.left.hand.position.clone();
  assert.throws(() => a.animate(NaN));
  assert.throws(() => a.animate(1, 'nonexistent'));
  assert.throws(() => a.pose({ gripL: [2, 3] }));
  assert.throws(() => a.pose({ footR: [0, Infinity, 1] }));
  assert.throws(() => a.attach('R', a.root));
  assert.throws(() => a.attach('R', a.left.hand));
  assert.throws(() => a.pose({ bounce: NaN }));
  assert.ok(a.left.hand.position.equals(p));
  a.dispose();
  assert.throws(() => a.animate(0));
});

import { createSequence, sampleSequence, speechAt, walkStart, stepTime, steps } from './src/sequence.mjs';

test('Planted foot holds its world position through every sideways step', () => {
  for (const profile of cast) {
    const a = createCharacter(profile.id);
    const shot = createSequence(a);
    for (let k = 0; k < steps; k++) {
      const planted = k % 2 === 0 ? a.left : a.right;
      const start = walkStart + k * stepTime;
      shot.at(start);
      const pos = planted.foot.getWorldPosition(new Vector3());
      for (let f = 1; f <= 30; f++) {
        shot.at(start + stepTime * f / 30);
        const now = planted.foot.getWorldPosition(new Vector3());
        assert.ok(now.distanceTo(pos) < 1e-6, a.id+' sliding on step '+k);
      }
    }
    a.dispose();
  }
});

test('Sequence is seekable, smooth at cue boundaries and silent in the gaps', () => {
  for (const profile of cast) {
    const a = createCharacter(profile.id);
    const shot = createSequence(a);
    const hand = () => a.right.hand.getWorldPosition(new Vector3());
    shot.at(3.77);
    const first = hand();
    shot.at(7.9); shot.at(3.77);
    assert.ok(first.distanceTo(hand()) < 1e-8);
    let last;
    for (let i = 0; i <= shot.duration * 60; i++) {
      shot.at(i/60);
      verifyJoints(a);
      const p = hand();
      if (last) assert.ok(last.distanceTo(p) < 0.16, a.id+' at frame '+i);
      last = p;
    }
    for (const t of [0, 4.99, 5.75, 7.95])
      assert.equal(sampleSequence(profile,t).pose.talk,0);
    assert.equal(speechAt(4.7),0.85);
    a.dispose();
  }
});

import { expressions } from './src/index.mjs';
import { facePreset } from './src/expressions.mjs';

test('All facial presets work on every actor, independently of motion and blinking', () => {
  assert.ok(expressions.length >= 34);
  assert.equal(new Set(expressions).size, expressions.length);
  for (const p of cast) {
    const actor = createCharacter(p.id);
    actor.animate(.6,'wave');
    const hand=actor.right.hand.position.clone();
    const seen = new Set();
    for (const expression of expressions) {
      actor.animate(.6,'wave',{ expression, autoBlink:false });
      assert.ok(hand.equals(actor.right.hand.position));
      const visible = [];
      actor.head.traverseVisible(m => {
        if (!m.isMesh) return;
        visible.push(m.id, ...m.matrixWorld.elements);
        if (m.geometry.attributes.position.count===66)
          visible.push(...m.geometry.attributes.position.array);
      });
      assert.ok(visible.every(Number.isFinite));
      seen.add(visible.join(','));
      actor.pose({expression,blink:1,t:.3,talk:.6});
      verifyJoints(actor);
    }
    assert.equal(seen.size,expressions.length,p.id);
    assert.throws(()=>actor.pose({expression:'oops'}),RangeError);
    actor.dispose();
  }
  assert.deepEqual(facePreset('smile','neutral',0),facePreset('neutral'));
  assert.deepEqual(facePreset('smile','neutral',1),facePreset('smile'));
});

test('Sample sequence framing covers every character at 60 fps', () => {
  const cam = new OrthographicCamera();
  for (const p of cast) {
    const a = createCharacter(p.id);
    const shot = createSequence(a);
    const bounds = shot.bounds(30);
    frameCamera(cam,bounds,9/16,.102);
    const box = new Box3();
    for (let i=0;i<=shot.duration*60;i++) {
      shot.at(i/60, {expression: expressions[i % expressions.length]});
      box.setFromObject(a.root);
      for (const corner of [box.min,box.max]) {
        corner.project(cam);
        assert.ok(Math.max(Math.abs(corner.x), Math.abs(corner.y)) < .98, p.id);
      }
    }
    a.dispose();
  }
});

import {views, makeProp} from './src/index.mjs';

test('Profile and front poses can be switched in either direction', () => {
  for (const p of cast) {
    const a=createCharacter(p.id);
    assert.deepEqual(views,['bodyFront','bodySide']);
    for (const view of [...views, 'bodyFront']) {
      for (let i=0;i<12;i++) {
        a.animate(i/12,'march',{view, facing:i%2 ? 1 : -1,
          shapeSeed:i%11, stomp:1.4, expression:expressions[i]});
        verifyJoints(a);
        assert.ok(!new Box3().setFromObject(a.root).isEmpty());
      }
    }
    assert.equal(a.body.rotation.z,0);
    assert.throws(()=>a.pose({view:'missing'}),RangeError);
    a.dispose();
  }
});
test('A prop follows the near hand in profile and fits the shot', () => {
  const a=createCharacter('officer'), prop=makeProp('sword');
  const detach=a.attach('L',prop);
  const options={view:'bodySide',stomp:1.3,expression:'stern'};
  const cam=new OrthographicCamera();
  frameCamera(cam,motionBounds(a,'march',3,60,options),9/16,.1);
  for(let i=0;i<180;i++){
    a.animate(i/60,'march',options);
    const box=new Box3().setFromObject(prop);
    for (const v of [box.min,box.max]) {
      v.project(cam);
      assert.ok(Math.max(Math.abs(v.x),Math.abs(v.y))<1);
    }
  }
  detach();
  assert.equal(prop.parent,null);
  a.dispose();
});

test('The base of the skull stays on the torso joint at every tested angle and scale', () => {
  const stage = new Group();
  stage.position.set(1.25, -3, .4);
  stage.rotation.z = .23;
  stage.scale.setScalar(1.34);
  for (const p of cast) {
    const a = createCharacter(p.id);
    stage.add(a.root);
    for (const view of views) {
      for (const facing of [-1,1]) {
        for (let i=0; i<32; i++) {
          const sign = mask => (i & mask) ? 1 : -1;
          a.pose({
            t: i/24, view, facing, shapeSeed:i&1?10:0,
            lean: .32*sign(2), tilt: .38*sign(4), yaw: sign(8),
            nod: sign(16), bounce: .08*sign(1),
          });
          const fixed = a.neck.getWorldPosition(new Vector3());
          const skull = a.head.localToWorld(new Vector3(...a.headSocket));
          assert.ok(skull.distanceTo(fixed)<1e-6,p.id+' neck detached');
          assert.equal(a.neck.parent,a.pelvis);
          assert.ok(Math.abs(a.neck.position.y-.915)<1e-6);
        }
      }
    }
    a.dispose();
  }
});

test('Head tilt follows a neck arc. The thinking hand follows the chin in either view', () => {
  const a = createCharacter('nico');
  a.pose({tilt:0});
  const level = a.head.position.clone();
  a.pose({tilt:.3});
  assert.ok(a.head.position.x < level.x - .08);
  assert.ok(a.head.position.y < level.y);
  for (const view of views) {
    const side = view === 'bodySide';
    for(const tilt of [-.25,0,.25]) {
      a.animate(.34,'think',{tilt,view});
      const contact = a.head.localToWorld(new Vector3(side?.211:.095,-.378,.127));
      const hand=(side?a.left:a.right).hand.getWorldPosition(new Vector3());
      assert.ok(Math.hypot(contact.x-hand.x,contact.y-hand.y)<1e-6);
    }
  }
  a.dispose();
});
