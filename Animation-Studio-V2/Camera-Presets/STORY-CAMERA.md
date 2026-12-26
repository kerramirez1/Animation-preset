# Gabay sa camera ng bawat eksena

Sundin ang [Camera Stability v1](../AI/CAMERA-STABILITY.md). Bawat ID sa ibaba ay may kasamang `direction` sa [camera catalog](../Catalog/cameras.json) o [travel catalog](../Catalog/travelPresets.json). Kasama sa recipe ang timing, mobile framing, bilang ng subject, anchors, damping, deadzone, transition, dapat iwasan at halimbawang cue.

Sa blueprint ng bawat beat, itala ang oras, galaw, focus, kasama sa frame, dahilan, at kung saan matatapos ang camera. Pumili ng isang impormasyong dapat makita ng manonood sa dulo ng galaw. Basahin din ang [AI production rules](../AI-PRODUCTION-RULES.md).

Gamitin ang [camera plan ng user](../AI/CAMERA-PLAN.md) bago pumili ng set sa Phase 3. Hindi kailangan ng reference video. Sa Phase 4, itapat ang intensiyon, bilis, subject at landing sa boses at sukat ng set. Mga opsyon ang mga ID sa ibaba. Ipaapruba ang lahat ng pagbabago sa buong blueprint.

## Sukat sa portrait

[Tingnan ang Camera Lab at sample episode sa 390 × 844 na mobile preview](../Reels-Preview.png).

Unahin ang 9:16 para sa Reels. I-review sa laki ng screen ng cellphone. Sa Camera Lab, ang dilaw na guhit ay gabay para sa mahahalagang detalye. Nakareserba ang 8% sa kaliwa, 16% sa kanan, 10% sa itaas at 21% sa ibaba. Mga piniling margin ito ng studio at maaaring mag-iba ang lokasyon ng controls sa bawat app. Mas mahalagang magkasya sa gabay ang subject kaysa maabot ang pinakamalapit na framing sa table. Para sa captions, gumamit ng maiikling parirala. Piliin ang 1080 × 1920 sa player bago ang final export.

Tantiyahin ang taas mula paa hanggang tuktok bilang bahagi ng taas ng frame. Mga target ito para sa studio. Ang itaas na limit ang basehan ng automatic na pag-atras. Hindi kailangang lumapit kung mas malawak na ang magandang kuha.

| framing | Target | Kailan |
|---|---|---|
| extreme | 10–20% | Lawak ng lugar |
| establishing | 20–35% | Bagong lugar o panganib |
| environment | 30–45% | Tao at mahalagang paligid |
| dialogue | 35–50% | Usapan at palitan ng prop |
| action | 40–55% | Karaniwang galaw, default |
| reaction | 55–70% | Pagbabago ng emosyon |
| close | 70–85% | May `reason`, hanggang 1.5 s kasama ang magkakasunod na close cue |

## Paano ikabit

Sa kopya ng Episode-Flow, panatilihin ang `cameraPolicy: 'story'`. Ang mga cue sa ibaba ay halimbawa ng JavaScript sa episode. Gumamit ng mga ID na naroon sa eksena. Kung gagamitin ang automatic path, alisin ang tawag sa sample na `film(frame)` sa sariling episode. Kung sariling path ang gusto, iangkop din ang mga key sa `camera.mjs` sa mga cue. Patuloy na tatakbo ang framing guard pagkatapos ng `direct()`. Iwasang ilapat nang dalawang beses ang paggalaw.

```js
export const shots = [
  { time: 0, camera: 'wideStoryFollow', focus: 'nico', framing: 'environment',
    motion: { mode: 'dampedFollow' }, reason: 'Sabayan ang pagpasok' },
  { time: 4, camera: 'twoCharacterTracking', focus: 'nico', target: 'rosa',
    include: ['bell'], motion: { mode: 'dampedFollow' }, reason: 'Sundan ang pagpasa' },
  { time: 8, camera: 'objectToCharacterReveal', focus: 'bell', target: 'rosa',
    cut: true, motion: { mode: 'reveal' }, reason: 'Ipakita kung sino ang nagpatunog' },
  { time: 12, camera: 'reactionPullback', focus: 'rosa', framing: 'reaction',
    motion: { mode: 'slowPullback' }, reason: 'Ipakita ang epekto sa mga kasama' }
];
```

