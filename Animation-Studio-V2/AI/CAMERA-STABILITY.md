# Camera Stability v1 para sa 9:16

**Connected camera** · [Pagpili ng 12 galaw at pagsusuri sa 9:16](CONNECTED-CAMERA.md). Basahin bago magplano ng parallax, wipe, tracking o section. Mga test scene lang ang Episode-Connected*.

Gamitin sa lahat ng bagong code-driven episode mula sa [Episode-Flow](../Episode-Flow/README.md). Sa lumang episode na walang `stability`, gagana pa rin ang dating camera policy. Huwag baguhin ang lumang episode nang walang pahintulot.

## Mabilis na galaw para sa Reels

Sa bagong kopya ng Episode-Flow, panatilihin ang `cameraPolicy: 'story'` at `stability: { version: 1, strict: true }`. Sa lumang production, manatili sa kasalukuyang settings para sa dating framing. Automatic ang strict check sa anumang stability scene na gumagamit ng bagong preset. Huwag baguhin ang lumang episode nang walang pahintulot.

```js
export const shots = [
  { time: 0, camera: 'storyPush', focus: 'nico', reason: 'He spots the clue',
    motion: { start: .2, duration: .9, amount: .18, easing: 'quintic' } },
  { time: 5, camera: 'quickPullback', focus: 'nico', reason: 'Show who was watching',
    motion: { duration: .7, amount: -.25 } }
];
```

Sa 8 s na eksena, lalapit mula 0.2 hanggang 1.1 s, mananatili hanggang 5 s at lalayo hanggang 5.7 s. Matitira ang 2.3 s para sa reaction. Ang `amount` ay fraction ng projected size sa simula ng bawat galaw. Ang +18% kasunod ng -25% ay magtatapos sa 88.5% ng orihinal na laki. Optical ang zoom. Para sa dolly na may parallax, gamitin ang continuous rig at measured world anchors.

- Pumili ng `quickPush` para sa realization, `reactionPunch` para sa gulat, `storyPush` para sa tensiyon at `detailReveal` sa nakikita nang clue. Para sa maliit na socket, gamitin ang measured `detailInsert`.
- Gamitin ang `stableHold` sa pause, `twoShotHold` mode sa usapan, `actionTracking` sa travel, `gentleArc` para ipakita ang lalim at `subjectTransfer` na may `focus` at `target` sa paglipat ng speaker. Sukatin ang dalawang puwesto sa simula ng transfer. Iwasan ito sa mabilis na paglalakad.
- Pumili ng `quickPullback` sa biglang reveal at `cinematicReveal` kung may sapat na espasyo. Sa opening, mag-frame muna ng action sa sapat na layo.
- Tingnan ang `direction.example`, `range`, `scaleRange`, `avoid` at `expected` sa search. Subukan sa Camera Lab, saka sa aktuwal na episode. Ang lab ay demonstrasyon ng rig. Sa runtime lang nasusukat ang tracking, mga character at clearance.
- Ang `motion.start` ay offset mula sa cue, ang `motion.duration` ay oras ng galaw. Puwede ang `quintic` o `cubic`. Ang susunod na camera cue ang hangganan ng shot. Maglagay ng story reason para sa sadyang mahabang galaw. Walang reset sa palit ng caption.
- Sa `direct`, i-set ang opening pose at ang unang pose ng bawat sinadyang cut. Kinukuha ng connected presets ang nakaraang landing. Para sa tuloy-tuloy na bilis sa maraming beat, gumamit ng iisang `createRig` na may shared tangents gaya ng custom modes sa ibaba. Huwag pagsabayin ang dalawang path sa iisang galaw.
- Sa `actionTracking` preset, ang focus root ang susundan. Defaults ang `deadzone: [.12,.06]`, `response: .3`, `settle: .5`, `strength: 1`, `hysteresis: .65`, `anticipation: 0` s, `maxSpeed: 6` m/s at `maxAcceleration: 18` m/s squared. Piliin ang `axes: 'x'` para sa lateral travel.
- Required ang focus at `include`. Iwan sa set ang optional background cast nang hindi idinadagdag sa `include`. Sa custom set puwedeng magbigay ng `stability.setBounds` bilang anim na metro sa local coordinates, [minX,minY,minZ,maxX,maxY,maxZ]. Sukatin ang aktuwal na covered area. Ang corner-ray check ay para sa box coverage at mga kuwartong may magkabilang dingding. Biswal pa ring tingnan ang mga butas, bintana, bubong at gilid ng sahig.

