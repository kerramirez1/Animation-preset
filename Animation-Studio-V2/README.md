# Round Windows · Animation Studio V2

**[Start here for AI agents](AI/START-HERE.md)** · [Visual catalog](Previews/index.html) · [Workflow v33](AI/WORKFLOW.md) · [File map](AI/FILE-MAP.md)

**Camera plan ng user** · [Paraan ng paggamit](AI/CAMERA-PLAN.md) · [Opsyonal na template](AI/CAMERA-PLAN-TEMPLATE.md). Hindi kailangan ng reference video.

Run `npm run find -- "loob ng barko" --category=worlds` in this folder. Use `npm run check:catalog` to verify the generated files against the live modules.

## Default: code-driven Three.js episodes

Read [Physics and preset adaptation](PHYSICS.md) before moving assets into another world. Run `npm run check:physics -- Episode-Flow` for a complete portrait inspection. The episode builder blocks unresolved critical findings before writing HTML. Use **Show physics in preview** and **Run look check** in a rebuilt player. See the [verification report](PHYSICS-REPORT.md) for scope and known issues.

Play [Ang Huling Parol](Episode-Lantern/index.html) to review the 12-second portrait action benchmark. Compare the [rendered frames](Episode-Lantern/Preview.jpg) and [editable choreography](Episode-Lantern/choreography.mjs). The [preset guide](STORY-PRESETS.md#lantern-court) explains how to reuse the portraits, set and blade.

Inspect the [1080 × 1920 character still](Episode-Lantern/Full-HD.jpg) and [six scenery comparisons](Episode-Lantern/Worlds.jpg). The [world guide](WORLD.md) lists the camera position and lighting for each pair.

Explore the [story preset guide](STORY-PRESETS.md), [21 room previews](Story-Rooms.png) and [everyday objects](Story-Supplies.png) for dressing, food phases and tool interactions.

Start with the editable JavaScript modules in [Episode-Flow](Episode-Flow/) and its [standalone preview](Episode-Flow/index.html). Follow the [code-driven episode guide](AI-PRODUCTION-RULES.md) to make a new episode. Keep one scene and clock; write continuity, choreography and smooth camera joins in the episode modules, then build with `node build-episode.mjs Episode-Name`.

The [preset catalog](production/presets.json) is a lookup reference for existing assets. `Production.html` and Director sequence JSON are optional legacy tools and are not the default episode source. To generate the optional tool pages, run `npm run build:tools`; those pages go in `tools/`.

Run `npm run build:tools` in the studio to create the optional viewers. For the optional JSON player, read [its guide](PRODUCTION.md) and open `tools/Production.html`. For the optional shot timeline, open `tools/Director.html` and read [the V2 guide](DIRECTOR.md). Explore `tools/World-Lab.html` for the environment presets, including [three rural road tours](Harvest-Preview.png) and [four furnished homes](Home-Interiors.png). Read [the world guide](WORLD.md) for scene integration and the streaming API.

Compare the [original 56 worlds](World-Catalog.png) or [eight character shots](World-Cast.png). In Director, select **Open sequence** and load [World-Cast.json](director/examples/World-Cast.json) to play those shots.

For code-driven episodes, preview [ship interiors](Below-Deck.png), [rescue equipment and bags](Ship-Props.png) and [food and kitchen props](Food-Props.png). See [below-deck controls](WORLD.md#below-deck) for flooding and doors, and [food and serving](AI-PRODUCTION-RULES.md#food-and-serving) for the scale and tray.

## Character Studio

May 28 reusable na Three.js character sa estilo ng Round Windows. Gumagamit ang rig ng layered 2.5D geometry, kurbadong mga braso at binti, at mga procedural shader para sa tela at katad. Sa Director at Production, humaharap sa camera ang mukha at damit kahit umiikot ang camera. Ang tingin ng mata, ekspresyon at hakbang ang nagpapakita ng direksiyon. Gumagana pa rin ang walong dating direction ID.

## Buksan agad

Buksan ang `tools/Character-Studio.html` sa Chrome o Edge na may WebGL 2. Puwede itong gamitin offline. Pumili ng isang tauhan at galaw. I-pause sa gustong frame at pindutin ang **Save transparent PNG**. May 28 transparent PNG sa `portraits/`. Buksan ang `Cast.jpg` para sa orihinal na sampu, `Everyday.jpg` para sa sampung naka-simpleng damit at `Story.jpg` para sa walong karagdagang disenyo.

## Para sa AI agent

Sundin ang [workflow v33](AI/WORKFLOW.md) para sa bagong episode. Ang [character guide](AI-ANIMATION-GUIDE.md) ay para sa rig at galaw. Ang Episode-Flow ang tanging template para sa bagong kuwento.

## Mga bagong pagpipilian

- **Everyday 11–20** ang unang makikita sa Studio. Simple ang damit nila at walang nakatalagang propesyon.
- **Story 21–28** ang may mga sundalo, batang may cap, magulang at iba pang tauhan. Piliin ang Character dropdown o ang mga thumbnail.
- May 34 na ekspresyon sa Studio. Nasa `Expressions.jpg` ang unang 14. Piliin ang Auto para bumalik sa ekspresyon ng galaw. Hiwalay ang Auto-blink. Halimbawa ang `actor.animate(t, 'march', { expression: 'grin', view: 'bodySide', stomp: 1 })`.
- Pumili ng **Front stance** o **Side stance** at gamitin ang **Eye direction** para sa tingin. Sa sariling Three.js scene, tawagin ang `actor.faceCamera(camera)` pagkatapos ng pose at huling galaw ng camera, bago mag-render.
- Ang **Held prop** ay may 14 na pagpipilian at None. Puwedeng baguhin ang direksyon, ilaw, hugis ng ulo, lakas ng martsa, pagkiling at bilis. Ang Guides ay para sa preview lang.

| Everyday | ID | Everyday | ID |
|---|---|---|---|
| Nico | `nico` | Aya | `aya` |
| Ben | `ben` | Nina | `nina` |
| Elio | `elio` | Rosa | `rosa` |
| Joel | `joel` | Tala | `tala` |
| Iko | `iko` | Mia | `mia` |

| Story | ID | Story | ID |
|---|---|---|---|
| Rifleman (Soldier #1) | `rifleman` | Soldier #2 (Moustache) | `soldier2` |
| Officer (Stout + Sword) | `officer` | Soldier #4 (Dark Moustache) | `soldier4` |
| Kid (Cap) | `kid` | Townsfolk (Top Hat) | `townhat` |
| Parent (Hair) | `parent` | Townsfolk (Bonnet + Dress) | `bonnet` |

## Orihinal na sampu

| Lalaki | ID | Babae | ID |
|---|---|---|---|
| Timo · Courier | `timo` | Vera · Aviator | `vera` |
| Bruno · Stationmaster | `bruno` | Lila · Florist | `lila` |
| Oscar · Chef | `oscar` | Mina · Reporter | `mina` |
| Tomas · Mariner | `tomas` | Ines · Professor | `ines` |
| Remy · Magician | `remy` | Sol · Mechanic | `sol` |

## Isama sa ibang animation

Kopyahin ang buong `src/` bilang `cast/` sa project na gumagamit ng Three.js. Ang sinubukang bersyon ay `three@0.186.0`. Dapat iisang kopya ng Three.js ang gamit ng scene at mga tauhan. Bundler o import map ang magre-resolve ng `three`. Hindi kailangan ng PNG o ng studio para gumana ang rig.

Halimbawa para sa umiiral na `scene`, `renderer` at `THREE.OrthographicCamera` na walang transformed parent. Gumamit ng HemisphereLight at DirectionalLight gaya ng nasa `example/demo.mjs` para tumugma ang mga kulay.

```js
import {createCharacter, motionBounds, frameCamera} from './cast/index.mjs';

const vera = createCharacter('vera');
scene.add(vera.root);

// Gawin ang setup bago ang loop. Kasama sa sukat ang buong pagtaas ng kamay.
const bounds = motionBounds(vera, 'wave', 3, 60);
function resize(width, height) {
  if (width <= 0 || height <= 0) return;
  renderer.setSize(width, height);
  frameCamera(camera, bounds, width / height, 0.12);
}

// Tawagin ang resize sa simula at kapag nagbago ang aspect ratio.
resize(1080, 1920);
function draw(frame) {
  // Iisang oras para sa lahat ng joint. 60 fps ang halimbawang ito.
  vera.animate(frame / 60, 'wave');
  renderer.render(scene, camera);
}
draw(0);
// Sa dulo ng shot, tawagin ang vera.dispose() kapag tapos nang gamitin.
```

Para sa dalawang tauhan sa parehong eksena, tingnan ang `example/shot.mjs`. Nandoon ang pagsukat sa buong dinaanan ng mga tauhan, paglipat ng root at paglinis ng resources. Ang mga import sa `example/` ay nakaayos ayon sa orihinal na folder structure ng ZIP.

## Galaw at ekspresyon

- `animate(t, action, overrides)` ang gamit sa mga preset. Segundo ang `t`. Kasama sa 90 galaw ang `idle`, `wave`, `walk`, `talk`, `think`, `point`, `laugh`, `surprise` o `march`. Ang `walk` ay paglakad sa puwesto. Ang `talk` ay sample na paggalaw ng bibig. Magbigay ng sarili mong `talk` value para sa timing ng dialogue.
- `pose({t, ...})` ang gamit kung ikaw ang magtatakda ng lahat ng keyframe. Sa bawat frame, isang tawag lang sa `pose` o `animate` ang kailangan.
- Mula 0 hanggang 1 ang `happy`, `frown`, `talk`, `surprise`, `laugh`, `blink`, `alert` at `grip`. Kung walang `blink`, awtomatiko ang pagkurap. Itakda ang `happy: 0` para sa seryosong mukha.
- Mula −1 hanggang 1 ang `gaze`, `look`, `yaw`, at `nod`. Radians ang `lean` at `tilt`. Ang `bounce` ay taas ng pelvis sa local units.
- Nasa `src/profiles.mjs` ang hugis, proportions at orihinal na palette. Inaayos ng `src/palette.mjs` ang saturation ng cast at ng mga world bago ilapat ang liwanag. Nasa `src/portrait.mjs` at `src/expression.mjs` ang mukha. Nasa `src/hats.mjs` ang buhok, headwear at ilang accessories. Nasa `src/wardrobe.mjs` ang kasuotan.

## Para hindi maputol ang kamay o paa

Basahin ang mga komentong `//` sa `src/index.mjs`, `src/ink.mjs`, `src/motion.mjs` at `example/shot.mjs`.

1. Ilipat, ikutin at i-scale nang pantay ang `actor.root`. Huwag ihiwalay ang mga joint sa rig. Sa nakaharap na tauhan, kaliwa ng screen ang L at kanan ang R.
2. Ibigay ang target ng palad o paa sa `gripL`, `gripR`, `footL` at `footR` bilang `[x, y, z]` sa local space ng `actor.body`. Nasa y = 0 ang talampakan at patungo sa camera ang +Z. Para sa world target, gamitin ang `actor.body.worldToLocal(worldPoint.clone()).toArray()`.
3. Nililimitahan ng rig ang abot ng kamay at haba ng hakbang. Kung malayo ang bagay, ilapit ang buong tauhan. Para sa hawak na prop, gamitin ang `const detach = actor.attach('R', prop)` at itakda ang local offset ng prop. Tawagin ang `detach()` bago ilipat ang prop sa iba. Ang project mo ang magdi-dispose ng sariling prop.
4. Isama sa camera bounds ang mismong galaw, props at dinaanan ng root. Kapag may override na humahaba ang abot, ipasa rin ito sa `motionBounds`. Para sa mabilis o custom na keyframe, sukatin ang bawat frame gaya ng nasa `example/shot.mjs`. I-fit ang camera sa simula at sa resize para hindi magbago ang zoom sa bawat hakbang.
5. Ang rig ay may limit sa abot at may mga dugtungang sinusundan ng mesh. Suriin pa rin ang sariling blocking, dahil maaaring matakpan ng ibang bagay ang bahagi ng katawan.

## Mga test at pagbabago

Sa Node.js 24, patakbuhin ang `npm ci --ignore-scripts`, `npm test`, at `npm run build` sa root ng project. Binubuo ng `npm run build` ang `Episode-Flow/index.html` mula sa episode JavaScript. Opsyonal ang `npm run build:tools` para buuin ang legacy viewers sa `tools/`. Template lang ang `example/viewer.html`. Ang JPG at mga PNG ay mga reference ng kasalukuyang disenyo.

Kasama ang lisensya ng Three.js sa `THREE-LICENSE.txt`. Walang voiceover ang sample. Para sa offline setup sa malinis na folder, puwedeng gamitin ang `node offline-setup.mjs` kapalit ng `npm ci`.
