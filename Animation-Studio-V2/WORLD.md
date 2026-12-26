# Connected World 3D

For each new destination, follow [Physics and preset adaptation](PHYSICS.md). Inspect the streamed solids, usable local surfaces and mount transform. Never copy an unchecked position between worlds. Check stairs at both landings and measure doors with the actor's full load. Inspect moving rooms in mount space and immersion against the world waterline. Run every delivery check again after changing a route.

Gamitin ang mga world preset bilang source material sa [code-driven episode](AI-PRODUCTION-RULES.md); doon ilagay ang iisang oras, tuloy-tuloy na aksyon at camera route. Opsyonal lamang ang Production JSON route editor. Para sa existing JSON workflow, buuin muna ang tools gamit ang `npm run build:tools`, saka buksan ang `tools/Production.html` at basahin ang [gabay sa ruta](AI-WORLD-CONNECTION-RULES.md).

Buuin ang optional viewers gamit ang `npm run build:tools`, saka buksan ang `tools/World-Lab.html` sa Chrome o Edge na may WebGL 2. May 151 pagpipilian, kasama ang [56 na orihinal na environment](World-Catalog.png), **House to sea**, [28 cinematic set](World-Sets.png), [42 karagdagang lokasyon](World-Districts.png), [dalawang interior ng barko](Below-Deck.png), [21 Story rooms](Story-Rooms.png) at [Lantern Court](Episode-Lantern/index.html). Nasa [gabay sa episode](STORY-PRESETS.md) ang pagdagdag ng mga interactive prop gamit ang `dressing`.

Sa [anim na paghahambing](Episode-Lantern/Worlds.jpg), nasa itaas ang dati at nasa ibaba ang bago. Pareho ang camera, oras, seed at lighting preset sa bawat pares. Para ulitin ang mga kuha, gamitin ang 9:16, seed 52, malinaw na panahon at 28% ng world route. Piliin ang golden hour sa Castle, candlelight sa Ship Kitchen, sunset sa Downtown at morning sa Palengke, Sinking Ship Interior at Forest.

Sa bagong build, awtomatikong sumusunod sa ilaw at camera ang mga highlight sa gilid ng mga surface. Gumagamit pa rin ng hiwalay na shader ang mga mukha, bintana at ilaw. Para sa lumang standalone HTML, i-build muli mula sa editable episode modules para maisama ang bagong renderer.

## Below deck

Piliin ang **Below deck** sa World Lab. Sa episode, ilagay ang ID sa `world` ng `environment.mjs`. Gamitin ang `worldRoute` para makita ang buong set. Ang [WebGL preview](Below-Deck.png) ay nagpapakita ng umpisa, gitna at dulo ng pagbaha at ng hiwalay na engine room.

| World ID | Gamit |
| --- | --- |
| `sinkingShip` | Panlabas na kuha ng barko habang lumulubog |
| `sinkingShipInterior` | Pagtagas, alarma, pagtagilid, lumalalim na tubig at pintong bumubukas papunta sa hagdan |
| `shipEngineRoom` | Tuyong silid na may dalawang makina, umiikot na flywheel, mga tubo at gumagalaw na pressure gauge |
| `captainsCabin`, `shipKitchen`, `shipDeck` | Magkahiwalay na cabin, kusina at deck na may pag-ugoy |

Sa dalawang bagong set, local sa sahig ang posisyon ng cast at props. Bukas ang gitnang daan sa x = 0. Nasa z = -4 ang pinto. Kontrolin ang built-in na pinto gamit ang `cue` mula 0 hanggang 1. Mauuna ang pag-ikot ng lock bago bumukas ang panel. Ang pagtaas ng tubig ay ayon sa progreso ng episode. Gumagalaw ang sahig kaugnay ng dagat. Walang awtomatikong paglutang ng props o paglangoy ng cast. Iplano ang pagtawid kapag bukas na ang pinto.

### Reusable props

Tingnan ang [mga modelo at eksaktong ID](Ship-Props.png). Para sa hawak o interaction, maglagay ng sariling prop sa `environment.mjs`. Ang dekorasyon ng set ay walang hiwalay na ID sa `items`.