- Sa mga galaw na may dalawang dulo, ang `focus` ang simula at ang `target` ang landing. Gumamit ng hiwalay na cue para sa action na may sariling target. Laging nakalaan ang `include` sa mga subject na dapat kita sa buong shot.
- Sa `twoCharacterTracking`, kailangan ang pangalawang tao sa `target` o `include`. Sa mga world at travel shot, tukuyin ang `focus` kung kailangan ng proteksiyon ang tao. Ang `movement()` sa lab ay gumagamit ng marker. Nasa production runtime ang pagkuha ng totoong anchor at mga check.
- Sa bintana at pinto, itapat ang local path sa tunay na bukas na puwang. Hindi kusang magbubukas ng pinto o maghahanap ng daan sa pader ang preset. Para sa sadya at pansamantalang takip, planuhin ang hiwalay na shot ng bagay at malinaw na landing.
- Sa build, sinusuri ang bawat output frame sa 9:16. Itama ang oras, blocking, anggulo o ruta kapag may harang o biglang talon. Gumamit lang ng `cut: true` para sa planadong edit. I-review pa rin ang Look Check at actual playback sa final aspect ratio.


## Mga unang pagpipilian

| ID | Kailan gamitin |
|---|---|
| `wideStoryFollow` | Sabayan ang gumagalaw na tauhan. Iwan ang espasyo sa direksiyon ng lakad. |
| `environmentalPullback` | Ipakita muna ang ginagawa, saka ibunyag ang daan o panganib sa paligid. |
| `twoCharacterTracking` | Panatilihing kita ang dalawang kausap at ipinapasang bagay. Itakda ang focus at target. |
| `objectToCharacterReveal` | Magsimula sa clue sa focus, saka tumuloy sa taong nasa target. |
| `causeAndEffectTracking` | Mula sa sanhi sa focus, sundan ang direksiyon ng epekto hanggang sa target. |
| `windowToInteriorReveal` | Lumapit sa loob mula sa labas. Itapat ang bukas na bintana sa daan ng camera. |
| `wideCinematicOrbit` | Ipakita ang pagitan ng mga tao at bagay sa mababaw na arko. Iwan ang harap ng mukha sa frame. |
| `reactionPullback` | Sandaling basahin ang reaksiyon bago ibalik ang paligid. |

## Mga espesyal na galaw

| ID | Kailan gamitin |
|---|---|
| `push` | Lapitan ang taong may hawak na mahalagang papel. Panatilihing kita ang papel. |
| `pull` | Umatras kapag ang susunod na impormasyon ay nasa labas ng kasalukuyang frame. |
| `zoom` | Palakihin ang screen ng telepono kapag kailangang manatili sa iisang puwesto. |
| `punch` | Bigyang-diin ang pindutan sa sandali ng pagpindot. Ibalik agad ang konteksto. |
| `dollyZoom` | Para sa biglang pagkabigla habang nagbabago ang perspektiba. Iwasan sa normal na usapan. |
| `arc` | Lumihis nang kaunti para maghiwalay ang magkapatong na silhouette. |
| `orbit` | Kung buong bagay ang kailangang siyasatin, umikot sa prop na buo ang likod. |
| `crane` | Mula sa tanawin ng bangin, bumaba patungo sa gawain sa tulay. |
| `rise` | Mula sa tauhan, itaas ang kuha para ipakita ang layout ng lugar. |
| `follow` | Para sa maikling lakad sa gilid. I-anchor sa gumagalaw na base. |
| `chase` | Sundan ang takbo ng sasakyan. Mag-iwan ng espasyo sa harap. |
| `lead` | Kapag papalapit ang sasakyan o tao, umatras kasabay nito. |
| `low` | Ipakita ang awtoridad ng tauhan mula sa ibaba. Bantayan ang baba at mata. |
| `overhead` | Kapag mahalaga ang ayos ng mesa, telepono at kamay. |
| `insert` | Ipakita ang nababasang headline o mahalagang detalye. Prop ang focus. |
| `handheld` | Bahagyang paggalaw sa tensiyong usapan. Iwasan ang pagyanig sa teksto. |
| `roll` | Magpahiwatig ng pagkawala ng balanse sa bagyo. Ibalik ang horizon pagkaraan. |
| `rack` | Ilipat ang talas mula bagay papunta sa tao nang nakapirmi ang komposisyon. |
| `pan` | Ilipat ang tingin mula mesa patungo sa pinto, sa iisang pivot. |
| `tilt` | Sundan pataas ang patayong bahagi ng makina mula sa base. |
| `truck` | Dumulas sa tabi ng riles para gumalaw ang foreground laban sa background. |
| `pedestal` | Itaas ang viewpoint para makita ang deck nang hindi tumitingala. |
| `dialogue` | Dalawang nakapirming kausap. Ibigay ang partner sa target. |
| `shoulder` | Maglagay ng balikat sa gilid para sa lalim. Panatilihing kita ang mga mukha. |
| `door` | Dumaan sa nakabukas na pinto kung may totoong silid sa kabila. |
| `reveal` | Lumampas sa gilid ng pintuan bago ipakita ang tao. Iwasang tumama sa mata ang poste. |
| `pov` | Ipakita ang binabasa ng tauhan mula sa taas ng mata. Ituon sa bagay. |
| `sweep` | Mabilis na lipat papunta sa aksidente. Pahabain ang galaw kapag bumagsak sa speed check. |
| `cinematicDrift` | Marahang galaw habang tahimik ang kalye. Maglaan ng oras para mabasa ang lugar. |
| `pushAndDrift` | Lumapit sa lugar at dumulas nang kaunti para ilantad ang pangalawang detalye. |
| `pullAndDrift` | Umatras mula sa opisina, saka manatili sa labas habang nagpapatuloy ang salaysay. |
| `extremePullOut` | Kapag sukat ng buong highway ang punto. Gamitin ang extreme framing sa dulo. |
| `verticalFollow` | Sundan ang pagbuhos o pagbagsak pababa hanggang sa landing. |
| `subjectSwitch` | Kapag lilipat mula sa riles sa nakaupong tao, panatilihin ang direksiyon ng tingin. |
| `focusAndPush` | Mula sa dokumento papunta sa reaksiyon ng may hawak. I-check ang focus distance. |
| `windowThrough` | Idaan ang camera sa mismong opening. Sukatin muna ang lapad at lalim. |
| `undergroundReveal` | Ibaba sa cutaway para ipakita ang nasa ilalim ng lupa. |
| `orbitPullOut` | Palawakin ang tanaw ng barko habang nagbabago ang anggulo. |
| `orbitPushIn` | Lumapit sa crew sa arko kung may kailangang lampasang gilid ng barko. |
| `aerialSweep` | Ipakita ang lawak ng bagyo mula sa itaas habang tumatawid sa lugar. |
| `impactShake` | Gamitin lang sa mismong tama, pagkatapos ay pakalmahin agad ang camera. |
| `floatingCamera` | Maikling pag-ugoy sa dagat. Huwag doblehin kung umaalon na ang rig. |
| `snapZoomOut` | Mabilis na ibunyag ang panganib sa mas malawak na frame. Maglaan ng settle. |
| `reactionCutIn` | Bigyang-diin ang resulta sa mukha. Markahan ang cut kung talagang may edit. |

