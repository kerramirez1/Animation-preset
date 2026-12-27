import { contactPoint } from './acting-v3.mjs';
import { Box3, Vector3 } from 'three';
import { position, volumes } from './spatial.mjs';
import { capsule } from './colliders.mjs';
import { phoneFrame } from './story-camera.mjs';
import { surfaceAudit } from './surface-audit.mjs';

// A sibling canvas is never sampled by the renderer, encoder or masks.
export function drawPhysics(canvas, session, frame, report, view) {
  if (canvas.width !== view.width || canvas.height !== view.height) {
    canvas.width = view.width;
    canvas.height = view.height;
  }
  const { width, height } = canvas,
    ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  ctx.lineWidth = Math.max(1, width / 440);
  const { camera, time } = frame;
  const project = (point) => {
    const p = point.clone().project(camera);
    return [((1 + p.x) * width) / 2, ((1 - p.y) * height) / 2, p.z];
  };
  const line = (a, b, color) => {
    const [x, y, z] = project(a),
      [u, v, w] = project(b);
    if (Math.abs(z) > 1 || Math.abs(w) > 1) return;
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.stroke();
  };
  const dot = (p, color, r = 3) => {
    const [x, y, z] = project(p);
    if (Math.abs(z) > 1) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, (r * width) / 405, 0, Math.PI * 2);
    ctx.fill();
  };
  const wire = ({ center, edges, radius }, color) => {
    if (radius) {
      const axis = edges[0] ?? new Vector3();
      const a = center.clone().sub(axis),
        b = center.clone().add(axis);
      for (const end of [a, b]) {
        let last;
        for (let i = 0; i <= 16; i++) {
          const phi = (i * Math.PI) / 8;
          const p = end
            .clone()
            .add(
              new Vector3(Math.sin(phi), Math.cos(phi), 0)
                .applyQuaternion(camera.quaternion)
                .multiplyScalar(radius),
            );
          if (last) line(last, p, color);
          if (i % 4 === 0) line(p, p.clone().addScaledVector(axis, end === a ? 2 : -2), color);
          last = p;
        }
      }
    } else
      for (let i = 0; i < 8; i++) {
        const p = center.clone();
        edges.forEach((e, j) => p.addScaledVector(e, i & (1 << j) ? 1 : -1));
        edges.forEach((e, j) => {
          if (!(i & (1 << j))) line(p, p.clone().addScaledVector(e, 2), color);
        });
      }
  };
  const index = Math.round(time * session.doc.fps);
  const tint = (id) => {
    const hits = report?.issues.filter(
      (e) => (e.id === id || e.other === id) && e.ranges.some(([a, b]) => a <= index && b >= index),
    );
    return hits?.some((e) => e.severity === 'CRITICAL')
      ? '#ff4141'
      : hits?.length
        ? '#ffcd23'
        : '#53ff9f';
  };
  const region = new Box3();
  for (const [id, row] of session.items) {
    if (!row.root.visible) continue;
    const status = tint(id);
    const color = status === '#53ff9f' && (row.owner || row.support) ? '#ce96ff' : status;
    for (const body of volumes(row)) {
      wire(body, color);
      region.union(body.box);
    }
    dot(row.root.localToWorld(row.physical.center.clone()), color, 4);
    for (const node of new Set(row.asset?.anchors.values())) dot(position(node), color);
    if (row.actor)
      for (const limb of [row.actor.left, row.actor.right]) {
        dot(position(limb.hand), color);
        dot(position(limb.foot), color);
      }
    const leg = row.sample.leg;
    if (leg) {
      let last;
      for (let i = 0; i <= 32; i++) {
        const s = leg.at(leg.start + ((leg.end - leg.start) * i) / 32);
        const point = new Vector3(...s.point);
        point.y += s.floor ?? session.world.ground(point.x, point.z);
        row.root.parent.localToWorld(point);
        if (last) line(last, point, color);
        last = point;
      }
    }
  }
  surfaceAudit(session, frame, () => {}, ({point, hit, water, valid, attachment}) => {
    if (water != null) {
      const wave = point.clone().setY(water);
      line(point, wave, '#50aaff');
      dot(wave, '#50aaff', 4);
    }
    const color = !valid ? '#ff4141' : attachment ? '#ce96ff' : '#53ff9f';
    line(point, hit ?? point.clone().addScaledVector(new Vector3(0,-1,0), .22), color);
    dot(point, color, 5);
  });
  session.environment.refresh();
  if (!region.isEmpty())
    for (const surface of session.environment.query(region.expandByScalar(0.4)))
      wire(surface.body, tint('scenery') + '66');
  // Project the lens margin just beyond the near plane.
  const near = position(camera).addScaledVector(
    camera.getWorldDirection(new Vector3()),
    camera.near * 1.02,
  );
  wire(capsule(near, near, camera.near * 0.08), tint('camera'));
  for(const b of session.doc.actionMap?.actions??[]){
    if(time<b.startTime||time>=b.endTime)continue;
    const actor=session.items.get(b.actorId),target=session.items.get(b.targetId);
    if(!actor)continue;
    const label=position(actor.actor?.head??actor.root);
    const [x,y,z]=project(label);
    if(Math.abs(z)<=1){
      ctx.fillStyle='#50aaff';
      ctx.font='bold '+Math.max(12,width*.03)+'px sans-serif';
      ctx.fillText(b.actionId,Math.max(0,x-30),y-15);
    }
    if(target&&actor.actor){
      const goal=contactPoint(target,b.targetAnchor);
      if(goal){line(position((b.hand==='L'?actor.actor.left:actor.actor.right).hand),goal,'#ce96ff');dot(goal,'#ce96ff',5)}
    }
  }
  if (frame.stability) drawPlan(ctx, frame, width, height);
}

function drawPlan(ctx,{stability:s,camera},w,h){
  const {left,right,top,bottom}=s.safeArea??phoneFrame;
  ctx.save();
  ctx.strokeStyle='#ffe071';
  ctx.strokeRect(left*w,top*h,(right-left)*w,(bottom-top)*h);
  if(s.deadzone){
    const [x,y]=s.deadzone;
    ctx.strokeStyle='#7cdcff';
    ctx.strokeRect((s.center[0]-x)*w,(s.center[1]-y)*h,x*w*2,y*h*2);
  }
  if(s.captionY!=null){
    ctx.fillStyle='#ffe07140';ctx.fillRect(left*w,(s.captionY-.038)*h,(right-left)*w,.076*h);
  }
  const a=s.authored.eye,b=camera.position;
  ctx.fillStyle='#091320da';ctx.fillRect(0,0,w,.09*h);
  ctx.fillStyle='#fff';ctx.font=Math.max(11,w*.026)+'px sans-serif';
  ctx.fillText('Shot '+(s.index+1)+' / '+s.mode,w*.03,h*.034);
  ctx.fillText('Fit '+s.correction.length().toFixed(2)+' m   Lens '+s.collision.length().toFixed(2)+' m',w*.03,h*.065);
  const span=Math.max(1,...s.path.map(p=>p.distanceTo(b)),a.distanceTo(b));
  const plot=p=>[w*.85+(p.x-b.x)*w*.105/span,h*.045+(p.z-b.z)*h*.04/span];
  ctx.strokeStyle='#85edfb';ctx.beginPath();
  for(const p of s.path)ctx.lineTo(...plot(p));
  ctx.stroke();ctx.strokeStyle='#ff8267';ctx.beginPath();
  ctx.moveTo(...plot(a));ctx.lineTo(...plot(b));ctx.stroke();ctx.restore();
}
