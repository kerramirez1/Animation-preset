# Camera plan ng user · Workflow v33

**Ang user ang magbibigay ng camera plan. Hindi kailangan ng reference video.** Huwag humingi, maghanap o maghintay ng clip. Walang kailangang source file o video timecode. Kung tahasang nagbigay ang user ng karagdagang halimbawa para sa episode, gamitin lang sa tinukoy na detalye. Ang plano pa rin ang masusunod.

[Anim na phase](WORKFLOW.md) · [Prompt, opsyonal na template at mga talahanayan](CAMERA-PLAN-TEMPLATE.md) · [Stability](CAMERA-STABILITY.md) · [Connected](CONNECTED-CAMERA.md) · [Aerial](AERIAL.md)

## Phase 2–3 · Tanggapin at itapat sa kuwento

- Tanggapin kahit maaga, sa sariling salita, table o detalyadong spec. Huwag ipaulit. Kung wala pa pagkatapos ng voice-over at script, sabihin “Ipadala mo ang camera plan mo kahit per linya o sa sariling salita.” Tapusin ang independent audit at beat map. Hintayin ang plano bago pumili ng final set at staging.
- Script ang batayan ng kahulugan, recording ang oras, plano ng user ang direksiyon, at live studio ang batayan ng aktuwal na kakayahan at kalidad. Huwag umasa sa lakas ng waveform lang. Panatilihin ang mga source nang lokal.
- Itala ang bersiyon P01 at orihinal na shot IDs. Magtalaga ng S01 kung wala. Iugnay sa mga beat K01, K02 at sa aktuwal na salita, kilos o pause. Puwedeng maraming beat sa isang shot o maraming shot sa isang beat. Suriin ang puwang, overlap, duplikadong ID, magkasalungat na bilin at maagang reveal. Itala ang OPEN at itanong lang ang makaaapekto sa kuwento. Magmungkahi para sa kulang na teknikal na detalye.
- Gumamit ng segundo at mga frame mula zero. Sa `[start, end)` kasama ang simula at hindi kasama ang dulo. Sa 64.5 s × 60 fps, F0–F3869 ang 3,870 frame. Ang F3870 ang hangganan. I-convert ang plan fps sa segundo bago itapat sa export fps. Ipakita ang pagbabago ng tantiya sa aktuwal na oras ng VO. Ipaayos sa user ang banggaan ng dalawang naka-lock na trigger.

## Hangganan ng pagbabago

| Uri | Gagawin ng agent |
| --- | --- |
| LOCKED | Panatilihin ang layunin, emosyon at tindi, paksa, komposisyon, pagkakasunod, uri at direksiyon ng galaw, trigger, reveal, transition at anumang eksaktong itinakda ng user. |
| ADAPTIVE | Sukatin at iangkop ang mga hindi naka-lock na XYZ, taas, distansiya, vertical FOV, spline, easing, damping, clearance, anchor, blocking at tinatayang oras. Ipakita ang makabuluhang pagbabago at dahilan sa blueprint. |
| APPROVAL REQUIRED | Pagpalit ng pangunahing lugar, paksa, galaw, reveal o transition, pagtanggal ng galaw, paghati ng continuous take sa cuts, at paglabag sa LOCKED. Maglatag ng mga opsyon at epekto. Hintayin ang desisyon bago gamitin. |

Ang mga label at numerong ito ay mga tala sa chat o Markdown. Walang awtomatikong parser. Huwag gawing bagong cue field ang `trauma`, P01, approval o anumang hindi suportado ng schema.

## Phase 3 · Piliin ang lugar mula sa kailangang makita

Ihambing ang [mga set](ADAPTATION-RULES.md) sa pare-parehong ruta, pose at lente. Sukatin ang local anchors, abot, contact, swept path ng lente at near plane, foreground, gitna, likod, kisame, bubong, anino at labas ng set. Gamitin ang [REUSE, ADAPT, COMBINE o BUILD](CUSTOM-ASSETS.md). Ilista ang nawawalang bahagi at paraan ng pag-test.

