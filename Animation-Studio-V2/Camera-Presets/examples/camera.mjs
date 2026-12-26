// Kopyahin kasama ng Camera-Kit.mjs. I-adjust ang import kung lilipat ng folder.
import {movement,sequence,subjectTrack,createRig,headingShot,railShot,curve} from '../Camera-Kit.mjs';

// 12 segundo. Ang tauhan ay nasa sahig at tutungo sa +X.
// Gamitin din ang actorAt(t) bilang posisyon ng root ng tauhan.
export function walkAndReact(){
  const actorAt=subjectTrack([
    {t:0,position:[-3,0,0]}, {t:4,position:[-1,0,0]},
    {t:8,position:[2,0,0]}, {t:12,position:[2,0,0]}
  ]);
  const clips=[['crane',0,5],['follow',3,9],['push',7,12]].map(([id,start,end])=>({
    start,end,anchorAt:actorAt,sample:movement(id,{duration:end-start,portrait:.45}).sample
  }));
  return {actorAt,shot:sequence(clips),duration:12};
}

// Isang rig lang para sa paglipat mula sa mukha papunta sa bagay at pabalik.
// Nakapuwesto ang bagay sa harap ng tauhan. Pareho silang naka-offset sa anchor.
export function faceToProp(){
  return createRig([
    {t:0,eye:[-.4,1.52,4.4],target:[0,1.38,0],fov:36,aperture:.52},
    {t:2,eye:[.1,1.42,3],target:[.08,1.26,.14],fov:33,aperture:.65},
    {t:3.7,eye:[.32,1.18,1.54],target:[.23,.97,.45],fov:27,aperture:.92},
    {t:5.2,eye:[.22,1.15,1.44],target:[.23,.97,.45],fov:26,aperture:.9},
    {t:7.6,eye:[-.3,1.56,2.42],target:[0,1.44,0],fov:31,aperture:.58}
  ],{portrait:.35});
}

// Ang sasakyan ay liliko mula −Z papuntang +X. Tuloy ang posisyon at direksiyon.
export function turningChase(){
  const turn=curve([0,2,5,7],[0,0,-90,-90]);
  const shot=headingShot(movement('chase',{duration:7}),turn);
  function actorAt(t){
    t=Math.min(7,Math.max(0,t));
    const r=6/Math.PI;
    if(t<2)return [0,0,2-t];
    if(t>5)return [r+t-5,0,-r];
    const u=(t-2)*Math.PI/6;
    return [r*(1-Math.cos(u)),0,-r*Math.sin(u)];
  }
  // Ang heading ng camera ay bahagyang pinakinis sa pasok at labas ng kurba.
  return {actorAt,at:(t,a)=>shot.at(t,a,actorAt(t)),duration:7};
}

// World space ang mga punto. Tumingin sa daan, saka dahan-dahang lumapit.
export function hallway(){
  return railShot({points:[[-.6,1.65,8],[0,1.56,4],[0,1.5,2.6],[.3,1.45,1.7]],
    aim:[0,1.38,0],duration:6,fov:(t,u)=>46-14*u});
}
