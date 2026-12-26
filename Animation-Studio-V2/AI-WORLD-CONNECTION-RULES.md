# Directing a continuous journey

This page describes the optional JSON route editor. For a new story, author the route and camera in the [code-driven episode modules](AI-PRODUCTION-RULES.md), keeping one scene and clock across the journey. Use this JSON workflow only when the user asks for it. Build the optional viewers with `npm run build:tools` before opening `tools/Production.html`.

Use one route when the audience needs to see how the actor gets from one place to the next. A walk from home through a market to a clinic is a good fit. For a conversation that stays in a room, use the existing single `world` workflow. For a time jump or a different planet, establish a reason for the change, such as a tunnel or a vehicle crossing the lens.

## Try a route

Open `tools/Production.html`, expand **Connect two places**, choose departure and arrival, then try **Automatic**. Check the recommended connector, camera and distance. Choose **Preview route** and **Play**. Click any stop to inspect it. **Save JSON** keeps the new route. **Back to episode** returns to the previous scene and time. This preview uses the current lighting, weather and seed with an empty cast.

For a longer journey, copy one of these scene files into your episode folder. Use **Open scene** to play the edited JSON. The preview sheets show twelve software-rendered frames each. Judge the actual light, moving water, fog, shadows and reflections in WebGL 2.

| Starting point | What to look for | Frames |
| --- | --- | --- |
| [From home to the hospital](Productions/Route/scene.json) | Leave a furnished house, pass the market and jeepney terminal, cross a bridge, enter the emergency room | [52 seconds](Productions/Route/Preview.png) |
| [The lantern crossing](Productions/Crossing/scene.json) | Follow Nico through a doorway and across the river with the same backpack and lantern | [55 seconds](Productions/Crossing/Preview.png) |
| [Jeepney to the city](Productions/Jeepney/scene.json) | Keep the rear of the vehicle framed through changes of grade and road width | [22 seconds](Productions/Jeepney/Preview.png) |
| [From the mountain pass to the reef](Productions/Blue-Depths/scene.json) | Rise above a ridge, reveal the lighthouse, then dive through a school of fish | [44 seconds](Productions/Blue-Depths/Preview.png) |

## Author the journey

Use exact IDs from [the registry](production/presets.json). Keep the same seed and the same character and prop IDs throughout. Write the ordered stops first, then give each gap a physical reason to exist. Use a single camera cue at zero unless a story beat needs its own framing.

```json
{
  "title": "Across the river",
  "locations": ["forest", "rivers", "village"],
  "connections": [
    "bridgeConnector",
    { "type": "ruralRoadConnector", "travel": "continuousTracking", "length": 20 }
  ],
  "lighting": "goldenHour",
  "quality": "cinematic",
  "seed": 86,
  "duration": 42,
  "fps": 30,
  "characters": [{ "id": "nico", "traveler": true, "accessories": ["backpack"] }],
  "sequence": [{ "time": 0, "action": "walk", "direction": "back", "camera": "worldRoute" }]
}
```

1. Supply 2 to 16 world IDs in `locations`. Omit `world` or set it to the first ID. Each stop uses the existing preset assets and terrain rules within a streamed route. The original standalone maps retain their layouts. Treat the route as a staged corridor with one shared sky, weather and lighting setup.
2. Omit `connections`, set it to `"auto"`, or supply one entry per gap. An entry can be `"auto"`, a connector ID, or an object with optional `type`, `travel`, `length` and `rise`. Automatic selection uses the two endpoints. Inspect the result and override choices that conflict with the script. For example, use one bridge to cross a river and a path on the far bank.
3. Use the first or last stop for a room the camera must enter. Intermediate venues face the route, with a clear passage alongside them. Use extra stops for gradual changes, such as forest, beach, open sea and coral reef. Choose destinations that can physically support the subject. Keep vehicles on wide roads.
4. Set `traveler` to true on the moving actor or vehicle. Its `at` is an offset in world axes, with Y up and forward along negative Z. Use `walk` and `direction: "back"` for a character walking away from the lens. Keep carried items attached through the normal interaction cues. Leave bystanders and scenery fixed. A traveler cannot also receive `move` or `approach`. Script boarding, stopping for dialogue, handoffs and changes of gait explicitly in episode code.
5. Check timing against total route metres, including the approaches at both ends of every connection. Use about 1.5 to 1.9 metres per second as a starting point for walking. The automatic duration is a camera tour estimate. The route clock advances throughout the scene, including during acting cues. A stop occurs at `duration * stop.s / plan.length`.
6. Use `cinematic` for final staging and `standard` for a shorter viewing distance. The optional flags `terrainBlending`, `continuousCamera` and `preserveCharacters` are enabled on routes. Omit them or set them to true.

