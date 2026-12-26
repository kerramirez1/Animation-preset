# Episode-local assets

Start from [Episode-Flow](../Episode-Flow/README.md) and keep the shared registry read-only. These diagnostics are technical examples. Never copy their timeline into a new story.

## Decide before building

| Decision | Evidence to record |
| --- | --- |
| REUSE | Existing form, finish, sockets and action already match. |
| ADAPT | Measure the destination and change fit, pose, material or timing. |
| COMBINE | Existing components can meet the requirement together. Declare parents and clearances. |
| CUSTOM | Add a small local gesture, accessory or trim. Give any solid part a collision contract. |
| BUILD | Essential geometry, joint or room is absent. Write a trusted local recipe. |
| VALIDATE | Check every placement, including reuse. Inspect physical support and projected composition. |
| PROMOTE | Only after verification and explicit user approval. |

1. Inspect [the registry and source](START-HERE.md), world kit, rig and up to three relevant builders. Search function, visual family and interaction in English and Filipino. Read the draw code and watch the preview.
2. Time the voice-over and script. Separate action, camera and caption timing.
3. Use the [user camera plan](CAMERA-PLAN.md) to identify necessary views and interactions. Write one row per missing capability. Include purpose, candidate IDs and reasons, visible sides, approximate and measured size, origin, parent, sockets, support, collision shape, sweep envelope, states, user and release, approach route, lighting, lens and distance, phone visibility, tests and fallback. Mark estimates, then remeasure in the destination.
4. Check feasibility for each shot and disclose adaptations. Obtain approval of the whole blueprint before building a story.
5. Author in local modules. Keep strict stability, hybrid actors and cutout enabled. Use the [illustrated style guide](STYLE-GUIDE.md).
6. Check and repair at the source. Repeat the affected frames and the full gate. Do not publish a critical failure or treat missing evidence as a pass.

```sh
npm run find -- "laboratory"
npm run find -- "pinto"
npm run find -- "baul"
npm run find -- "gauge"
npm run find -- "kahon"
```

## Load the definitions once

Keep the four Episode-Flow modules. For BUILD add a fifth file named `custom-assets.mjs` beside them. In [main.mjs](../Episode-SoundingsLab/main.mjs) re-export its named binding.

```js
export { assets } from './custom-assets.mjs';
```

Minimal working subset of [the probe](../Episode-SoundingsLab/custom-assets.mjs) in metres, Y up, front +Z. Use the shared material roles from [object-kit](../production/object-kit.mjs). The optional registry fields are arrays. Builders are trusted local code. Never put functions, module paths or executable strings in the serializable episode document.

```js
import { ink, cream, teal } from '../production/object-kit.mjs';

const probe = {
  id: 'salinityProbe',
  placement: 'hand',
  anchors: ['tip', 'grip'],
  draw({ box, cyl, anchor }) {
    cyl(ink, 0, .16, 0, .105, .32);
    cyl(0xe46d39, 0, .19, 0, .119, .16);
    cyl(cream, 0, .339, 0, .147, .112);
    cyl(teal, 0, .409, 0, .14, .028);
    box(0x185369, 0, .344, .071, .08, .065, .02);
    box(0x85d3c5, 0, .35, .083, .046, .023, .006);
    anchor('screen', 0, .35, .086);
    anchor('grip', 0, .18, 0);
    anchor('tip', 0, 0, 0);
  },
};
export const assets = { props: [probe] };
```

Use the type `salinityProbe` once in the definition list. Its instance `meter` lives in [environment.mjs](../Episode-SoundingsLab/environment.mjs) on the existing instance `bench`. Give every placement a different instance ID. Focus, ownership, camera and action cues refer to that ID.

```js
const meter = {
  id: 'meter', type: 'salinityProbe',
  place: { relation: 'on', target: 'bench', offset: [0, 0, -.26] },
};
```

