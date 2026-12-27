# Physics Validation V2

**Bawat nakatayong tauhan at nakapatong na bagay ay dapat may tunay na sandalan o tinatapakan sa final scene.** Kung dagat ang nasa ilalim, sukatin ang deck, bato, pier o seabed. Kung may nawawalang bahagi, ibalik sa blueprint bago magpatuloy.

## Bago mag-code

1. **Phase 1** — Basahin ang [workflow](WORKFLOW.md), [placement rules](../PHYSICS.md) at source ng preset. Tukuyin kung alin ang solid, tubig, gumagalaw, o visual effect lang.
2. **Phase 2** — Itala mula sa VO at script ang oras ng pagtayo, paglakad, pag-akyat, pagtalon, paglangoy, pagsakay at pagpapasa ng props.
3. **Phase 3** — Ipatong ang camera plan ng user sa mapa ng lugar. Sukatin ang mga anchor sa lokal na coordinates. Suriin ang buong ruta, kabilang ang nasa labas ng frame. Ilista ang kulang na sahig, hadlang, upuan at contact. Huwag mangopya ng XYZ mula sa ibang set.
4. **Phase 4** — Isama ang sumusunod na tala sa blueprint ng bawat beat. Ipaapruba ang pagbabago sa lugar, ruta o kilos bago mag-production.

| Oras / ID | Kilos at zone | Suporta at patunay | Panganib at solusyon |
| --- | --- | --- | --- |
| 04–06 s / keeper | Lakad mula pier papuntang bangka | Pier → gangway → deck, parehong paa sa dulo, lokal na marka sa deck | Sukatin ang pagitan sa taas at baba ng alon. Kung kulang ang tulay, idagdag ito sa plano. |

## Phase 5 · Ano ang sinusukat

Gamitin ang [Episode-Flow](../Episode-Flow/README.md) at ang aktuwal na `direct`. Pagkatapos ng galaw, sinusuri ng [surface audit](../production/surface-audit.mjs) ang nakikitang geometry sa world space. Ang `world.ground` ay gabay sa paglalagay. Kailangan pa rin ng pisikal na contact kahit may `support: false`, pinalitang ground height o contact shadow.

- **Tayo at lakad** — Dapat may solidong ibabaw sa loob ng 9 cm ng nakatanim na paa. Suriin ang dalawang paa sa pahinga at ang pagitan ng mga hakbang. Ikabit sa lokal na marka ang nakatayong pasahero para sumabay sa gumagalaw na deck.
- **Tubig** — Sukatin ang waterline. Ang `physical: { surfaceRole: 'wade' }` sa karakter ay para sa paglusong na may seabed pa rin. Gumamit ng swim action sa paglangoy. Ang pagtalon ay may takeoff, arc at landing.
- **Props** — Iayon ang base sa tunay na hugis at ang grip sa kamay. Para sa bagong **local prop** lang, gamitin ang `physical: { surfaceRole: 'watercraft' }` para sa hull o `'coast'` para sa batong abot ng tubig. Dapat tumapat ang bounds nito sa waterline. May sariling pagkilala ang built-in boats. Bawal gawing decorative ang solid prop para makalusot.
- **Ibang contact** — Tingnan ang support, seat, attachment, pagkapit, banggaan, pagtagos at paglipat ng may-ari. Iwasang gamitin ang di-nakikitang plane, decal o foam bilang sahig.

## Phase 6 · Suriin at ulitin

Mula sa `Animation-Studio-V2`, patakbuhin ang `npm run check:story -- Episode-Name`. Basahin ang `physics.version` (2), `complete`, `frames`, `status`, `issues` at `supports`. Ang probes ay mga sukat ng contact, kaya maaaring higit sa isa bawat frame. Tingnan ang `ranges` para sa magkakahiwalay na insidente. Ang `point` at `waterY` ay ebidensiya sa unang problema sa ibabaw kapag available.

1. Sa `node build-episode.mjs Episode-Name --diagnostic`, buksan ang `diagnostic.html` at patakbuhin ang Look Check. Pindutin ang finding para pumunta sa unang apektadong frame. Sa **Show physics in preview**, berde ang contact, asul ang tubig, pula ang mali, dilaw ang dapat suriin at lila ang attachment.
2. Ayusin ang mismong geometry, pose, timing o route. I-review ang simula, gitna, dulo at magkabilang panig ng cut sa 9:16. Ang ray at bounds checks ay hindi buong simulation ng alon, pagkabalanse o flexible mesh. Tingnan din ang pagkakalapat ng katawan at props sa aktuwal na render.
3. Ulitin ang buong check. **Bawal ang delivery kapag kulang ang frames o may CRITICAL.** Suriin ang warnings. Kapag pasado na ang Physics, Animation at Camera, buuin gamit ang `node build-episode.mjs Episode-Name`. Kailangan pa rin ang rendered Look Check at paghahambing sa bawat aprubadong shot bago kopyahin ang final. Walang export ang diagnostic.

## Regression · Episode-Parola

`node --test physics-v2.test.mjs` ang mabilis na pagsusuri. May maliit na test scene kahit wala ang pribadong episode. Kapag naroon ang lokal na source, sinusuri rin ang totoong callback. Sa orihinal na bersiyon, dapat mahuli ang villager1 sa F684, villager2 sa F738 at villager3 sa F789. Sa F1125, may bato sa ilalim ng mayor. Huwag markahang unsupported ang mayor doon. Patakbuhin ang `npm run check:story -- Episode-Parola` para sa buong timeline. Inaasahan ang blocked na resulta sa orihinal na kopya.
