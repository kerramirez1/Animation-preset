# Cutout Depth V2 · engineering verification

25 December 2026 • Animation-Studio-V2 • code-driven Three.js

## Result and scope

New stories copied from [Episode-Flow](../../Episode-Flow/README.md) inherit cutout schema v1. Earlier Classic and Hybrid episodes retain their rendering selection. Completed episodes were left untouched. The studio uses the original portraits and its own geometry. The requested YouTube timestamps could not be retrieved in this session. The comparison uses the described behavior and actual renders from the studio. Exact visual parity is unverified.

See the [engineering audit, defaults and agent guide](../../AI/CUTOUT-DEPTH.md). A closed extruded ink shape provides the lip, sides and rear behind flat shaded paper. It follows the original jaw. A calibrated neck ray balances neutral framing. Orientation and perspective reveal the rear. The shirt reuses the inverted hull and UV map. This adds no post-processing passes and no shadow caster. The existing physical rig, contact solver, camera planner, lens, animation evaluator and delivery gate remain in service.

## Actual renders

- [Earlier Hybrid and three ink variants](Comparison.jpg) compare Nico, Sol and Bruno. The selected #271824 matches the existing plum line. #140F19 and black have more contrast.
- [Directional grid](Directions.jpg) covers center and eight turns with mirrored examples. Hats can conceal a top edge, especially on downward poses. Do not paint over a hat to expose the edge.
- [Mobile comparison](Mobile.jpg) pairs the old and new look at four framing sizes. [Acting](Acting.jpg) shows opposing looks, two camera angles, walking, running, seated poses and the hand at the chin.
- [Light and weather](Lighting.jpg) covers morning, midday, golden hour, sunset, night, warm room, fluorescent, backlight, rain and dark hallway. The player rendered at 360×640, 540×960 and 1080×1920 across the set. The contact sheet downsamples these stills.
- [Composited interactions](Motion.jpg) shows the bell near the face, painting contact, captions and detail cut. [Cast](../Hybrid-Cast.jpg) and [wardrobe](../Hybrid-Costumes.jpg) are generated from the shared rig.

Measured from the projected mesh boundaries on Nico at a 360 px portrait width and 38° vertical field of view, the nominal distance of 7 yielded 3.31% neutral side width, 6.04% left edge on a full right turn and 5.35% lower edge on full upward pitch. From distances 3 through 18, the neutral sides ranged from 3.15% to 3.73%. At the closest distance, the lower edge increased from 3.16% to 4.57%. That 1.41 percentage point increase is below the approximate 2 point goal at extreme proximity. Use the normal shot policy. These are geometry measurements before hair, overlays and grading.

## Verification

- `npm test` passed 270/270 tests, including 16 cutout regressions. No skips or cancellations. Catalog generation and validation passed with 1,074 entries across 24 categories. Both builds passed. All 135 shared module entries in the standalone import map matched the updated sources. The project has no separate lint or typecheck script.
- The live registry provided 28 characters and 26 costumes. All 728 combinations were instantiated at crowd detail with both mirror signs, checked for visible eye drawings, directional shift and fabric alignment. A separate hero sweep of all 728 combinations checked neutral and two diagonal turns at both mirror signs. Across 4,368 poses, 8,736 eye drawings were present with zero direction failures. The tests also sampled nine body shapes and two painted portraits. The rendered sheets cover representative combinations.
- Pose samples cover 24 built-in actions at three instants across the cast, including picking up a prop, carrying, phone use, drinking, eating, reaching, locomotion, falls and getting up. The matrix checks the invariance of hands and feet across lens changes. It does not certify every prop or every payload. Separate checks cover grips during a transfer, hugging, re-planning, a wearable hat and glasses, mirrored expressions, automatic blink, speech, reverse seeks, 24/30/60 fps and reference-counted disposal.
- Additional contact probes passed Physics Check on both Hybrid and V2 for phone use, drinking, eating, carrying a crate, hat pickup and a two-handed box hold. The default phone action keeps the phone low. For a call near the ear, author the pose in the local callback and align the phone grip in parent space after posing, as in the template's bell example. Moving the hand alone produced a critical contact finding. With grip alignment restored, the 48-frame diagnostic passed and five sampled hand-to-grip distances were zero. The contact probe moved the prop with the chin on eating and drinking poses. Exact lip alignment needs review per prop.
- Episode-Flow ran 270/270 frames through its own direct callback. Physics passed with zero repairs and zero findings. Animation recorded zero notes. Camera evaluated four shots with zero micro-cuts, reversals, discontinuities or violations. Existing framing corrections still ran. Story Polish had 14 checkpoints and zero findings. Cutout recorded 272 samples including extra probes, minimum estimated frontal rim 1.97 px at 360 wide and peak projected rear displacement 1.12% on this gentle turn.
- The 360×640 WebGL review returned the measurements below. Warnings reflect saturation or shadow coverage. Review these against the story lighting before delivery. No gates were disabled.