- Supply `{assets, direct}` to `createProduction(episode, options)`, `inspectScene(episode, options)` and `createPlayer(canvas, options)`. Pass `{assets}` to `validateScene`. Call `requireDelivery(report)`. Player, CLI and builder resolve the main export. Stock calls need no options. Only use static imports to sibling modules, three, shared src, production, world or Camera-Kit. Keep folders flat. Treat all episode JavaScript as trusted source reviewed before execution.
- A prop needs `id`, `placement` (floor, hand, surface, wall or ceiling) and `draw`. Declare required anchor names. Provide positive sizes, material roles and correct supports. Use `joint(name,x,y,z,draw,(node,t,u)=>...)` for absolute transforms and a timed `value` cue from 0 to 1. Assign `anchor(name,x,y,z,jointNode)` to move with the pivot. For discrete variants supply `phases`, draw each named `variant` and use phase cues. Use explicit physical interactions and measured support sockets where needed.
- A room definition in `assets.worlds` has `id, size, entry, draw`. Size is clear interior width, height, depth. Entry is inside the footprint at Y zero. The shell owns six surfaces. Use `draw({b,box,anchor})` for static geometry. Build functional openings from separated solids and give moving panels their own prop. The lab demonstrates an internal opening. For through-roof flights, use an actual surveyed opening on a supported set. The rectangular room host is for one location.
- Use `place.relation = 'attached'` with a target socket and local offset. The [deck](../Episode-SoundingsDeck/environment.mjs) uses deckCenter and the station's attachment. Confirm the full transformed base and up vector, then check pitch, scale and clearance on every frame. Keep meshes and materials out of `direct`. Session disposal releases the shared library and session-owned instances.
- Use [choreography](../Episode-SoundingsLab/choreography.mjs) for pickUp, give and putDown. The source support receives the returned probe. Validate the grip against the hand and the screen against the camera separately. Use an explicit destination and release time when designing other transfers.

## Diagnostic decisions

| Need | Rejected or reused candidates | Geometry and acceptance |
| --- | --- | --- |
| Tidal calibration bay | laboratory lacks the partition and access aisle. shipEngineRoom includes unrelated machinery. Reuse the interior lighting model. | 14 x 6 x 26 m shell, partition at Z -4, opening 2.2 x 3.42 m. Gate width 2.1 m with a pivot at X -1.05. Check both faces, wheel clearance and intermediate swing. |
| Dry case and meter | antiqueChest supplies a hinged lid but lacks a latch cycle and sample tray. A pressure gauge alone cannot pass between operators. | A 0.92 m bench supports the case and a separate probe. Verify latch, lid, pickup, cut, handoff at 5.6 s and return. Use the display for readability and grip for hand contact. |
| Sampling run | Reuse sailingShip with its existing moving hull. Add a low station and measured shore. | Scale 0.55 and 2.4 m local bow offset. Check waterline, deck normal and the orbit and landing in portrait. |

## Run from Animation-Studio-V2

```sh
node --test custom-assets.test.mjs
npm run check:catalog
npm run check:story -- Episode-Flow
npm run check:story -- Episode-SoundingsLab
npm run check:story -- Episode-SoundingsDeck
node build-episode.mjs Episode-SoundingsLab
node build-episode.mjs Episode-SoundingsDeck
npm run preview:custom -- Lab --views
npm run preview:custom -- Deck --views
npm run preview:custom -- Lab --motion
npm run preview:custom -- Deck --motion
node AI/custom-events.mjs Lab
node AI/custom-events.mjs Deck
npm run report:custom
npm run build
npm test
```

The report compares the standalone file fingerprint against the views, exported frames and event sheets. After any source change rebuild the episode, then rerun all three checks for that fixture. The sample scripts target the two Soundings diagnostics and their named shots. For an episode, use its own landmarks and timestamps in the studio player and the same delivery gate.

Set BROWSER_PATH to a local Chromium executable when Edge is unavailable. The fixture review uses software WebGL. Expect two standalone index.html files, no critical findings and rendered evidence under output/Soundings. The motion check exports every frame with one sample for review. The player retains its normal four-sample export. Run Look Check again at delivery resolution, inspect all warnings and watch at both speeds. A software render is insufficient evidence for phone playback. Budget 33.33 ms at 30 fps or 16.67 ms at 60 fps.

| Finding | Repair |
| --- | --- |
| assets duplicate or invalid type | Choose a unique recipe ID and verify the main export. |
| Missing offline module | Move the module beside main and correct the import. Rebuild before review. |
| Invalid dimensions or missing anchor | Correct the source geometry and socket, then remeasure. |
| Support, penetration, collider or ownership | Compare frame and adjacent samples, restore parent, pivot or grip and test the sweep. |
| Visibility or room shell | Restore missing surfaces, verify the path and stage a clear line to the intended feature. |
| MicroCut or correction | Maintain the connected landing or compose a distinct motivated shot within the measured set. |

## Promotion

With explicit approval, repeat duplicate and bilingual discovery checks. Remove episode dependencies. Choose a stable ID and owning shared kit. Supply measured anchors, material roles, states, example, preview and construction, interaction and delivery tests. Register in the owning source and add English and Filipino keywords. Regenerate with `npm run catalog`, then verify `npm run check:catalog`, search results, offline build and full regression suite. Keep fixtures out of search.
