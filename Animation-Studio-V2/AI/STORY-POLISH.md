# Story Polish v1 para sa AI agent

Nasa [Cutout Depth](CUTOUT-DEPTH.md) ang paghiwalay ng `headTurn`, `nod` at `bodyTurn`, pati ang pag-diagnose sa mga `cutout` finding bago mag-export.

Magsimula sa [START-HERE](START-HERE.md) at sundin ang [anim na phase](WORKFLOW.md). Ang tanging template ng bagong kuwento ay [Episode-Flow](../Episode-Flow/README.md). Panatilihin ang `stability: {version: 1}` at `polish: {version: 1, wind: .22, characters: 'hybrid', cutout: { version: 1 }}` sa main.mjs. Ang lumang episode na walang polish ay patuloy na gumagamit ng dating behavior. Huwag baguhin ang orihinal na presets o lumang episode. Ang mga diagnostic frame ay patunay ng tests at hindi reference ng susunod na kuwento.

Nasa [Hybrid 2.5D](HYBRID-CHARACTERS.md) ang pagpili ng costume, `bodyTurn`, mga visual attachment at tests ng bagong rig.

## Mabilis na paghahanap

Patakbuhin sa Animation-Studio-V2. Sa resulta, basahin ang ID, source, anchors, `polish.use` at `polish.check` kung mayroon. Nasa [visual catalog](../Previews/index.html) din ang mga tagubilin.

```sh
npm run find -- "hawakan ang pintura" --category=actions
npm run find -- "buhatin ang mabigat" --category=actions
npm run find -- "magbuhos ng tubig" --category=actions
npm run find -- "reaksyon ng mga bisita" --category=formations
npm run find -- "painting" --category=props
npm run find -- "pagsusuri ng ebidensiya" --category=cameras
```

## Aling file ang gagalawin

| Lokal na module | Ano ang ilalagay |
|---|---|
| environment.mjs | World, ilaw, weather, props, floor, surface, local anchors, physical mass at state |
| choreography.mjs | Cast, temperament, mata, dialogue, reactions, kilos, grip, handoff, epekto at pagbawi |
| camera.mjs | Isang motivated path, holds, required subjects at measured insert. Sundin ang [Camera Stability](CAMERA-STABILITY.md). |
| main.mjs | Episode clock, captions, audio timing, polish settings, blueprint at direct callback |

## Blueprint na nasusukat

Sa Phase 2 kunin ang eksaktong salita at oras mula sa voice-over. Sa Phase 3 hanapin ang tunay na surface, sukatin sa lokal na space ang anchor, alamin kung abot ng kamay at tingnan ang harang. Sa Phase 4 isama ang mga ito sa shot plan. Humingi ng approval sa buong blueprint bago magsimula ng bagong episode.

Sa bawat mahalagang beat, isulat ang pagkakasunod na **tingin → paghahanda → kilos → contact → nakikitang resulta → reaksiyon → settle**. Itala kung anong prop, bahagi, estado at ekspresyon ang dapat makita at gaano katagal. Kung kulang ang model, idagdag muna sa lokal na episode ang totoong geometry, anchors at collision data. Sundin ang [physics guide](../PHYSICS.md).

Halimbawa ng mga field sa episode na may kasalukuyang painting na tinawag na art. Ang `paint` ay dapat nakarehistro sa `physical.anchors` ng art sa nasukat na posisyon sa harap ng larawan. Iayon ang clip at oras sa sariling voice-over. Hiwalay ang camera markers at actions.

```js
const action = {
  time: .6, actor: 'nico', action: 'reach', target: 'art',
  anchor: 'paint', hand: 'R', duration: 2, trace: '#1888df', traceDuration: 2
}
const caption = {
  time: 0, duration: 3, text: 'Hinawakan niya ang basang pintura.', highlight: 'pintura'
}
const beat = {
  time: 1.5, until: 1.8,
  needs: [{ id: 'art', anchor: 'paint', part: 'Trace paint',
    touchBy: 'nico', hand: 'R', inFrame: true }]
}
```

