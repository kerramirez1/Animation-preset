# Story presets for code-driven episodes

[Cutout Depth](AI/CUTOUT-DEPTH.md) follows the final camera automatically. Search for `tingala`, `yuko` or `directional outline` and follow `hybrid.cutout` in the result.

Use [Hybrid 2.5D](AI/HYBRID-CHARACTERS.md) to choose the model, clothing, shape, turn and visible parts. See the [cast](Previews/Hybrid-Cast.jpg) and [costumes](Previews/Hybrid-Costumes.jpg).

Start with [Story Polish v1](AI/STORY-POLISH.md) for the current acting, prop contact, captions and blueprint examples. Find live action recipes with `npm run find -- "hawakan ang pintura" --category=actions`.

Follow the [physics workflow](PHYSICS.md). Use a named `place` target, real seat or grip and measured local offsets. Never blindly transfer coordinates between locations. Check the destination clearances, define the missing anchors, obtain approval for the new story blueprint and verify the complete directed performance before delivery.

Choose exact IDs in the [room sheet](Story-Rooms.png), [object sheet](Story-Supplies.png), [food sheet](Food-Props.png) and [registry](production/presets.json). The product sheets frame individual models at different scales. The room sheet shows episode props with dressing enabled.

## Before writing the shots

Search the [object catalog](Catalog/objects.json) for exact IDs. The [object guide](AI/OBJECTS.md) explains the [15 groups of standalone props](Previews/Objects.jpg), their anchor points, artwork slots and animation controls. Check the default dimensions and measure clearances in the destination set.

Use the voice-over to list the intended beats, characters, rooms, visible props, initial and final states, timing, hand contacts, sight lines, light and camera choices. Mark each missing piece as an adaptation or custom geometry. Show the blueprint to the director for approval before making an episode. Reuse the existing room shell or parts in an episode-local module if the requested place is missing. Check openings, pivots and the actual route. A decorated room can have fixed furnishings that are unavailable as targets.

## Lantern Court

The [standalone benchmark](Episode-Lantern/index.html) is a 12-second silent sparring demonstration at 30 fps. Use the [editable modules](Episode-Lantern/) for reference when adapting the code-driven template.

| Preset | Usage |
| --- | --- |
| `portrait: 'jade'` | 2.5D face, teal eyes, dark bun, ivory robe and jade trim |
| `portrait: 'ember'` | 2.5D face, amber eyes, layered copper hair and a dark red-trimmed robe |
| `world: 'lanternCourt'` | Tiled ring at the origin, pavilion toward negative Z, moving blossoms and warm and cool lights. Start with `lighting: 'sunset'`. |
| `type: 'katana'` | Assign each blade its own ID. The local Y axis follows the blade from the grip. Use `grip`, `guard` and `tip` as contact and framing anchors. |

The portraits use an existing actor's proportions and animation rig. Use the original costume with them. Omit the portrait field for an unchanged legacy design. In a direct character preview use `createCharacter('aya', { portrait: 'jade' })`. In an episode, put the field on the character descriptor. Keep the camera-facing eyes and use gaze to suggest direction.

### Example shot plan

| Time | Shot | Check |
| --- | --- | --- |
| 0–1.3 s | reactionPullback | Read Aya's expression, hand and blade against the window light. |
| 1.3–4.5 s | twoCharacterTracking | Reveal Nico. Both blades meet at 3 s. |
| 4.5–7.3 s | wideCinematicOrbit | Raise the camera to show the counter at 6 s and both planted feet. |
| 7.3–8.5 s | reactionPullback | Hold Nico's reaction before returning to the pair. |
| 8.5–10.4 s | twoCharacterTracking | Both weapons connect at 9.2 s. Check the floor seal, flash and fragments. |
| 10.4–12 s | environmentalPullback | Let the dust settle and hold the broken seal through the final pose. |

The reusable [impact](production/blade-impact.mjs) and [seal and shadow](production/stone-seal.mjs) helpers use set-local coordinates. Mount them once on a rigid set root, as in [main.mjs](Episode-Lantern/main.mjs). Author contact timing and the landing point for the current animation. These are directed effects. They do not simulate arbitrary collisions. The player supports 1080 × 1920 output. Use **Run look check** at the selected size before export.

## 21 interiors and seven dressing styles

Use a single `world` from the **Story rooms** collection. Leave `dressing` out for just the furnished set. Supply a style to add named, interactive objects. These layouts use local floor positions and work with the single-world player.

| Room types | Layout |
| --- | --- |
| `cockpit`, `shipBridge`, `submarineInterior`, `controlRoom` | Instruments, pilot seats and steering control driven by the scene's `cue` from 0 to 1 |
| `cargoHold`, `boilerRoom`, `floodedBasement` | Cargo or pipework, with a rising water surface in the basement |
| `passengerCabin`, `bedroom`, `laundryRoom`, `diningRoom`, `dirtyKitchen` | Bunks, beds, clothes, dining or cooking stations |
| `schoolCanteen`, `karinderya`, `bakery`, `wetMarket` | Counter and food display |
| `library`, `pharmacy`, `laboratory`, `icu`, `waitingRoom` | Shelves, medicine stock, ward or seating |