| Fixture | Samples | Pass | Warning | Fail | Avg brightness | Avg shadows | Avg saturation |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Episode-Flow | 21 | 2 | 19 | 0 | 59.04 | 23.14% | 37.24% |
| Painting contact | 21 | 0 | 21 | 0 | 61.39 | 16.88% | 32.14% |

Both fixtures reproduced the same image after resize and reverse seeking. The export gate rejected unverified output. After Look Check one four-sample PNG was encoded from the template. The entire PNG sequence and real-time WebM were not exported.

The built [standalone episode](../../Episode-Flow/index.html) ran in local headless Edge with WebGL software rendering and a scripted animation clock for UI testing. Load, play, pause, resume, forward and reverse seeks, turn, camera motion, bell, 540→1080→540 portrait width and Look Check completed. The UI reported 2 pass, 19 warning and 0 fail at 540×960 with the same 272 cutout samples. No browser or shader errors were reported. At 400 px browser width the visual catalog fit, rendered the costume and character crops and linked to the depth guide. Physical phone performance remains unmeasured.

## WebGL performance

[Raw counters](performance.json) came from the isolated actor renderer at 360×640 with software WebGL. A pair faces inward. Five actors or more use crowd detail. Each measurement averages five animated frames after two warmups, including a synchronized pixel read, without virtual time. Each pair of values is earlier Hybrid → V2. The renderer reported zero geometries and one remaining texture after each group. The owner of that texture was not established. No upward trend was observed in disposed geometry or texture counts. These short timings include software rendering and scheduling effects. They are unsuitable as a phone FPS guarantee.

| Actors | Draw calls | Triangles | Geometries | Textures | Mean ms |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 53 → 53 | 39,294 → 37,198 | 29 → 29 | 2 → 2 | 63.94 → 27.06 |
| 2 | 166 → 166 | 114,118 → 109,926 | 62 → 62 | 3 → 3 | 43.02 → 45.74 |
| 5 | 401 → 401 | 265,892 → 255,412 | 151 → 147 | 4 → 4 | 80.90 → 67.80 |
| 10 | 758 → 758 | 504,696 → 483,736 | 295 → 281 | 4 → 4 | 151.96 → 137.60 |
| 20 | 1,576 → 1,576 | 1,044,922 → 1,003,002 | 586 → 552 | 4 → 4 | 230.80 → 224.02 |

## Files

- Added `src/cutout.mjs`, `production/cutout-check.mjs`, `cutout.test.mjs`, `AI/CUTOUT-DEPTH.md`, `AI/cutout-review.mjs`, `AI/cutout-story.mjs` and this review folder.
- Updated rig and rendering in `src/index.mjs`, `src/portrait.mjs`, `src/garment.mjs`, `production/appearance.mjs`, `production/runtime.mjs`, `production/plan.mjs`, `production/acting.mjs` and `production/motion.mjs`.
- Updated inspection and UI in `production/camera-detail.mjs`, `production/inspect.mjs`, `production/polish-check.mjs`, `production/look-check.mjs` and `production/player.mjs`.
- Updated `package.json`, `Episode-Flow/main.mjs`, `Episode-Flow/README.md`, `AI/catalog.mjs`, `AI/generate.mjs`, `AI/preview.html`, `AI/render-characters.mjs`, the AI start, workflow, file map, Hybrid, Story Polish and quality guides, `AI-PRODUCTION-RULES.md` and `STORY-PRESETS.md`.
- Regenerated the character and costume category JSON, `AI/PRESET-INDEX.json`, `Previews/index.html`, the three Hybrid character sheets and `Episode-Flow/index.html`. The requested tools build regenerated the four HTML tools and Camera Lab.

## Reproduce and author

Run from the studio root with installed dependencies. For browser checks, use local Edge or set BROWSER_PATH to Chromium. Regenerating benchmarks replaces the local raw counters.

```sh
npm run preview:characters
npm run preview:cutout
npm run review:cutout
npm run bench:cutout
npm run catalog
npm run check:catalog
npm run build:tools
npm run build
npm run check:story -- Episode-Flow
npm test
```

Open the standalone file, play, pause, seek from 5.2 s back to 1.1 s, check the bell around 4.72 s, change resolution and rerun Look Check. Review the contact sheet and any warning before export. For a new approved episode keep the four editable modules, retain the template polish configuration and add timed actions to the local choreography. For example, with the template's Nico already on camera, add this cue to the sequence.

```js
{ time: 1.2, actor: 'nico', bodyTurn: .65, emotion: 'surprised', fade: .5 }
```

Use `headTurn` alone for a head cue and negative `nod` for looking up. Keep the hands and camera authored independently. Verify the actual result at delivery resolution.
