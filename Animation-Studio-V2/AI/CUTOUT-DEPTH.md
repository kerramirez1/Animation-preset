# Hybrid 2.5D V2 · Cutout Depth

## Engineering audit before V2

The ES module library uses Three.js 0.186, local import maps, Node tests and a standalone episode builder. There is no server, route or database involved. The registry supplies the cast, costume and action IDs. Episode-Flow owns the continuous clock and choreography.

- `createCharacter` builds root → body → pelvis → torso → suit. Body carries height, X reflection and recline. The head is a sibling of the pelvis. Its scaled socket at [0, −.346, 0] meets the rotated neck at [0, .915, .235] in pelvis space. The existing hybrid combines camera aim, lean, roll, up to 11° of head yaw and .16 rad of nod. Negative X flips the entire drawing and limbs.
- `portrait` draws a jaw-specific Bézier panel at Z .042, white depth .021, a separate .020-radius tube, shaded front, independent eye sockets and mouth, accents, earrings and a headwear group with displaced rear hair. The camera aims at the neck. The head center is higher, so simply extending local −Z creates a vertical offset even at rest.
- `wrapGarment` bakes flat clothing into a UV map, keeps named attachments, shades the curved shirt and expands one back-facing shell in projected pixels. `retain` counts shared geometry, materials and garment maps across owners. Cache entries expire on disposal.
- For a frame, the runtime samples the sequence, poses actors, solves contacts and ownership, evaluates the camera and invokes `direct`. Camera planning and final correction precede the final `faceCamera` call. Eye targeting, world matrices and paper lighting follow. The player renders WebGL via world finish, HDR, selective bloom, depth lens and grading with a protected paper mask. Composition includes captions and overlays. Look Check also reads a depth-tested shadow and face mask.
- Physics uses actor proxies and solved joints. Story framing uses head and limb anchors. Solid geometry filters skip visual-only parts. Detail rays, motion bounds, look masks and material variations need explicit care. Story inspection combines Physics, Animation, Camera and Story Polish, including garment UV, eye, limb and grip checks. Export and Look Check call the delivery gate.
- Baseline verification passed all 12 hybrid tests. Reuse the rig, contacts, sampled turns, map, hull, face shader, post-processing, inspection and build system. Limit changes to the paper stack, calibration after camera aim, hull expansion, validation and discovery. No episode-specific mesh authoring.

## Para sa agent na gagawa ng susunod na episode

Kopyahin ang apat na module ng [Episode-Flow](../Episode-Flow/README.md) pagkatapos maaprubahan ang blueprint. Panatilihin ang mga default sa `main.mjs`. Ang V2 ang pangalan ng look. Bersiyon 1 ang schema ng cutout.

```js
stability: { version: 1 },
polish: { version: 1, wind: .22, characters: 'hybrid', cutout: { version: 1 } },
```

Hanapin ang model at damit sa [catalog](../Previews/index.html). I-check ang `hybrid.parts`, accessory, kamay, prop at linya ng tingin sa bawat beat. Magsimula sa tatlong search na ito.

```sh
npm run find -- "lingon mekaniko" --category=characters
npm run find -- "makapal na outline" --category=costumes
npm run find -- "pormal na kurbata" --category=costumes
```

Ilagay ang mga cue sa `choreography.mjs`. Halimbawa para kay Nico sa template, sa loob ng sequence na may camera na sa oras na zero.

```js
{ time: 1.2, actor: 'nico', bodyTurn: .65, emotion: 'surprised', fade: .5 },
{ time: 2.0, actor: 'nico', headTurn: .82, nod: -.7, fade: .45 },
{ time: 2.6, actor: 'nico', bodyTurn: 0, nod: 0, fade: .55 },
```

