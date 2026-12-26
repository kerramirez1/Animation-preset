import { Group, Box3, Vector3, Quaternion, Matrix4, Euler } from 'three';
import { viewPose, views } from './views.mjs';
import { portraits, robe, slipper } from './lantern.mjs';
export { views };
export { swimmingActions, climbingActions } from './adventure.mjs';
export { directions } from './views.mjs';
export { bodyActions, interactions, reactions, travelActions } from './acting.mjs';
export { props, makeProp } from './story.mjs';
import { faceControls, facePreset } from './expressions.mjs';
export { expressions, phonemes } from './expressions.mjs';
import { cast } from './profiles.mjs';
import { motion, actions, restingHand } from './motion.mjs';
import {
  V,
  group,
  ball,
  dye,
  plum,
  flexibleStroke,
  makeGrip,
  sin,
  ease,
} from './ink.mjs';
import { portrait } from './portrait.mjs';
import { cutoutSettings } from './cutout.mjs';
import { wardrobe } from './wardrobe.mjs';
import { wrapGarment } from './garment.mjs';
import { cloth, costumeArt, bodyShapeFor, bodyShapes } from './costumes.mjs';

export { cast, actions };
const resourceCount = new WeakMap();
export function retain(root) {
  const assets = new Set();
  root.traverse((part) => {
    if (part.isMesh) {
      assets.add(part.geometry);
      assets.add(part.material);
      if (part.material.map?.isDataTexture && part.name === 'Wrapped clothing') assets.add(part.material.map);
    }
  });
  for (const asset of assets)
    resourceCount.set(asset, (resourceCount.get(asset) || 0) + 1);
  return () => {
    for (const asset of assets) {
      const n = resourceCount.get(asset) - 1;
      if (n) resourceCount.set(asset, n);
      else {
        resourceCount.delete(asset);
        asset.dispose();
      }
    }
    assets.clear();
  };
}

function number(value, min, max, key) {
  if (!Number.isFinite(value)) throw new TypeError('Invalid number for ' + key);
  return Math.max(min, Math.min(max, value));
}
function settings(o, a) {
  const out = { t: o.t ?? 0 };
  if (!Number.isFinite(out.t)) throw new TypeError('Expected time in seconds');
  for (const key of [
    'happy',
    'laugh',
    'surprise',
    'talk',
    'frown',
    'alert',
    'grip',
  ])
    out[key] = number(
      o[key] ?? (key === 'happy' ? a.happy : key === 'grip' ? 0.67 : 0),
      0,
      1,
      key,
    );
  out.direction=o.direction;
  out.manualGaze = o.manualGaze ?? (o.gaze != null);
  out.offset=o.offset??[0,0,0];
  if(!Array.isArray(out.offset)||out.offset.length!==3||![...out.offset].every(Number.isFinite))
    throw new TypeError('Invalid body offset');
  for(const key of ['wristL','wristR','recline']) out[key]=number(o[key]??0,-Math.PI,Math.PI,key);
  for(const key of ['seat','kneel'])out[key]=number(o[key]??0,0,1,key);
  out.view = o.view ?? 'bodyFront';
  if (!views.includes(out.view)) throw new RangeError('Unknown view');
  out.facing = o.facing ?? 0;
  if (![-1,0,1].includes(out.facing)) throw new RangeError('Invalid facing');
  out.shape = number(o.shapeSeed ?? 2, 0, 10, 'shapeSeed') - 2;
  out.face = facePreset(o.expression, o.expressionFrom, o.expressionMix);
  if(o.effects||o.phoneme!=null)out.face=faceControls(out.face,o.effects,o.phoneme);
  if(o.phoneme!=null)out.talk=0;
  if (o.autoBlink === false) out.blink = 0;
  if (o.blink !== undefined) out.blink = number(o.blink, 0, 1, 'blink');
  for (const key of ['look', 'gaze', 'nod', 'yaw'])
    out[key] = number(o[key] ?? 0, -1, 1, key);
  out.lean = number(o.lean ?? 0, -.82, .82, 'lean');
  out.tilt = number(o.tilt ?? 0, -0.38, 0.38, 'tilt');
  out.bounce = number(o.bounce ?? 0, -a.legs*.8, 0.095, 'bounce');
  // Ibigay ang tatlong coordinate. Bawal ang NaN o kulang na axis dahil sisira ito sa buong kurba.
  for (const key of ['gripL', 'gripR', 'footL', 'footR']) {
    const target = o[key];
    if (target === undefined) continue;
    if (
      !Array.isArray(target) ||
      target.length !== 3 ||
      ![target[0], target[1], target[2]].every(Number.isFinite)
    )
      throw new TypeError(key + ' needs [x,y,z]');
    out[key] = target.map((v) => number(v, -4, 4, key));
  }
  return out;
}

