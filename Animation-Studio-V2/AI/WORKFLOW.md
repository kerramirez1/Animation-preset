# Universal Story Workflow v33

Sundin ang [Action Director V3](ACTION-DIRECTOR.md) sa anim na yugto. Sa Phase 1 tukuyin ang mga recipe. Sa Phase 2 itala ang bawat kilos at parirala. Sa Phase 3 sukatin ang abot at ruta. Sa Phase 4 ipaapruba ang listahan ng mga action ID, timing at nakikitang resulta. Sa Phase 5 isulat ang action map at choreography. Sa Phase 6 siyasatin ang actions.rows at warnings, panoorin ang silent stages at maikling reels sa telepono, at i-save ang action-review.json sa tabi ng main.mjs bago ang final build.

Sa Phases 1–4, isama sa bawat beat ang [mapa ng suporta at ruta](PHYSICS-V2.md). Sa Phases 5–6, patunayan ang contact pagkatapos ng `direct` sa lahat ng frames. Harangin ang delivery kung incomplete o CRITICAL ang Physics Validation V2.

**Ang user ang magbibigay ng [camera plan](CAMERA-PLAN.md). Hindi kailangan ng reference video.** Huwag humingi, maghanap o gumamit ng lumang clip. Puwede ang sariling format. Sa Phase 1–4 sa chat lang ang pagsusuri at blueprint. Sa Phase 5 lang simulan ang episode pagkatapos ng approval.

**Connected camera** · [Pagpili ng 12 galaw at pagsusuri sa 9:16](CONNECTED-CAMERA.md). Basahin bago magplano ng parallax, wipe, tracking o section. Mga test scene lang ang Episode-Connected*.

Ang workflow ang gabay sa proseso. Sa bawat bagong episode, gamitin ang [kasalukuyang index](PRESET-INDEX.json), aktuwal na registry, schema at Episode-Flow para sa mga ID, setting at kakayahan ng studio. Panatilihin ang mga bagong feature na akma sa episode. Iulat bago mag-production ang anumang salungatan sa aprubadong plano o tagubilin ng user. Huwag alisin ang mga quality check para lang pumasa.

## 1. Malalim na pagsusuri sa folder

Para sa drone o overhead shot, sundin ang [anim na hakbang at blueprint row](AERIAL.md). Suriin ang status ng mundo at geometry sa aktuwal na direksyon ng camera.

Suriin ang reel profiles sa Camera-Kit, search examples at strict delivery gate.

Mula sa Animation-Studio-V2, patakbuhin ang `npm run check:catalog` at hanapin ang mga kandidato gamit ang `npm run find -- "query"`. Suriin ang [file map](FILE-MAP.md), [mga prop](OBJECTS.md), [Hybrid rig](HYBRID-CHARACTERS.md) at [Cutout Depth](CUTOUT-DEPTH.md). Ihiwalay ang registered ID, alias at aktuwal na nasubukang kilos.

Basahin ang [Story Polish](STORY-POLISH.md) at tingnan ang mga halimbawa sa Episode-Flow. Isama ang available na interaction, expression at effects sa inventory.

Suriin ang [12 camera mode, defaults at mga check](CAMERA-STABILITY.md), cue recipes at aktuwal na daloy mula sa direct hanggang sa huling lens.

Gamitin ang [Start Here](START-HERE.md). Suriin ang aktuwal na folder, registry, source, anchors at limitasyon. Sundan ang isang frame mula sa [main.mjs](../Episode-Flow/main.mjs) hanggang sa runtime at mga check. Magbigay ng maikling inventory na may ID, source at katibayan. Ihiwalay ang nabasa sa nasubukan. Hintayin ang voice-over at script.

## 2. Voice-over at script

Markahan ang reaction, reveal at pause sa audio. Ihiwalay ang tagal ng galaw sa haba ng linya.

