# Optional Production JSON player

Use JavaScript modules in [Episode-Flow](Episode-Flow/) for the default code-driven storytelling workflow. This guide documents the optional JSON scene player for users who explicitly need that format. It has fixed scene fields and does not retain custom JavaScript choreography or a custom camera callback. Build optional tools with `npm run build:tools`, then open `tools/Production.html` in a WebGL 2 browser. Pick an episode, press **Play** or click a camera cue to jump to that shot. Use **Open scene** to load a local JSON scene. **Save JSON** writes a normalized copy. The player is self-contained and uses the same Three.js runtime, cast, worlds and camera presets as the studio tools.

## Preview a turn

Select [Nico · A second look](Productions/Second-Look/scene.json) in the episode picker. Nico glances left and right, turns at 2.5 seconds and walks away at 4.5 seconds. The camera circles him from 7 to 13 seconds. Scrub through 10 seconds to see his expression as the camera passes behind his original position.

Direction cues control gaze and gait. The face and costume track the camera, including after a custom camera adjustment. For a sideways glance without moving the feet, use `lookLeft`, `lookRight` or a `gaze` cue. Use `cinematicDrift` for gentle parallax during a turn or a walk away.

## Direct a short story

Select [Nico · Ang lihim ng kahon](Productions/Mystery-Box/scene.json) for a silent 12-second example. Use **Jump to a story cue** below the camera timeline to review words, reactions and overlays. Try 3.65 seconds for the arrow and 7.6 seconds for the live reaction bubble. **Save JSON** expands the story and crowd shortcuts into ordinary tracks that you can edit.

Set an explicit scene duration in seconds. Reuse any of these fields in a Production scene.

| Field | How to use it |
| --- | --- |
| `sequence[].lookAt` | Supply another actor or prop ID. Eyes follow its world position after the final camera adjustment. Use `fade` in seconds for the glance. A later numeric `gaze` returns control to the animator. |
| `reactions` | Each entry needs `actor`, `time` and `emotion`. Defaults give 0.16 s of anticipation, 0.18 s of fade in and out and a 0.7 s hold. Override `delay`, `fade` or `hold`. Reactions on the same person must finish before the next starts. |
| `stories` | Give an `actor`, a prop `target` and six increasing start times in `times`. The sequence opens on the object, establishes the character, cuts to the object, shows a reaction, reveals the result and holds on the face. Reserve these camera times. |
| `crowds` | Give a unique short `id`, `at` origin, `count` and `formation`. Optional `spacing`, `costume`, `lookAt`, reaction `time` and `emotion` control the group. Members use IDs like `friends_1`. The total cast limit remains 24. |
| `overlays` | Give `time`, `duration`, `type` and `target`. Use `include` for additional subject IDs in a cutaway. A panel can share the frame with a single inset, arrow and highlight. |
| `captions` | Supply ordered `time` and `text` entries, up to 48 characters each. The word stays until the next word or 0.85 s, whichever comes first. Set `duration` for gaps or longer holds. Use `emphasis: true` for gold text. |

The [catalog](production/presets.json) lists all formations and overlays. Choose `queueLine`, `armyFormation`, `marketCrowd`, `surroundCharacter`, `audienceRows`, `panicScatter`, `groupReaction` or `streetPedestrians`. Leave enough space for walking and scattering. The generated paths are editable.

Use `reactionBubble` for a face and `magnify` for a detail. The `underground` and `mechanism` panels isolate the specified live geometry below the main view. Place the subjects and moving parts in the scene first. These are diagram views. They do not excavate terrain. The `transparentWall` pass fades foreground geometry up to the nearest subject bound. Use `splitScreen` with a second ID in `other`, or `beforeAfter` with an earlier scene time in `before`. The `arrow` and `highlight` markers track the target in the main shot.

### Time cues to a voice recording

Use **Load audio** with your local recording. A caption's optional `clip` is the zero-based index into `audio`, making its timestamp relative to that dialogue or narration clip. Supply the word timings. There is no speech recognition. A nested `event` takes normal sequence fields and `react` takes reaction fields, both inheriting the word's start time. The saved scene uses absolute timestamps. With `storyboard()`, supply the same arrays inside each beat, using local times and local clip indices. Put crowds in the setup.

