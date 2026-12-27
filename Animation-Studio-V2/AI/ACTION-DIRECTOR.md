# Action Director V3 · workflow v33

Mula sa [START-HERE](START-HERE.md), gamitin ang [template ng action map](../Episode-Flow/action-map.mjs). Isang requirement bawat mahalagang kilos. Ihiwalay ang ebidensiya ng kilos sa pagkakaroon ng actor o prop.

## 1–2 · Mula sa voice-over

Patakbuhin ang `npm run check:catalog` at `npm run find -- "hablutin ang damit" --category=recipes`. Sa bawat parirala, tukuyin ang gumagawa, target, kilos at resulta. Makinig sa mismong audio. Itala ang oras ng diin. Lagyan ng TANTYA sa sourceLine ang phrase timing na walang word timestamps. Hatiin ang “ikandado at buhatin” sa lock, lift, carry at putDown. Idokumento ang babala, negation, flashback, hypothetical, dialogue at iniisip sa `notes` na may sourcePhrase, actionCategory at reason. Huwag magpasalpok ng bangka sa linyang babala lang.

## 3–4 · Blueprint bago code

Kopyahin ang row na ito bawat beat at ipaapruba ang kumpletong bersiyon kasama ng camera plan ng user. Walang reference video.

| ID, salita at oras | Actor → target | Handa → contact → resulta | Patunay sa telepono |
|---|---|---|---|
| stop, “grabbed”, 28.64–30.10 | mayor → keeper, coat, R | Hakbang, kapit, hila, pag-atras, bitaw | Magkasama ang kamay at damit, gumalaw ang balikat at tumigil ang keeper |

Sukatin sa lokal na set ang abot, daan, tubig, apakan at espasyo ng grupo. Kapag kapos ang oras, imungkahi ang cut sa gitna ng paglalakad na tuloy ang grip. Ipaapruba muna ang pagbabago. Ilista ang bawat mahalagang ID sa `actionMap.required` at sa `actions`. Panatilihin ang listahang ito sa aprubadong blueprint kahit nagbago ang choreography.

## 5 · Kilos

Sa `action-map.mjs` gamitin ang version 3. Bawat beat ay may actionId, actorId, verb, sourcePhrase, startTime at endTime sa segundo. Tingnan ang [schema](../production/action-map.mjs) para sa buong listahan. Para sa object o tao ilagay ang targetId, targetAnchor at hand. Ang coat at collar ay batay sa balikat, ang wrist sa kamay. Magbigay ng lokal na named part para sa natatanging geometry. Gumamit ng requiredReaction para sa ID ng tumutugon, members para sa grupo, count para sa signal, dependencies para sa naunang aksyon, at persistUntil para sa huling oras ng pagpapanatili. Ang requiredMovement ay metro. Ang impactTime ay para sa nasusukat na event, default tolerance 0.15 s. Itugma ang clip sa audio cue. Iwasang magtakda ng impact sa isang paliwanag lang.

Ang requiredStateBefore at requiredStateAfter ay on/off visibility o tunay na estado ng item. Gumamit ng part para sa umiikot na lever, flame o nabiyak na panel. Itala sa requiredEvidence ang dapat tingnan ng reviewer. Kung aprubadong wala sa kuha, kailangan ang offscreenReason. Sa stillness, ilagay ang actorId, startTime, endTime at reason. Gumamit ng contexts na may parehong oras at actorId at mode na quiet, listen, fear, anger, tired, storm o carry. Huwag maglagay ng ingay para itago ang nakapirming karakter.

### Pag-wire ng recipe

Sa choreography ng bagong episode, i-import mula sa `../production/action-recipes.mjs`. Ang recipes ay pinagsamang cues, hiwalay sa mga pangalan ng raw action. Ang target, to at joint ay dapat galing sa nasukat na set.

