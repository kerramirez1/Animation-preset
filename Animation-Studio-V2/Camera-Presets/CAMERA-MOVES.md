# Isang camera module para sa iba’t ibang kuwento

**Pinakamabilis na paraan** — Buksan ang `Camera-Lab.html`. Pumili ng galaw, tagal at sukat. I-drag ang oras at pindutin ang **Kopyahin ang code**. Ilipat ang `Camera-Kit.mjs` sa tabi ng script. Ang kailangan lang nito ay ang module na `three` (sinubukan sa 0.186.0). Sa browser project gumamit ng bundler o import map na nakakakilala sa `three`. Naka-embed na ang mga dependency sa Camera Lab. Mga marker lang ang laman ng preview.

### Storytelling

Pumili sa [gabay sa bawat preset](STORY-CAMERA.md). Unahin ang `wideStoryFollow` para sa aksiyon. Ipinapakita ng Camera Lab ang galaw ng rig. Sa loob ng studio, sinusukat din ang mga subject pagkatapos ng `direct()`.

### Dagdag sa V2

May 16 pang galaw sa Camera Lab. Gamitin ang `cinematicDrift`, `pushAndDrift`, `pullAndDrift`, `extremePullOut`, `verticalFollow`, `subjectSwitch`, `focusAndPush`, `windowThrough`, `undergroundReveal`, `orbitPullOut`, `orbitPushIn`, `aerialSweep`, `impactShake`, `floatingCamera`, `snapZoomOut` o `reactionCutIn`.

Para sa baligtad na galaw, gamitin ang `reverseMovement('push', options)` o ang `reverse: true` sa `movement`. Ang `ramp` ay listahan ng pares na [oras, progreso] mula [0,0] hanggang [1,1]. Halimbawa, `movement('orbitPullOut',{duration:3,ramp:[[0,0],[.4,.12],[1,1]]})`. Ang camera lang ang binabaligtad. I-update nang hiwalay ang gumagalaw na anchor.

## 1 · Ikabit sa sariling renderer

```js
import {movement, createLens} from './Camera-Kit.mjs';

export function makeCamera(renderer, scene, actorRoot) {
  const shot = movement('follow', {duration: 6, portrait: .45});
  const fx = createLens(renderer);
  return {
    draw(frame, fps, width, height) {
      // Bago ito tawagin, ilagay ang actorRoot sa pose para sa frame / fps.
      scene.updateMatrixWorld(true);
      const camera = shot.frame(frame, fps, width/height, actorRoot);
      fx.render(scene, camera);
    },
    dispose() { fx.dispose() }
  };
}
```

Ihanda ang renderer sa tamang laki sa setup at resize. Sa 6 s × 30 fps, i-render ang frames 0–179. Para sa live preview puwedeng gamitin ang `shot.at(seconds, aspect, anchor)`. Kung may sarili nang post-processing, gamitin ang `renderer.render(scene, camera)` at ipasa ang focus at aperture sa sarili mong DOF pass kung kailangan. Kailangan ng depth blur para makita ang `rack`.

- **Anchor** — World position ng sahig sa pagitan ng paa, base ng produkto, o midpoint ng dalawang kausap. Puwedeng XYZ array, Vector3 o Object3D. Kumuha ng marker sa paa kung nasa dibdib ang pivot. Posisyon lang ang sinusundan. Gamitin ang `headingShot` kung umiikot ang direksiyon. Ang static anchor sa snippet ng lab ay palitan ng aktuwal na posisyon sa set.
- **Sukat** — Metro, segundo at degrees. +Y ang taas. Karamihan sa preset ay tumitingin mula +Z. Para sa 1.5 m na tao, subukan ang `scale:1.5/1.8`. Sa `insert`, gamitin ang taas ng prop na hinati sa 0.7. Sinasaklaw ng scale ang offsets, distances, focus at handheld amplitude.
- **Portrait** — Ang distansiya ay minumultiply sa `max(1,1/aspect) ** portrait`. Default 0. Magsimula sa .45 para sa tao. Sa tripod, rack o daanang may pisikal na sukat, piliin ang 0 at mag-reframe nang mano-mano. Maaaring gumalaw ang eye ng fixed-eye shot kung nagbabago ang target habang naka-stretch.
- **Oras** — Default na 5 s ang preset. Kapag natapos, mananatili ang huling local pose. Sumusunod pa rin sa ibinigay na anchor. Para sa tunay na freeze, i-save ang anchor at oras. Ang `at` at `frame` ay gumagamit muli ng iisang camera. Mag-clone ng matrix kung magtatabi ng resulta. Huwag i-parent ang camera sa character o gumamit ng OrbitControls habang tumatakbo ang shot.
- **Reproducibility** — Pareho ang seed ng handheld sa bawat seek. Huwag maglagay ng random offset sa bawat draw. I-create ang shot at render targets nang isang beses.