```json
{
  "duration": 4,
  "characters": [{ "id": "nico" }],
  "audio": [{ "id": "voice", "kind": "narration", "time": 1, "duration": 2 }],
  "captions": [
    { "time": 0, "clip": 0, "text": "May" },
    { "time": 0.45, "clip": 0, "text": "tao!", "emphasis": true,
      "event": { "camera": "reactionShot", "focus": "nico", "cut": true },
      "react": { "actor": "nico", "emotion": "shock" } }
  ]
}
```

### Interact with props

Add `fill` from 0 to 1 to a cup, pot, bottle or drinks prop to use the visible liquid rig. Use equal capacity units for all vessels. A pour transfers up to `amount`, capped by the source level and available space. Place the receiver below the pouring hand within 1.8 scene units. The stream is a visual connection between the rims. The level tracks are deterministic when scrubbing.

```json
{
  "duration": 5,
  "characters": [{ "id": "nico" }],
  "props": [
    { "id": "pot", "fill": 0.8 },
    { "id": "cup", "at": [0.55, 0.35, 0.6], "fill": 0.1 }
  ],
  "sequence": [
    { "time": 0, "action": "pour", "target": "pot", "into": "cup", "amount": 0.6, "duration": 2 },
    { "time": 2, "action": "drink", "target": "cup", "amount": 0.4, "duration": 2 }
  ]
}
```

To drive a bell, give `pullRope` a rope `target` and the bell's ID in `link`. Use `present` on a phone or certificate to face it toward the camera while keeping the grip in place. A `give` cue with a recipient ID in `handoff` transfers ownership at 60% of the action.

## Review lighting and motion before export

Choose the output format, then press **Run look check** below the preview. The player pauses, samples up to 20 frames plus blueprint checkpoints and selected prop phase changes at the selected aspect ratio, then returns to your playhead. It includes both endpoints, prioritizes cuts and camera or exposure changes, then fills gaps. Select a thumbnail to inspect the frame at full preview size. **Save contact sheet** downloads a labeled PNG. Frame labels start at 1 like the player counter. Export filenames start at 0.

The check measures individual WebGL stills reduced to a maximum of 320 pixels on the long edge. Lighting is measured before adding graphics. The contact sheet includes graphics. PNG sequences apply captions and panels once at the output timestamp after temporal sampling. The check runs locally. Loading another scene or audio, or changing format, clears the results.

Motion warnings cover framing, contact, overlaps, sliding feet, sudden movement and caption conflicts. For the focused actor the checker also tests eye sightlines against other cast and props, face orientation and horizontal tracking. The WebGL check looks for visible face pixels near the head center. These are estimates. Review intentional occlusion, additional actors, captions and the interior of insets visually. Run `npm run check:scene -- Productions/Mystery-Box/scene.json` for the full geometry audit without WebGL.

| Guide for clear daylight | How the check measures it |
| --- | --- |
| Brightness near 62, range 54–70 | Mean displayed sRGB luma on a 0–100 scale with weights 0.2126, 0.7152 and 0.0722 |
| Shadow coverage near 23%, range 20–25% | Soft directional shadow mask weighted by fog visibility, divided by full frame area. Compare the lower third to the middle third of both axes. |
| Saturation near 45%, range 35–55% | Median HSV saturation of the entire frame, including sky |
| Contrast, range 11–33 | Standard deviation of displayed luma in brightness points |
| Dark pixels, range 1–75% | Share of the frame below 30 brightness, including dark paint and ink |
| Clipped whites under 1% | Share of pixels with all three channels at least 250 out of 255 |
| Face visibility | Average brightness of visible face surfaces covering at least 16 pixels together. Check individual faces and mirrored poses visually. |

Each frame uses the [guide for its lighting and environment](world/lighting-profiles.mjs). Night, firelight, interiors, backlight, snow, overcast, sunset and underwater scenes have their own ranges. **WARNING** flags values outside the guide, a dim face, a shadow boundary or a center more than 10 percentage points shadier than the foreground. **FAIL** flags 5% or more clipped whites, over 0.5% outside the shadow map or brightness more than 15 points beyond the guide. **PASS** covers the sampled checks only.

The check also fails if the face average falls more than 12 points below the guide minimum, or over 95% of the image is dark with contrast below 5. Inspect signs, eyes and moving shadows. In portrait episodes with `cameraPolicy: 'story'`, a missing review starts Look Check on the first WebM or PNG sequence request. Review the results and request export again. Fix failed frames and repeat the check before export. Warnings require confirmation. Other formats and policies keep the confirmation prompt for missing or flagged reviews. The check never changes exposure.

## Travel between locations

