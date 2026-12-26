# Camera Stability v1 review

This review covers the shared code-driven engine and the Episode-Flow template. The Museum comparison uses the original modules as read-only input. All times below use the episode clock. The screen recording runs roughly 0.6 seconds later around the “Earlier” caption. Align by the words and action, since capture offsets can change.

## What the camera was doing

The original Museum module has 10 camera cues and 9 hard cuts. Camera-Kit already eased the rig. Independent paths and an almost identical cut at 6.88 s interrupted the motion. The runtime then fitted each frame after `direct`. Over 90 frames beginning at 35 s, the authored eye travelled 0.112 m and the final eye travelled 1.401 m. The frame-by-frame caption solver could change slots while the same text was on screen.

At 21.12–22.12 s, visitor1's world root travelled 0 m. The sight line to her head intersected the guard on 11 of 31 samples. That apparent jump involved occlusion during his walk. A separate real change of pose occurred during the earlier bucket movement. No lens clearance repair was recorded in either measured run.

## Measured comparison

Both runs sampled 1,977 frames at 30 fps. The isolated variant joins the earlier flashback marker, locks reactions, uses follow for movement, changes the gallery two-shot viewpoint and separates two visitors. It also defines three measured detail anchors and adds two motivated insert cuts. Consequently it has 12 camera markers and 10 hard cuts. This comparison includes those directing and blocking choices as well as the new engine.

| Measure in episode time | Original | Isolated variant |
|---|---:|---:|
| Max guard head displacement per frame, 3.60–4.50 s | 0.310 m | 0.152 m |
| Guard head horizontal change from frame 206 to 207 | 5.022% of width | 0.404% |
| Camera path length, reaction at 14–17 s | 0.765 m | 0 m |
| Caption slot changes during first restorer line | 2 | 0 |
| Max absolute world X difference between direct and final, 38.25–40.90 s | 1.434 m | 0.941 m |
| Max camera speed within the same interval | 3.516 m/s | 2.406 m/s |
| Frames with lens clearance repair | 0 | 0 |
| First seek including prediction | 52 ms | 6,411 ms |
| CPU sampling per frame after setup | 3.73 ms | 4.33 ms |

Timing is one local Node run with shadows off, including instrumentation and excluding scene construction, WebGL draw and encoding. The first seek builds the plan on the same scene. Loading a different aspect or invalidating the plan incurs that cost again. The world X difference includes following and locking. The planner reports the separate constant safety fit in local axes. In the restorer shot its horizontal component was 0.961 m.

The variant recorded 43.98 seconds held and 21.90 seconds in moving modes. Full preflight found no critical issue, no suspicious cut, no character discontinuity and no safe-area violation. Five cues exceeded the 1 m safety offset warning. The largest fitted translation was 2.267 m. Start wider when adapting these shots. The one caption band change was at the new insert at 44.82 s. It fell between captions. The check also compared 13 reverse seeks.

## Rendered evidence

- [Original and planned Museum frames](museum.jpg) compare 16 timestamps in alternating pairs of rows. Read down each column within a pair. The first pair shows the bend, guard cut and reaction. The second covers the restorer, caption and detail shots.
- [Museum hold, midpoint and landing](museum-cuts.jpg) shows three samples for each marker, left to right. The screw, wood edge and printed pattern are visible. Background extras can still meet an edge. Explicitly list every person who must stay in view. This is diagnostic blocking.
- [Episode-Flow](flow.jpg) shows the approach, arc, bell reaction and retreat. A rendered seek to 4.72 s, then 8 s and back to 4.72 s returned identical image data.

The local Edge WebGL player used the actual direction callbacks and 9:16 canvases. Museum at 216 × 384 returned 18 PASS, 6 WARNING and 0 FAIL across 24 Look Check samples. Warnings included low saturation and one shadow-map coverage issue. Episode-Flow at 360 × 640 returned 2 PASS, 18 WARNING and 0 FAIL across 20 samples, with saturation and shadow-area warnings. The sheets are scaled JPEG previews. No full-resolution export or physical handset performance test was performed. Lighting presets were preserved. Repeat the final-size rendered check for each approved story.

## Reproduce the checks

The full test suite passed 224 of 224 tests, including 23 new camera stability tests. They exercise held shots, custom direction, actions, contacts, occlusion, caption conflicts, tracking, camera collision, motion discontinuities, repeat sampling, invalid configurations and catalog discovery. The same timestamp was compared across different seek orders within each tested frame rate. Repeated offline frame writes were checked at 24, 30 and 60 fps.

Run from Animation-Studio-V2 with the local Museum source present for the last command. The diagnostic works in memory and prints measurements.

```sh
npm run check:catalog
npm run build:tools
npm run build
npm run check:physics -- Episode-Flow
npm test
node Camera-Presets/check-stability.mjs
```

Episode-Flow passed all 270 frames with no physics issues, animation notes or stability findings. Both builders and catalog validation passed. The generated catalog contains 1,074 entries in 24 categories including 71 camera and 9 travel recipes. The [authoring guide](../../AI/CAMERA-STABILITY.md) describes modes, configuration, thresholds, captions, inserts and manual review.

## Change inventory

| Scope | Files |
|---|---|
| New shared modules | production/camera-plan.mjs, production/camera-detail.mjs, production/stability-check.mjs, Camera-Presets/direction.mjs |
| New diagnostic and tests | Camera-Presets/museum-fixture.mjs, Camera-Presets/check-stability.mjs, camera-stability.test.mjs, Camera-Presets/Review/README.md and the three sheets linked above |
| New guide | AI/CAMERA-STABILITY.md |
| Runtime and verification | production/plan.mjs, runtime.mjs, story-camera.mjs, composition.mjs, acting.mjs, inspect.mjs, render.mjs, player.mjs, debug-physics.mjs in production, src/index.mjs, src/motion.mjs, Camera-Presets/Camera-Kit.mjs, package.json |
| Authoring and discovery | Episode-Flow/main.mjs, camera.mjs and README.md, AI-PRODUCTION-RULES.md, Camera-Presets/STORY-CAMERA.md, AI/START-HERE.md, WORKFLOW.md, FILE-MAP.md, QUALITY-CHECKLIST.md, catalog.mjs, search.mjs, generate.mjs and preview.html in AI |
| Generated by studio tools | AI/PRESET-INDEX.json, Catalog/cameras.json, Catalog/travelPresets.json, Previews/index.html, Episode-Flow/index.html, Camera-Presets/Camera-Lab.html, tools/Character-Studio.html, tools/Director.html, tools/Production.html, tools/World-Lab.html |

No authored episode was overwritten. For new work copy only the Episode-Flow authoring modules after blueprint approval. Follow the user's camera plan and time the moves against the voice-over.