## Mga pangalan para sa kuwento at ruta ng lugar

| ID | Kailan gamitin |
|---|---|
| `worldRoute` | Para sa built-in na tanawin ng lugar. Magbigay ng focus kung kailangang kitang-kita ang isang tao. |
| `punchlineHold` | Manatili sa huling reaksiyon para mabasa ang biro. |
| `openingHook` | Simulan sa agarang tanong gaya ng pagpindot ng button. |
| `establishingShot` | Ipakita muna ang barko o gusali bago lumipat sa loob. |
| `characterIntroduction` | Ipakilala ang tauhan kasama ang palatandaan ng kaniyang papel. |
| `dialogueScene` | Para sa palitan sa opisina. Isama ang dalawang actor sa frame. |
| `reactionShot` | Pagkatapos mabasa ang papel, ipakita ang pagbabago ng ekspresyon. |
| `suspenseBuildup` | Lumapit habang paparating ang panganib, may puwang pa rin sa paligid. |
| `objectReveal` | Ipakita kung ano ang nasa mangkok. Ibigay ang prop ID bilang focus. |
| `interiorReveal` | Lumipat sa silid mula sa pinto matapos maitatag ang labas. |
| `chaseSequence` | Habang naghahabulan, panatilihin ang iisang direksiyon ng biyahe. |
| `rescueSequence` | Sa kaguluhan, tiyaking kita ang taong tutulungan at daraanan. |
| `flashback` | Umatras upang ihudyat ang paglipat sa alaala. Iugnay sa isang bagay sa frame. |
| `plotTwist` | Ilantad ang dating wala sa frame na nagbabago ng kahulugan ng eksena. |
| `emotionalEnding` | Tapusin sa lokasyong may kaugnayan sa damdamin ng dalawang tao. |
| `loopEnding` | Kung paulit-ulit ang video, itugma ang oryentasyon ng prop sa unang frame. |
| `tracking` | Sundan ang lakad habang kita ang paa at ang landas. |
| `overShoulder` | Gamitin ang gilid ng balikat bilang foreground. Iwasang itago ang mukha. |
| `reactionCloseup` | Para sa mahalagang ekspresyon. Kailangan pa rin ng framing at reason para lumampas sa reaction limit. |

## Connected World travel