Use **Connect two places** to preview a route and save it as JSON. For 2 to 16 stops, see [the world connection guide](AI-WORLD-CONNECTION-RULES.md). Try **Jeepney to the city** for vehicle tracking or **The lantern crossing** for a walking character with a carried prop.

## Code-driven episodes

For AI-directed storytelling, start with [Nico · Ang munting kampana](Episode-Flow/index.html). Copy the [four authoring modules](Episode-Flow/) into a new episode folder. Follow [the code-driven workflow](AI-PRODUCTION-RULES.md) for selecting and adapting camera keys, authoring custom character gestures and auditing the complete episode.

Open [Morning at the market](Episode-Template/index.html) for a portable example with a custom Three.js camera. Follow [the episode workflow](AI-PRODUCTION-RULES.md) to build another standalone episode. The camera blends adjacent cues by default. Set `cut: true` for an intentional edit.

## Author a JSON scene when requested

Give the assistant this guide, [the generated preset catalog](production/presets.json) and one of these examples.

| Example | What to study |
| --- | --- |
| [The lantern keeper](Productions/Episode-001/scene.json) | A walk in the rain, an animated treasure chest and a reaction close-up |
| [The courtyard](Productions/Episode-002/scene.json) | Separate actors sharing a handshake, dialogue and wardrobe |
| [Roadside rescue](Productions/Episode-003/scene.json) | Moving ambulance, bouncing ball, picking up and carrying a kit |

Ask the assistant to write one version 1 scene in a new episode folder. Keep one unique ID per performer or object. Choose the world and seed first, stage the subjects, then time the action, camera and effect events. Reuse the same IDs across shots. Keep the studio source files unchanged while authoring episodes. Run the scene checker after editing. Resolve unintended overlaps and reach warnings. Inspect the result at the intended aspect ratio before recording.

A minimal example follows.

```json
{
  "version": 1,
  "title": "The discovery",
  "world": "attic",
  "lighting": "candlelight",
  "duration": 5,
  "fps": 30,
  "characters": [{"id":"lead","model":"nico","at":[-0.6,0,0]}],
  "props": [{"id":"chest","type":"treasureChest","at":[0.3,0,0.5]}],
  "sequence": [
    {"time":0,"actor":"lead","camera":"cinematicDrift","action":"think"},
    {"time":2,"actor":"chest","camera":"objectReveal","value":1,"duration":1},
    {"time":2.4,"actor":"chest","effect":"goldenGlow","duration":2.6},
    {"time":3.6,"actor":"lead","action":"surprise","emotion":"shocked","camera":"reactionCloseup"}
  ]
}
```

## Input contract

IDs are case sensitive. Choose values directly from the registry. The version 1 production format is separate from the Director version 2 shot document. Open older files in `tools/Director.html`.

| Setting | Meaning |
| --- | --- |
| `world`, `seed`, `lighting`, `weather` | One environment per document. Use the same seed to repeat the layout. Seed is an integer from 0 through 2147483647. |
| `duration`, `fps` | Seconds from 0.25 to 600. Choose 24, 25, 30, 48, 50 or 60 fps. |
| `characters` | Up to 24 entries with `id`, optional `model`, `costume`, `accessories`, `state`, `emotion`, `at`, `scale` and `yaw`. The model defaults to the ID. |
| `props` | Up to 96 entries with `id`, optional `type`, `at`, `scale`, `yaw`, `state`, `effect`. Types include props, vehicles and animals. The type defaults to the ID. |
| `at`, `move` | A three-number position in metres [x, y, z]. Y is relative to the ground or set mount. +Z faces the default camera. Yaw uses radians. Keep scene IDs stable when moving objects. |
| `sequence` | Up to 1024 chronological events. Time is absolute in seconds. A channel keeps its last setting until the next key. Avoid two keys for the same channel on the same subject at the same instant. |
| `audio` | Up to 128 timed cues for user-supplied audio. The document never loads a URL or filesystem path. |

### Events

