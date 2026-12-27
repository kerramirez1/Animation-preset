# Simulan dito ang bagong episode

**[Action Director V3](ACTION-DIRECTOR.md)** · Bawat mahalagang kilos sa VO ay may ID, timing, gumagawa at patunay. Basahin ang [action map](../Episode-Flow/action-map.mjs). Para sa pagpili, gamitin ang `npm run find -- "heavy carry" --category=recipes`. Kailangan ang silent review bago ang final build.

Basahin ang [Physics Validation V2](PHYSICS-V2.md). Isama sa plano ang tunay na tinatapakan, ruta at contact ng bawat tauhan at prop.

**v33 · Ang user ang magbibigay ng [camera plan](CAMERA-PLAN.md). Hindi kailangan ng reference video.** Huwag humingi o maghanap nito. Tanggapin ang sariling format ng user o ang [opsyonal na template](CAMERA-PLAN-TEMPLATE.md).

- **Phase 1–2** · Suriin ang studio. Pagkatapos, itapat ang voice-over sa script.
- **Phase 3** · Gamitin ang planong natanggap na. Kung wala pa, hingin ang camera plan bago tapusin ang pagpili ng set.
- **Phase 4–6** · Ipakita ang mungkahing pagbabago sa bawat shot. Hintayin ang approval ng buong blueprint bago mag-code. Sa final render, patunayan ang pagtupad sa bawat aprubadong kuha.

**Connected camera** · [Pagpili ng 12 galaw at pagsusuri sa 9:16](CONNECTED-CAMERA.md). Basahin bago magplano ng parallax, wipe, tracking o section. Mga test scene lang ang Episode-Connected*.

**Kapag may kulang sa catalog** sundin ang [REUSE, ADAPT, COMBINE at BUILD](CUSTOM-ASSETS.md). I-validate ang lahat. Itago sa episode ang bagong geometry at behavior. Tingnan ang [mga render at sukat](STYLE-GUIDE.md).

**Drone at overhead** - Basahin ang [aerial camera guide](AERIAL.md). Hanapin ang `direction.example` at world `aerial.status`. Sukatin ang aktuwal na ruta bago mag-render.

**Cutout Depth V2** · Nasa [Episode-Flow](../Episode-Flow/main.mjs) na ang [kusang pagkapal ng gilid](CUTOUT-DEPTH.md). Para sa ulo lang, gamitin ang `headTurn` at `nod`. Para sa tingin lang, `gaze` o `lookAt`. Subukan ang `npm run find -- "makapal na outline" --category=characters`.

**Character at damit** · Naka-enable ang [Hybrid 2.5D](HYBRID-CHARACTERS.md) sa Episode-Flow. Panatilihin ang `polish.characters: 'hybrid'`. Tingnan ang `hybrid.parts` sa search at gamitin ang `bodyTurn` sa choreography para sa paglingon.

**Para sa bagong code-driven episode**, basahin ang [Story Polish v1](STORY-POLISH.md). Nandoon ang tamang file, halimbawa ng blueprint, acting, crowd, props, contact, mobile captions at QA. Panatilihin ang `polish` at `stability` sa kopya ng Episode-Flow. Hanapin ang `polish.use` at `polish.check` sa search results.

Para sa Reels, simulan sa [camera timing at checks](CAMERA-STABILITY.md). Subukan ang `npm run --silent find -- "storyPush" --category=cameras --json`. Kopyahin ang cue mula sa direction.example at iakma ang focus, oras at landing sa blueprint.

Basahin sa Phase 1 ang [Camera Stability v1](CAMERA-STABILITY.md). Panatilihin ang bagong default sa kopya ng Episode-Flow. Sa Phase 4, subukan ang hinihinging galaw laban sa sukat at mga limitasyon ng set.

Sundin ang [Workflow v33](WORKFLOW.md). Sa unang mensahe, Phase 1 lang ang gawin. Basahin ang [production rules](../AI-PRODUCTION-RULES.md), [physics](../PHYSICS.md) at [Episode-Flow](../Episode-Flow/README.md). Gamitin ang [file map](FILE-MAP.md) para sa source.

## Hanapin ang preset

Patakbuhin mula sa Animation-Studio-V2. Gumagana offline gamit ang naka-install na Three.js.

```sh
npm run check:catalog
npm run find -- "hawakan ang pintura" --category=actions
npm run find -- "reaksyon ng mga bisita" --category=formations
npm run find -- "loob ng barko" --category=worlds
npm run find -- timbangan --category=props
npm run find -- "larawan ng pamilya" --group="Wall art"
npm run find -- chop --category=actions
npm run --silent find -- highFive --json
npm run --silent find -- --category=cameras --all --json
```

Ang search ay gumagamit ng aktuwal na registry, pangalan, role, grupo, anchors, camera cues at piling [Filipino at English keywords](terms.mjs). Unang sampung tugma ang default. Paikliin ang query o humingi ng eksaktong ID kung walang resulta. Walang network o language model sa search. Ang mataas na ranggo ay kandidato lang.

- [Mga object preset](OBJECTS.md) para sa 15 grupo, sukat, larawan, hawak, pagbitaw at damage states.
- [Visual catalog](../Previews/index.html) para sa offline search at mga larawang available. Panatilihin ang folder structure para gumana ang links.
- [PRESET-INDEX.json](PRESET-INDEX.json) para sa category files, bilang at local module dependencies. Lahat ng path sa generated JSON ay mula sa studio root.
- [Pagpili at pag-adapt](ADAPTATION-RULES.md) para sa tamang pagkakabit.
- [Quality checklist](QUALITY-CHECKLIST.md) bago ihatid ang episode.

## Kapag may bagong preset

Para lang sa PROMOTE na may tahasang pahintulot ng user, baguhin ang source at i-register ito sa engine. Patakbuhin ang `npm run catalog` at `npm run check:catalog`. Ina-update rin ng `npm run build` ang catalog. Hindi kailangang mag-build ng story para mag-refresh ng index. Huwag mano-manong i-edit ang generated JSON o preview HTML.

Kapag luma o sira ang index, tingnan ang iniulat na file o ID. Iwasto ang source at mag-generate muli. Kung may bagong uri ng preset, ituro ang tamang source sa [catalog.mjs](catalog.mjs). Magbigay ng totoong portrait para sa bagong cast member.

## Mga hindi gagamiting panimulang source

Iwasan ang Archive, lumang reports, test fixtures, exported HTML, sample JSON, tools, vendor at node_modules sa paghahanap ng preset. Ang Episode-Template at Episode-Lantern ay halimbawa lang. Ang production/ ay runtime. Ang Productions/ ay mga fixture para sa optional na JSON player. Ang Episode-Flow lang ang kokopyahan ng apat na .mjs para sa bagong episode.