Halimbawa, hanapin ang `painting`. May `image`, `grip`, `leftGrip`, `rightGrip`, `base` at `attachment` at mga state na `intact`, `cracked` at `broken`. Suriin nang hiwalay ang basang pintura, turnilyo, malinis na marka sa kahoy, likod, touch surface at natutunaw na print. Magplano ng lokal na geometry o state kung kulang. Huwag mag-imbento ng anchor o kopyahin ang XYZ sa ibang set.

## Phase 4 · Patunayan ang bawat shot bago humingi ng approval

1. Ilarawan ang simula, peak at landing. Ihiwalay ang eye, aim, lens at kilos ng actor. Tukuyin ang dapat manatiling kita, oras ng hold, galaw at settle, dahilan ng cut at minanang pose. Pumili sa [mga mode](CAMERA-STABILITY.md) at [mga preset](../Camera-Presets/STORY-CAMERA.md). I-check ang `direction.example` at schema. Itala ang custom path kung walang akma.
2. Suriin sa 9:16 ang aktuwal na vertical FOV, camera roll, panig ng tingin, mukha at outline ng 2.5D character, kamay, clue at captions. Target x 8–84%, y 10–79% mula sa kaliwa at itaas. Kung bottom 22% ang reserba, manatili sa ibabaw ng 78%. Sukatin ang buong bounds pati sa gitna ng galaw.
3. Pumili ng totoo at matatag na hold kapag tahimik. Walang minimum velocity o sapilitang 2–5% drift. Para sa sinadyang drift, ilagay ang axis, amplitude at base ng porsiyento, tagal, dulo at settle. Iisang cue para sa isang tuloy-tuloy na takbo. Walang reset sa caption o panibagong preno kada beat.
4. Sa ordinaryong strict checks, suriin ang [mga limitasyon](../production/stability-check.mjs) na 20 m/s, 85 m/s², pan 155°/s at lens 95°/s. Kalkulahin ang minimum na oras at aktuwal na peak pagkatapos ng easing at correction. I-check din ang partikular na rig. Huwag luwagan ang check para maipasok ang galaw.
5. Para sa planong may `trauma`, gabay lang sa intensiyon ang 0 sa usapan o clue, 0.05–0.15 banayad, higit 0.15 hanggang 0.30 maliit na impact, higit 0.30 hanggang 0.45 malakas, at higit 0.45 kailangang i-preview muna. Isalin sa maikling `impactShake` na may tiyak na seed, tagal, displacement at rotation. Suriin ang pagbabalik sa eksaktong pose nang walang natirang ugoy.
6. Sa [connected shots](CONNECTED-CAMERA.md), kailangan ang tunay na opening, socket o joint ayon sa rig. Sa wipe, sukatin ang pinangalanang opaque panel. Patunayan ang takip sa lahat ng sulok at nagbabagong pixel sa bawat sample ng edit, pati shutter samples kung mayroon. I-check ang bago, pagkatapos, ilaw at reverse seek. Hindi sapat ang translucent na tubig o blur. Kung walang takip, imungkahi ang bagong ruta o sadyang cut at ipaapruba.

### Halimbawa ng pagsusuri · Museum

Halimbawa lang ito ng pagsusuri sa isang plano. Hindi default ang mga shot, coordinate, effect o timing na ito. Sukatin muli sa napiling set.

| Beat | Hiling ng user sa halimbawang plano | I-check bago aprubahan |
| --- | --- | --- |
| K01 | Mula splash paatras, tilt sa orasan | Kita ang countdown. Walang nakatagong edit sa tubig lang. |
| K02 | Lateral truck sa pasilyo at push sa basang sulok | May totoong marka at sapat na laki sa phone. Nasusukat ang takip ng poste sa flashback. |
| K03 | Pabalik-balik na pan sa crowd at mabilis na pullback | Basahin ang bawat mukha. Sukatin ang preno at takip ng paddle sa wipe. |
| K04 | Ikot kasabay ng pangalawang buhos at tilt sa patak | Ihiwalay ang daan ng lens sa simulation ng tubig. Sundan ang matatag na anchor. |
| K05 | Mababang impact, lateral na hatak, punch sa director | Walang bangga sa sahig. Tuloy ang grip, may hangganan ang overshoot at may settle. |
| K06 | Dolly sa aisle, daliri, 180° orbit sa likod ng frame | Sukatin ang touch, likod at screws. I-preview ang buong orbit, mata, silhouette at wipe. |
| K07 | Macro sa print, crane-up at wide pullback | Buuin ang print state, backstage geometry at shadow coverage. Suriin ang paglipat sa K08. |
| K08 | Tilt sa pagbitaw, two-shot at huling hold | Tiyaking kita ang kamay, painting at director. Suriin ang exposure at dulo ng drift. |