```js
import { performRecipe, groupCues, driveFeature } from '../production/action-recipes.mjs';
const lift = performRecipe('heavyLift', {actor:'keeper', target:'barrel', time:2, duration:2});
const path = performRecipe('heavyCarry', {actor:'keeper', target:'barrel', time:4, to:landing});
const crowd = groupCues('surround', routes, 12);
const stop = performRecipe('coatGrab', {actor:'mayor', target:'keeper', time:8, duration:1.6});
// In direct(), after resolving each independent child mesh
driveFeature('hullSplit', leftPanel, time, {start:16, side:-1});
driveFeature('hullSplit', rightPanel, time, {start:16, side:1});
```

Para sa buong pag-angat, pagdala at pagbaba, gamitin ang `carrySequence({id,actor,target,to,landing,time,sourcePhrase})`. I-merge ang sequence sa cues at ang actions at required sa blueprint. Sukatin muna ang taas ng grip, abot, ruta at destination support. I-test at i-calibrate bago aprubahan ang kilos.

Ilagay sa sequence ang cues ayon sa oras. Ipares ang coatGrab sa aktuwal na action map na may verb grab at targetAnchor coat sa parehong oras. Maglapit muna sa abot ng braso. Ang two-hand carry ay nangangailangan ng tunay na grip at physical.mass. Sukatin ang magkabilang grip. Ilapit muna ang mga kamay sa prop bago ang pag-angat. Ipagpatuloy ang hawak hanggang putDown o release. Sa groupCues, bawat route ay may actor, to, delay, duration at opsyonal na lookAt at emotion. I-check ang banggaan ng bawat ruta. Sa changeDirection, magbigay ng dalawang waypoint.

Sa feature recipe, gamitin ang driveFeature sa hiwalay na child joint ng custom asset sa bawat seek. Ibigay ang start, duration, amount, axis, side at count kung kailangan. Para sa ignition, magkahiwalay ang mitsa at flame mesh. Para sa lock, iugnay ang bolt sa kamay. Para sa signal, gamitin ang tunay na ilaw o makinang na visual. Ang pose recipe lang ay hindi bubuo ng kulang na geometry, maglalagay ng seabed, o magdedesisyon ng ruta. I-animate ang kasunod na tugon at pagbawi. Kailangan pa rin ang Physics V2.

## 6 · Pagsusuri at delivery

1. `npm run check:story -- Episode-Name`. Tingnan ang actions.rows, warnings, complete at coverage. Para sa bawat action tingnan ang first contact, distansiya, visibility at naging resulta. Ayusin ang kulang na grip, maling timing at nawawalang resulta sa source.
2. Ilagay ang orihinal na lokal na audio na kapangalan ng cue ID sa tabi ng main.mjs. Huwag magdagdag ng hiwalay na audio timer o HTML audio element. Gamitin ang Load audio sa player. Pareho ang cue time para sa seek at playback. Silent ang PNG.
3. `node build-episode.mjs Episode-Name --diagnostic`. Buksan ang diagnostic.html sa 9:16. Patakbuhin ang Look Check. Sa Action Check pindutin ang finding o bawat isa sa limang silent stages. Panoorin din ang pagitan ng mga frame. I-review ang lahat ng warnings at reaksyon ng grupo. I-check lang ang nauunawaan kahit walang VO at captions. Ulitin nang may tunog at ihambing sa aprubadong shots.
4. Kapag pasado, pindutin ang Save review approval. Ilagay ang action-review.json sa episode folder. Patakbuhin ang `node build-episode.mjs Episode-Name`. Kapag binago ang module, audio o runtime, mag-review muli. Template demo ang Episode-Flow. Ang lumang episode ay LEGACY hanggang magkaroon ng aprubadong mapa. Bawal mag-deliver ng diagnostic o LEGACY bilang verified V3.
5. Sa final player ulitin ang checks, umalis sa silent view at suriin ang totoong export. Kopyahin sa Finished-Projects pagkatapos ng approval.

Sinusukat ang world transforms sa bawat frame, at sinisilip ang occlusion sa piling samples at sa paligid ng impact. Ang proxy ng katawan, grip at ray test ay may limitasyon. Tingnan pa rin ang tunay na silhouette, contact, bilang ng tao at kahulugan ng kilos sa render. Ang approval ay tala ng pagsusuri ng tao. Hindi ito awtomatikong pagkilala sa kuwento.