### Bago mag-deliver

Patakbuhin ang `npm run check:story -- Episode-Name`. Basahin ang `stability.moves` para sa scale ng fixed landmark at subject, tracking, overshoot at tagal. Sa strict mode, blocking ang micro-cut, maling zoom, exposed bounds at sobrang safety correction. Ang CRITICAL ang blocker sa studio. Ayusin ang blocking o shot, ulitin ang buong check at itala ang desisyon sa bawat WARNING.

Sa standalone player, i-preview sa 360 x 640 at 540 x 960 at ulitin ang Look Check sa 1080 x 1920. Mag-play at mag-pause para sa Playback timing. Pagkatapos ng sampung warm-up callbacks, ipinapakita ang frame intervals, render submission, missed timeline frames at gastos malapit sa cut. Ang submission ay CPU time at maaaring iba sa oras ng GPU. Tingnan sa normal at kalahating bilis ang frames -12, -6, -2, -1, 0, +1, +2, +6, +12 sa bawat cut. Ihiwalay ang device performance sa deterministic export.

## Mula sa kuwento hanggang sa shot

Sa Phase 4, magbigay ng isang row bawat kuha sa blueprint. Lagyan ng shot ID, oras ng simula at dulo, beat, preset ID, mode, dahilan, focus, required subjects, framing, deadzone at response kung may tracking, komposisyon sa simula at landing, uri at dahilan ng transition, caption band, detalyeng kailangang makita, bersiyon ng [camera plan ng user](CAMERA-PLAN.md), audio trigger at clearance sa buong path. Markahang TANTYA ang hindi masukat. Ipaapruba ang buong blueprint.

Hanapin ang eksaktong ID, gamit at teknikal na halimbawa sa [cameras](../Catalog/cameras.json) at [travelPresets](../Catalog/travelPresets.json). Basahin ang `cue` at `direction` ng bawat napiling ID kasama ng [guide](../Camera-Presets/STORY-CAMERA.md). Palitan ang halimbawang IDs at sukat ayon sa aktuwal na set.

```sh
npm run --silent find -- "dalawang nag-uusap" --category=cameras --json
npm run --silent find -- "pagsusuri ng ebidensiya" --category=cameras --json
npm run --silent find -- "dramatic reveal" --category=cameras --json
```

## JavaScript sa lokal na episode

Panatilihin sa `main.mjs` ang `cameraPolicy: 'story'` at `stability: { version: 1, strict: true }`. Nagsisimula sa zero ang unang camera marker. Ang susunod na marker o dulo ng episode ang pagtatapos ng kuha. Hiwalay ang action, caption at camera tracks. Halimbawa sa `camera.mjs` kung may dalawang tao at painting sa set.

```js
export const shots = [
  { time: 0, camera: 'dialogue', focus: 'nico', include: ['aya'], target: 'aya',
    framing: 'dialogue', motion: { mode: 'twoShotHold' }, reason: 'Hear both witnesses' },
  { time: 4, camera: 'wideStoryFollow', focus: 'aya', framing: 'action',
    motion: { mode: 'dampedFollow', axes: 'x', deadzone: [.12,.06],
      strength: 1, response: .38, settle: .5 }, reason: 'She walks toward the frame' },
  { time: 8, cut: true, camera: 'insert', focus: 'painting',
    motion: { mode: 'detailInsert', anchor: 'image', coverage: .55 },
    reason: 'Show the mark she found' }
]
```