| ID | Kailan gamitin |
|---|---|
| `followThroughDoor` | Sundan ang tauhan sa bukas na pinto sa pagitan ng dalawang lugar. |
| `continuousTracking` | Ipagpatuloy ang biyahe sa susunod na lugar nang walang putol. |
| `vehicleTravel` | I-anchor ang camera sa sasakyan sa mahabang lakbay. |
| `droneTransition` | Umakyat sa aerial para pagdugtungin ang malalayong tanawin. |
| `bridgeCrossing` | Habang tumatawid, panatilihin ang rail at kabilang dulo bilang gabay. |
| `diveUnderwater` | Gamitin kapag susundan pa ang bagay sa ilalim ng tubig. Tiyaking may underwater set. |
| `overMountainReveal` | Umangat lampas sa burol o gilid para ibunyag ang lambak. |
| `aroundCornerReveal` | Sundan ang pagliko papunta sa susunod na silid. Bantayan ang pader. |
| `hiddenTransition` | Gamitin ang frame ng gusali bilang takip sa paglipat. Iwasang takpan ang mukha sa landing. |

## Short-form timing

Use the [episode camera guide](../AI/CAMERA-STABILITY.md) and inspect the actual landing in portrait.

| ID | Purpose |
| --- | --- |
| `quickPush` | Mabilis na diin sa napansing pagbabago. |
| `reactionPunch` | Gulat o punchline, saka i-hold ang expression. |
| `storyPush` | Lumapit kapag tumitindi ang tensiyon. |
| `detailReveal` | Ipakita ang mahalagang bagay na kita na sa frame. |
| `quickPullback` | Maikling paglayo para ipakita ang sanhi. |
| `cinematicReveal` | Malaking pagbubunyag sa isang kumpletong set. |
| `subjectTransfer` | Ilipat ang atensyon sa susunod na speaker. |
| `stableHold` | Manatili sa tahimik na sandali o dialogue. |
| `actionTracking` | Sundan ang aktuwal na paglalakad sa labas ng deadzone. |
| `gentleArc` | Banayad na ikot para makita ang lalim ng lugar. |

## Elevated shots

See [Aerial camera guide](../AI/AERIAL.md) for checks and measured openings. Lab previews illustrate movement only.

| Camera | Story cue |
| --- | --- |
| `droneEstablishing` | Introduce the location. Requires open flight corridor. Avoid incomplete roofs. |
| `droneDive` | Descend to a readable subject. Requires open flight corridor. Avoid blind roof crossings. |
| `droneRise` | Reveal the surroundings. Requires open flight corridor. Avoid exposed ground edges. |
| `droneFollow` | Follow a vehicle or runner. Requires clear moving route. Avoid tracking the head. |
| `droneOrbit` | Orbit a measured pivot. Requires open flight corridor. Avoid unfinished rear walls. |
| `droneFlyover` | Advance along a clear lane. Requires open flight corridor. Avoid trees and bridges. |
| `dronePullAway` | Reveal a ship or the scale of an event. Requires open flight corridor. Avoid an unbuilt horizon. |
| `birdEyeReveal` | Read a layout from overhead. Requires clear overhead volume. Avoid face-led dialogue. |
| `droneDescentReveal` | Land on a destination. Requires open flight corridor. Avoid obstructed approach. |
| `verticalCrossSection` | Connect stacked levels. Requires authored section or open hatch. Avoid unmeasured floor openings. |
| `droneThroughWindow` | Enter a room through an opening. Requires open framed window or door. Avoid closed glass or a narrow opening. |
| `droneLocationTransition` | Connect adjacent locations. Requires connected outdoor route. Avoid unconnected geography. |

## Connected shots in a measured set

| ID | Use |
| --- | --- |
| `connectedCraneReveal` | Itaas at ilayo para makita ang daungan. Shorten the climb at a set edge. |
| `deepParallaxTruck` | Dumausdos nang pahalang sa magkakaibang lalim. Shorten the truck if a face is crowded. |
| `foregroundPass` | Lampasan ang gilid ng poste para ihayag ang susunod na tao. Arc outside the obstruction. |
| `speedRampTravel` | Bilisan sa gitna ng paglipat sa susunod na palatandaan. Split an overlong transfer. |
| `lowAltitudeRush` | Dumaan sa mababang bukas na daan. Raise the route above obstacles. |
| `occlusionWipe` | Itago ang edit sa likod ng solidong poste. Use an explicit cut if any edge leaks. |
| `timeShiftWipe` | Palitan ang oras habang natatakpan ng poste. Use a time cut if lighting spills. |
| `objectRelativeTrack` | Sundan ang socket ng bagay habang umiikot ito. Widen the follow if spin moves the anchor. |
| `macroClueReveal` | Ipakita ang tanda at ang pinagmulan nito. Use a detail insert if the approach is blocked. |
| `explodedViewReveal` | Umatras habang bumubukas ang mekanismo. Use a static section for sealed assets. |
| `verticalCutawayDive` | Bumaba sa loob ng gusali. Require a measured opening or use a separate level shot. |
| `verticalCutawayRise` | Umakyat mula sa ibabang silid. Require a measured opening or use a separate level shot. |
