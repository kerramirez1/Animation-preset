# Connected camera sa 9:16

**Sundin ang [camera plan ng user](CAMERA-PLAN.md).** Mga opsyon lang ang mga fallback. Ipaapruba ang anumang pagbabago sa galaw o transition. Kapag usapan lang, gamitin ang `stableHold` o `motion.mode: 'twoShotHold'` kasama ang dalawang pangalan. Para sa reaksyon, isang maikling `reactionPunch` at hold. Pumili ng paglalakbay kapag kailangang maintindihan ng manonood ang pagitan ng dalawang lugar.

## Paano pumili

Ang bawat link ay may aktuwal na cue sa camera.mjs. Kasama sa katabing environment.mjs ang geometry at sa choreography.mjs ang kilos. Diagnostic lang ang apat na study. Magsimula pa rin sa Episode-Flow.

| Hinahanap sa kuwento | ID at oras sa study | Kailangan at alternatibo |
| --- | --- | --- |
| May nasa kabila ng poste | [foregroundPass](../Episode-ConnectedHarbor/camera.mjs) 0–1.25 s | Sukatin ang gilid, panatilihing kita ang mata. Gumamit ng maikling arc kapag siksik. |
| Ipakita ang lalim | [deepParallaxTruck](../Episode-ConnectedHarbor/camera.mjs) 1.25–2.6 s | Ihiwalay ang bollard, tao at barko. Paikliin kapag masyadong mabilis ang gilid. |
| Nasaan ang barko | [connectedCraneReveal](../Episode-ConnectedHarbor/camera.mjs) 2.6–4.5 s | Umatras habang umaangat. Suriin ang bubong, anino at hangganan. Gumamit ng establishing cut kapag kulang ang set. |
| Paglipat sa susunod na tao | [speedRampTravel](../Episode-ConnectedHarbor/camera.mjs) 4.5–6.5 s | Maglaan ng oras sa pagbilis at pagpreno. Hatiin ang ruta kung may sagabal. |
| Mababang paglapit | [lowAltitudeRush](../Episode-ConnectedHarbor/camera.mjs) 6.5–8 s | Sukatin ang buong daan at malalapit na bagay. Itaas ang ruta kung masikip. |
| Itago ang pagbabago ng bagay | [occlusionWipe](../Episode-ConnectedPost/camera.mjs) 0–2.4 s | Isang solidong poste dapat sumakop sa lahat ng sulok. Pumili ng malinaw na cut kung may butas. |
| Paglipat ng liwanag | [timeShiftWipe](../Episode-ConnectedPost/environment.mjs) 2.4–4.8 s | Dapat pareho ang kulay ng poste sa dalawang oras. Gumamit ng time cut kung may reflection. |
| Ipakita ang ilalim | [verticalCutawayDive](../Episode-ConnectedSection/camera.mjs) 0–2 s | Gamitin ang measured section o bukas na hatch. Kapag sarado, magkahiwalay na level shots. |
| Balik sa itaas | [verticalCutawayRise](../Episode-ConnectedSection/camera.mjs) 2–4 s | Suriin muli ang daan, likod ng pader at takip. Gumamit ng cut kung may sagabal. |
| Sundan ang umiikot na bagay | [objectRelativeTrack](../Episode-ConnectedInstrument/camera.mjs) 0–2 s | Piliin ang matatag na socket sa gitna. Palawakin ang kuha kung tumatalbog ang marka. |
| Basahin ang tanda | [macroClueReveal](../Episode-ConnectedInstrument/camera.mjs) 2–3 s | Sukatin ang tunay na marka at lapit ng lens. Gumamit ng insert kung maliit pa rin. |
| Ipakita ang laman | [explodedViewReveal](../Episode-ConnectedInstrument/custom-assets.mjs) 3–5 s | Kailangan ng joint at sariling animation ng bawat piyesa. Gumamit ng static section para sa selyadong asset. |

## Sample sa camera.mjs

```js
export const shots = [{
  time: 0, camera: 'deepParallaxTruck', focus: 'nico',
  motion: {
    eye: [[-1, 2.3, 10], [-.94, 2.3, 10], [.91, 2.3, 10], [1, 2.3, 10]],
    aim: [[0, 2.3, 0], [0, 2.3, 0]],
    lens: [44, 44], hold: .2, settle: .2, clearance: .12
  }
}]
```

Sa dalawang segundong take, nakapirmi ang unang 0.2 s at huling 0.2 s. Isang quintic ramp ang buong paglalakbay. Puwedeng maraming linya, kilos at caption sa gitna. Maglagay ng iisang camera cue para sa tuloy-tuloy na takbo. Ang magkahiwalay na cue ay may sariling paghinto at mamanahin ang nakaraang landing maliban sa sadyang cut. Ang maliit na push pagkatapos ng reveal ay dapat may malinaw na dahilan, axis, haba at dulo. Walang random drift.

