# Hybrid 2.5D na character

Ang [Cutout Depth V2](CUTOUT-DEPTH.md) ay may iisang dark backing na sumusunod sa panga at mas banayad na gilid sa damit. Sa `headTurn` lang gagalaw ang ulo nang hiwalay sa katawan.

Sa bagong code-driven episode, panatilihin ang `stability: { version: 1 }` at `polish: { version: 1, wind: .22, characters: 'hybrid', cutout: { version: 1 } }` sa [main.mjs](../Episode-Flow/main.mjs). Naka-on na ito sa template. Ang mga naunang episode na walang `polish.characters` ay gumagamit pa rin ng classic rig.

[Front at turn](../Previews/Hybrid.jpg) · [28 character](../Previews/Hybrid-Cast.jpg) · [26 costume](../Previews/Hybrid-Costumes.jpg) · [Mga frame ng contact test](../Previews/Hybrid-Motion.jpg)

## Hanapin at piliin

Sa studio folder, hanapin ang model at costume nang magkahiwalay. Sa resulta, tingnan ang `hybrid.parts`, hugis at preview. Nasa [offline catalog](../Previews/index.html) din ang mga ito.

```sh
npm run find -- "mekaniko liyabe" --category=characters
npm run find -- "pormal na kurbata" --category=costumes
npm run find -- "inhinyero" --category=costumes
```

Sa Phase 3, itala sa blueprint ang ID, damit, silweta, prop na hinahawakan, kamay, oras ng paglingon at dapat makitang resulta. Sa Phase 4, i-check ang pose sa [camera plan ng user](CAMERA-PLAN.md). Hintayin ang approval bago gumawa ng kuwento.

## Ilagay sa choreography.mjs

Halimbawa ng actor at mga cue para sa isang nakatayong mekaniko. Iayon ang oras, posisyon at dahilan ng kilos sa aprubadong episode. Isama ang actions sa sequence kasama ng camera markers. Ang mga oras ay segundo.

```js
export const characters = [
  { id: 'lead', model: 'sol', costume: 'original', temperament: 'steady' },
]

export const actions = [
  { time: 0, actor: 'lead', action: 'listen' },
  { time: 1.2, actor: 'lead', bodyTurn: .65, emotion: 'surprised', fade: .5 },
  { time: 2.4, actor: 'lead', bodyTurn: 0, fade: .42 },
]
```

| Field | Kailan gagamitin |
|---|---|
| `model` | Piliin sa [characters](../Catalog/characters.json). Ang ID ng actor ay puwedeng iba sa model. |
| `costume` | Ang `original` ang sariling damit ng model o robe ng portrait. Kapag pumili ng [ibang costume](../Catalog/costumes.json), iyon ang papalit sa damit at sa nakasabit nitong detalye. |
| `bodyShape` | Awtomatiko batay sa model at costume. Opsyonal ang `regular`, `slim`, `wide`, `heavy`, `child`, `dress`, `coat`, `uniform` o `elderly`. Hugis lang ng torso ang binabago nito. Pumili rin ng angkop na model at sukat. |
| `detail` | `hero` ang default. Gamitin ang `crowd` sa malalayong extra. Awtomatiko ito sa generated crowds. Mas maliit ang texture at mas kaunti ang polygons sa katawan at limbs. |
| `bodyTurn` | Cue mula −1 hanggang 1 sa lokal na direksiyon ng character. Positibo ang kanan sa normal na front pose. Baligtad kapag mirrored. Zero para bumalik sa gitna. |
| `fade` | Tagal ng paglingon, default .46 s at minimum .24 s. May kaunting kasunod na galaw ang accessory. Kapag may bagong cue habang lumilingon, nagpapatuloy sa kasalukuyang pose. |
| `lookAt`, `gaze` | Masusunod ang tahasang eye target o gaze. Kung wala, nauuna ang mata sa ulo, saka ang torso at accessory. |

## Panatilihin ang contact at mukha

- May sariling kurba ang katawan at hanggang 25° ang lokal na paglingon. Hanggang 15° ang head yaw sa Cutout Depth at 11° sa dating Hybrid. Mananatiling kita ang mukha habang umiikot ang camera. Para sa normal na usapan, simulan sa `bodyTurn: .3` hanggang `.6`. Iwasang baguhin ang rotation ng root kada caption.
- Panatilihin ang kasalukuyang shoulder, neck, hand at foot joints. Sa custom pose, ipasa muli ang `...row.options` tulad ng [ringBell](../Episode-Flow/choreography.mjs). Gamitin ang episode time para pareho ang resulta kapag nag-seek at nag-export.
- Ang butones, tahi at bulsa ay nasa texture. Ang `row.actor.garment.anchors` ay Map ng hiwalay na visual parts. Halimbawa, `anchors.get('wrench')` sa original na Sol, `bag` kay Timo, `camera` kay Mina at `tie` o `chain` sa businessSuit. Ang mga pangalan sa scene ay gaya ng `Garment wrench`.
- Kung kukunin ang kasangkapan, sukatin ang local grip at gumamit ng hiwalay na physical prop sa [physics workflow](../PHYSICS.md). I-sync ang visibility ng dekorasyon at prop sa eksaktong contact. Walang automatic ownership o collision ang dekorasyon. Suriin ang magkabilang panig ng bitaw.
- Sa direktang paggamit ng rig, `createCharacter('sol', { style: 'hybrid', cutout: { version: 1 } })`, pagkatapos ay `animate`, `faceCamera` at `dispose` kapag tapos na. Ang code-driven studio ang nagdaragdag ng headgear, extras at scene checks sa pamamagitan ng production runtime.

## Review bago mag-export

Patakbuhin ang `npm run check:story -- Episode-Name` gamit ang aktuwal na direct callback. Tingnan ang frame, actor, sukat at repair sa `polish.findings`. Kasama ang pagsusuri ng silhouette, ink shell, UV bounds, matte material, accessories, rotation, mata, grip, kamay at braso, biglaang pagbabago at laki sa cellphone. Ayusin ang critical findings at ulitin ang check.

Sa rendered Look Check, repasuhin ang dalawang mata, edge ng damit, linya ng kamay at kalinawan ng prop sa 9:16. Subukan ang frontal, mirrored at pahilis na anggulo, mga cut, rewind at lighting ng eksena. Ang checks sa UV, silhouette at braso ay mga sukatan sa geometry. Kailangan pa rin ang visual review para sa flicker, tagos, maliliit na detalye at eksaktong kapal ng linya.

Kapag binago ang mismong character library, gamitin ang `npm run preview:characters` sa lokal na Chromium o Edge, saka `npm run catalog`, `npm run check:catalog` at `npm test`. Puwedeng ituro ang `BROWSER_PATH` sa naka-install na browser. Ang contact sheets ay pang-review lamang.
