# Code-driven episodes

Use [Action Director V3](AI/ACTION-DIRECTOR.md). Preserve the approved action IDs, check every critical event after direction, and inspect the silent diagnostic on mobile before saving action-review.json for delivery.

Follow [Physics Validation V2](AI/PHYSICS-V2.md). Plan real supports for every beat, then validate final transforms across every frame. Never ship an incomplete or critical report.

Use the [local asset workflow](AI/CUSTOM-ASSETS.md) and [rendered style guide](AI/STYLE-GUIDE.md) for missing geometry. Keep trusted builders in a flat custom-assets.mjs and export assets from main.mjs. Pass the same definitions to validation, preview, inspection and export. Require approval before promotion.

Keep [Cutout Depth](AI/CUTOUT-DEPTH.md) in Episode-Flow. Use timeline cues for eye, head and body intent. Let the final camera determine the edge. Inspect the rendered jaw, accessories and contacts at phone size.

Keep [Hybrid 2.5D](AI/HYBRID-CHARACTERS.md) enabled in new episodes. Select the character and costume from the live registry. Plan the gaze, `bodyTurn`, visible part and physical prop separately and check the final directed pose.

Keep [Story Polish v1](AI/STORY-POLISH.md) in every new copy of Episode-Flow. Plan eye direction, preparation, movement, physical contact, visible outcome and recovery for each approved interaction. Replace the sample blueprint with measured requirements for this story. Inspect story findings and rendered mobile output after the actual direction callback.

## Default workflow for AI-directed storytelling

Start at [AI/START-HERE.md](AI/START-HERE.md). Follow the [six phases of v33](AI/WORKFLOW.md). Complete the source audit before requesting voice-over and script. Use the [user camera plan](AI/CAMERA-PLAN.md) before final set selection in Phase 3. No reference video is required. Never request or source one.

Follow the [required physical adaptation and validation steps](PHYSICS.md) for every beat. Measure clearances, contacts and the swept path in the destination before submitting the blueprint for approval. Never reuse unchecked XYZ marks. Run `npm run check:physics -- Episode-Name` after editing the local modules. Inspect `physics.issues`, `physics.repairs`, animation notes and camera results. A build can fail after custom direction, including at an exact blueprint time between output frames. Run the rendered Look Check in the final format before delivery.

### Required camera plan and checks

Follow all 15 [camera stability rules](AI/CAMERA-STABILITY.md) for new episodes. Keep `stability: { version: 1 }`, declare the intended motion for each shot and document each hard cut. Default to a true hold. Let the performance play through caption changes. Review the final pose, framing, visibility, contact, correction, caption and reverse-seek evidence after direction.

**Deliver short Reels for phone viewing by default.** Compose, test and approve the vertical 9:16 frame first. Preview at 540 × 960 and select 1080 × 1920 for Full HD export. Do not plan a wide composition and crop it later. Use other formats only when requested. Keep important action and text within the portrait guide in Camera Lab. Check actual phone-size readability of each caption and the foreground prop.

In Phase 4 use the [camera technique guide](Camera-Presets/STORY-CAMERA.md) to implement each requested shot. Map the user's intent to actual narration, measured anchors, framing, travel and joins. Disclose deviations and obtain full blueprint approval. Compare the directed render to approved shots in Phase 6.