// Huwag hilahin ang palad lampas sa abot ng braso. Ang totoong target ay ang
// dulo pagkatapos ng limit, kaya dito rin ikabit ang anumang hawak na bagay.
function reach(start, end, limit) {
  const delta = V().subVectors(end, start);
  if (delta.length() > limit) end.copy(start).add(delta.setLength(limit));
  if (delta.length() < 0.04) end.copy(start).add(V(0, -0.04, 0.025));
  return end;
}

function makeSide(body, pelvis, a, s, style, garment) {
  const shoulder = group(pelvis, s * a.width * 0.807, 0.766, 0.046);
  const hip = group(pelvis, s * a.width * 0.444, 0.047, 0);
  const arm = flexibleStroke(body, style ? .036 : a.everyday ? 0.022 : 0.026, garment);
  const leg = flexibleStroke(body, style ? .034 : 0.023, garment);
  const hand = group(body),
    foot = group(body);
  ball(hand, dye(plum), 0, 0, 0, 0.052, 0.051, 0.048);
  const fingers = makeGrip(hand, s);
  ball(foot, dye(plum), 0, 0.041, 0.009, 0.056, 0.041, 0.053);
  if (a.everyday) {
    // A low, turned-out toe follows the ankle without changing its ground contact.
    ball(foot, dye(plum), .058*s, .032, .014, .082, .028, .043);
    hand.scale.setScalar(.93);
  }
  const sole = group(foot, 0, 0.042, 0);
  if (style) slipper(foot, s, style);
  const side = s < 0 ? 'L' : 'R';
  hand.name = 'hand' + side;
  foot.name = 'foot' + side;
  shoulder.name = 'shoulder' + side;
  hip.name = 'hip' + side;
  const shoulderLocal = V(), elbow = V(), axisY = V(0, 1, 0);
  const fromShirt = new Matrix4(), toShirt = new Matrix4();
  const palm = V(), startPoint = V(), bendPoint = V();
  // Redirect the elbow in shirt space without changing the solved hand.
  function presentArm(angle) {
    shoulder.position.copy(shoulderLocal).applyAxisAngle(axisY, angle);
    shoulder.updateMatrixWorld(true);
    startPoint.copy(shoulder.position).applyMatrix4(pelvis.matrix);
    fromShirt.makeRotationY(angle).premultiply(pelvis.matrix);
    toShirt.copy(fromShirt).invert();
    palm.copy(hand.position).applyMatrix4(toShirt);
    bendPoint.copy(elbow).applyMatrix4(toShirt);
    const rear = ease(.04, -.16, palm.z);
    const front = ease(.02, .16, palm.z);
    bendPoint.z += Math.max(0, garment.depth + .113 - bendPoint.z) * front;
    bendPoint.x += s * Math.max(0, garment.width + .08 - s * bendPoint.x) * rear;
    bendPoint.z += Math.min(0, -garment.depth - bendPoint.z) * rear;
    arm.update(startPoint, bendPoint.applyMatrix4(fromShirt), hand.position);
  }
  function update(o) {
    // Parehong local space ang simula at dulo. Ang joint ay anak ng pelvis,
    // kaya kunin ang bago nitong posisyon MATAPOS ang lean at bounce.
    const profile = o.view === 'bodySide';
    const turn=o.turn??Number(profile);
    if(garment)shoulder.position.set(s*garment.width*.84,.766,.082);
    else shoulder.position.set(s*(.046*turn+a.width*.807*(1-turn)),.766,.046*(1-turn)-s*.177*turn);
    shoulderLocal.copy(shoulder.position);
    hip.position.x = s*(.044*turn+a.width*.444*(1-turn));
    foot.scale.x = profile ? s : 1;
    const start = shoulder.position.clone().applyMatrix4(pelvis.matrix);
    const end = reach(
      start,
      V(
          ...(o['grip' + side] ?? restingHand(a,o.t,s)),
      ),
      1.045,
    );
    const axis = V().subVectors(end, start).normalize();
    const cross =
      ease(0.09, 0.25, s * (start.x - end.x)) *
      ease(-0.27, -0.06, end.y - start.y);
    const pole = V(s * 1.26, -0.423, 0.193).lerp(V(0.72 * s, -1, 0.42), cross);
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    const bend = (a.everyday ? .44 : 1) * Math.sqrt(
      Math.max(0.001, 0.478 ** 2 - start.distanceToSquared(end) * 0.25),
    );
    const mid = V().lerpVectors(start, end, 0.5).addScaledVector(pole, bend);
    // Kapag nakatiklop ang siko sa harap, ilayo sa damit ang braso para hindi ito matakpan.
    if (end.z > 0.195) mid.z = Math.max(mid.z, 0.313);
    if (profile) {
      mid.x = .5*(start.x+end.x) - .101;
      mid.z = .5*(start.z+end.z);
      if (s < 0 && end.z > .36) {
        const fold = ease(.36, .415, end.z);
        mid.x += .176 * fold;
        mid.y -= .185 * fold;
        mid.z += .074 * fold;
      }
    }
    hand.position.copy(end);
    hand.rotation.z = s * 0.18 + o.lean + o['wrist'+side];
    fingers(o.t, o);
    elbow.copy(mid);
    if(!garment)arm.update(start, mid, hand.position);

    const thigh = hip.position.clone().applyMatrix4(pelvis.matrix);
    const ankle = V(...(o['foot' + side] ?? [s * (a.everyday ? .18 : .286), 0, 0.037]));
    // Ang y=0 ay ilalim ng sapatos. Huwag isama sa pagtalbog ng katawan ang paa sa sahig.
    ankle.y = number(ankle.y, 0, a.legs * 0.71, 'foot lift');
    // Limitahan ang hakbang sa lapad, hindi sa taas. Lapat pa rin ang sapatos kapag malayo ang target.
    const maxSpan = Math.sqrt(
      Math.max(0.04, (a.legs + 0.218) ** 2 - (thigh.y - ankle.y - 0.042) ** 2),
    );
    const slide = V(ankle.x - thigh.x, 0, ankle.z - thigh.z).clampLength(
      0,
      maxSpan,
    );
    foot.position.set(thigh.x + slide.x, ankle.y, thigh.z + slide.z);
    const heel = foot.position.clone().add(sole.position);
    const knee = V().lerpVectors(thigh, heel, 0.5);
    knee.z += Math.sqrt(
      Math.max(
        0.001,
        (a.legs * 0.53) ** 2 - thigh.distanceToSquared(heel) * 0.25,
      ),
    );
    knee.x += s * (0.018 + ankle.y * 0.377);
    // Mula balakang hanggang loob ng sapatos ang iisang kurba. Walang puwang sa sakong.
    if(profile) {
      knee.x = (thigh.x+heel.x)*.5+.047+ankle.y*.67;
      knee.z = (thigh.z+heel.z)*.5;
    }
    if(o.seat||o.kneel) {
      knee.y+=(o.seat-o.kneel)*a.legs*.46;
      if(profile) knee.x+=a.legs*.52*(o.seat+o.kneel);
      else knee.z+=.24*(o.seat+o.kneel);
    }
    leg.update(thigh, knee, heel);
  }
  return {
    hand,
    foot,
    shoulder,
    hip,
    sole,
    arm: arm.shape,
    presentArm,
    leg: leg.shape,
    update,
  };
}
export function createCharacter(id, { portrait: style, style: rendering = 'classic',
  costume='original', bodyShape, detail='hero', cutout } = {}) {
  const depth = cutout === undefined ? undefined : cutoutSettings(cutout, rendering);
  if (style !== undefined && !portraits.includes(style)) throw RangeError('Unknown portrait');
  const index = cast.findIndex((a) => a.id === id);
  if (index < 0) throw new RangeError('Use a character ID from cast');
  const a = cast[index];
  if(!['classic','hybrid'].includes(rendering))throw RangeError('Unknown character style');
  if(rendering==='hybrid' && (!['hero','crowd'].includes(detail) ||
    (bodyShape!==undefined&&!bodyShapes.includes(bodyShape)) ||
    (costume!=='original'&&!Object.hasOwn(cloth,costume))))throw RangeError('Invalid hybrid garment');
  const root = new Group();
  root.name = a.name;
  const body = group(root);
  // Sa root lang ilagay ang paglakad sa eksena, pag-ikot at pag-scale ng buong tauhan.
  // Huwag i-scale nang magkahiwalay ang ulo, kamay at paa sa animation loop.
  body.scale.setScalar(a.height);
  const pelvis = group(body, 0, a.legs, 0);
  const torso = group(pelvis);
  const suit = group(torso);
  const hybrid = rendering === 'hybrid';
  const art = hybrid ? new Group() : suit;
  const outfit = hybrid && costume !== 'original' ? costumeArt(art, a, costume) :
    style ? robe(art, style, a.width) : wardrobe(art, a);
  const garment = hybrid ? wrapGarment(suit, art, a, {
    design: costume === 'original' ? (style ?? costume) : costume, cutout:depth,
    shape: bodyShape ?? bodyShapeFor(a, costume), crowd: detail === 'crowd'
  }) : undefined;
  // Fixed anatomical anchor in pelvis space, behind the chin and above
  // the collar. The joint is independent of the outfit's profile squash.
  const neck = group(pelvis, 0, .915, .235);
  neck.name = 'neck';
  const face = portrait(body, a, index, style, depth);
  const anchor = V();
  const chinOffset = V();
  const headSocket = Object.freeze([0, -.346, 0]);
  const restNeck = neck.position.clone();
  const expression = new Quaternion();
  let requestedTurn=0;
  function turnClothing(cameraYaw) {
    const target=requestedTurn-.45*Math.sin(cameraYaw);
    suit.rotation.y=Math.max(-1,Math.min(1,target))*Math.PI*(depth?.maxBodyYaw ?? 25)/180;
    left.presentArm(cameraYaw+suit.rotation.y);
    right.presentArm(cameraYaw+suit.rotation.y);
  }
  const eye = V(), inverse = new Matrix4(), aim = new Euler(0, 0, 0, 'YXZ');
  function placeHead() {
    anchor.copy(neck.position).applyMatrix4(pelvis.matrix);
    chinOffset.fromArray(headSocket).multiply(face.head.scale).applyQuaternion(face.head.quaternion);
    face.head.position.subVectors(anchor, chinOffset);
  }
  // Apply after the final camera move. Work in pelvis space so mirrors,
  // reclines and moving sets preserve the same hand and foot contacts.
  function faceCamera(camera) {
    if (disposed) throw Error('Disposed character');
    if (!camera?.isCamera) throw TypeError('Expected a camera');
    pelvis.updateWorldMatrix(true, false);
    inverse.copy(pelvis.matrixWorld).invert();
    if (camera.isOrthographicCamera) {
      camera.getWorldDirection(eye).negate().transformDirection(inverse);
    } else {
      camera.getWorldPosition(eye).applyMatrix4(inverse);
      eye.y -= restNeck.y;
    }
    const horizontal = Math.hypot(eye.x, eye.z);
    const yaw = horizontal < 1e-7 ? 0 : Math.atan2(eye.x, eye.z);
    torso.rotation.y = yaw;
    if(garment)turnClothing(yaw);
    neck.position.copy(restNeck).applyQuaternion(torso.quaternion);
    const distance = horizontal - (camera.isOrthographicCamera ? 0 : restNeck.z);
    if(depth){
      // Neutral eye in head space is (0, socketY, neck distance).
      // Shear only the rear along that ray. The real walls supply all turns.
      const back=face.backing;
      const gap=Math.hypot(distance,eye.y)-back.position.z-back.parent.parent.position.z;
      back.matrix.elements[9]=camera.isOrthographicCamera ? 0 :
        depth.headDepth*headSocket[1]/Math.max(1,gap);
    }
    aim.set(-Math.atan2(eye.y, Math.max(1e-6, distance)), yaw, 0);
    face.head.quaternion.setFromEuler(aim).premultiply(pelvis.quaternion).multiply(expression);
    placeHead();
    torso.updateMatrixWorld(true);
    if(depth)garment.projectEdge(camera);
    neck.updateMatrixWorld(true);
    face.head.updateMatrixWorld(true);
    return api;
  }
  const left = makeSide(body, pelvis, a, -1, style, garment),
    right = makeSide(body, pelvis, a, 1, style, garment);
  const release = retain(body);
  // The baked panels can share materials with the face and accessories.
  // Release them only after retaining the complete visible rig.
  if (hybrid) retain(art)();
  let disposed = false;
  function pose(options = {}) {
    if (disposed) throw Error('Disposed character');
    const o = settings(options, a);
    viewPose(o,a,body);
    torso.rotation.y = 0;
    neck.position.copy(restNeck);
    if(garment){
      o.episodeTime = number(options.episodeTime ?? o.t, -Infinity, Infinity, 'episodeTime');
      requestedTurn=number(options.bodyTurn??o.turn??0,-1,1,'bodyTurn');
      o.headTurn=number(options.headTurn??requestedTurn*.76,-1,1,'headTurn');
      o.tilt=Math.max(-.26,Math.min(.26,o.tilt));
      o.gaze=Math.max(-.8,Math.min(.8,o.gaze));
    }else{
      suit.scale.x = 1-.21*(o.turn??(o.view==='bodySide'?1:0));
      suit.rotation.y = (o.turn ?? 0) * .12;
    }
    pelvis.position.y = a.legs + o.bounce;
    pelvis.rotation.z = o.lean;
    pelvis.updateMatrix();
    // Pose first. Rotate about the base of the skull instead of the
    // center of the face, even after the head dimensions have changed.
    face.pose(o);
    if(depth)face.backing.matrix.elements[9]=0;
    const head = face.head;
    expression.copy(pelvis.quaternion).invert().multiply(head.quaternion);
    placeHead();
    // For the built-in thinking pose, the near hand tracks the chin.
    if (options.chinContact) {
      const side = o.view === 'bodySide' ? 'L' : 'R';
      const point = V(side === 'L' ? .211 : .095, -.378, .127)
        .multiply(head.scale).applyQuaternion(head.quaternion).add(head.position);
      point.z = Math.max(.416, point.z);
      o['grip' + side] = point.toArray();
    }
    outfit?.(o.episodeTime ?? o.t, o.lean);
    garment?.settle(o.episodeTime, o.lean, number(options.trailingTurn ?? 0, -2, 2, 'trailingTurn'));
    left.update(o);
    right.update(o);
    if(garment)turnClothing(0);
    if(depth)garment.outline.userData.edgeNDC.set(0,0);
    // Isang pose update bago ang bawat render. Huwag i-parent ulit ang mga joint.
    root.updateWorldMatrix(true, true);
    return api;
  }
  function animate(t, action = 'idle', overrides = {}) {
    if (!Number.isFinite(t)) throw new TypeError('Expected time in seconds');
    const profile=['left','right',2,6].includes(overrides.direction);
    if(profile)overrides={...overrides,view:'bodySide'};
    const preset = motion(a, t, action, index, overrides);
    if (overrides.view === 'bodySide' && action === 'idle') {
      delete preset.gripL;
      delete preset.gripR;
    }
    if (action === 'think') {
      const side = overrides.view === 'bodySide' ? 'L' : 'R';
      if (side === 'L') delete preset.gripR;
      preset.chinContact = overrides['grip' + side] === undefined;
    }
    const controls={...preset,...overrides,t,manualGaze:overrides.gaze != null};
    if(overrides.expression==='auto')controls.expression=preset.expression;
    if(overrides.direction==null)controls.direction=preset.direction;
    return pose(controls);
  }
  function attach(side, prop) {
    if (disposed) throw Error('Disposed character');
    if (!['L', 'R'].includes(side) || !prop?.isObject3D)
      throw new TypeError('Use L or R and a Three.js object');
    for (let p = left.hand; p; p = p.parent)
      if (p === prop) throw Error('Invalid prop parent');
    if (root.getObjectById(prop.id)) throw Error('Use an external prop');
    // I-parent ang prop sa kamay. Local offset nito ang baguhin, hindi ang posisyon ng palad.
    const socket = side === 'L' ? left.hand : right.hand;
    socket.add(prop);
    return () => {
      if (prop.parent === socket) socket.remove(prop);
    };
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    root.removeFromParent();
    release();
  }
  const api = {
    id,
    profile: a,
    root,
    body,
    pelvis,
    torso,
    garment,
    cutout: depth,
    faceCamera,
    aimEyes(point, weight = 1, previous) {
      if (disposed || !Number.isFinite(weight) || !point?.isVector3 ||
          (previous !== undefined && !previous?.isVector3))
        throw TypeError('Expected a world point and eye weight');
      function aimAt(target) {
        if (!target.toArray().every(Number.isFinite)) throw TypeError('Invalid gaze target');
        const local = face.head.worldToLocal(target.clone());
        return local.divideScalar(Math.max(.5, .72 * local.length())).clampScalar(-1, 1);
      }
      const mix = Math.max(0, Math.min(1, weight));
      const aim = aimAt(point);
      if (previous) aim.lerp(aimAt(previous), 1 - mix);
      face.aimEyes(aim.x, aim.y, previous ? 1 : mix);
      face.head.updateMatrixWorld(true);
      return api;
    },
    neck,
    headSocket,
    head: face.head,
    headwear: face.hat,
    left,
    right,
    pose,
    animate,
    attach,
    dispose,
  };
  return pose();
}

