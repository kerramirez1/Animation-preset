# Checklist bago mag-deliver

- [ ] [Action Director V3](ACTION-DIRECTOR.md) · Kumpleto ang required action IDs at frames. Suriin sa diagnostic ang bawat silent stage at lahat ng warnings bago i-save sa episode ang action-review.json. Ulitin pagkatapos ng pagbabago.

- [ ] [Physics Validation V2](PHYSICS-V2.md) · Sinuri ang suporta, tubig, ruta at gumagalaw na platform. Version 2, kumpleto ang frames, walang CRITICAL at nasuri ang warnings pagkatapos ng huling pagbabago.

Sa [Cutout Depth](CUTOUT-DEPTH.md), tingnan ang `polish.cutout` at `polish.findings`. Sa 360 px na lapad, ihambing ang neutral, tingala, yuko at mirrored turn. I-check ang buhok, sombrero, mata at hawak sa magkabilang panig ng cut at sa rewind.

Sa [Hybrid 2.5D](HYBRID-CHARACTERS.md), i-check sa phone size ang outline, pagkurba ng damit, dalawang mata at grip sa harap, sa paglingon at pagkatapos ng cut. Basahin ang `polish.findings` at i-review ang rendered frames.

Suriin ang [Story Polish](STORY-POLISH.md) gamit ang `npm run check:story -- Episode-Name`. Kasama na rito ang check:physics. I-review ang `polish.findings` at aktuwal na rendered frame. Tingnan ang contact at resulta sa props, caption phrasing, sight lines, lighting at reaction timing sa bawat mahalagang beat.

Para sa [Camera at Caption Stability](CAMERA-STABILITY.md), tingnan ang buong report ng check:physics at `stability.findings`. Suriin ang timestamp, severity, measured at repair. Tingnan ang hold, pagliko, bilis at settle, dobleng correction, caption boundaries, tracking, occlusion at detalye ng insert. I-replay sa normal na bilis at mag-seek pabalik. Ayusin ang CRITICAL at iulat ang natitirang WARNING. Walang delivery kapag may critical issue o FAIL sa rendered Look Check.

Palitan ang Episode-Name ng tunay na folder. Patakbuhin mula sa Animation-Studio-V2 gamit ang trusted local code.

```sh
npm run check:catalog
npm run check:story -- Episode-Name
node build-episode.mjs Episode-Name
npm test
```

- **Catalog**. Ayusin ang sirang source, preview, ID o alias. I-refresh gamit ang `npm run catalog`.
- **Physics at Animation**. Basahin ang issues, repairs at notes. Suriin ang bawat frame at ang magkabilang panig ng cut, grip, bitaw, hakbang at contact sa aktuwal na direct callback. Ihambing ang playback, seek at rewind.
- **Camera**. Sa 9:16, ihambing ang simula, peak, landing at magkabilang panig ng cut sa [aprubadong camera plan at ulat sa bawat shot](CAMERA-PLAN.md#ulat-sa-bawat-shot). Tingnan ang mukha, kamay, paa, clue at captions. Itala ang aktuwal na direksiyon, oras, bilis, ruta, paglihis at ebidensiya. Ipaapruba ang pagbabago sa intensiyon bago ituloy.
- **Rendered Look Check**. Buksan ang bagong index.html. Gamitin ang Run look check at Save contact sheet. Tingnan ang framing, outline, shadows, highlight at captions sa laki ng cellphone at final resolution. Pakinggan ang boses hanggang huling pantig.
- **Delivery**. Ulitin ang apektadong checks at buong timeline matapos mag-ayos. Iulat ang pass, warning, fail at hindi nasubukan gamit ang timestamp at frame. Huwag mag-deliver kapag may CRITICAL, FAIL o hindi pa nasuring mahalagang requirement. Huwag ihatid ang diagnostic preview bilang final. Ibigay ang .mjs, standalone HTML at report matapos pumasa ang lahat ng critical checks.
