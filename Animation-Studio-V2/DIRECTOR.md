# Round Windows Director

Director is an optional JSON sequence editor. For new storytelling episodes, use [the code-driven workflow](AI-PRODUCTION-RULES.md). To preview or edit an existing Director sequence, first run `npm run build:tools`, then open `tools/Director.html` in a browser with WebGL 2 and import maps. The HTML contains its scripts and Three.js r186. Nothing needs to be uploaded. Press **Play** to watch the initial five shots or select a shot to edit its settings. Use the slider to inspect exact moments.

## Directing a set

Choose **Lighting** and **Weather** per shot. Older version 2 files default to morning and clear weather. The Night look checkbox and Day to night transition override the light selection. Station keeps its original lighting. Storm includes occasional lightning. Rain keeps the wet surfaces without lightning.

**Extras** adds up to 12 background performers. This control is disabled on Station, bridge crossings, cutaways and vehicle interiors. Preview the blocking on each shot. Extras use fixed positions and do not navigate around furniture. Use **World route (no lead)** for the driver viewpoint and underground reveals.

Set actions play automatically. To time them yourself, enter a **cue** track in the shot editor. Values between 0 and 1 control the set's moving parts together, including the gate, drawer, door, bell mechanism or helm. Time is in seconds from the start of the shot. For a four-second shot, this opens the gate and closes it again.

```json
{"tracks":{"cue":[[0,0],[1.4,1],[2.8,1],[4,0]]}}
```

## Try the examples

Use **Open sequence** to load a file from `director/examples/`.

| File | What to check |
| --- | --- |
| [Showcase.json](director/examples/Showcase.json) | 15 vertical shots across the new sets with weather, cast, extras and an animated cutaway. [Review camera framing](World-Sets.png) |
| [World-Cast.json](director/examples/World-Cast.json) | Eight vertical character shots across checkpoints, a province, a city, rice fields, a beach and a village. [Preview the cast](World-Cast.png) |
| [Harvest.json](director/examples/Harvest.json) | Three vertical rural shots through a weigh station, a moving gravel truck and a second roadside barrier. [Preview frames](Harvest-Preview.png) |
| Homes.json | Four 22-second walkthroughs of Simple House, Bahay Kubo, Mountain Cabin and Studio Apartment |
| World.json | One 30-second vertical shot through a house, village, bridge, mountains and sea |
| Swimming.json | All nine water actions, including a dive, underwater stroke and resurfacing |
| Climbing.json | All ten climbing and elevated actions with ladders, ropes, holds and platforms |
| Office.json | Walk, door, phone, button, quick reaction and wide pull-out |
| Delivery.json | Box carry, pot handoff between characters, pour, vertical follow and floating camera |
| After-hours.json | Window approach, focus change, cutaway, timed whisper and changes in light |

## Connected World

Choose a **World** and set **World seed** in each shot. Keep the seed to reuse the same layout. Use a regular camera to frame the cast. Select **World route (no lead)** for a scenery shot with optional extras. Choose **Cast route** to follow the route while framing the lead and partner. Use authored framing to keep the original camera aim. Duration, reverse and speed ramps also work on this route. Selecting **Station** restores the original set for older sequences. The [World Lab guide](WORLD.md) covers navigation, the standalone preview and limits on custom camera moves.

## Swimming and climbing

Choose Auto direction, Full framing and None for handheld props when previewing the new movements. Open either example and select a shot to inspect the contacts. The water and climbing equipment appear in Director and Character Studio previews. Transparent PNGs from Character Studio contain the character and held prop only. Director PNGs include the set.

The arrays `swimmingActions` and `climbingActions` in `src/index.mjs` list the available IDs. The crossing strokes, dive and surface accept `travel: [x,z]`. Example: `actor.animate(1, 'swimForward', { duration: 3, travel: [4, 0], direction: 'left' })`. The swimmer pivots around the hips. The waterline, bubbles and flotation are animated procedurally.

The ladder, wall and rope actions use eight alternating steps. Set their speed through the shot duration. In a custom scene use `course(actor.profile)` from `src/adventure.mjs` for rung spacing and bar height. Coordinates are in body units before the profile scale. Authored contacts assume the default direction and unmodified limb targets.

## Working with shots

