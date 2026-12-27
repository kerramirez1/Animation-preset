# Physics and preset adaptation

Start with [Physics Validation V2](AI/PHYSICS-V2.md) for the per-beat support map, water roles, diagnostic overlay and delivery checks. Ground callbacks alone cannot certify contact.

For a [local prop or room](AI/CUSTOM-ASSETS.md), register the recipe before validation. Measure sockets in the destination. Sample the entire sweep, including intermediate orientations and the receiving hand before release. Keep the supported object still until contact. Check the same instance after every cut and seek. Report any unverified view separately.

## Required workflow for new stories

1. Analyze the approved story, narration timing, blocking and intentional contacts.
2. Inspect the live registry and the actual rigs, geometry, effects and camera keys.
3. Analyze each destination at the intended time. Inspect the mount, ground function, water, walls, clearances, approaches and exits.
4. Map every actor, object, owner, support, interaction and shot to stable IDs.
5. Record missing assets and adaptations. Never blindly copy absolute XYZ between sets.
6. Measure dimensions, local anchors, reachable marks and clearance for hands, feet, carried objects and the camera.
7. Write a scene blueprint with critical timed requirements, intended exceptions, lighting and portrait shot list.
8. Obtain the user's approval of that blueprint before building a new story.
9. Copy only Episode-Flow's editable modules into a new folder. Author in Three.js using a single clock and scene.
10. Check placement in the actual destination. Use semantic relations, collision-aware movement and local offsets.
11. Sample the complete timeline with the real `direct` callback. Inspect every contact, release and join on both sides.
12. Inspect automatic corrections. Revise blocked marks or paths in local code. Preserve the design, ownership, scale and narration.
13. Recheck affected interactions, including reverse seeks and later shots. Repeat the full inspection after edits.
14. Run Physics Check at full cadence.
15. Review Animation Check notes, route continuity and foot motion.
16. Run the builder's portrait Camera Check. Review the starts, midpoints and landings of moves.
17. Run the rendered Look Check in the rebuilt player at final aspect and resolution. Inspect warnings at phone size.
18. Deliver editable modules and standalone HTML only after all critical checks pass.

## Commands

Run from Animation-Studio-V2. Use a trusted local folder. Authoring modules execute JavaScript during compilation.

```sh
npm run check:physics -- Episode-Flow
node build-episode.mjs Episode-Flow
node build-episode.mjs Episode-Flow --diagnostic
npm test
npm run build
npm run build:tools
```

The CLI emits JSON for a sampled episode and exits nonzero on failure. Use `node check-physics.mjs Episode-Name > report.json` to capture JSON without npm's header. Invalid input or an exception during setup can stop sampling before a report exists. `inspectScene(episode,{direct,aspect:9/16})` returns the same inspection data. Supply `cameraPolicy:'story'` as in the builder. Strided inspections are diagnostic. Check `physics.complete`. Frames are zero-based. Each finding gives the time, affected IDs, inclusive frame ranges, maximum measured distance when available, expectation, observed result and suggested correction.

A delivery build checks final transforms, the camera and route before replacing `index.html`. The diagnostic command creates a separately marked `diagnostic.html` with delivery exports disabled. A previous HTML file may still exist after a blocked build. Never describe that file as the new delivery.

In the player select **Run look check**. The full directed preflight precedes the GPU sample review. Toggle **Show physics in preview** and scrub to a reported frame. Green indicates ordinary volumes, yellow warnings, red critical findings and blue anchor or hand and foot points. The small central ring is the projected lens margin. The overlay has a separate canvas. It is excluded from the render target, thumbnails, PNG and WebM. A green volume before a full check has no recorded finding yet.

## Local placement and measurements

Lengths use metres, angles radians and time seconds. A descriptor can supply `physical` overrides. The runtime measures solid geometry in local space and excludes visual-only layers. Actors retain illustrated faces and body layers with invisible proxies. Inspect `row.physical.local`, `.world`, `.size`, `.scale`, `.base`, `.occupancy`, `row.asset?.anchors`, `row.owner` and `row.contact` after a seek. To inspect a destination, create a production, seek to the beat, call `session.environment.refresh()` and query `session.environment.surfaces(region)` with a world-space Three.js Box3. Dispose the session afterward. `environment.ground(x,z,feet)` uses the world's floor convention. Transform through `environment.mount` for moving sets. Keep the waterline in world space.

