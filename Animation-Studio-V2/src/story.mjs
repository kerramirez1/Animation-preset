import { Group } from 'three';
import { group, band, outlineRadius } from './ink.mjs';
import { panel, line, spot, oval, ink, cream, bead, both, ribbon } from './details.mjs';
import { everydayClothes, everydayHair } from './everyday.mjs';

export function storyHair(h,a) {
  if (a.uniform || a.id === 'townhat') {
    const formal = a.id === 'townhat';
    const top = formal ? .741 : a.id==='officer' ? .829 : .726;
    const w = formal ? .344 : .421;
    const c = formal ? 0x322938 : 0x343844;
    panel(h,c,.103,[[-.395,.251],[-w,top],[0,top+.059,w,top],[.395,.251],
      [0,.211,-.395,.251]],.018,.034,'uniform');
    band(h,a.trim,.132,.396,.351,-.023,.081,.011);
    band(h,ink,.155,formal?.54:.46,.266,-.013,.048,.009);
    if (a.uniform) {
      line(h,ink,.116,.016,[0,top],[0,top+.097]);
      oval(h,a.coat,0,top+.129,.125,.066,.065,.013);
      bead(h,0,.439,.152,a.id==='officer'?.05:.036,a.accent);
    }
  } else if (a.id==='kid') {
    panel(h,0xc53931,.097,[[-.47,.175],[-.376,.633,.343,.646,.471,.175],
      [0,.143,-.47,.175]],.016,.029,'uniform');
    panel(h,0x9e2628,.134,[[-.345,.181],[.36,.172],[.657,.113],
      [.648,.063,.522,.057,.28,.084],[-.33,.125]],.013);
    spot(h,ink,0,.526,.103,.034);
  } else if (a.id==='parent') everydayHair(h,{...a,id:'aya'});
  else {
    oval(h,a.accent,0,.08,-.086,.579,.534,.018);
    everydayHair(h,{...a,id:'nina'});
    for(const s of both) {
      const g=group(h);g.scale.x=s;
      panel(g,a.accent,.122,[[0,.585],[.466,.591,.658,.298,.488,-.064],
        [.45,.42,.163,.432,0,.448]],.011);
    }
  }
}

export function storyClothes(p,a) {
  if (!a.uniform && a.id!=='townhat') {
    everydayClothes(p,{...a,id:a.id==='bonnet'?'rosa':a.id==='kid'?'joel':'aya'});
    if(a.id==='bonnet') ribbon(p,a.accent,0,.72,.17,.1,.078);
    return;
  }
  const w=a.width;
  panel(p,a.coat,0,[[-.68*w,.908],[-w,.76,-w*1.18,.152,-w*.77,.013],
    [-w*.43,-.075,w*.43,-.075,w*.77,.013],[w*1.18,.152,w,.76,.68*w,.908]],
    outlineRadius,.188,'uniform');
  if (a.uniform) {
    band(p,a.trim,.121,w*.96,.236,-.027,.088);
    for (const s of both) {
      const side=group(p);side.scale.x=s;
      if(a.id!=='officer')panel(side,cream,.144,[[.134,.876],[.236,.818],
        [-w*.58,.207],[-w*.827,.213]],.007);
      oval(side,a.accent,w*.718,.785,.152,.067,.025,.006,-.215);
    }
    if(a.id==='officer')line(p,ink,.119,.006,[0,.816],[0,.225]);
    for(let j=0;j<3;j++)bead(p,0,.683-.167*j,.167,.019,a.accent);
  } else {
    panel(p,cream,.116,[[-.195,.892],[.195,.892],[0,.456]]);
    ribbon(p,a.trim,0,.756,.158,.125,.074);
    for(let i=0;i<3;i++)bead(p,0,.382-i*.109,.134,.013);
  }
}