| Type | Kontrol |
| --- | --- |
| `lifeRing`, `lifeJacket` | May grip at support anchors para sa paghawak. Ang jacket ay prop na bitbit. |
| `watertightDoor` | Gumamit ng `openDoor` o `closeDoor` na may tahasang target sa prop ID. Sumusunod ang grip sa wheel at hinge. |
| `valveWheel`, `pressureGauge` | Ang `value` na 0 hanggang 1 sa prop ID ang nagpapaikot sa wheel o needle. |
| `porthole` | Naka-frame na bilog na bintana para sa dekorasyon. |

Ang mga set na ito ay standalone na lokasyon. Para sa magkasunod na interior at exterior, iayon ang oras, pagtagilid at estado ng mga gamit sa blueprint.

## Mga bagong lokasyon

Sa **World Lab**, pumili ng set at pindutin ang **Play**. May 16 segundo ang bawat bagong ruta. Gamitin ang slider para balikan ang galaw ng mga prop. Puwede ring mag-Fly. Naka-off ang Walk sa mga bagong set dahil itinayo ang mga ito para sa camera at walang hiwalay na collision map para sa mga prop.

| Subukan | Lighting | Weather | Tingnan |
| --- | --- | --- | --- |
| Highway oak | Golden hour | Wind | Gumagalaw na sanga, dahon at damo sa tabi ng kalsada |
| Burial ground | Night | Clear | Pagbaba ng camera mula sa kampana patungo sa kabaong |
| Suspension bridge | Sunset | Overcast | Gumagalaw na gulong, connecting rod at usok |
| Ship deck | Morning | Storm | Pag-alon, pagtagilid at ikot ng timon |
| Attic | Candlelight | Clear | Ugoy ng upuan at liwanag ng apoy |
| Workplace | Fluorescent | Clear | Mga cubicle, screen at gumagalaw na drawer |
| Snowy neighborhood | Morning | Snow | Niyebe sa bubong at usok ng tsimenea |
| Police interior | Night | Rain | Mga wiper, dashboard at ilaw sa kalsada |

Sa Director, gamitin ang **Open sequence** at piliin ang [Showcase.json](director/examples/Showcase.json) para sa 15 kuha. May maikling kidlat ang Storm. Piliin ang Rain para sa ulan na walang kidlat. Walang precipitation sa space, underwater at underground. Ang mga lokasyon ay hiwalay na set sa parehong engine. Hindi nagbago ang daan o ruta sa mga naunang world.

## Ilaw at detalye ng mundo

Tingnan ang [siyam na sample ng bagong hitsura](World-Look.png). Software preview ito ng geometry, mga kulay at tinatayang exposure. Sa World Lab at Director makikita ang aktuwal na bloom, reflections at shading ng WebGL. Ang mga naunang PNG sa gabay na ito ay para sa komposisyon, mga ruta at sukat ng mga bagay.

