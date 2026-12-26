import * as T from 'three';
import { fitFrame, visibleBox } from '../director/timeline.mjs';
import { phoneFrame } from './story-camera.mjs';
import {mobileType,drawPhrase} from './mobile-captions.mjs';

const V = () => new T.Vector3();
const inset = type => type === 'reactionBubble' || type === 'magnify';
const marker = type => type === 'arrow' || type === 'highlight';
const full = type => type === 'beforeAfter' || type === 'splitScreen';
const section = type => type === 'underground' || type === 'mechanism';
const upper = '#fff4d3';

export function subjectPoint(item) {
  return item.actor ? item.actor.head.getWorldPosition(V())
    : item.root.localToWorld(item.asset.bounds.getCenter(V()));
}

// Return normalized screen bounds so CLI checks and the player use the same safe areas.
export function captionLayout(session, frame) {
  if (!frame.caption) return;
  const choices=captionChoices(session,frame);
  return choices.find(c=>c.y===frame.stability?.captionY)
    ?? choices.sort((a,b)=>a.conflicts.length-b.conflicts.length)[0];
}

const headBox=new T.Box3(new T.Vector3(-.49,-.414,.04),new T.Vector3(.49,.414,.16));
export function captionObstacles(items){
  const obstacles=[];
  for(const item of items.values()){
    if(!item.root.visible)continue;
    const node=item.actor?.head??item.root;
    node.updateWorldMatrix(true,false);
    obstacles.push({id:item.desc.id,actor:!!item.actor,box:item.actor?headBox:item.asset.bounds,
      matrix:node.matrixWorld.clone(),point:subjectPoint(item)});
  }
  return obstacles;
}

export function captionChoices(session, frame, geometry=captionObstacles(session.items)) {
  const aspect = frame.camera.aspect;
  let height = Math.min(.081, .117 * aspect);
  const portrait = session.doc?.cameraPolicy === 'story' && aspect < 1;
  const safe=session.doc?.stability?.safeArea??phoneFrame;
  const x = portrait ? (safe.left+safe.right)/2 : .5;
  const mobile=portrait && session.doc.polish;
  const width = mobile ? safe.right-safe.left-.02 : Math.min(portrait ? safe.right-safe.left-.02 : .86,
    (.75 * frame.caption.text.length + .3) * height / aspect);
  const type=mobile ? mobileType(frame.caption,width,aspect) : undefined;
  if(type)height=type.height;
  const slots = portrait ? session.doc?.stability?.captionSlots ??
    [safe.bottom-.05,safe.bottom-.11,safe.top+.06,safe.top+.14,safe.bottom-.19]
    : [.855, .74, .14, .26, .896, .11];
  const obstacles = [];
  const frustum=frame.stability?.detail?new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(frame.camera.projectionMatrix,frame.camera.matrixWorldInverse)):null;
  for (const item of geometry) {
    if(frame.stability?.detail){
      // At macro distances, a whole easel or frame can fill the background.
      // Reserve the photographed region and all on-screen faces instead.
      if(!item.actor){
        if(item.id===frame.stability.subject){
          const ys=frame.stability.detail.corners.map(p=>.5-p.clone().project(frame.camera).y*.5);
          const low=Math.min(...ys),high=Math.max(...ys);
          obstacles.push({id:item.id,y:(low+high)/2,r:(high-low)/2});
        }
        continue;
      }
    }
    const {box,matrix}=item,p = item.point.clone().project(frame.camera);
    if (Math.abs(p.z) > 1) continue;
    if(frustum && !frustum.intersectsBox(box.clone().applyMatrix4(matrix)))continue;
    const bounds = new T.Box3();
    for (const x of [box.min.x,box.max.x])
      for (const y of [box.min.y,box.max.y])
        for (const z of [box.min.z,box.max.z])
          bounds.expandByPoint(new T.Vector3(x,y,z).applyMatrix4(matrix).project(frame.camera));
    if (bounds.min.x < 2*x-1+width && bounds.max.x > 2*x-1-width)
      obstacles.push({id:item.id, y:.5-(bounds.min.y+bounds.max.y)/4,
        r:(bounds.max.y-bounds.min.y)/4+(mobile && item.actor ? .047 : 0)});
  }
  for (const e of frame.overlays) {
    if (section(e.type)) obstacles.push({id:e.type, y:.81, r:.19});
    if (inset(e.type)) obstacles.push({id:e.type, y:.18, r:.18});
  }
  const choices = slots.map(y => ({ x, y, width, height,...type,
    conflicts: obstacles.filter(o => Math.abs(y - o.y) < o.r + height * .62).map(o => o.id) }));
  return choices;
}