Itapat sa aktuwal na salita ang tingin, paghahanda, kilos, contact, nakikitang resulta, reaksiyon at pagbawi. Ilista ang mga parirala para sa captions at mga pahinga. Ilapat ang lip-sync sa tauhang nagsasalita. Kapag kulang ang audio o script, hingin ang nawawala at markahang TANTYA ang hindi masukat.

Igrupo ang mga linyang kayang dalhin ng iisang kuha. Magpalit ng camera kapag may bagong impormasyong kailangang ipakita.

Pakinggan nang buo ang recording. Sa ikalawang pakinig, itapat ito sa script. Iulat ang haba, linya, timestamp, diin, pahinga, narrator, dialogue, kilos at pagbabago sa bawat beat. Lagyan ng TANTYA ang hindi masukat. Linawin ang anumang salungatan sa kahulugan o timing.

## 3. Camera plan ng user at pagpili ng preset

Tanggapin ang naunang plano. Kung wala pa, hingin ang camera plan sa sariling salita ng user o ibigay ang [opsyonal na template](CAMERA-PLAN-TEMPLATE.md). Ituloy ang independent audit at beat map habang naghihintay. Huwag tapusin ang pagpili ng set at staging hangga’t wala ang plano. Iugnay ang bawat shot sa beat at kinakailangang view, ruta, detalye at espasyo.

Idokumento ang REUSE, ADAPT, COMBINE o BUILD at ang dahilan sa [asset decision table](CUSTOM-ASSETS.md). Isama ang support, anchor, clearance, kinakailangang view at fallback. Ipaapruba sa Phase 4 bago magsulat ng bagong episode sa Phase 5. Sa Phase 6, patunayan ang parehong assets sa player at standalone export.

Sukatin ang lugar ng lens, set coverage at puwesto ng required subjects. Ihiwalay ang optional background cast.

Sa [Hybrid 2.5D](HYBRID-CHARACTERS.md), itala ang actor ID, model, hugis, damit, temperament, accessory at hawak. Suriin ang `hybrid.parts`. Gamitin ang `gaze` o `lookAt` sa tingin, `headTurn` at `nod` sa ulo, at `bodyTurn` na may `fade` sa paglingon ng katawan. Suriin ang parehong direksiyon, kasama ang mirrored pose.

Sukatin ang daan ng lente at subject, puwesto ng kamay at detail anchors. Itala ang kulang na surface, socket at clearance kasama ng adaptation.

Suriin ang [mga kandidato](ADAPTATION-RULES.md) sa bawat beat. Kung may dalawa o higit pang posibleng lugar, ihambing ang hindi bababa sa dalawa gamit ang parehong pamantayan. Ipakita ang cast, damit, world, props, galaw, ilaw, adaptations at dahilan ng bawat desisyon. Ipakita kung paano susuportahan ng bawat set ang camera plan.

## 4. Technical blueprint at approval

Itala ang taas, direksyon, oras ng galaw, landing, mga siwang, fallback at clearance. Ipakita ang shot plan bago aprubahan.

Tukuyin ang hiwalay na galaw ng tauhan at camera. Itala ang inaasahang parallax, scale change, movement window, hold, landing at dahilan ng cut kahit iba ang focus ID.

Sa [blueprint ng bawat mahalagang kilos](STORY-POLISH.md), ilagay ang oras, actor, emotion, prop, state, part, anchor, kamay, nakikitang resulta at tagal na dapat itong manatili. Tiyaking may sapat na oras sa pag-abot at pagbawi.

Kumpletuhin ang [shot plan](CAMERA-STABILITY.md) para sa bawat kuha. Itala ang shot ID, sakop na beat, mode, focus, required subjects, framing, clearance, transition at caption band. Sa tracking, ilagay ang deadzone, response at settle. Sa insert, sukatin ang anchor. Panatilihin ang momentum at iwasan ang wobble, micro-cut at reset kada caption.

