# Mga object preset sa Three.js

Magsimula sa [visual catalog](../Previews/index.html) o sa [kumpletong object index](../Catalog/objects.json). Piliin ang `props` para maisama ang dating library. Para sa expansion, tingnan ang [contact sheet na may 150 ID](../Previews/Objects.jpg) o pumili ng grupo sa dropdown. Magkakaiba ang zoom ng mga thumbnail.

```sh
npm run find -- "larawan ng pamilya" --category=props
npm run find -- --group="Wall art"
npm run --silent find -- "sirang upuan" --group=Disaster --json
npm run --silent find -- --category=props --all --json
```

## Mga grupo sa expansion

Para sa AI, basahin ang `categories.props.groups` sa [PRESET-INDEX.json](PRESET-INDEX.json) para makita agad ang mga ID sa bawat grupo. Gamitin ang `categories.props.file` para sa buong library at detalye ng bawat prop.

| Grupo | Halimbawa ng ID | Source |
| --- | --- | --- |
| Wall art | painting, familyPortrait, pictureFrame, abstractPainting, poster, vase | [Art](../production/object-art.mjs) |
| Art supplies | canvas, easel, paintbrush, paintRoller, palette | [Art](../production/object-art.mjs) |
| Living room | wallShelf, coffeeTable, carpet, chandelier | [Home](../production/object-home.mjs) |
| Bedroom | wardrobe, dresser, bedsideTable, alarmClock | [Home](../production/object-home.mjs) |
| Bathroom | shower, toilet, bathtub, bathroomMirror | [Home](../production/object-home.mjs) |
| Kitchen | knifeSet, spiceRack, whisk, strainer | [Work](../production/object-work.mjs) |
| Office | printer, folder, clipboard, scissors | [Work](../production/object-work.mjs) |
| School | schoolDesk, notebook, blackboard, globe | [Work](../production/object-work.mjs) |
| Street | bench, streetlight, mailbox, trafficLight | [City](../production/object-city.mjs) |
| Historical | antiqueChest, hourglass, quill, scroll | [City](../production/object-city.mjs) |
| Construction | scaffolding, hardHat, wheelbarrow, spade | [City](../production/object-city.mjs) |
| Storytelling | photograph, diary, letter, weddingRing | [Story](../production/object-story.mjs) |
| Electronics | tablet, radio, projector, cctvCamera | [Story](../production/object-story.mjs) |
| Nature | flowerArrangement, rose, branch, fallenLog | [Outdoors](../production/object-outdoors.mjs) |
| Disaster | brokenChair, shatteredWindow, damagedPipe, crackedWall | [Outdoors](../production/object-outdoors.mjs) |

## Pagkabit sa episode

1. Piliin ang eksaktong `type` mula sa catalog. Magbigay ng hiwalay na `id` sa bawat instance. Itala sa blueprint ang laki, suporta, galaw at may hawak. Kung bahagi ng set ang isang dekorasyon, gumamit ng standalone prop para sa interaksiyon at iwasan ang dobleng geometry.
2. Basahin ang `sizeM` bilang lapad, taas at lalim sa metro sa unang pose bago i-scale. Ang `placement` ay mungkahi. Sukatin ang target at subukan ang clearance sa buong galaw. Ang orientation ay +Y pataas at +Z harap. Ang `obb` ay isang kahon sa panimulang pose. Para sa pinto, drawer at daanan, sukatin din ang saklaw kapag bukas. Mga panimulang halaga ang mass at friction.
3. Gamitin ang `anchors` para sa suporta at hawak. Ang `joints` ay mga bahagi ng modelo. Ang mga orasan ay sumusunod sa oras. Para sa ibang gumagalaw na bahagi gaya ng takip, gamitin ang cue na `value` mula 0 hanggang 1. Ang `phases` ay eksaktong pangalan ng mga state. Tingnan ang `actions` at ang mga requirement ng napiling kilos bago ikabit ang espesyal na interaksiyon gaya ng paghiwa.
4. Sa [Episode-Flow](../Episode-Flow/README.md), gamitin ang JavaScript modules para sa mga prop at galaw. Panatilihin ang parehong instance sa bawat shot. Sundin ang [physics workflow](../PHYSICS.md) at sukatin ulit pagkatapos ng anumang adaptation.

Halimbawa ng lokal na socket sa `crackedWall` sa default scale. Sinusukat ang hook mula sa sariling origin ng modelong ito. Palitan ang socket at sukat kapag ibang pader ang gamit.

```js
const props = [
  { id: 'support', type: 'crackedWall', physical: { anchors: { hook: [0, 0.85, 0.094] } } },
  { id: 'art', type: 'painting', place: { relation: 'attached', target: 'support', anchor: 'hook' } },
];
const sequence = [
  { time: 1, actor: 'art', phase: 'cracked' },
  { time: 2, actor: 'art', phase: 'broken' },
];
```

Para buhatin ang frame, gamitin ang `carry` na may target na `art`. Ang `grip` ang gitna ng `leftGrip` at `rightGrip`. Sukatin ang abot ng aktor bago ang pickup. Ang `release` ay nagsisimula sa hawak na pose. Kung dapat mabasag sa tiyak na beat, ilagay ang `broken` cue sa nasukat na impact. Para sa malayang pagbagsak mula sa unang frame, gumamit ng nakataas na prop na may `physical: { kind: 'breakable', breakSpeed: 1 }` at walang mount. Kapag lumampas sa threshold ang impact, makikita ang sirang frame. Nananatiling bahagi ng prop ang mga piraso.

## Pagpapalit ng larawan

Ang `painting`, `familyPortrait`, `pictureFrame`, `abstractPainting`, `poster`, `photograph` at `canvas` ay may `image` anchor. Gamitin ang `artwork.width` at `artwork.height` sa catalog para sa aspect ratio. Sa episode code, ipasa ang nakahandang lokal na Three.js texture ng user sa `frame.items.get('art').asset.setArtwork(texture)`. Gamitin ang `setArtwork(null)` para ibalik ang orihinal. Ang may-ari ng texture ang tatawag sa `texture.dispose()` pagkatapos ng huling paggamit. I-bundle sa episode ang data kung kailangan sa standalone playback.

## Pagdagdag sa library

Piliin ang angkop na module sa itaas. Gamitin ang [shared geometry at anchors](../production/object-kit.mjs) at isang natatanging ID na may Filipino at English keywords. Idagdag lang sa [object pack](../production/object-pack.mjs) ang import kung bagong module. Para sa bagong prop o nabagong geometry, patakbuhin ang `npm run preview:objects` gamit ang Edge sa Windows o itakda ang `BROWSER_PATH` sa lokal na Chromium executable. Saka gamitin ang `npm run catalog`, `npm run check:catalog` at `npm test`. Suriin ang contact sheet at ang aktuwal na episode.