| Mode | Kailan at paano |
|---|---|
| locked | Default kung walang motion. Pumili ng malinaw na pose sa simula. Nakapirmi ang posisyon, orientation, FOV, zoom at focus. |
| reaction | Manatili sa ekspresyon hanggang matapos ang reaksiyon. |
| twoShotHold | Panatilihing kita ang dalawang kausap. Ilagay ang kasama sa include. |
| dampedFollow | Para sa paglakad, grupo o gumagalaw na prop. Gamitin ang focus at mga required root. |
| actionTracking | Para sa takbo, habulan o sasakyan. Mas maikli ang response. |
| detailInsert | Lumipat sa nasukat na bahagi ng prop. Kailangan ang cut at dahilan papasok at palabas kung may katabing kuha. |
| slowPush | Dahan-dahang ilapit ang lente sa mahalagang pagkilala. |
| slowPullback | Buksan ang view para makita ang epekto sa kapaligiran. |
| controlledPan | Ituro ang bagong direksiyon o ilipat ang tingin sa kausap. |
| gentleArc | Magpakita ng depth sa pagitan ng foreground at background nang kita ang mga mata. |
| reveal | Ilantad ang bagong lugar o impormasyon sa landing. Sukatin ang daan at target. |
| impactShake | Maikling sinadyang impulse sa bangga lang. Itakda ang timing at seeded movement sa rig. |

Sa huling anim na mode, ang preset o sarili mong path ang gumagawa ng galaw. Pinapanatili ng planner ang trajectory, at isang safety offset ang nilalapat sa buong magkakaugnay na path. Hindi nagdadagdag ng ikalawang easing o random shake ang mode. Kapag preset ang magdidirek, alisin ang sample na `film(frame)` sa kopya. Para sa custom movement, gumamit ng iisang `createRig` na may shared tangents sa magkakaugnay na beat. Para sa isang galaw na kapwa nakahinto sa simula at dulo, puwedeng gamitin ang sumusunod na halimbawa.

```js
import { cinematicMove, applyPose } from '../Camera-Presets/Camera-Kit.mjs'

const move = cinematicMove({
  from: { eye: [0,2,8], target: [0,1.6,0] },
  to: { eye: [.6,2.1,7], target: [.4,1.6,0] },
  duration: 3, hold: .25, settle: .45
})
export function film({ camera, time, aspect }) {
  applyPose(camera, move.sample(time), aspect)
}
```

Sukatin muli ang mga lokal na posisyon. Kasama sa duration ang hold at settle. Gumagamit ang gitna ng quintic easing at quaternion interpolation. Sa paglipat mula follow sa hold, maglaan ng oras na matapos ang response bago ang marker. Ipares ang landing sa susunod na custom path. Gumamit ng motivated cut kung kailangan talaga ng bagong viewpoint.

## Mga setting at sukat

- Sa 1080 × 1920 at 30 fps, panatilihin ang mahahalagang mukha, kamay at props sa x 8–84% at y 10–79%, mula sa kaliwang itaas. Puwedeng paliitin para sa app UI gamit ang `stability.safeArea: { left: .1, right: .8, top: .12, bottom: .76 }`. Ang left at top ay 0–.32, right at bottom ay .68–1. Ibigay ang apat.
- Piliin ang actual projected height. Simulang subukan ang establishing 20–35%, environment 30–45%, dialogue 40–50%, action 40–55%, reaction 50–70% at close 65–85%. Mananaig ang [studio ceilings](../Camera-Presets/STORY-CAMERA.md) at kaligtasan. Hanggang 1.5 s ang magkakadikit na close cues at kailangan ng reason.
- Ang `stability.captionSlots` ay 1–8 natatanging y center sa safe area na may .045 allowance sa magkabilang gilid, halimbawa `[.16,.74]`. Pinipili ang iisang slot batay sa buong tagal ng caption. Pabor sa itaas malapit sa .16 kapag malinis. Kung may sagabal, ayusin ang blocking o lapad ng framing, paikliin ang caption o gumamit ng ibang aprubadong band sa boundary. Huwag itago ang conflict.
- Tracking lang ang may `axes` na x, y o xy, `deadzone` na dalawang half-width (.005–.30), `strength` .01–1, `response` .1–2 s at `settle` .1–3 s. Defaults ang xy, ±12% at ±6%, 1, .38 s (.30 sa action) at .50 s. Nagsisimula sa outer threshold, humihinto sa 65% nito at pinapalambot ang bawat adjustment sa response + kalahating settle. Walang idle recenter. Sa multi-subject follow, ginagamit ang mean ng required physical centers, kaya huwag isama ang di-kaugnay na props.
- Ang insert ay tumitingin sa lokal na XY plane ng anchor mula sa +Z side. Gamitin ang sukat ng anchor o magbigay ng nasukat na `size: [width,height]` sa local units at `coverage` na .12–.72 ng lapad ng frame. I-record ang kulang na surface at socket sa blueprint. Idagdag sa episode ang totoong geometry at measured anchor. May sukat, clipping at limang visibility probe ang check. Tingnan pa rin sa render kung naiintindihan ang detalye.
- Mga configurable review threshold sa `stability` ang `cutAngle` 30° (max 90), `cutSize` .30 (max 1), `maxCorrection` 1 m (max 20), `maxJerk` 360 m/s³ (max 5000) at `poseSpeed` 14 (max 60). Lahat ay may minimum na .001. Suriin ang sanhi ng warning bago mag-adjust ng threshold.