// Stylized stage props. Each origin is exactly at the hand socket.
export const props = Object.freeze(['none','sword','rifle','ball','book','phone','cup','box','pot','shovel','pencil','spoon','rope','button','door']);
export function makeProp(name) {
  if (!props.includes(name) || name==='none') throw new RangeError('Expected a prop name');
  const g=new Group();
  if(name==='sword'){
    panel(g,0xb6ced4,.08,[[-.033,.1],[.032,.1],[.039,.716],[0,.849],[-.036,.72]],.008);
    line(g,ink,.07,.029,[0,-.109],[0,.119]);
    line(g,0xcb923a,.109,.026,[-.112,.089],[.114,.089]);
    bead(g,0,-.118,.095,.034);
    g.rotation.z=-.55;
  } else if(name==='rifle') {
    panel(g,0x774730,.082,[[-.068,-.394],[.064,-.394],[.051,-.265],[.026,.489],
      [-.033,.489],[-.041,-.177],[-.081,-.271]],.012);
    line(g,ink,.084,.023,[0,.493],[0,.875]);
    band(g,0xaf9362,.106,.049,.405,0,.051);
    g.rotation.z=-.36;
  } else if(name==='ball') {
    oval(g,0xcb5032,0,.116,.078,.133,.133,.012);
    line(g,cream,.099,.012,[-.116,.11],[0,.16],[.117,.11]);
  } else if(name==='phone'){
    band(g,ink,.08,.095,.22,0,.321);
    band(g,0x86dedd,.11,.076,.189,0,.246);
    spot(g,cream,0,-.079,.135,.012);
  } else if(name==='cup'||name==='pot'){
    const w=name==='pot'?.255:.114;
    panel(g,name==='pot'?0xd17636:0x277887,.08,[[-w,.138],[w,.138],[w*.82,-.12],[-w*.82,-.12]],.014);
    oval(g,cream,0,.138,.113,w,.045);
    oval(g,0x81442e,0,.137,.131,w*.82,.029,0);
    line(g,ink,.066,.021,[w,.07],[w+.111,.09],[w+.13,-.065],[w,-.065]);
  } else if(name==='box'){
    band(g,0xbc8354,.08,.245,.235,0,.397);
    band(g,0xffdd9c,.12,.041,.231,0,.381);
    line(g,ink,.145,.008,[-.24,.121],[.24,.121]);
  } else if(name==='shovel'){
    line(g,ink,.07,.039,[0,-.97],[0,.49]);
    line(g,0xae7756,.09,.025,[0,-.97],[0,.49]);
    panel(g,0x899cb0,.114,[[-.14,-.86],[.14,-.86],[.135,-1.076],[0,-1.19],[-.135,-1.076]],.014);
  } else if(name==='pencil'){
    line(g,0xf7b532,.08,.019,[0,-.142],[0,.265]);
    line(g,ink,.08,.011,[0,-.139],[0,-.175]);
  } else if(name==='spoon'){
    line(g,ink,.08,.017,[0,-.095],[0,.23]);
    oval(g,0xcbd9dd,0,.26,.081,.063,.097);
  } else if(name==='rope'){
    line(g,0x935431,.06,.025,[0,-.86],[0,2]);
    for(let i=-8;i<20;i++)line(g,cream,.09,.006,[-.019,i/10],[.019,i/10+.032]);
  } else if(name==='button'){
    band(g,0x39415a,0,.18,.145,0,.29);
    oval(g,0xf54331,0,0,.054,.105,.105,.015);
    oval(g,cream,-.032,.042,.077,.024,.019,0);
  } else if(name==='door'){
    panel(g,0x426677,-.12,[[-.16,-1.43],[1,-1.43],[1,1.29],[-.16,1.29]],.024);
    panel(g,0xb2d8dc,-.08,[[.02,.46],[.83,.46],[.83,1.08],[.02,1.08]],.016);
    bead(g,0,0,.045,.064);
  } else {
    panel(g,0x365d6e,.077,[[-.13,-.06],[.125,-.06],[.125,.294],[-.13,.294]],.011);
    line(g,cream,.105,.009,[-.093,-.043],[-.093,.28]);
    line(g,cream,.105,.013,[-.036,.186],[.08,.186]);
  }
  return g;
}