```js
export const props = [
  { id: 'dining', type: 'table', place: { relation: 'on', surface: 'floor' } },
  { id: 'tray', type: 'servingTray', place: { relation: 'on', target: 'dining' } },
  { id: 'fruit', type: 'mango', place: { relation: 'on', target: 'tray', offset: [.12, 0, 0] } },
];
```

Use `surface` for a classified set mesh or `target` for a named scene item. Results depend on available geometry. A set can lack a suitable detected floor. Use a named measured support in that case. Named placements accept `on`, `inside`, `seat`, `behind`, `against` and `attached`. Select a specific socket with `anchor`, such as `shoulderL`, and provide optional compatible target IDs in `alternatives`. Supply explicit inside dimensions and anchors for tight containers. Offsets are relative to the target socket. Use a targeted action for sitting, standing, driving or handling a prop through a transition. Use `navigate:true` with a move, `approach:true` for an interaction and `give` with `handoff` for transfers. Check available space along the entire approach. Direction code must maintain the same rig and grip after custom poses. Keep attached hierarchies acyclic.

| Descriptor field | Meaning |
| --- | --- |
| `kind` | static, kinematic, dynamic, carried, attached, decorative, liquid, breakable, trigger or effect. A label alone cannot create ownership. |
| `shape` | box, obb, capsule, sphere, surface or compound. Compound `parts` contain local `size`, optional `center` and a primitive shape. |
| `size`, `center`, `base` | Three local coordinates per vector. Use only measured overrides. |
| `anchors` | Object mapping names to local XYZ arrays. Prefer existing moving sockets. Use symmetric leftGrip and rightGrip around the grip for two-hand pickups. |
| `layer`, `mask` | Integer bit sets. Both directions must allow a collision. |
| `interactions`, `surfaces` | Allowed action IDs and target types or surface classifications. |
| `support`, `clearance`, `tolerance` | Grounding requirement, extra space and bounded contact tolerance in metres. |
| `mass`, `velocity`, `gravity` | Kilograms, initial mount-space m/s and downward m/s². |
| `friction`, `restitution`, `buoyancy`, `breakSpeed` | Slide resistance, bounce ratio, displaced-water acceleration multiplier and breaking speed in m/s. |

For loose objects use `physical:{kind:'dynamic',friction:.25,restitution:.2}`. For a thrown object use a throw action and optionally specify velocity. Release starts at the captured grip. The lightweight solver caches 120 Hz samples in mount space. Use kinematic placement for bolted furniture. Use breakable for an impact-driven visibility change. [Framed artwork](AI/OBJECTS.md) shows its damaged parts on impact. Other breakable props disappear. Author independent fragments separately. Existing analytical physics cues remain available. Avoid mixing two motion sources on the same object. The full gate reports collisions outside the lightweight solver's response model. Recheck the timeline after changing an action or support.

For custom scenery, name and parent each mesh and set `mesh.userData.physical = {surface:'platform'}` before inspection if the geometry is ambiguous. Mark only genuine visual effects with `userData.visualOnly = true`. Keep dynamic story objects represented by episode IDs for continuity and ownership checks. Geometry alone cannot identify every semantic role.

## Scope deliberate actions

Use top-level `exceptions` only for an approved interaction. For example, `{type:'impact',id:'tool',other:'shield',start:2.4,end:2.48,reason:'The shield deflects the blow'}`. Allowed types are impact, overlap, airborne, stretch, transition, occlusion and break. Specify a pair for an impact, overlap or occlusion. A camera occlusion names `camera` and the affected actor. A transition applies at its start to one subject. A cut only resets camera continuity. Never suppress defects globally, label obstacles as effects, enlarge tolerances to hide errors or scale an asset to force a fit.

The runtime makes bounded corrections to small grip, support, approach and camera-clearance errors. Larger changes require author review. Physics Check uses measured proxy intersections and swept tests. It cannot infer every artistic intention or guarantee exact contact on arbitrary deforming geometry. See the [verification report](PHYSICS-REPORT.md) for tested cases and remaining limits.

For [aerial flight](AI/AERIAL.md) measure near-plane and swept clearance, check both sides of an opening, and inspect the projected subject after all corrections. World survey status applies only to its measured area.