- Ilagay ang action sa sequence, caption sa captions at beat sa blueprint. Ang `time` ay segundo. Kung walang `until`, eksaktong oras lang ang susuriin. Kung mayroon, susuriin ang buong interval hanggang bago ang dulo, pati ang mga frame sa loob.
- Opsyonal sa beat ang `clip` na ID ng narration o dialogue at `line` na salitang dapat nasa kasalukuyang caption. Sa caption, ang `clip` ay **index** sa audio array. Ang oras nito ay relative sa clip. Sa blueprint, absolute ang oras. Kapag eksakto ang timing ng salita, gumamit ng magkakahiwalay na phrase mula sa recording. Tantiya batay sa bilang ng salita ang automatic split. Walang automatic transcription o paghuhusga sa kahulugan ng script.
- Sa `needs`, ilagay ang eksaktong `id`, at piliin ang angkop na `type`, `action`, `emotion`, `phase`, `state`, `heldBy`, `inFrame`, `anchor`, `part`, `touchBy` at `hand`. Ang part ay pangalan ng aktuwal na node sa model. Sa emotion, itapat sa oras na nangingibabaw na ang bagong ekspresyon. Sa custom direct, panatilihing tugma ang actor options sa aktuwal na pose.
- Ang `touchBy` ay nangangailangan ng anchor at kamay na L o R. Ang kamay ay dapat nasa loob ng .055 m ng anchor. Sukatin sa aktuwal na set at lapitan muna kung malayo. Ilagay sa gitnang 40–68% ng reach ang mahalagang contact. Ang trace ay opsyonal para sa pintura sa lokal na +Z surface. Ipinapakita ang pintura sa surface, saka sa kamay mula 45% ng duration. Kung walang traceDuration, nananatili sa kamay hanggang sa dulo. Huwag gamitin sa ordinaryong paghawak.
- Gamitin ang `heldBy` sa tuloy-tuloy na grip at pagkatapos ng give na may handoff. Para sa pickup, landing o bitaw, suriin ang magkabilang panig ng contact. Huwag gumamit ng ad hoc na per-frame pagbabago sa ownership o scale.

## Galaw, crowd at kapaligiran

- Ang character ay 2.5D at front-facing. Pumili ng `temperament` na quiet, steady o bold para sa tindi ng paghahanda, head tilt at expression. Gumamit ng lookAt, gaze, emotion, fade, reactions at phonemes kung naaayon. Sa precision reach, nauuna ang tingin ng hanggang .18 s. Masusunod ang tahasang gaze o lookAt sa mismong action.
- Gamitin ang `physical.mass` para sa effort sa pag-angat at grip. Nasa 10 kg ang maximum visual effect. Hindi nito awtomatikong binabago ang action. Gumamit ng dalawang kamay kapag kailangan. Ang `pour` ay nangangailangan ng dalawang magkaibang vessel na may fill na 0–1. Tiyakin ang kapasidad at ilagay sa mas mababang posisyon ang receiving rim. Fraction ng fill ang amount. Visual approximation ang agos.
- Sa crowds puwedeng gamitin ang `{id:'guests',formation:'groupReaction',count:5,at:origin,time:2,lookAt:'nico',response:'surprise'}`. Sukatin ang origin sa sahig. Maglaan ng puwang para sa isang hakbang paatras, at oras para sa pinakamahuling reaksiyon. Para sa kalye, piliin ang streetPedestrians at gumamit ng sasakyang may sariling move at duration. Suriin ang daan, overlap at visibility. Walang awtomatikong paglalagay ng extra.
- Ang `polish.wind` ay 0–1 para sa suportadong foliage batches at curtain. Default .22, o .63 sa wind at storm. Gamitin ang mga water preset, steam, smoke, dust at splash kung may pisikal na pinagmulan. Pumili ng foreground, gitna at background na maglilinaw ng kuwento. Gamitin ang states tulad ng wet, worn, dusty at polished sa nararapat na bagay.
- May contact shadows para sa paa at maliliit na props malapit sa sahig. May proteksiyon ang mukha sa ambient occlusion at blur. Gumagamit ng 4× MSAA kapag sinusuportahan. Sa detailInsert, default .28 ang aperture. Itakda sa 0 kung kailangang malinaw ang buong lalim. Tingnan ang rendered details at mga anino.

## Mobile at delivery

Hanggang 8 salita at dalawang linya bawat portrait phrase. Gumamit ng maikling highlight na nasa caption. Minimum 3% ng taas ng frame ang font. Iwasan ang mabilis na pagbasa na lampas 4.5 salita/s. I-review sa aktuwal na laki ng cellphone ang caption, mukha, kamay, props at app margins. Iwasan ang pabago-bagong slot.

```sh
npm run check:catalog
npm run check:story -- Episode-Name
node build-episode.mjs Episode-Name
```

Kasama sa check:story ang Physics, Animation, Camera Stability at `polish.findings`. Basahin ang frame, time, id, measured at repair. Ayusin ang lahat ng CRITICAL, ulitin ang apektadong frames at ang buong timeline. Suriin ang WARNING kasama ang rendered Look Check sa napiling resolution. I-check ang tunay na audio, headroom, contacts, occlusion, continuity ng exposure, shadows at saturation. Kailangan ang visual review dahil sample-based ang Look Check at hindi nito nababasa ang kuwento.

Kapag iisang external camera parameter lang ang binago, tawagin ang `session.invalidateCameraPlan(time)` para muling kalkulahin ang buong magkakaugnay na take sa pagitan ng cuts. Kung may ibang apektadong take, i-invalidate din ito. Sa pagbabago ng sequence, props, caption o setup, i-reload ang episode. Mas maliit ang preview habang nagda-drag. Ibalik sa final format at ulitin ang check bago mag-export.

Tingnan ang [diagnostic contact sheet](../Camera-Presets/Review/story-polish.jpg) para sa sample ng grip, reaction at precision reach.