- Start from the code-driven `Episode-Flow` modules with `cameraPolicy: 'story'`. Start wide enough to see the action. When the approved plan calls for it, adapt `wideStoryFollow` for movement or `twoCharacterTracking` for pairs. Use `focus` for the lead, `target` for the partner and `include` for anything that must stay in frame. Put camera and action targets on separate cues. Keep the face readable with gaze, expression and parallax.
- Budget 40–55% of frame height for ordinary action and 35–50% for conversation. Use a short reaction, then return to context. Reserve `framing: 'close'` for an explicit `reason` and at most 1.5 seconds through the next cue. Use prop focus for inserts. Every cut needs a story reason in the plan.
- Use one camera path. When relying on the preset cue path, remove the copied bell-demo camera override in your episode. When authoring a custom path, keep its keys and markers aligned. Leave room for readable captions, hands, feet and any held object. Frame changes must preserve object ownership.
- Build with `node build-episode.mjs Episode-Name`. The builder checks every portrait output frame after `direct()` and stops before writing on a camera failure. Fix the reported frame, adjacent frames and path. Never add cuts just to suppress a warning. The guard can move back to fit the cast but cannot find a path through walls. Plan openings and sight lines yourself.
- Check the intended output ratio with `inspectScene(episode, {direct, aspect})`, then run **Run look check** and watch the joins in the built HTML. Inspect the start, midpoint and landing of a reveal. Verify the subject matches the narration and the scene is readable in motion.

### Rising and weight transfer

Use `sleep → wakeUp` for waking, `fall → getUp` after impact and `sitOnChair → standUp` for a seated actor. Allow about 3–4 seconds to wake, 2.5–4 seconds for floor recovery or 1.5–2 seconds to stand from a chair. Adapt to the narration. Leave enough time for the blink, support arm, weight shift, planted soles, knee extension and settle. Keep the camera wide through the rise. [Compare the three motions](Rise-Preview.png).

For bed blocking, put the actor's standing mark on the floor beside the bed. Use the same named prop as `target` throughout `lieOnBed`, `sleep` and `wakeUp`. A bed at `[0,0,0]` with `yaw: -Math.PI/2` and actor at `[0,0,1.15]` is a starting point. Include the bed on the shot. For chair blocking, repeat the chair target on `standUp`. Check the pillow, mattress edge, hand and both shoes in the actual set. Clear held props before using the supporting hand.

### Check what the shot actually needs

**Keep characters 2.5D.** Use camera-facing illustrated layers for the head, hair, clothing and expressions. Use the paper shader for soft shading and rim light. Keep 3D geometry for the world and props. Convey a change of direction with eye movement, a slight tilt, footwork and camera parallax.

