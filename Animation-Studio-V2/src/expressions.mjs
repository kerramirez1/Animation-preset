// Keys are stable API names. Geometry units are fractions of the head width.
// Positive curve raises the corners of the mouth. A negative lid closes the
// eyes into an upward arch. All channels can be tweened without accumulating dt.
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { group, mesh, dye, plum, ball, tube } from './ink.mjs';

const poses = {
  neutral: {},
  angry:{brow:.57,lid:.77,width:.102,curve:-.047,anger:1},
  furious:{brow:.71,browY:-.027,wide:1,width:.15,open:.107,teeth:.055,anger:1,pupil:.65},
  sad:{brow:-.44,lid:.69,curve:-.056,width:.093},
  crying:{brow:-.52,pinch:1,tears:1,curve:-.053,open:.095,width:.118},
  scared:{wide:1,pupil:.71,brow:-.37,open:.061,sweat:1},
  terrified:{wide:1,pupil:.48,brow:-.49,open:.161,width:.117,sweat:1},
  confused:{raise:.072,brow:-.23,skew:.035,open:.036,dart:.6},
  suspicious:{lid:.39,raise:.044,brow:.23,curve:-.021,dart:1},
  smug:{lid:.52,raise:.045,curve:.046,skew:.036,width:.123},
  bored:{lid:.31,browY:-.023,width:.117,offset:.02},
  sleepy:{lid:.19,brow:-.16,open:.046,width:.039},
  deadpan:{lid:.64,browY:-.036,width:.093},
  disgusted:{brow:.19,raise:.045,lid:.53,skew:-.046,curve:-.031,open:.042,tongue:.03},
  embarrassed:{brow:-.32,blush:1,skew:.02,teeth:.024,open:.041,sweat:.82},
  determined:{brow:.5,lid:.89,curve:-.018,width:.114},
  evilGrin:{brow:.51,lid:.65,open:.083,teeth:.05,width:.155,curve:.054,skew:.031},
  squint:{lid:.12,brow:.36,browY:-.05,curve:-.018},
  wink:{wink:1,curve:.048,width:.102},
  scream:{wide:1,pupil:.54,open:.199,width:.13,teeth:.048,tongue:.085,browY:.04},
  eyesClosed:{lid:0,browY:-.01,curve:.009},
  stern: { brow: .39, browY: -.028, lid: .65, curve: -.038, width: .078 },
  grin: { lid: -1, browY: .018, width: .151, curve: .039, open: .066, teeth: .031 },
  laugh: { lid: -1, browY: .025, width: .152, curve: .043, open: .135, teeth: .037, tongue: .051 },
  whistle: { brow: -.145, browY: .018, lid: .78, width: .038, open: .067, offset: .038 },
  nervous: { brow: -.34, browY: .004, wide: .89, width: .117, open: .043, teeth: .029, curve: -.014, skew: .021 },
  shock: { wide: 1, browY: .044, brow: -.13, width: .078, open: .128 },
  relief: { lid: 0, brow: -.21, curve: .015, width: .062, open: .039, offset: -.019 },
  'relief open': { lid: .62, brow: -.23, curve: .024, width: .103, open: .061, tongue: .024 },
  dazed: { wide: 1, spiral: 1, browY: .025, width: .074, curve: -.008, open: .032, skew: -.031 },
  pained: { lid: 0, pinch: 1, brow: -.42, browY: -.013, width: .12, curve: -.032, open: .052, teeth: .036 },
  smile: { lid: .91, brow: -.08, curve: .044, width: .123 },
  'smile closed': { lid: -1, brow: -.1, curve: .038, width: .106 },
  lick: { lid: .84, brow: .09, width: .122, curve: .033, lick: 1, skew: .018 },
};
export const expressions = Object.freeze(Object.keys(poses));
const defaults = {
  sweat:0,tears:0,anger:0,blush:0,raise:0,pupil:1,dart:0,wink:0,puff:0,
  brow: 0, browY: 0, lid: 1, wide: 0, spiral: 0, pinch: 0,
  width: .074, curve: 0, open: 0, teeth: 0, tongue: 0, offset: 0, skew: 0, lick: 0,
};
const complete = new Map(expressions.map(name =>
  [name, Object.freeze({ ...defaults, ...poses[name] })]));
export function facePreset(name, from, mix = 1) {
  if (name == null || name === 'auto') return null;
  const end = complete.get(name);
  if (!end) throw new RangeError('Unknown expression: ' + name);
  if (from == null) return end;
  const start = complete.get(from);
  if (!start) throw new RangeError('Unknown expression: ' + from);
  if (!Number.isFinite(mix)) throw new TypeError('expressionMix must be finite');
  const w = Math.max(0, Math.min(1, mix));
  const result = {};
  for (const key in defaults) result[key] = start[key] + w * (end[key]-start[key]);
  return result;
}