- Use `actor` for the ID being changed, including props or vehicles. The first character is the default. Use `target` for another subject and `hand` for L, R or both. Place interaction partners within reach. A raised hand cannot reach across the street.
- Use `action`, `emotion`, `direction`, `gaze`, `nod`, `blink`, `talk`, `tears`, `sweat`, `blush` and `phoneme` for acting. Gaze and nod accept minus one through one. Face weights accept zero through one. Use `fade` in seconds for expressions or material changes.
- To pick up a prop use `pickUp` with a target, then `carry`. A held prop follows subsequent ordinary actions. To put it down, author its desired resting position with a move and use `putDown` with the same target. One held prop is tracked per person. For a handshake, set the other actor as the target.
- To open a cabinet or chest, use an object event with `value` from zero to one. This controls local hinges and similar parts. Use `cue` from zero to one for linked set mechanisms. Vehicle wheels follow distance along the authored path. Animals also use distance to drive their gait.
- Use `move` with a `duration` for eased travel. A camera event can share a movement event or have its own time. Use `focus` for the subject to frame. For dialogue, choose the other character as `target`. Use `worldRoute` to sample a location's authored camera. Specify duration to control how far a route progresses before the next cut.
- Use `physics` on an object for a deterministic response. For a bounce, set the starting Y above the ground. Use `effect` on the desired subject with a duration. Moving bodies, weather and particles are sampled at absolute times. The physics presets describe specific motions with simple ground contacts. They do not solve arbitrary collisions between moving bodies.
- `state` changes material appearance. For example, start wet, then set dry with a fade of eight seconds. Swimming in a water world applies a wet tint that fades after the swimming action. Damage states are visual treatments. Use the break effects for fragments.
- The cameras and named interactions include compositions built from existing movements. The animals and vehicles use shared parametric rigs. Sets have their own dimensions. Check prop clearance, seating, hair, clothing and camera occlusion manually.

### Local audio

Use **Load audio** to choose the files for the current production. A cue named `line1` matches a file such as `line1.wav`. Choose the whole set together. Loading another set replaces it. Up to 32 files and 64 MB of encoded data are accepted. Missing files stay silent. Do not put binary data in a scene.

```json
{
  "audio": [
    {"id":"line1","actor":"lead","kind":"dialogue","time":1,"duration":1.2,
     "phonemes":[[0,"MBP"],[0.12,"AA"],[0.53,"L"],[0.99,"SIL"]]},
    {"id":"steps","actor":"lead","kind":"footsteps","time":3,"duration":1,"gain":0.6,"reverb":0.1}
  ]
}
```

Phoneme times are relative to the clip. When dialogue has no phoneme keys, the player uses the speech envelope to drive mouth opening. This estimates loudness. Supply phoneme keys for precise mouth shapes. Ambience ducks under dialogue or narration. Actor-linked cues use screen position and distance for stereo placement.

## Code-driven workflow

Use Node from the Animation-Studio-V2 directory or import the same modules with a Three.js-aware bundler. No server is required for the standalone player.

```js
import { storyboard, createProduction } from './production/runtime.mjs';
import { renderFrames } from './production/render.mjs';

const scene = storyboard(
  { world: 'highwayOak', characters: [{ id: 'nico' }] },
  [
    { duration: 2, camera: 'follow', events: [{ action: 'walk', move: [1,0,0] }] },
    { duration: 2, camera: 'reactionShot', events: [{ emotion: 'shock' }] }
  ]
);
const production = createProduction(scene);
try {
  const shot = production.seek(1.25, 9 / 16);
  console.log(shot.warnings);
  await renderFrames(production, 9 / 16, async (frame, index, seconds) => {
    // Render frame.scene with frame.camera before this callback returns.
    // The next sample reuses the same objects.
  });
} finally {
  production.dispose();
}
```

**Export PNG sequence** saves silent, fixed-step frames to a new local folder in supported browsers. The default uses four temporal samples per frame with subpixel jitter. Set `{samples: 1, shutter: 0}` as the third argument to `frames` for single-sample output. The player offers PNG and real-time WebM capture when the browser supports it. Recording stops when the tab is hidden. The recording limit is 256 MB. Slow GPUs can drop frames during real-time recording. For fixed-step output, import `createPlayer` from `production/render.mjs`, pass a canvas, call `size(width,height)` and `load(scene)`, then await `frames(writePng,signal)`. The writer receives a PNG Blob, index and time. Always dispose the player. PNG frame export is silent.

## Verification

```sh
npm run check:scene -- Productions/Episode-001/scene.json
npm run build
npm test
```

The audit checks sampled subject transforms, reach, simple bounds, planted-foot movement, camera acceleration, rapid changes, and portrait framing. Notes identify frame ranges for review. Only the explicit focus subject is checked for head framing when a shot names a focus. Intentional offscreen subjects can produce notes. This checker does not inspect final pixels or detect every obstruction.

The build refreshes the offline HTML and the catalog. Edit the source modules and episode JSON files. The player is a local runner for structured scenes. A separate author or AI assistant supplies the story and its cues.