- Para sa tingin lang, gamitin ang `gaze` o `lookAt`. May sariling timing ang blink, wink, phoneme at expression. Ang `bodyTurn` ay may sunod-sunod na tingin, ulo, damit at pag-settle. Mananatili ang sinadyang eye target.
- Ang `headTurn` ay hiwalay na lingon. Positibo ang lokal na kanan. Kapag mirrored ang actor, pakaliwa ito sa screen sa frontal shot. Para sa tingala, negatibo ang `nod`. Positibo para sa yuko. Lahat ng tatlong cue ay nasa −1 hanggang 1. Ang susunod na `bodyTurn` ay muling mangunguna sa ulo maliban kung may kasabay na `headTurn`. Magbigay ng zero para bumalik sa gitna. Ang fade ay segundo. May minimum na .24 s ang easing.
- Sa sariling direct callback, i-preserve ang `row.options`, kasalukuyang oras, grip at ownership. Hayaan ang runtime mag-apply ng final camera. Para sa standalone rig, gamitin ang `createCharacter('sol', { style: 'hybrid', cutout: { version: 1 } })`, saka `pose` o `animate`, `faceCamera(camera)`, opsyonal na `aimEyes(point)` at `dispose()` pagkatapos gamitin.
- Sukatin ang anchors ng prop at lokasyon. Iwasan ang direktang pag-edit sa head, backing at suit matrices. Gamitin ang [wardrobe workflow](HYBRID-CHARACTERS.md) para sa costume. Kung kulang ang damit, i-adapt ang pinakamalapit na disenyo sa [costume art](../src/costumes.mjs), i-bake ang flat details sa iisang mapa, ilagay sa named anchors ang gumagalaw na bahagi at i-check ang dalawang kamay. Sundin ang [physics workflow](../PHYSICS.md).

## Settings and rendering

The [validated defaults](../src/cutout.mjs) apply once per episode. Omit `cutout` or set `cutout: { version: 1, enabled: false }` to use the earlier Hybrid. Classic uses its original panel and has no cutout configuration.

| Option | Default | Valid range |
| --- | --- | --- |
| headDepth | .10 | .08–.12 local units |
| bodyDepth | .065 | .01 through 75% of headDepth, defaults to 65% |
| maxHeadYaw | 15° | 1–15 degrees |
| maxHeadPitch | 12° | 1–12 degrees |
| maxBodyYaw | 25° | 1–25 degrees |
| ink | #271824 | #RRGGBB with each channel at most 64 |

A loose rear plate could expose gaps under tilt. A second plate behind a capped extrusion duplicates geometry. One opaque extrusion covers both roles. The original Béziers define the inset paper and ink cap. A 1.7% rear flare offsets perspective shrinkage. A shear derived from neck distance cancels neutral pitch bias. Orthographic projection needs no shear. Rotation supplies the visible displacement. Ink stays out of contact proxies, face masks, material states and shadow casting. The world finish still applies grading and fog.

The shirt keeps one UV surface and one inverted hull. The camera projects the lateral depth of the rotated suit into a per-actor shader uniform. The hull uses a smaller base width and caps its added pixels. No camera feedback, new rendering pass or per-frame mesh creation is involved.

## Verification and repair

Run `npm run check:story -- Episode-Name` with the real `direct`. Inspect `polish.cutout` and `polish.findings` alongside physics, camera and animation findings. The sample count includes extra checkpoints. The rim estimate uses the projected front at a 360 px portrait width. The shift is the projected rear center displacement divided by head width. Hair, mounts and eye checks are geometric safeguards. Inspect the final composited pixels for actual overlap, narrow gaps and temporal flicker.

| Finding | Repair |
| --- | --- |
| Neutral, direction, mirror or camera | Check final camera evaluation and the neck socket. Remove manual offsets and duplicate sign flips. |
| Depth, thickness, body or double contour | Restore one original paper, one closed ink shell and one garment hull. Check scale and configured depth. |
| Face, hair or accessory | Restore the visible paper, eye drawing, local mounting points and rear hair clearance. Inspect both turn directions. |
| Temporal or mobile | Ease the cue and compare adjacent frames at phone size. Change blocking or use an intentional cut when justified. |
| Grip, floor or collision | Repair the authored interaction using Physics Check and the destination anchors. |

Open the built player and run Look Check at delivery size. After any change, rerun all affected frames and preflight. Critical findings block delivery. Review warnings against the approved shot. For engine changes regenerate the [cast and costumes](HYBRID-CHARACTERS.md) with `npm run preview:characters`. Use `npm run preview:cutout` for [directions](../Previews/Cutout-Review/Directions.jpg), [ink](../Previews/Cutout-Review/Comparison.jpg), [movement](../Previews/Cutout-Review/Acting.jpg) and [mobile](../Previews/Cutout-Review/Mobile.jpg). Use `npm run review:cutout` for [lighting](../Previews/Cutout-Review/Lighting.jpg) and [directed contacts](../Previews/Cutout-Review/Motion.jpg), and `npm run bench:cutout` for local timing. The review scripts use installed Edge or `BROWSER_PATH`. These fixtures are for QA. Follow the approved [user camera plan](CAMERA-PLAN.md).