export function specialEyes(socket, sign) {
  const shut = group(socket,0,-.023,.03);
  tube(shut,dye(plum),[[-.074,0,0],[-.039,.035,0],[0,.045,0],
    [.039,.035,0],[.074,0,0]],.013,true);
  const squeeze = group(socket,0,-.024,.03);
  tube(squeeze,dye(plum),[[sign*.064,.048,0],[-sign*.053,.004,0],
    [sign*.064,-.036,0]],.011);
  const spiral = group(socket,0,-.023,.038);
  const points = Array.from({length:36},(_,i)=>{
    const a=i*.37, r=.004+.00198*i;
    return [r*Math.cos(a),r*Math.sin(a),0];
  });
  tube(spiral,dye(plum),points,.009,true);
  return (e, t, blink) => {
    const wide = e?.wide ?? 0, pinch = e?.pinch ?? 0, lid = e?.lid ?? 1;
    const twist = e?.spiral ?? 0;
    shut.visible = lid < 0;
    shut.scale.y = Math.max(.09,-lid);
    squeeze.visible = pinch > .45;
    spiral.visible = twist > .45;
    spiral.rotation.z = sign * t * 2.1;
    spiral.scale.y = Math.max(.07,1-blink);
    return { wide, lid, hide: shut.visible || squeeze.visible || spiral.visible };
  };
}

// Two vertices per sample, with fixed topology and dynamic contours.
// Reuse the buffers so changing expression does not allocate any GPU resources.
function band(parent, color, z) {
  const geo = new BufferGeometry(), samples = 32;
  const pos = new Float32BufferAttribute(new Float32Array((samples+1)*6),3);
  const indices = [];
  for(let i=0;i<samples;i++){
    const k=2*i;
    indices.push(k,k+1,k+2,k+1,k+3,k+2);
  }
  geo.setIndex(indices);
  geo.setAttribute('position',pos);
  const part = mesh(parent,geo,dye(color),0,0,z);
  return (width, top, bottom) => {
    for (let i=0;i<=samples;i++) {
      const x=2*i/samples-1;
      pos.setXYZ(2*i,x*width,top(x),0);
      pos.setXYZ(2*i+1,x*width,bottom(x),0);
    }
    pos.needsUpdate=true;
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  };
}

export function expressiveMouth(parent, style) {
  const root=group(parent,style.offset,style.mouthY-.132,.176);
  root.scale.x=.65+.35*style.mouth;
  root.rotation.z=style.crook*.72;
  const lips=band(root,plum,0);
  const teeth=band(root,0xfff7dc,.004);
  const tongue=band(root,0xc7505e,.006);
  const tip=group(root,0,0,.012);
  ball(tip,dye(plum),0,0,0,.046,.055,.006);
  ball(tip,dye(0xe87574),0,0,.005,.035,.045,.006);
  tube(tip,dye(0x8b343e),[[0,.009,.012],[.005,.033,.012]],.004);
  return (e,t,speech) => {
    root.visible=!!e;
    if (!e) return;
    const pulse=e===complete.get('laugh') ? 1+.12*Math.sin(17*t) : 1;
    const w=e.width*(1-.15*speech)+.022*speech;
    const open=e.open*pulse*(1-speech)+.142*speech;
    const base=x=>e.curve*(x*x-.49)+x*e.skew;
    const arc=x=>Math.sqrt(Math.max(0,1-x*x));
    const top=x=>base(x)+(.009+.36*open)*arc(x);
    const bottom=x=>base(x)-(.009+.64*open)*arc(x);
    root.position.x=style.offset+e.offset;
    lips(w,top,bottom);
    const white=Math.min(.52*open,e.teeth*(1-speech)+.032*speech);
    teeth(w*.84,x=>top(.84*x)-.007,x=>top(.84*x)-.007-white*arc(x));
    const pink=Math.min(.39*open,e.tongue*(1-speech)+.042*speech);
    tongue(w*.64,x=>bottom(.64*x)+.006+pink*arc(x),x=>bottom(.64*x)+.006);
    tip.visible=e.lick>.01 && speech<.1;
    tip.scale.setScalar(Math.max(.001,e.lick));
    tip.position.x=.065*Math.sin(t*5);
    tip.position.y=base(tip.position.x/w)+.024;
    tip.rotation.z=-tip.position.x*5;
  };
}

const visemes = {
  SIL:[.076,0], MBP:[.107,0], AA:[.115,.154], E:[.142,.067],
  I:[.106,.044], O:[.063,.119], U:[.043,.071], FV:[.099,.036,.02],
  L:[.097,.084,.015,.033], S:[.116,.045,.027], TH:[.118,.049,.012,.026],
};
export const phonemes=Object.freeze(Object.keys(visemes));
export function faceControls(face,effects={},phoneme) {
  const out={...(face??complete.get('neutral'))};
  for(const [key,value] of Object.entries(effects)){
    if(!['puff','dart','blush','pupil','raise','tears','sweat','anger'].includes(key)
      || !Number.isFinite(value)||value<0||value>1)throw new RangeError('Invalid face effect');
    out[key]=key==='raise'?value*.08:value;
  }
  if(phoneme!=null){
    if(!phonemes.includes(phoneme))throw new RangeError('Unknown phoneme');
    const [width,open,teeth=0,tongue=0]=visemes[phoneme];
    Object.assign(out,{width,open,teeth,tongue,lick:0});
  }
  return out;
}