- Set **Direction** to Auto to follow the motion or choose one of eight direction cues. Faces stay toward the camera throughout an orbit, including partners and extras. Side cues move the eyes and adjust the stance. Back cues lift the gaze. Cinematic drift adds a small lateral camera move for back cues, Walk away and Turn around. Choose Authored framing to keep the original camera path.
- Set **Prop** to Auto for the action's suggested item. Choose None to hide it. Choose a scene partner for a handoff or a conversation. Give and Receive transfer the item between the characters. Other shots use a listening partner. The hands have reach limits. Props are choreographed and have no collision or fluid simulation.
- **Auto** framing scales the camera by measured character height. It protects heads during selected close-ups, maintains the body in tracking shots and follows props in Insert. **Full** keeps the visible cast and props in frame, sometimes widening intentional close-ups. **Authored** retains the scaled camera path without fitting. Use the latter for architecture and deliberate crops.
- Use **Reverse camera** to reverse only the camera path. The speed ramp changes progress through that path. The playback speed next to the playhead changes preview speed only.
- Each incoming shot owns its transition. Overlap is limited to 45% of either neighboring shot to prevent three active scenes. A cut is instantaneous. Match cut centers the primary heads at the edit. The compositor renders both views for a dissolve, zoom, wipe, whip pan, blur, flash or lighting transition. Wipe, night grading and directional blur are screen effects. Focus blur uses the depth buffer.
- **Add shot**, **Duplicate**, the arrow buttons and **Remove** edit the sequence. Shots are individually staged. Transitions connect shots visually. Positions and props reset at each new shot.
- **Save sequence** writes a local JSON file. Save edits before closing. **Export PNG** captures the current frame at 1080 × 1920, 1920 × 1080 or 1440 × 1440. Movie encoding and audio transcription are separate workflows.

## Timed keys

Expand **Keyframes and travel**. Supply only the desired tracks and click **Apply keys**. This example requires a shot lasting at least two seconds.

```json
{
  "travel": [1.5, 0],
  "tracks": {
    "direction": [[0, "front"], [1, "frontRight"], [2, "right"]],
    "expression": [[0, "neutral"], [1, "confused"]],
    "gaze": [[0, -0.5], [1, 0.8]],
    "phoneme": [[0, "SIL"], [0.6, "MBP"], [0.72, "AA"], [1, "SIL"]],
    "focus": [[0, 3.5], [2, 4.8]],
    "aperture": [[0, 0.3], [2, 1]]
  }
}
```

Times are increasing local seconds. Travel is horizontal X and depth Z in scene units on the actor's local stage. It applies to traveling steps, running and carry. Mirroring also mirrors the travel axis. Put the actor root at the starting position for a custom path. The original walk and march still cycle in place.

| Track | Accepted values |
| --- | --- |
| direction | front, frontRight, right, backRight, back, backLeft, left, frontLeft |
| expression | auto or a named expression from `src/expressions.mjs` |
| phoneme | SIL, MBP, AA, E, I, O, U, FV, L, S, TH |
| gaze, look, nod | −1 to 1 |
| talk, puff, blush, sweat, tears, raise, anger, dart, pupil | 0 to 1 |
| wristL, wristR | −3.14 to 3.14 radians |
| focus, aperture | 0.01 to 240 scene units and 0 to 4 respectively |

Expression and phoneme keys hold until the next key. Time the mouth shapes to your dialogue, including SIL in pauses. A phoneme overrides talk. Direction keys turn through the shorter arc. Numeric tracks interpolate smoothly. Some facial effects only appear in the front drawings. Keep the sequence within 1 MB and 100 shots. Each shot lasts 0.25–60 seconds.

## Integration and verification

- `src/index.mjs` exports the cast, actions, directions, expressions, phonemes and props. The original `animate`, `pose`, `attach`, `motionBounds` and orthographic `frameCamera` APIs remain available. Use `actor.animate(t, 'walkTravel', { duration: 3, travel: [2, 0] })`. Animated displacement is on `actor.body` so your scene owns `actor.root`.
- `Camera-Presets/Camera-Kit.mjs` provides standalone perspective shots. See `Camera-Presets/CAMERA-MOVES.md`. The development workspace uses a single Three.js runtime at the top level.
- `director/timeline.mjs` validates and samples shot data. `director/stage.mjs` supplies the example set, attachments and partner. Render each sampled pose immediately because both passes reuse the cast. `director/compositor.mjs` accepts a renderer and a stage function returning a scene and perspective camera. Call `dispose()` on the compositor and stage when done.
- For isolated preview and transparent character PNGs use `tools/Character-Studio.html`. For camera calibration and copyable code use `Camera-Presets/Camera-Lab.html`. The included JPG and MP4 contact sheets and demos are original reference assets.

From a fresh extract with Node 24, run the following commands at the top level. Skip offline setup if Three.js is already installed.

```sh
node offline-setup.mjs
npm run build
npm test
```

For a visual check, open all three pages. Play each example in portrait and landscape, pause during a transition, scrub backward, save and reload the sequence and export a PNG. Check framing on a phone and desktop, especially headwear and prop alignment. Automated tests verify geometry and render-pass orchestration. Actual shader output and hardware performance require a WebGL 2 browser.