**Dalawang sukat at isang transition na kailangang repasuhin**

| Hiling | Nasukat sa mungkahi | Iharap bago i-lock |
| --- | --- | --- |
| K07 → K08 mula [0, 4.2, 14.5] tungong [9.2, 1.15, 7.4] sa 16 frames @60 | 12.01 m sa 0.267 s, average 45.05 m/s. Sa 20 m/s kailangan ng hindi bababa sa 0.601 s bago ang easing. | Paikliin ang ruta o simulan nang mas maaga. Sukatin ang acceleration at landing. Ipaapruba ang anumang cut. |
| K08 eye [4.2, 1.9, 10.2], aim [4, 1.8, 2], vertical 52° | Sa 9:16 at walang roll, ang x ng painting [0, 1.9, 0], director [9.2, 1.55, 5] at kamay [9.5, 1.15, 5.5] ay humigit-kumulang −19.9%, 233.9%, 265.5%. Lahat nasa labas. | Subukang eye [13, 1.9, 9.5], aim [5, 1.8, 2.1]. X ≈ 29%, 73%, 69%. Kailangan pa ng bounds, clearance at visibility check. |
| Tubig bilang wipe | Maaaring kita pa rin ang edit sa likod ng tubig. | Ihiwalay ang splash effect sa solid na takip. Ipakita ang fallback at trade-off. |

Iharap ang buong B01 gamit ang [mga talahanayan](CAMERA-PLAN-TEMPLATE.md). Ihiwalay ang hiniling, nasukat, mungkahi at aprubado. May dahilan at fallback para sa bawat conflict. Sa B02, tukuyin ang nagbago at mga apektadong shot. Ang pagpapadala ng plano o approval ng cast lang ay kulang. Hintayin ang malinaw na approval ng buong bersiyon kasama ang mga pagbabago.

## Phase 5 · Production

Sa [Episode-Flow](../Episode-Flow/README.md) magsimula pagkatapos ng approval. Ipatupad ang aprubadong bersiyon sa mga lokal na module. Panatilihin ang strict checks, isang scene at clock, ownership at contacts. Kung may bagong salungatan, ibalik sa user ang apektadong pagbabago para sa panibagong approval.

## Ulat sa bawat shot

Sa Phase 6 ihambing ang aprubadong B__ sa huling render pagkatapos ng `direct(frame)`. Itala ang shot, oras at frame ng simula, peak, contact, reveal, landing at magkabilang panig ng cut. Sukatin ang timing sa VO, direksiyon, framing, focus, scale, bilis, settle, continuity, 2.5D pose, physics, transition, ilaw at captions sa cellphone. Iugnay ang ebidensiya at ilista ang paglihis, dahilan at aksiyon.

- **PASS** · Tugma sa aprubadong shot at may ebidensiya.
- **WARNING** · Nasa loob ng aprubadong luwag pero kailangang repasuhin at iulat.
- **FAIL** · May paglabag o hindi aprubadong pagbabago. Ayusin o ipaapruba ang rebisyon at ulitin ang checks.
- **UNVERIFIED** · Walang sapat na pagsubok. Tukuyin ang kulang at huwag markahang pasado.

Sundin ang [quality checklist](QUALITY-CHECKLIST.md). Walang final delivery sa CRITICAL, FAIL o hindi nasuring mahalagang requirement. Ihiwalay ang performance ng device sa export checks.