Use the [Lantern Court framing sample](Previews/Lantern-Court.jpg) as a visual benchmark for new action scenes. Follow [the setup guide](STORY-PRESETS.md#lantern-court). Include the portrait style, outfit, key light direction, edge light, contact shadows and prop anchors in the blueprint. Preserve the requested cast identity. Both new portrait styles change hair and clothing. Choose them only when the design fits.

For a new place, adapt the layered set construction in [lantern-court.mjs](world/lantern-court.mjs). Build the foreground, playable floor, lit background and distant silhouettes at distinct depths. Keep the acting lane open. Reuse instanced geometry and seed the dressing. Check that practical lights preserve detail in windows, faces and fabric.

For fast contact, allow space for the swept object before the swing. Recompute its grip after custom poses. Source effects from the actual contact point, animate them from absolute time, and let them clear the eyes. Review the wind-up, contact, recoil and landing individually. Keep broken objects in their changed state through camera edits. Verify backward seeks.

Read [Story presets](STORY-PRESETS.md) for named room dressing, interactive objects, food phases, linked tools and blueprint checkpoints. Before authoring, map each approved beat to the exact room, props, actor contacts, camera, lighting and visible changes. Declare critical requirements in the episode's `blueprint` and review the warnings with the final camera.

Before choosing an ID, list the visible parts and moving contacts for each beat. Check `production/registry.mjs` for aliases, then inspect the geometry and moving anchors in `production/props.mjs` or the relevant world module. Check the actual camera angle. A set can be exterior only, a window can be decorative, and a mounted object may have no interaction target.

- **Reuse** a matching preset. Give interactive objects unique episode IDs. Stage them within reach and verify the grip at the start, contact and release.
- **Adapt** a compatible preset when a detail is missing. Copy only the needed keys or reuse a helper. Keep episode-specific geometry and behavior in local modules. Attach once per scene, update from absolute time in `direct(frame)` before `film(frame)`, and preserve the same object through camera moves.
- **Custom** parts need their own actual geometry, dimensions, parent, pivots, material, clearance and interaction points. A custom mesh is not automatically a registered target. Describe gaps and wiring in the blueprint. Never silently substitute an unrelated object, a blank box or an outside view for a requested interior.

For a sinking ship, use [the below-deck guide](WORLD.md#below-deck) and [prop sheet](Ship-Props.png). Verify the changing floor, waterline, door clearance and actor contacts on reverse seek. Use the exterior `sinkingShip` only when the shot actually needs the outside.

### Food and serving

Use the [food and kitchen sheet](Food-Props.png) and [additional props](Story-Supplies.png) to choose exact prop types. Inspect [food.mjs](production/food.mjs) and [supplies.mjs](production/supplies.mjs) for geometry and anchors. The sheets scale objects individually for review. Check their relative sizes in the episode. Start with `palengke` for a market, `restaurant` for dining or `shipKitchen` for the galley.

- `adobo`, `pancit`, `sinigang`, `silog`, `friedChicken`, `grilledFish`, `friedEgg`, `lumpia`, `rice` and `cookedMeal` include their dishes. Use separate pieces such as `pandesal`, `barbecue`, `mango` or `pizzaSlice` for individual pickups.
- For a bite, chop or spill, plan the visible change in the blueprint. Use the available [phase tracks](STORY-PRESETS.md#geometry-and-interaction) and author any missing geometry locally. Keep a single prop ID through the action.
- Give each support its own ID. Place props from the bottom up using `surface` on a table, desk, serving tray, scale, chopping board, frying pan, empty plate, bowl or basket. Stop applying placement when a hand takes over. Verify the grip and release in the actual camera.

For example, use `{ id: 'scale', type: 'weighingScale' }` and `{ id: 'fruit', type: 'mango' }` in the episode's `environment.mjs`. Add `{ time: 0, actor: 'scale', value: .6, duration: .5 }` to the action track. The value from 0 to 1 animates the needle and pan. The director chooses the reading. In the episode's `main.mjs`, import the helper and place the fruit before framing it. Preserve the other choreography in the callback.

```js
import { placeOnSurface } from '../production/food.mjs';

export function direct(frame) {
  placeOnSurface(frame.items, 'fruit', 'scale');
  film(frame);
}
```

The optional fourth and fifth arguments are offsets in local X and Z. For a meal on a tray, first place the tray on the table, then call `placeOnSurface(frame.items, 'lunch', 'tray', -.14, 0)`. A carried tray can keep its load while the character holds the handles.

### Start an episode

Start with [Nico · Ang munting kampana](Episode-Flow/index.html). This example combines four camera movements with a custom wrist gesture. The AI director chooses the shots and writes the transitions for the new story. Use the [catalog](production/presets.json) to find existing assets. The episode is authored in JavaScript and built as a standalone HTML file.

From the studio root, copy only the editable modules into an unused folder. Replace `Episode-River` with the new episode's name.

```powershell
$name = 'Episode-River'
New-Item -ItemType Directory -Path $name -ErrorAction Stop
Copy-Item -Path 'Episode-Flow/*.mjs' -Destination $name -ErrorAction Stop
```

1. In `environment.mjs`, select the world, lighting, seed and objects. Keep the original studio library intact. The offline build embeds the shared runtime and the episode modules.
2. In `choreography.mjs`, replace the example cast and actions. Create each subject once. Reuse the same IDs through all shots. For an action outside the catalog, write a local function like `ringBell`. Derive hand targets from the current pose, update the rig and bring the prop's grip back to the hand in parent space. Explicitly choreograph the release, landing or handoff.
3. In `camera.mjs`, copy just the selected preset keys with `structuredClone`. Adapt distances, targets, yaw, lens and timing for the action. Choose the joins yourself. For compatible orbit keys, use one `createRig` with increasing times and shared tangents. Unwrap yaw across 360 degrees. For incompatible rigs use overlapping clips with `sequence` from [Camera-Kit](Camera-Presets/Camera-Kit.mjs). Keep both clips in the same world space. Use a moving anchor for tracking and test the path for obstructions.
4. In `main.mjs`, wire the custom functions into `direct(frame)`. Run choreography before the camera so it sees the updated pose. Use absolute seconds from `frame.time` to support reverse seeking and temporal sampling. Keep the custom path and player camera markers in sync. The example's `film` function controls the final view. For a deliberate cut, change that path at the edit and set `cut: true` on the matching camera marker to keep shutter samples on the correct side.
5. Build and audit the new episode. Substitute the new folder in both commands.

```sh
node build-episode.mjs Episode-River
node --input-type=module -e "import {episode,direct} from './Episode-River/main.mjs'; import {inspectScene} from './production/inspect.mjs'; for (const aspect of [9/16,1,16/9]) console.log(aspect, inspectScene(episode,{direct,aspect}))"
```

Open the resulting `Episode-River/index.html` for **Run look check**. Inspect the first frame, transitions, hand contacts and final frame. Scrub backward to confirm that returning to the same time restores the same pose. Check that moving camera joins preserve position, direction, lens and speed. Deliver the local modules and HTML together. `main.mjs` and its `direct` callback remain the editable source; the HTML embeds the episode object only to initialize the shared renderer. A JSON export cannot preserve the custom callback.

## Episode modules and connected worlds

For connected sets, inspect [connection planning](world/connection-plan.mjs) and [travel](world/travel.mjs). Use the same four Episode-Flow modules. Keep the environment, actors and camera on one clock.

Build only trusted modules. Keep custom direction in the episode. Opening or saving a JSON preview cannot preserve the callback.

Use sibling modules with static single-quoted imports such as `import {shots} from './camera.mjs'`. The builder maps `three`, the studio's `../src/`, `../world/`, `../production/` and `../Camera-Presets/Camera-Kit.mjs` imports into the offline player. Keep external assets and network requests out of the module graph.

## Choreography

- Set `move` and `duration` with a walk or run. Use `navigate: true` for a collision-checked detour. The planner uses a bounded 32 cm grid with segment checks every 12 cm. Plan legs under 40 m with clear start and end points. Split long routes into waypoints. Leave clearance for props that move during a shot.
- Use `walkUpstairs` or `walkDownstairs` with `move` across the actual stairs. In `staircases`, travel at x = 4 from z = 8.42 to z = 1.52 with y = 0 for the upper landing. Reverse those endpoints to descend.
- Set `approach: true` with an action and an explicit target. The first 53 percent of the action window is travel. The remaining time is for contact. Use a separate `move` cue when approaching from a particular angle.
- A `give` action uses the prop ID as `target` and the receiving actor ID as `handoff`. Stage both actors within reach. Ownership changes at 60 percent of the gesture. Place the original prop close to the giver or pick it up first.
- Pair `dig` with `shovel`, `pullRope` with `rope`, and driving actions with a vehicle. Place doors, chairs, tools and vehicles as named props for targeted interactions. Built-in set doors also accept untargeted open and close cues.

## Film a continuous shot

For new episodes keep strict stability enabled. Use the [Reels timing and delivery guide](AI/CAMERA-STABILITY.md) for cue selection, measured movement windows, required subjects and mobile review. Reserve the full set before adding a reveal. Compare shared landmarks across every cut. Repair critical findings before delivery.

The player blends the pose, orientation, lens and focus across camera cues. `blend` specifies the total transition window in seconds. The default is 1.45 seconds, shortened near adjacent cues. Use `cut: true` only for a deliberate edit. Leave enough time for large moves.

The `direct({time, camera, items, world, scene, aspect})` callback runs after pose sampling and before the final world update. Compute offsets from absolute time. Reuse the camera, avoid persistent increments and keep the subject in view. It may run several times per output frame and out of chronological order.

- Use `aperture` between 0 and 4 on a camera event. Zero keeps the frame sharp. Use modest values for background separation.
- Use `exposure` between 0.6 and 1.8 with `fade` in seconds. Preserve the world's daylight or evening exposure unless a lighting change calls for adjustment.
- Keep each face readable throughout a turn. Use the gaze, expression, travel path and camera parallax to suggest looking sideways or moving away. Production aligns the face and costume to the final camera. Check that foreground props, walls and other actors leave the expression visible, especially during orbits and handoffs.

## Lighting for phone playback

Review the [world lighting samples](World-Look.png). The material library handles moving edge highlights and shadow tint. Keep the chosen location's daylight, weather and local lights. Use the same seed, time and camera to compare two renders. Check the subject at phone size and inspect a frame with the brightest window or lamp in view. For custom scenery reuse the world kit and its material kinds. Reserve light-emitting materials for actual sources. Rebuild the episode after a shared renderer change because the standalone HTML embeds its own copy.

Use `cameraPolicy: 'story'` and compose at 9:16. Choose the environment and light for the approved beat. Inspect [lighting profiles](world/lighting-profiles.mjs). Set them in the episode's environment module. The shared renderer applies [the corresponding color settings](world/story-light.mjs). Connected routes blend settings as the camera travels. Keep the same seed when comparing revisions.

- For open daylight, aim for brightness around 62, median saturation around 45% and 20–25% directional shade. Frame real shadow casters such as trees or buildings toward the lower third. Keep the face, hands and story prop readable.
- Use the scene's own Look Check guide for night, snow, sea, warm cabins and sunsets. Check whether the face belongs in the light, including when a character walks past a lamp. Avoid a second global color filter or full-frame glow.
- Review the 9:16 contact sheet at phone size. A dark painted wall counts toward dark pixels. Only the shadow mask measures directional shade. For a dark or washed-out shot, check the key light, nearby fixtures, foreground coverage and camera direction before changing exposure.
- Run Look Check again at the final format after corrections. Resolve failed frames before portrait movie or sequence export. Review every warning, including shadows and eye visibility, with the shot in motion.

## Verify and export

After final checks, follow `Finished-Projects/README.md` at the repository root. Copy the finished delivery into its own local subfolder there. Keep all original files and previous deliveries. Verify the exported copy and give the user its path.

For the supplied example, run the following in the studio root. Replace the folder name for your copy.

```sh
node --input-type=module -e "import {episode,direct} from './Episode-Flow/main.mjs'; import {inspectScene} from './production/inspect.mjs'; console.log(inspectScene(episode,{direct}))"
```

Review each flagged range. Camera speed and acceleration are in metres per second and metres per second squared. Pan and zoom rates are degrees per second. The checker uses geometry and transforms. Review the actual rendered output for visual issues.

Choose the final format and use **Run look check** in the built episode's `index.html` so the custom direction runs. Click flagged thumbnails, check both sides of cuts and compare faces in left, right and crowd views. Verify highlights on pavement, lettering and windows. Use **Save contact sheet** for before and after comparisons with the same seed, camera and format. See the [measurement guide](PRODUCTION.md#review-lighting-and-motion-before-export) for the thresholds. Repeat after making changes.

Select the final resolution and use **Export PNG sequence** in a browser that supports local directory access. Each frame uses four subpixel samples across 42 percent of the frame interval. Samples stop at deliberate edits. A fresh folder contains silent numbered frames starting at zero. On cancellation, completed files remain available. For real-time WebM use **Record WebM**. Slow devices may drop frames during real-time capture.

Use [Aerial camera](AI/AERIAL.md) for shot selection and measured openings. Keep `direct` deterministic and rerun the actual flight, lighting and mobile checks.
