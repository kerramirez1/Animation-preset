# Physics system verification report

## Implemented

The production sampler now measures local geometry and proxies for the existing 2.5D cast, preserves physical metadata under parent transforms, resolves named and detected supports, tracks ownership, and samples scaled, moving and rotated supports. It has broad-phase spatial bins, narrow-phase oriented and rounded proxies, continuous sweeps, final-transform checks after `direct()`, an absolute-time rigid-body cache, bounded contact corrections, structured findings, and an optional preview overlay. The builder runs every output frame plus blueprint and cut boundaries before it writes the delivery HTML. Critical findings stop the build. The command line can create a separately labelled diagnostic preview.

Existing ground, mount, asset anchor, route, contact, Animation Check, Camera Check and Look Check systems remain the source for their respective scene data. Physics Check adds measured geometry and final-transform verification around them. The WebGL canvas remains a clean export target. The physics overlay uses a separate preview canvas.

## Catalog coverage

`registry.worlds` was read at runtime. All **151** registered worlds completed a finite ground, camera and environment-space smoke check. All **28** registered character models, **344** registered props, **28** vehicles and **31** animals completed a measured-bounds smoke check. The [object pack tests](object-pack.test.mjs) also cover mounting, two-handed carry, release, impact damage and reverse seeking for framed artwork.

## Automated regression scenarios

Tests cover the all-world and all-asset catalog, semantic surface placement, rotated and scaled supports, moving and sinking platforms, automatic small corrections, impossible openings, navigation clearance, furniture seating, moving doors, carried and thrown props, pickup and handoff ownership, two-hand contacts, deterministic seek and reverse seek, object identity, late `direct()` mutations, camera sweeps, blueprint anchor rejection, explicit exception intervals and preservation of a prior delivery when a build fails.

The full suite passed **189 tests with 0 failures**. A small follow-up change also routes the still-image capture path through the existing output confirmation flow. Its three focused regression tests passed after that change.

## Episode inspection and performance

The latest full-cadence CPU preflight timings include scene construction, final transforms and proxy checks, and exclude WebGL Look Check. These are single-run environment timings. Earlier runs were slower while caches warmed, so the values are not a controlled performance benchmark.

| Episode | Baseline | Physics audit | Frames | Result |
| --- | ---: | ---: | ---: | --- |
| Episode-Flow | — | 1.13 s | 270 | PASS |
| Episode-Lantern | — | 1.72 s | 360 | CRITICAL |
| Episode-Template | — | 0.74 s | 315 | PASS |

Episode-Lantern has critical findings at frames 325, 326 and 338. They identify an Aya hand intersecting the flame, the river edge intersecting the flame, Nico's left hand intersecting the river, and a river edge crossing the scenery seal. The authored callbacks set the narrow edge-contact exception only during the short active blade-contact window. These late recovery intersections are outside that interval. The build stopped before writing HTML, and the existing Episode-Lantern/index.html remained unchanged. The episode remains blocked pending a choreography or layout correction.

## Visual review

Ten actual episode frames from Episode-Flow and Episode-Lantern were software-rasterized at portrait aspect and inspected for composition, 2.5D character appearance, props and visible contacts. This CPU renderer does not implement the production WebGL shaders, postprocessing or lighting. No GPU browser session was available, so production-browser Look Check, mobile playback and export rendering remain unverified.

## Limits

The solver uses measured boxes, capsules and conservative compound proxies. It does not provide a full articulated rigid-body engine, exact deforming-mesh collision, automatic limb IK repair, stair-specific foot locking, or universal semantic understanding of arbitrary custom geometry. Buoyancy is basic. Vehicle, ship and other local-space mounts are sampled, but every special vehicle and authored transition still needs scenario testing. Geometry classification is heuristic when a preset has no explicit surface annotation. Repairs are deliberately limited to small alignments, and the remaining issues require authored changes.

Future authors should follow [PHYSICS.md](PHYSICS.md), inspect findings with the actual callback, and run the rendered 9:16 Look Check before calling a scene finished.