Para sa biglang pagpreno ng pan o tilt, ang default na `maxAngularAcceleration` ay 540°/s² (saklaw na .001–5000). Ang `backgroundShift` sa microCut ay pagtatantya mula sa projected point na doble ang distansiya ng outgoing subject. Suriin ang aktuwal na parallax sa render.

## Permanente sa pagdidirek

1. Magbigay ng tiyak na dahilan sa bawat galaw.
2. Panatilihing locked kung sapat ang performance.
3. Huwag mag-cut o mag-reset ng framing dahil lang sa bagong linya o caption.
4. Ituloy ang momentum sa magkakaugnay na beat.
5. Hayaan muna ang tauhan sa deadzone bago sumunod.
6. Sukatin ang buong daan, extremum ng pose, bitbit na prop at clearance bago pumili ng framing.
7. Iwasan ang halos kaparehong cut. Ipagpatuloy ang kuha o ipakita ang bagong impormasyon sa malinaw na ibang komposisyon. Maglagay ng reason sa bawat cut.
8. Unahin ang malinaw na 9:16 na view sa cellphone.
9. I-lock ang caption habang nakikita. Panatilihin ang band kung maaari.
10. Panatilihin ang pose, gaze, foot contact, grip, ownership at spatial relationships sa edit. Ipakita ang paghahanda, paglipat ng bigat, kilos, follow-through, pagbawi at paghinto.
11. Suriin ang huling camera pagkatapos ng direct, pag-fit at collision handling.
12. Walang quota sa camera movement.
13. Ipakita ang tunay na detalye sa insert at patunayang nakikita ito.
14. Panatilihin ang 2.5D na karakter, outline, mababasang mukha at 3D na mundo.
15. Itigil ang delivery sa anumang critical camera, caption, animation, physics o rendered failure. Ayusin at muling suriin.

## Paano mag-debug

Ang unang seek sa bawat aspect ay nagsusuri ng timeline sa iisang scene. Dapat ligtas ulitin sa anumang oras ang `direct(frame)`. I-compute ang transforms mula sa oras, walang per-frame increments, uncontrolled randomness, pagdagdag ng paulit-ulit na meshes o recursive seek. May isang cached plan bawat production. I-reload ang episode kapag nagbago ang script, scene o config. Tawagin ang `session.invalidateCameraPlan()` kapag may binagong external rig parameter bago mag-seek muli.

Sundin ang [quality checklist](QUALITY-CHECKLIST.md). Basahin ang `frame.stability.authored`, `planned`, `correction` (camera-local safety translation), `residual`, `collision` (world translation) at `final`. Ang `frame.camera` ang mismong lente. Sa physics debug canvas tingnan ang guide, path, deadzone, correction at caption band. Hiwalay ito sa export. Sa `inspectScene(episode,{direct})`, basahin ang `stability.findings`, `camera`, `physics` at `notes`. Gamitin ang `requireDelivery` pagkatapos ng full-frame inspection. Tingnan din ang rendered Look Check. Iulat ang warning at dahilan kung pinanatili ang edit.

For elevated movement follow [Aerial camera](AERIAL.md). Keep stability v1 active and review `stability.flights` alongside the existing findings.