- Gamitin ang segundo, metro at vertical FOV sa degrees. Sa sampung physical path, 2–8 Bézier controls bawat `eye`, `aim` at `lens`. Ang gitnang controls ay humuhubog sa kurba. Ang endpoints ang eksaktong dadaanan bago ang safety correction. Ang FOV ay 25–70°. Ang `hold` ay 0–600 s, `settle` 0.1–3 s at kailangan ng 0.15 s o higit pa sa gitna. Ang `clearance` ay 0.05–2 m bukod sa near plane. Magsimula sa 0.12 m. Iwasan ang magkasalungat na direksiyon o magkaparehong eye at aim.
- Sa tatlong instrument shot, offsets sa world axes mula sa pinangalanang `anchor` ang eye at aim. Ginagamit ang parent transform ng socket. Ihiwalay ang spin. Ang `joint` ay nasa custom asset. Mag-keyframe ng value para sa pagbukas at pagsara. Para sa ordinaryong paglakad gamitin ang dampedFollow na may deadzone.
- Sa wipe, `panel` ang ID ng box sa installAerialSet. `edit` ay segundo mula sa simula ng shot. `window` ay kalahating haba ng pinapayagang pagtakip, 0.05–0.75 s. Sa direct, kalkulahin ang kalagayan mula sa oras sa bawat seek. Gamitin ang opaque unlit panel at suriin ang magkabilang gilid. Ang 9 × 9 first-hit check ay sampling lang. Tingnan ang aktuwal na pixels sa Full HD para sa maliliit na butas.
- Sa dalawang vertical shot, `opening`, `start`, `duration` (1–1.8 s) at `clearance` ang gamitin. Panatilihing buo ang bubong, sahig, likod at gilid. Para sa external section, isang set ang nagmamay-ari ng roof, wall, floor at section. Ang hatch ay tunay na butas. Suriin ang pagbalik ng mga panel sa bawat seek.
- Sa pag-export ng PNG, Standard ang fixed four samples, Motion ang adaptive na 1–4 samples at Sharp ang isang kuha. Maglaan ng mas mahabang render time sa Motion. Ang preview at WebM ay sharp. Maghambing ng magkaparehong oras sa Sharp at Motion. Suriin ang kamay, outline at caption kapag mabilis ang galaw.

## Anim na phase

1. Suriin ang registry, mga limit at lugar. Gamitin ang `npm run find -- "connected" --category=cameras --all` at ang [aerial guide](AERIAL.md). Hanapin ang `direction.study` para sa eksaktong file ng bawat halimbawa.
2. Markahan ang hook, aksyon, paghinto, reveal at reaksyon sa voice-over. Magkahiwalay ang caption, audio at camera.
3. Ihambing ang mga set gamit ang camera plan ng user. Sukatin ang landmarks, layers, anchor, daan, clearance at kulang na geometry.
4. Suriin ang plano laban sa sukat ng set at hingin ang pag-apruba sa buong blueprint bago gumawa ng bagong kuwento. Bawat row ay may shot ID, oras, beat, bersiyon ng plano, audio trigger, sukat at tantiya, rig at dahilan, eye at aim, socket, cast, layers, opening, simula at landing, ramp, FOV, transition, caption band, clearance, fallback at acceptance frames.
5. Sa kopya ng Episode-Flow ilagay ang napiling cues sa camera.mjs. Alisin ang demo override. Iisa ang clock, set at ownership ng props. Mag-replan pagkatapos ng edit.
6. Suriin ang Physics, Animation, Camera, Story Polish at rendered Look Check. Tingnan ang buong playback sa 1× at 0.5×, pati ang mga frame sa magkabilang panig ng bawat edit. Sukatin ang real-time playback sa mismong target phone.

## Pag-ulit ng pagsusuri

Mula sa studio folder, gamitin ang sumusunod para sa bawat pangalan. Palitan ang Harbor ng Post, Section o Instrument. Kailangan ng local Edge o BROWSER_PATH para sa offline review.

```sh
npm run check:story -- Episode-ConnectedHarbor
node build-episode.mjs Episode-ConnectedHarbor
npm run preview:connected -- Harbor --motion
npm run preview:connected -- Harbor --benchmark
```

Pagkatapos ng apat, gamitin ang `npm run report:connected`. Tingnan ang `../output/Connected/index.html` at bawat review.json. Ang Before folder ay historical baseline. Sa bagong episode, hiwalay na subukan sa cellphone at ihambing sa aprubadong shot plan.