## 2 · Piliin ayon sa eksena

| ID sa code | Galaw | Kailan gagamitin |
| --- | --- | --- |
| `push` | Dahan-dahang lapit | Pagbibigay-diin sa reaksiyon |
| `pull` | Paglayo | Mula sa mukha patungo sa buong lugar |
| `zoom` | Optical zoom | Fixed ang camera position. Lente lang ang nagbabago. |
| `punch` | Mabilis na zoom | Isang biglang reaksyon na may maikling settle |
| `dollyZoom` | Dolly zoom | Pareho ang laki sa focal plane habang nagbabago ang perspective |
| `arc` | Orbit arc | Kurbadang reveal para sa isang tauhang 2.5D |
| `orbit` | 360° orbit | Paikot na kuha ng volumetric na produkto |
| `crane` | Crane down | Mula sa establishing shot pababa sa subject |
| `rise` | Crane up | Mula sa tauhan hanggang tanaw ang buong lugar |
| `follow` | Side tracking | Sumabay sa naglalakad. Ibigay ang gumagalaw na anchor. |
| `chase` | Chase | Sundan mula sa likod ang papalayong sasakyan sa −Z |
| `lead` | Leading shot | Umatras kasabay ng papalapit na subject sa +Z |
| `low` | Mababang anggulo | Pagpapakilala sa mahalagang tauhan |
| `overhead` | Top view | Plano ng mesa, mapa o bagay sa lapag |
| `insert` | Close-up ng prop | I-anchor sa base ng prop na mga 0.7 m ang taas |
| `handheld` | Handheld | Banayad na pagkilos sa usapan |
| `roll` | Dutch roll | Pagbabago ng balanse sa dramatikong eksena |
| `rack` | Rack focus | Mula sa bagay na 1.8 m ang layo patungo sa tauhan sa 4.5 m |
| `pan` | Pan | Pagtingin mula kaliwa pakanan |
| `tilt` | Tilt up | Mula sa sapatos hanggang mukha |
| `truck` | Truck | Pahalang na galaw na may parallax |
| `pedestal` | Pedestal | Itaas ang camera nang walang ikot |
| `dialogue` | Dalawang kausap | Ipasa ang atensiyon sa kabilang nagsasalita |
| `shoulder` | Over the shoulder | Mula sa balikat sa harap patungo sa kausap |
| `door` | Pasok sa pinto | Dumaan sa gitna ng nakabukas na pinto sa z = 2.6 |
| `reveal` | Paglampas sa harang | Dumaan sa gilid ng poste bago ihayag ang subject |
| `pov` | POV | Mataas na kuha mula sa mata ng naglalakad |
| `sweep` | Whip pan | Mabilis na paglipat ng tingin sa pangalawang subject |

Ang preview ay may simpleng mga marker para sa anchor, direksiyon at lalim. Ang kulay kahel ang pangunahing subject at ang cyan ang pangalawang target. Sa dialogue, nasa x = ±0.83 m ang mga anchor. Sa rack, nasa harapan ang cyan na marker. Ang marker at grid ay para lang sa preview.

## 3 · Magdugtong ng mga galaw sa iisang mundo

```js
import {movement, sequence} from './Camera-Kit.mjs';

const approach = movement('push', {duration:5, portrait:.4});
const circle = movement('arc', {duration:5, portrait:.4});
const reel = sequence([
  {start:0, end:5, sample:approach.sample, anchorAt:t=>[0,0,0]},
  {start:3, end:8, sample:circle.sample, anchorAt:t=>[0,0,0]}
]);
const camera = reel.at(4.25, 9/16);
```

Sa 3–5 s, pinaghahalo ang posisyon, FOV, focus at aperture gamit ang smootherstep at ang oryentasyon gamit ang quaternion slerp. Iisang camera ang nire-render. Global seconds ang input ng `anchorAt`, local seconds ang input ng `sample`. Dapat tugma ang duration sa end − start. Bawal ang gap at tatlong sabay. Kapag eksaktong magkatabi ang clip, diretso sa susunod na shot sa boundary. **Ito ang sadyang hard cut.** Mag-overlap bilang default. Kung dumaraan sa pader ang tuwid na blend, gumawa ng intermediate key o rail sa bukasan.

## 4 · Iisang galaw para sa mahabang eksena