## Choose the physical connection

| Connector | Use it for |
| --- | --- |
| `doorConnector` | A sliding entry at the edge of a house or venue |
| `hallwayConnector` | A roofed passage between rooms |
| `streetConnector` | Paved urban approaches with markings and lamps |
| `ruralRoadConnector` | A country road between fields and buildings |
| `forestTrailConnector` | A planted woodland path |
| `bridgeConnector` | A suspended span with cables, railings and a channel |
| `mountainPassConnector` | A climb through rocky slopes |
| `shorelineConnector` | A gradual change from land to water |
| `underwaterConnector` | A dive toward a submerged stop such as `coralReef` |
| `tunnelConnector` | An enclosed route through terrain |
| `stairConnector` | A stepped change of floor |
| `elevatorConnector` | A lift that pauses forward motion during vertical travel |
| `caveEntranceConnector` | The threshold of a cave or mine |
| `gateConnector` | A fortified entrance with moving panels |

The endpoints control surface materials, vegetation and water. Select matching stops for the effect you want. Specify connection length in metres from 8 to 80 in steps of 0.5. For a descent, give `rise` a negative value. Maximum absolute rise is 18% of length for regular connections, 56% for stairs and 12 metres for lifts. Stairs and lifts default to 3.8 metres and require at least 0.25 metres of vertical travel.

## Choose the camera

Use `worldRoute` to follow each connection's travel setting on one clock. At a join, the camera returns to its shared tracking position. Use a travel preset as a sequence camera to override the automatic choice. Leave `cut` unset for a continuous take.

| Travel preset | Staging |
| --- | --- |
| `followThroughDoor` | Ease through an opening with a slight lift |
| `continuousTracking` | Keep the subject steady and let foreground detail move past |
| `vehicleTravel` | Track from behind with a lateral drift |
| `droneTransition` | Climb to reveal the next district |
| `bridgeCrossing` | Rise above the rails and lead the eye down the deck |
| `diveUnderwater` | Pitch down as the route enters the reef |
| `overMountainReveal` | Clear the ridge and show the destination |
| `aroundCornerReveal` | Slide sideways and aim across the opening |
| `hiddenTransition` | Mask a change behind a foreground occluder. Set this on the connection to include the covered passage |

## Use the route in Three.js

For a full cast in this optional JSON workflow, pass the scene to `createProduction`. For new code-driven episodes, import the route runtime from the episode's JavaScript module instead of generating an intermediate scene JSON. For a custom renderer, the following function assumes a module beside the project folders and a caller-owned Three.js scene. Call `draw` with absolute seconds. Pass the returned camera and the route lighting to the studio render path. The camera object is reused, so clone it before storing a snapshot.

```js
import { createConnectedScene } from './production/runtime.mjs';

export function stage(scene) {
  const world = createConnectedScene({
    locations: ['forest', 'rivers', 'village'],
    connections: ['bridgeConnector', 'ruralRoadConnector'],
    mood: 'goldenHour',
    seed: 86
  });
  const previousFog = scene.fog;
  scene.add(world.root);
  scene.fog = world.fog;
  return {
    draw(seconds, aspect = 9 / 16) {
      const u = Math.max(0, Math.min(1, seconds / world.plan.duration));
      const camera = world.cameraAt(u, aspect);
      world.update(camera.position, seconds, u);
      return { camera, lighting: world.lighting };
    },
    dispose() {
      scene.fog = previousFog;
      world.dispose();
    }
  };
}
```

Use `world.plan.pose(u)` to sample the route, including lift travel. The centre is `[p.x, p.y, -p.s]`. Use `world.ground(x, z)` for nearby surfaces and `world.blocked(x, y, z, radius, height)` for active collision boxes. Keep custom cast objects outside the streamed chunks. Seek by absolute time for repeatable exports.

## Check before delivery

Run `npm run check:scene -- Productions/Crossing/scene.json` from this folder, replacing the path with the new scene. Read `route.issues` for metre positions, `notes` for affected frames and `camera.cuts` for declared cuts. Fix warnings and recheck the same seed. The audit checks the centre passage, adjoining terrain and lane vertices, colours and UVs, and generated building lots. It cannot judge every camera occlusion or the clearance of an unusually wide custom prop.

Preview the beginning, middle and end of each transition in the final aspect ratio. Scrub backwards across doors, lifts and bridges. Check headroom, hand contact, feet, wheel clearance, light changes and the horizon. Confirm that the destination is visible long enough for the viewer to recognise it before the next action.