// Para sa orthographic camera na nakaharap sa +Z na gilid ng mga tauhan.
// Buuin ang bounds ng buong galaw, hindi lang ng unang frame. Kasama pati props.
// Isang beses lang i-fit kada shot para hindi mag-zoom sa bawat kumpas.
export function motionBounds(
  actor,
  action = 'idle',
  seconds = 3,
  steps = 60,
  overrides = {},
) {
  if (
    !Number.isFinite(seconds) ||
    seconds <= 0 ||
    !Number.isInteger(steps) ||
    steps < 1 ||
    steps > 10000
  )
    throw RangeError('Expected positive duration and 1 to 10000 steps');
  const bounds = new Box3();
  const partBounds = new Box3();
  function include(node) {
    if (node.userData.visualOnly) return;
    if (node.geometry) {
      const source = node.isInstancedMesh ? node : node.geometry;
      if (!source.boundingBox) source.computeBoundingBox();
      bounds.union(partBounds.copy(source.boundingBox).applyMatrix4(node.matrixWorld));
    }
    for (const child of node.children) include(child);
  }
  for (let i = 0; i <= steps; i++) {
    actor.animate((seconds * i) / steps, action, overrides);
    if(actor.cutout)include(actor.root);
    else bounds.expandByObject(actor.root);
  }
  actor.animate(0, action, overrides);
  return bounds;
}
export function frameCamera(camera, bounds, aspect, padding = 0.12) {
  if (
    !camera?.isOrthographicCamera ||
    !bounds?.isBox3 ||
    bounds.isEmpty() ||
    !Number.isFinite(aspect) ||
    aspect <= 0 ||
    !Number.isFinite(padding) ||
    padding < 0
  )
    throw RangeError(
      'Use a valid orthographic camera, bounds, aspect and padding',
    );
  const center = bounds.getCenter(new Vector3());
  const size = bounds.getSize(new Vector3());
  // Itira ang margin sa magkabilang gilid, sa taas ng sombrero at sa ilalim ng paa.
  // Ulitin sa resize. Kapag makitid ang frame, ang nakaunat na braso ang basehan ng zoom.
  const half = Math.max(size.y, size.x / aspect) * (0.5 + padding);
  Object.assign(camera, {
    left: -half * aspect,
    right: half * aspect,
    top: half,
    bottom: -half,
    zoom: 1,
    near: 0.01,
    far: size.z + 20,
  });
  camera.position.copy(center);
  camera.position.z += size.z * 0.5 + 9;
  camera.lookAt(center);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return camera;
}