```js
import {createRig, fitDistance, curve, headingShot, movement} from './Camera-Kit.mjs';
const wide = fitDistance(1.8, 1.2, 38, 9/16, .10);
const rig = createRig([
  {t:0, target:[0,.90,0], distance:wide, yaw:-12, pitch:6, fov:38},
  {t:2, target:[0,1.2,0], distance:2.7, yaw:0, pitch:5, fov:35},
  {t:5, target:[0,1.44,0], distance:2.1, yaw:10, pitch:3, fov:31, aperture:.6}
]);
const camera = rig.at(2.4, 9/16, [1,0,-2]);
const turn = curve([0,2,4,6], [0,0,-90,-90]);
const chase = headingShot(movement('chase',{duration:6}), turn);
const turningCamera = chase.at(3, 16/9, [1,0,-2]);
```

Gumamit ng pataas na `t` at dalawa o higit pang key. Ang curve ay cubic Hermite na may magkaparehong bilis sa magkabilang panig ng key. Bumabagal sa pagbabago ng direksiyon at sa magkabilang dulo. Kung humihinto kada linya ng narration, pagsamahin ang mga key sa isang rig. Gumamit ng yaw na 350 → 370 para sa maikling ikot papuntang 10°. Ang positibong yaw ay mula +Z papuntang +X. Panatilihin ang pitch sa loob ng −90° at +90°. Ang roll ay pag-ikot sa local Z.

Sa eksaktong ruta, palitan ang distance/yaw/pitch ng `eye:[x,y,z]` sa **lahat** ng key. Magkaiba dapat ang eye at target at iwasang eksaktong vertical ang view. Sa static hold, ulitin ang parehong pose sa magkaibang oras. Sa rack, itakda ang `focus` sa lahat ng key bilang lalim sa kahabaan ng optical axis. Kung walang ibinigay, distansiya sa target ang gamit. Ang aperture ay lakas ng blur, walang unit na f-stop. Ang `fitDistance` ay para sa centered na patag na subject. I-check ang walong sulok para sa malalim na bagay.

## 5 · Mga gumaganang halimbawa

Sa `examples/camera.mjs` nakahanda ang apat na function. Pumili ng isa sa bawat eksena.

| Function | Tumatakbo nang | Paggamit |
| --- | --- | --- |
| `walkAndReact()` | 12 s | `actor.position.copy(d.actorAt(t))` at `d.shot.at(t, aspect)` para sa crane → follow → push |
| `faceToProp()` | 7.6 s | `d.at(t, aspect, actorRoot)` para sa mukha → hawak → reaksiyon |
| `turningChase()` | 7 s | `car.position.fromArray(d.actorAt(t))` at `d.at(t, aspect)` para lumiko ng 90° |
| `hallway()` | 6 s | `d.at(t, aspect)` para dumaan sa pintuan sa kurbadong rail |

Dito ang `d` ay resulta ng function. World space ang posisyon ng mga actor na direktang anak ng scene. I-convert muna sa parent space kung nested. Ikaw ang mag-a-animate ng gulong, paa, mukha at prop.

```js
import {subjectTrack, railShot, obstruction} from './Camera-Kit.mjs';
const marker = subjectTrack([
  {t:0,position:[0,1.4,0]}, {t:3,position:[1,1.5,0]}, {t:6,position:[3,1.4,-1]}
], {radius:.16,lookAhead:.08});
const path = railShot({
  points:[[-2,1.7,6],[0,1.4,4],[3,1.5,3]], duration:6,
  aim:t=>marker(t), fov:(t,u)=>42-8*u, ease:false
});
function inspect(t, aspect, walls) {
  // Tawagin pagkatapos ng scene.updateMatrixWorld(true).
  return obstruction(path.at(t,aspect), marker(t), walls);
}
```

Ang `subjectTrack` ay time-based smoothing ng naitalang XYZ samples. Ang radius at lookAhead ay segundo. Itakda sa 0 para sa eksaktong timing. Sa `railShot`, humigit-kumulang pareho ang bilis sa haba ng ruta kapag false ang ease. Default na tumitingin sa tangent kapag walang aim. Puwede ang `closed:true` sa paikot na ruta. Para sa loop, gamitin ang oras modulo duration at itugma ang aim at lens sa dulo at simula.

## 6 · Bago mag-export

`obstruction` ay nagbabalik ng unang ray hit o null. Ang input ay listahan ng napiling solid mesh o group. Huwag isama ang subject. Subukan din sa mata, kamay, prop at magkabilang gilid ng view. Walang automatic collision avoidance. Kung sumasabit ang camera, ilipat ang control points at tingnan muli ang pagitan ng mga sample.

Ang `shot.sample(t,aspect,anchor)` ay pose na may eye, rotation, fov, focus at aperture. Para sa custom blending, gamitin ang `lensPose`, `blendPoses` at `applyPose`. Para sa eksaktong formula ng compensated zoom, may `dollyFov(startFov,startDistance,currentDistance)`.