Gamitin ang [pagsusuri ng camera plan](CAMERA-PLAN.md). Itapat ang hiling sa oras ng boses at sukat ng set. Ipakita ang LOCKED, ADAPTIVE, OPEN at bawat kailangang ipaapruba. Ihiwalay ang tantiya sa aktuwal na nasukat.

Iugnay ang teknik sa oras ng bagong audio. Pumili ng [camera preset](../Camera-Presets/STORY-CAMERA.md) o lokal na path. Isama ang mga hadlang, 9:16 framing at puwestong makikita ang resulta. Iharap sa chat ang bersiyon ng buong blueprint kasama ang tagal, fps, resolution, captions, cast, lokasyon, seed, props, kilos, physical contacts at shot plan. Itala ang pagbabago sa bawat rebisyon. Hintayin ang pag-apruba ng buong bersiyon bago mag-production.

## 5. Production

Gamitin ang strict template, connected landing at absolute time sa direct. Huwag i-reset ang camera sa bawat caption.

Panatilihin ang [Cutout Depth](CUTOUT-DEPTH.md) sa bagong kopya. Ihiwalay ang mata, ulo at katawan sa choreography. Pumili ng galaw ng camera ayon sa aprubadong beat. Huwag habulin ang outline gamit ang camera.

Panatilihin ang `cameraPolicy: 'story'`, `stability: { version: 1, strict: true }` at ang buong `polish` ng template, kasama ang `characters: 'hybrid'` at `cutout: { version: 1 }`. Palitan ang demo blueprint ng nasusukat na `time`, `until` at `needs` para sa totoong episode. Panatilihin ang object IDs, contacts at momentum sa paglipat ng beat. Gumamit ng locked sa tahimik na kuha.

Kopyahin ang apat na editable modules ng Episode-Flow sa bagong folder. Panatilihing 2.5D ang mukha at damit, 3D ang mundo at props. Iisang scene at orasan. Isulat ang sariling choreography at camera sa lokal na JavaScript. I-check ang huling transforms pagkatapos ng direct(frame).

## 6. Polishing at pagtupad sa plano

Ihambing ang aktuwal na render sa aprubadong bersiyon gamit ang [ulat sa bawat shot](CAMERA-PLAN.md#ulat-sa-bawat-shot). Ibalik sa approval ang anumang pagbabago sa direksiyon.

Suriin ang `stability.flights`, framing, linya ng tingin, kisame, silhouette, sahig, anino, contact at mobile playback sa bawat taas.

Basahin ang stability.moves at Playback timing. Sundin ang [mobile review at cut samples](CAMERA-STABILITY.md). Itala ang device at mga warning.

Gamitin ang `npm run check:story -- Episode-Name` at suriin ang `physics.issues`, `physics.repairs`, `notes`, `stability.findings`, `polish.findings` at `polish.cutout`. Suriin ang paglipat ng ownership, caption timing, crowd, ilaw at mga pagbabago sa props.

Gamitin ang aktuwal na direct callback. Tingnan sa 360 x 640 at 540 x 960 ang mata, panga, damit, hawak at captions sa bawat cut, pagsisimula ng lakad, landing at paghinto. Ulitin ang rendered Look Check sa final format, kasama ang 1080 x 1920 kung Full HD. Iulat ang WARNING at hindi nasubukan. Ayusin ang lahat ng CRITICAL at FAIL bago mag-deliver.

Sundin ang [quality checklist](QUALITY-CHECKLIST.md). Suriin ang render sa cellphone, itama ang nakita, i-build muli at ulitin ang checks. Ihatid ang editable modules, index.html at QA report kapag pasado ang lahat ng critical checks.

Sa ugat ng repo, sundin ang `Finished-Projects/README.md`. Kopyahin ang final delivery sa `Finished-Projects/Episode-Name/` at i-check ang playback mula roon. Panatilihin ang working folder at lahat ng dating bersiyon. Lokal lang ang mga episode.