Styles are `clean`, `messy`, `abandoned`, `poor`, `luxury`, `damaged` and `flooded`. These change prop finishes and add selected props. For example, `messy` adds a broom, bin and can. `flooded` adds wet surfaces and a puddle. Use `floodedBasement` or `sinkingShipInterior` for rising water. A moving actor with a `move` cue produces ripples when immersed in those two sets. Script buoyancy, drifting debris and rescue timing in the episode.

Use `import { dressRoom } from '../production/dressing.mjs'` and `props: dressRoom('icu','clean')` instead of the `dressing` field to edit individual placements before validation. The generated IDs start with `set`, for example `setRiceCooker`. Use the same ID in every cue. Check dimensions when replacing items or moving tables. Follow moving supports with `placeOnSurface` in the episode callback.

## Geometry and interaction

Set `phase` on the prop or a cue addressed to its ID. The first phase in each row is the default for that track. The change is instantaneous. Use a camera insert or time the change to physical contact. The actor's gesture and the change to the food are authored separately.

| Type | Available phases |
| --- | --- |
| `apple` | whole, bitten, half, core |
| `carrot` | whole, sliced |
| `egg` | whole, cracked, fried |
| `rawMeat`, `rawFish`, `rawChicken` | raw, cooking, cooked, burnt |
| `glass` | empty, full, spilled, broken |
| `plate` | empty, full, half, broken |
| `phone` | off, on, ringing, cracked |

Cooking and burning emit steam and smoke respectively. A ringing phone changes visually. For measured liquid transfers use the existing `fill` and `amount` tracks on cup, pot, bottle and drinks. Keep using `state` for material changes such as wet, torn or damaged. Use `value` to lift a kettle or rice cooker lid and turn a tank gauge.

| Action | Target and contact |
| --- | --- |
| `chop` | Target a `kitchenKnife`, link the `choppingBoard` |
| `stir` | Target a `ladle` or `spatula`, link a `bowl` or `fryingPan` |
| `scoop` | Target a `ladle`, link a `bowl` or `fryingPan`. Author the transferred portion separately. |
| `coverNose` | Use a free hand, optionally `hand: 'L'` |
| `chew` | Mouth motion. Time the bite with `eat` and a separate food phase. |
| `give` with `handoff` | Transfer a named coin, banknote or other prop between actors |

### Working example

[View three WebGL frames](Story-Chop.png) before, during and after the chop. At 1.5 seconds the carrot switches to six slices while the knife meets the board.

Use these exports in an episode-local `main.mjs`. For a larger story, split the same data across the editable Episode-Flow modules. The example uses the room tour for framing. Call the episode's own camera function after placing objects if you override it.

```js
import { placeOnSurface } from '../production/food.mjs';

export const episode = {
  world: 'dirtyKitchen', dressing: 'messy', lighting: 'warmRoom',
  duration: 4, characters: [{id:'nico'}],
  props: [
    {id:'counter',type:'table',at:[.22,0,.76]},
    {id:'board',type:'choppingBoard',at:[.37,1,.69]},
    {id:'knife',type:'kitchenKnife',at:[.37,1.05,.69]},
    {id:'carrot',phase:'whole'},
  ],
  sequence: [
    {time:0,camera:'worldRoute',actor:'nico',action:'chop',target:'knife',link:'board',duration:3},
    {time:1.5,actor:'carrot',phase:'sliced'},
    {time:3,actor:'nico',action:'holdOneHand',target:'knife'},
  ],
  blueprint: [
    {time:1.6,world:'dirtyKitchen',lighting:'warmRoom',camera:'worldRoute',needs:[
      {id:'nico',action:'chop',inFrame:true},
      {id:'board',anchor:'surface'},
      {id:'knife',type:'kitchenKnife',heldBy:'nico',anchor:'tip'},
      {id:'carrot',phase:'sliced',inFrame:true},
    ]},
  ],
};

export function direct(frame) {
  placeOnSurface(frame.items,'carrot','board');
}
```

## Blueprint and Look Check

Each optional checkpoint has a time in seconds and a nonempty `needs` list. Add up to 64 checkpoints. Check an ID alone or also declare its type, phase, state, action, anchor, holder or whether it must be in frame. Static validation rejects missing IDs, duplicate declarations and inconsistent expected values. The builder samples the actual `direct` callback at the checkpoint in portrait framing and prints warnings for missing anchors, holders, contact and framing. Check the final aspect ratio separately.

The geometry inspector samples blueprint frames even with a larger stride. The browser Look Check includes those frames plus both sides of up to ten phase changes. Framing tests project the named anchor, object center or character head. Review occlusion, prop depth, visible food portions, face orientation, camera transitions and light in the rendered shots. The checks can only evaluate the requirements the episode declares.

Use [the build and review instructions](AI-PRODUCTION-RULES.md#verify-and-export) to inspect and export the actual episode.