- Sa **Morning**, tingnan ang kulay ng dahon, puting ulap at gilid ng daan sa **Philippine province**. Sa **Sunset** at **Night**, subukan ang **City** para makita ang kulay ng anino, salamin, mga bintana at ilaw sa kalsada. Parehong proseso ang gamit sa preview at **Export PNG**.
- Gumagamit ang mga world ng sRGB at ACES Filmic. Ang karaniwang exposure ay 1.23 sa araw, 1.18 sa Golden Hour, 1.12 sa Sunset at 1.095 sa gabi. Sa malinaw na Golden Hour at Sunset, mas malayo ang simula ng fog at may kahel na araw at madilim na violet na langit. Nananatili ang fade sa dulo ng mga tile.
- Sa HDR, nakareserba ang bloom para sa mga markadong pinagmumulan ng liwanag gaya ng araw, lampara, apoy at nakasinding bintana. May banayad na warm-grey shading ang mukha na sumusunod sa direksyon ng ilaw kahit nakaharap sa kaliwa ang character. Tingnan ang [lighting review](PRODUCTION.md#review-lighting-before-export) para sa pagsusukat sa aktuwal na mga frame.
- Sa WebGL 2 na may float o half-float na render target, may bloom at shared PMREM mula sa procedural na langit. Kung walang suporta, gagamit ng 8-bit na render target na may ACES. Mawawala ang bloom at PMREM at maaaring mabawasan ang detalye sa pinakamaliwanag na bahagi.
- Sa Standard at High, inaangkop ng `worldFinish` ang 2048 × 2048 na directional shadow map sa perspektiba ng camera hanggang sa dulo ng fog. May dagdag na sakop sa direksyon ng araw para sa mga gusali sa labas ng frame. Ang radius ng PCF ay 1.1–2.65. Kung may sarili kang render loop na hindi gumagamit ng `worldFinish`, tawagin ang `world.lighting.fitShadows(camera)` pagkatapos ng `world.update` at bago mag-render.

### Mga gusali sa kalye

Tingnan ang [16 na kuha mula sa mga ruta](World-Architecture.png) at [siyam na tanaw mula sa itaas](World-Roofs.png). Para lang sa pagsusuri ng mga bubong ang mga kuha mula sa itaas. Walang binago sa mga ruta ng camera. Sa **World Lab**, piliin ang **Residential area**, **Philippine province** o **City** at gamitin ang seed na **42**. I-play ang ruta, palitan ang seed, pagkatapos ay ibalik sa **42**. Babalik ang mga bubong, bintana at tindahan sa parehong mga lote. Kapag pinalitan ang oras ng araw, pareho ang disenyo ng mga gusali at magbabago ang liwanag sa mga bintana.

Sa `world/architecture.mjs`, ibinabalik ng `createModularBuilding(biome, lotIndex, seed)` ang disenyo ng isang gusali. Puwede ang isang integer para sa iisang kalye o `{ column, row }` para sa grid. Nasa `tile.userData.buildings` ang mga disenyo ng mga lote na may gusali. Pareho ang disenyo kahit magbago ang detalye o maunang mag-load ang katabing tile.

Bawat grupo ay may limang uri ng gusali at anim na pangunahing kulay ng pader. Magkaiba ang uri ng gusali, estilo ng bubong at kulay ng pader sa mga loteng magkatabi, magkatapat o magkasulok sa grid. Maaaring maulit ang mga ito makalipas ang isang bakanteng lote. Patuloy na ginagamit ang dating mga hangganan ng paglalakad. Hindi puwedeng pasukin ang mga pandekorasyong bahay sa kalye. Bukas pa rin ang mga bahay sa **Interior** at **House to sea**.

### Mga detalye sa bawat lugar

- Sa **City**, **Residential area** at **Slums**, tingnan ang mga tindahan, bakod, halaman at mga kable sa tabi ng kalye. Sa **Futuristic city** may mga tulay sa pagitan ng magkatapat na gusali.
- Sa **Rivers**, **Beach**, **Underwater** at **Floating islands**, gamitin ang Play at iurong ang timeline para makita ang galaw ng alon, isda at ambon. Sa **Mine** mapapansin ang bahagyang pagkutitap ng ilaw sa mga poste.
- Sa **Connected rooms** at **Floors**, tanawin ang labas sa mga bukas na bintana. Nananatili ang mga dating hangganan ng paglalakad kahit sa bukas na bintana.
- Dekorasyon ang mga bagong sasakyan, stall, bangka at iba pang props. Hindi sila kasama sa collision checks. Nakadepende sa seed at distansiya ng camera ang dami ng detalyeng makikita.

## Kulay at character

Piliin ang **Open sequence** sa `tools/Director.html` at buksan ang [World-Cast.json](director/examples/World-Cast.json) para sa walong halimbawa sa 9:16. Tingnan ang [preview ng cast](World-Cast.png) para sa mga kulay ng uniporme, katad, sombrero at mukha sa labas. Gamit din sa `tools/Character-Studio.html` ang bagong kulay ng lahat ng 28 character.

Sa mga connected world, magkasama sa huling pagproseso ng liwanag ang kapaligiran at ang cast. Mas banayad ang saturation ng lupa, damo at mga dahon kaysa sa pintura ng mga bubong, sasakyan at palamuti. Mas matingkad ang mga kulay sa gitna ng saklaw ng saturation. Mas kaunti ang pagbabago sa puti, madidilim na outline at mga matingkad nang detalye. Mas malakas ang epekto ng ilaw sa tela at accessories kaysa sa mukha. Mas banayad ang pagtaas ng saturation sa yelo, underwater, interior at madidilim na eksena.

May magkakaibang texture para sa yelo, pulbos na niyebe, mga patong ng bato, buhangin, basalt, semento at sahig ng dagat. May mga ilaw sa mga lagusan at mina, halaman sa paligid ng oasis, at mga batong nakalutang sa fantasy world.

## Mga checkpoint sa bukid

Piliin ang **Rural** sa `tools/World-Lab.html`. Gamitin ang **Morning**, seed **42**, **9:16** at **Standard** o **High** para sa mga anino. Sa `tools/Director.html`, piliin ang **Open sequence** at buksan ang [Harvest.json](director/examples/Harvest.json) para sa tatlong sunod na kuha. Makikita sa [software preview](Harvest-Preview.png) ang mga anggulo at sukat ng mga prop.

| Preset | Haba | Makikita sa ruta |
| --- | --- | --- |
| Harvest checkpoint | 22 s | Mula sa itaas ng inaning bukid, lalapit ang camera sa nakaparadang truck, kargang graba, timbangan at booth. |
| Gravel run | 12 s | Susundan ng camera ang truck sa lupang daan. Umiikot ang mga gulong, umaalog ang kaha at humihina ang alikabok habang nagpepreno. |
| Gravel checkpoint | 22 s | Dadaan ang camera sa mga bakas ng gulong, patrol car, harang, linya ng kuryente at gilid ng taniman. |

Iisang disenyo ng bukid ang tatlong preset. Nasa X = 0 ang gitna ng aspalto sa **Harvest checkpoint**. Sa dalawang **Gravel** na ruta, nasa X = 0 ang gitna ng lupang daan. Magkahiwalay ng 11.7 world units ang mga gitna. Ang patrol car at booth ay mga panlabas na prop. Sa **Gravel run** lang bumibiyahe ang truck. Nakadepende sa oras ng shot ang kilos nito.

### Mga kulay mula sa video

Ginamit ang [YouTube Short](https://youtube.com/shorts/u6CeN9218iQ) bilang gabay sa palette, liwanag at ayos ng mga kalsada. Nasa 51–53% ang median na HSV saturation ng tatlong sample frame ng kalsada sa araw. Gabay lang ito sa pagbalanse ng kulay dahil iba ang proporsiyon ng langit, lupa at props sa bawat kuha. Galing sa median RGB ng maliliit na bahagi ng mga frame ang mga sample sa ibaba. Nagbabago ang nakikitang kulay ng materyales depende sa anggulo, liwanag, distansiya at anino. Orihinal na Three.js geometry at mga texture na gawa sa code ang laman ng mga preset.

| Bahagi ng video | Mga sample ng kulay | Detalyeng ginamit |
| --- | --- | --- |
| 00:00–00:01 | Malapit na aspalto `#8B8588`, malayong trigo `#E7C15F`, burol `#A1D09A` | Dalawang daan, puting guhit, dilaw na marka, poste, bakod, dayami, hanay ng puno at burol |
| 00:02–00:04 | Anino `#131B3F`, bakal `#8F7F78`, graba `#C9BDBE`, uhay `#E8B221`, damo `#42A00D` | Mga bato na iba-iba ang laki, kalawang, rivet, dilaw at itim na guhit at bulaklak sa gilid |
| 00:24–00:31 | Lupang daan `#D29E50`, kaha `#FB9908`, langit `#1AA7E9`, ulap `#FEF3E2`, lilim ng ulap `#BDCAE5` | Alikabok, bakas ng gulong, putik, malalaking ulap at nakalaylay na kable |

### Paghahambing ng kulay sa software preview

Sinukat ang median ng S channel sa HSV gamit ang buong frame, kasama ang langit at mga anino. Mula sa **Morning**, seed **42**, 9:16 ang mga sample ng preset sa [preview](Harvest-Preview.png). Walang kasamang character o caption sa mga kuhang ito kaya gabay sa kulay ang paghahambing. Iba ang magiging resulta ng WebGL, lalo na sa salamin at mga texture na may bump map.

| Anggulo | Reference, tinatayang saturation | Preset at bahagi ng ruta | Software render |
| --- | --- | --- | --- |
| Malawak na kuha ng bukid | 53% | Harvest checkpoint, 0% | 54.1% |
| Malapít sa cab | 51% | Gravel run, 49% | 40.0% |
| Patrol car sa lupang daan | 53% | Gravel checkpoint, 41% | 22.1% |

Gamit din ng **Farmland** at **Countryside** ang liwanag at ulap ng umaga. May mga uhay na gumagalaw sa hangin sa **Farmland** at mas detalyadong dahon at puting balat ng puno sa **Countryside**.

## Apat na bahay na puwedeng pasukin

Nasa itaas ng listahan ng **World Lab** ang **Interior**. Pumili ng bahay at pindutin ang **Play** para sa 22-segundong paglilibot. Nakikita sa [mga sample frame](Home-Interiors.png) ang mga bakuran, sala, kusina at kuwarto. Sa Director, piliin ang **Open sequence** at buksan ang [Homes.json](director/examples/Homes.json) para mapanood ang apat na bahay sa iisang 16:9 sequence.

| Preset | Mga detalye |
| --- | --- |
| Simple House | Sahig na kahoy, sala na may teal na sofa, hapag-kainan at kuwartong may hinabing runner |
| Bahay Kubo | Nakataas na sahig, tatlong baitang, sawali, bubong na pawid at mga bilao |
| Mountain Cabin | Kahoy na dingding, fireplace, upuan sa tabi ng bintana at reading lamp |
| Studio Apartment | Tile, kahoy na divider at mesa na may computer. Ang ikalawang palapag ay panlabas na detalye lang. |

Pindutin ang **Porch**, **Door**, **Living room**, **Kitchen** o **Bedroom** para pumili ng anggulo. Sa apat na bahay, puwedeng lumipat sa **Walk** mula sa kasalukuyang punto ng camera route. Sa **Walk** at **Fly**, puwedeng baguhin ang ilaw nang hindi bumabalik sa simula.

Gawa sa code ang mga texture at geometry. Nagbabago ang laki ng pattern ayon sa sukat ng surface. Nakikita sa malapitan ang relief sa kahoy, tela, bato at dingding. May gumagalaw na dahon ng niyog, damo at tubig. Ang mga preview PNG ay software render ng geometry. Sa WebGL makikita ang aktuwal na shading, galaw at reflections.

## Subukan ang ruta

1. Sa **House to sea**, panatilihin ang seed na **42**, piliin ang **9:16** o **16:9** at pindutin ang **Play**. Pindutin ang ↺ para bumalik sa umpisa.
2. Sa 30 segundo, dadaan ang camera sa bahay, pinto, kalsada, tulay, bundok at dalampasigan. Magtatapos ang kuha sa bangka at parola. I-drag ang slider o pindutin ang pangalan ng bahagi para tingnan ang isang frame.
3. Pumili sa **Lighting** at **Weather**. Ang **New seed** ay nagbabago ng layout. I-save ang numero para maulit ang tanawin. Pareho ang pangunahing ruta at mga landmark sa bawat seed.
4. Gamitin ang **Export PNG** para sa kasalukuyang frame. Hanggang 1920 pixels ang mahabang gilid. Sa maliit na screen, pindutin ang **Browse** para lumabas ang listahan.
5. Sa `tools/Director.html`, gamitin ang **Open sequence** at piliin ang [World.json](director/examples/World.json) para sa parehong 30-second route sa portrait format. Ang **World route (no lead)** ay para sa environment shot. Pumili ng **Cast route** o **Follow** para isama ang character. Ang lumang sequence na walang world ay gumagamit ng Station.

## Malayang paggalaw

- **Walk** ang gamit sa sahig at lupa. Mag-drag para lumingon. Gumamit ng WASD, arrow keys o on-screen pad. Sa bahay, lumapit sa hagdan sa kanan at humarap sa dingding na may pinto para makaakyat. Ang Connected rooms, Hallways, Floors at Staircases ay magkakaibang ruta sa bahay na may dalawang palapag. Ang mga karaniwang gusali sa labas ng mga bahay na ito ay panlabas na set.
- **Fly** ang gamit sa pagtingin mula sa itaas o ilalim. Pindutin ang Q at E o ang minus at plus para bumaba at tumaas. Malayang dumadaan ang camera sa geometry sa mode na ito. Sa space, floating islands, open sea, underwater, reef at volcanic landscape, gamitin ang Fly o Camera route.
- **Light**, **Standard** at **High** ang may 9, 25 at 49 na aktibong tile. Sa Standard at High, may directional shadows. Habang tumatakbo ang ruta, unti-unting naghahanda ng mga tile para sa susunod na bahagi. Kung mabagal ang device, piliin ang Light.

## Mga ID para sa Director at Three.js

| Kategorya | Mga ID |
| --- | --- |
| Featured | `journey` |
| Nature | forest, jungle, mountains, hills, waterfalls, rivers |
| Desert | sandDunes, oasis, canyon, rockyDesert |
| Ocean | openSea, underwater, coralReef, beach, island |
| Urban | city, downtown, residentialArea, slums |
| Rural | harvestCheckpoint, gravelCheckpoint, gravelRun, village, farmland, riceFields, countryside |
| Snow | snowyForest, frozenLake, glacier |
| Tropical | philippineProvince, coconutPlantation, coastalVillage |
| Historical | medievalTown, ancientCivilization, oldVillage |
| Fantasy | floatingIslands, magicalForest, enchantedKingdom |
| Science fiction | futuristicCity, alienPlanet, space |
| Underground | cave, mine, tunnel, sewer |
| Disaster | floodedTown, ruinedCity, volcanicLandscape |
| Interior | simpleHouse, bahayKubo, mountainCabin, studioApartment, connectedRooms, hallways, floors, staircases |

Para sa character shot sa Director, puwedeng gamitin ang sumusunod na JSON sa loob ng `shots` array ng isang v2 sequence.

```json
{
  "world": "philippineProvince",
  "seed": 42,
  "actor": "nico",
  "action": "walkTravel",
  "camera": "follow",
  "duration": 3,
  "framing": "full",
  "travel": [2, 0]
}
```

## Paggamit sa code

Sa project root, gumamit ng Three.js r186. Nasa Y ang taas at papunta sa negative Z ang pangunahing direksiyon.

```js
import { createWorld } from './world/engine.mjs';
import { viewAt } from './world/routes.mjs';
import { worldFinish } from './world/finish.mjs';

const finish = worldFinish(renderer);
renderer.shadowMap.enabled = true;
const world = createWorld({ preset: 'journey', seed: 42, radius: 2, shadows: true });
scene.add(world.root);
scene.fog = world.fog;

function frame(seconds, aspect) {
  const u = Math.min(1, Math.max(0, seconds / world.model.routeSeconds));
  viewAt(world.model, u, aspect, camera);
  world.update(camera.position, seconds, u);
  finish.render(scene, camera, world.lighting);
}

// Kapag tapos na ang scene
function closeWorld() {
  scene.fog = null;
  world.dispose();
  finish.dispose();
}
```

- Isang `worldFinish(renderer)` lang ang kailangan sa bawat renderer. Kapag lumipat ng preset, ipasa ang `world.lighting` ng bagong world. Tawagin ang `finish.clearMaps()` kapag naibalik ang WebGL context, at ang `finish.dispose()` kapag tapos na sa renderer.
- Ang `world.update(position, seconds)` ay naglo-load at nag-aalis ng mga tile ayon sa lokasyon ng camera. Bawat tile ay 32 × 32 world units. Walang kailangang naka-save na mapa. Panatilihin ang absolute X at Z sa ilalim ng 1,000,000 para sa precision. Ang `world.prepare(nextPosition)` ay opsyonal na paghahanda ng isang tile kada tawag.
- Opsyonal ang ikatlong parameter ng `world.update(position, seconds, u)`. Sa `gravelRun`, ipasa ang parehong `u` mula 0 hanggang 1 sa `viewAt` at `update` kapag binago ang haba o direksiyon ng shot. Kung walang `u`, susundan ng truck ang default na 12 segundo.
- Ang `world.ground(x,z,feetY)` ay nagbabalik ng taas ng lupa, sahig o hagdan. Ang `world.walk(feet,dx,dz)` ay nagbabalik ng bagong Three.js Vector3. Gamitin ang dating taas ng paa sa hagdan. Ang `world.blocked(x,y,z,radius,height)` ay sumusuri sa mga nakarehistrong harang. Ang `world.site(x,z,radius)` ay nagbabalik ng footprint na may `base` o `null` kapag may harang, daan, tubig o sobrang tarik. Tawagin muna ang `update` para sa bahaging susuriin.
- Ang mga harang ay simpleng volume para sa pangunahing istruktura, kasangkapan, puno, bato at rail. Dekorasyon ang maliliit na bagay. Suriin ang custom travel at camera para sa posibleng clipping. Walang awtomatikong pagliko ang authored shot ng character kapag may nakaharang.
- Ginagawa ng seed ang terrain, detalye ng texture at placement. Nakapirmi ang disenyo ng mga pangunahing gusali at hero landmark. Ang House to sea ang nagdurugtong ng maraming lugar sa iisang ruta. Ang pagpili ng ibang preset ay maglo-load ng ibang environment.
- Pagkatapos baguhin ang source, patakbuhin ang `npm run build` at `npm test` sa `Animation-Studio-V2`. Gamitin ang `node offline-setup.mjs` kung kailangang ibalik ang naka-bundle na Three.js.