// A second view uses the live posed meshes. Keep lights and transforms in the original scene.
export function renderPanel(session, frame, cue, aspect, draw) {
  const { scene, camera } = frame;
  const roots = new Set([cue.target, ...cue.include].map(id => session.items.get(id).root));
  const subject = session.items.get(cue.target);
  const headOnly = cue.type === 'reactionBubble';
  const box = visibleBox(headOnly ? subject.actor.head : subject.root);
  if (!headOnly) for (const root of roots) if (root !== subject.root) box.union(visibleBox(root));
  if (cue.type === 'transparentWall') {
    const lens = camera.clone();
    const nearest = -box.applyMatrix4(camera.matrixWorldInverse).max.z;
    lens.near = Math.min(lens.far - .01, Math.max(lens.near, nearest - .04));
    lens.updateProjectionMatrix();
    return draw(lens);
  }
  const center = box.getCenter(V());
  const lens = new T.PerspectiveCamera(34, aspect, .01, 5000);
  const direction = camera.position.clone().sub(center).normalize();
  lens.position.copy(center).addScaledVector(direction, .06);
  lens.lookAt(center);
  lens.updateMatrixWorld(true);
  fitFrame(lens, box, headOnly ? .11 : .075);
  lens.focus = lens.position.distanceTo(center);
  const hidden = [], background = scene.background, fog = scene.fog;
  function isolate(node) {
    if (!node.visible || roots.has(node)) return;
    if (node.isMesh || node.isPoints || node.isSprite || node.isLine ||
        session.items.get(node.name)?.root === node) {
      hidden.push(node);
      node.visible = false;
      return;
    }
    for (const child of node.children) isolate(child);
  }
  try {
    isolate(scene);
    scene.background = new T.Color(cue.type === 'underground' ? 0x492f2c : 0x23435b);
    scene.fog = null;
    return draw(lens);
  } finally {
    for (const node of hidden) node.visible = true;
    scene.background = background;
    scene.fog = fog;
  }
}

function panel(ctx, session, frame, cue, render) {
  const {width:w, height:h} = ctx.canvas;
  const unit = Math.min(w,h), type = cue.type;
  const d = unit * .34;
  let x = .04*w, y = .22*h, width = .92*w, height = .56*h;
  if (type === 'transparentWall') {
    x = y = 0; width = w; height = h;
  } else if (inset(type)) {
    x = w - d - .055*w; y = .055*h;
    width = height = d;
  } else if (section(type)) {
    x = 0; y = h*.62; width = w; height = h-y;
  } else if (full(type)) {
    const tall = h > w;
    width = tall ? w : w*.5;
    height = tall ? h*.5 : h;
    x = tall ? 0 : w*.5; y = tall ? h*.5 : 0;
    if (cue.first) x = y = 0;
  }
  ctx.save();
  try {
    ctx.beginPath();
    if (inset(type)) ctx.arc(x+d/2,y+d/2,d*.485,0,2*Math.PI);
    else ctx.rect(x,y,width,height);
    ctx.clip();
    if (type === 'transparentWall') ctx.globalAlpha = .81;
    renderPanel(session, frame, cue, width/height, camera => {
      ctx.drawImage(render(camera), x,y,width,height);
    });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = upper;
    ctx.lineWidth = unit*.016;
    if (type !== 'transparentWall') ctx.stroke();
    if (type === 'underground') {
      ctx.fillStyle = '#966042';
      ctx.fillRect(x,y,width,.021*h);
      ctx.fillStyle = '#d59d6e';
      for (let i=0;i<36;i++) ctx.fillRect(i*w/36,y+.009*h,w/75,h*.004);
    }
  } finally { ctx.restore(); }
}

function mark(ctx, session, frame, cue) {
  const item = session.items.get(cue.target);
  const p = subjectPoint(item).project(frame.camera);
  if (Math.max(Math.abs(p.z),Math.abs(p.x),Math.abs(p.y)) > 1) return;
  const {width:w,height:h} = ctx.canvas;
  const unit = Math.min(w,h);
  const scale = unit * (.095 + .009 * Math.sin((frame.time - cue.time)*8));
  ctx.save();
  ctx.translate((p.x+1)*w/2,(1-p.y)*h/2);
  ctx.scale(scale,scale);
  ctx.beginPath();
  if (cue.type === 'highlight') ctx.arc(0,0,1,0,Math.PI*2);
  else {
    ctx.scale(p.x > 0 ? -1 : 1, p.y > .4 ? -1 : 1);
    ctx.moveTo(.48,-.48); ctx.lineTo(1.68,-1.68);
    ctx.moveTo(.58,-1.22); ctx.lineTo(.48,-.48); ctx.lineTo(1.22,-.58);
  }
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = '#241723'; ctx.lineWidth = .22; ctx.stroke();
  ctx.strokeStyle = '#ffcc3a'; ctx.lineWidth = .125; ctx.stroke();
  ctx.restore();
}

export function paintGraphics(ctx, session, frame, render, before = false) {
  const {width:w,height:h} = ctx.canvas;
  const cues = frame.overlays;
  if (before) {
    panel(ctx, session, frame, { ...before, first:true }, render);
    return;
  }
  for (const cue of cues) {
    if (cue.type === 'splitScreen')
      panel(ctx, session, frame, { ...cue, first:true, target:cue.other, include:[] }, render);
    if (!inset(cue.type) && !marker(cue.type))
      panel(ctx, session, frame, cue, render);
  }
  for (const cue of cues) if (inset(cue.type)) panel(ctx, session, frame, cue, render);
  for (const cue of cues) if (marker(cue.type)) mark(ctx, session, frame, cue);
  const layout = captionLayout(session, frame);
  if (!layout) return;
  const {text, emphasis} = frame.caption;
  const size = h * layout.height * .84;
  ctx.save();
  ctx.font = '900 ' + size + 'px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * .15;
  ctx.fillStyle = emphasis ? '#ffdb4e' : '#ffffff';
  ctx.strokeStyle = '#13111a';
  if(layout.lines)drawPhrase(ctx,layout,frame.caption,w,h);
  else {
    ctx.strokeText(text,w*layout.x,h*layout.y,w*layout.width);
    ctx.fillText(text,w*layout.x,h*layout.y,w*layout.width);
  }
  ctx.restore();
}
