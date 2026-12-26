# Aerial camera guide for 9:16 stories

Use the shared story camera in an Episode-Flow copy. Keep one clock, one scene and the same cast and props. A high angle should explain geography or an action that a level shot cannot show clearly.

## Choose the shot

| What the audience needs | Start with | Protect |
| --- | --- | --- |
| City, village, island or ship location | droneEstablishing | Roofs, back walls, horizon |
| Land on a character | droneDive | Head silhouette, eyes, feet, landing hold |
| Crowd, accident or surrounding danger | droneRise | Speaker and secondary characters |
| Moving car, runner or vessel | droneFollow | Root or vehicle anchor, heading, ground or water contact |
| Relationship around a subject | droneOrbit | Rear scenery, clearance, 10 to 45 degree arc |
| Road or approaching disaster | droneFlyover | Terrain and foreground silhouettes |
| Isolation, sinking ship, large event | dronePullAway | Hull, waterline, distant context |
| Map, desk, evidence or layout | birdEyeReveal | Ceiling, readable item size and north direction |
| Hidden building or destination | droneDescentReveal | Clear landing, use target to hand off focus |
| Underground, lower deck or stacked rooms | verticalCrossSection | Real hatch or explicitly built section |
| Enter a room | droneThroughWindow | Frame, glass, entry and exit |
| Travel between adjoining sets | droneLocationTransition | Connected outdoor geography and route clock |

Use stableHold or twoShotHold for dialogue. Reserve reactionPunch or storyPush for emotion. Use detailReveal for a small clue when overhead scale fails. An intentional cut needs a story reason and a distinct composition.

## Six phases

1. Inspect the current [catalog](../Previews/index.html), world builders and real geometry. Run `npm run find -- "papasok sa bintana" --category=cameras` or `npm run find -- "kuha sa ibabaw ng lungsod"`. Read direction.example, required anchors, capability and fallback. Camera Lab shows a motion study. Check the actual location separately.
2. Mark introductions, routes, vertical relationships, clues, reactions and reveals against voice-over time.
3. Use the [user camera plan](CAMERA-PLAN.md) to compare candidate worlds by measured geometry, visible backs, route and missing pieces. Record adaptations. The origin survey uses seed 42, radius 1 and nine downward rays. AERIAL_LIMITED means only a possible candidate. INTERIOR_ONLY needs room measurements. ADAPTATION_REQUIRED means gaps or missing coverage. UNVERIFIED means insufficient evidence. AERIAL_READY is reserved for an individually verified path, lens, seed and scene. Rerun `npm run audit:aerial` after changing worlds and rebuild the catalog.
4. Check the requested flight against the set. Plan to verify multiple background landmarks, subject size, parallax, angles, duration, deceleration, cuts and narration. Mark estimates. Complete the shot record below and obtain blueprint approval before a new story.
5. Author local modules using the shared camera and measured set. Keep captions in a single safe band. Treat all geometry changes as part of the set and preserve actor contacts. Obtain approval for an explicit cut between disconnected locations.
6. Run the full camera, stability, physics, animation and mobile checks with the actual direct callback. Inspect stability.flights and findings. Run rendered Look Check, watch at 1x and 0.5x, test reverse seeks and inspect frames at 0, +/-1, 2, 6 and 12 around joins. Check 360x640, 540x960 and 1080x1920. Measure warmed frame time separately on the intended device. Repair and repeat all affected checks before export.

### Aerial blueprint row

Record shot ID, beat, plan version, narration trigger and voice-over times, preset, motivation, primary subject, required secondary and optional background subjects, opening and landing compositions and elevation, move and hold time, path, anchors, measured clearance, readiness and adaptations, face and outline risk, light and shadow coverage, caption zone, join and fallback. Use this in the existing blueprint review. Keep editorial notes outside validated cue fields.

## Public authoring examples

Keep `stability: {version: 1, strict: true}`. Add the cue to the episode sequence. The first camera starts at zero. Time is seconds. A profile settles before the next cue. Use one motivated move across several lines.

```js
{ time: 0, camera: 'droneDive', focus: 'nico',
  reason: 'Reveal the guard by the entrance',
  motion: { start: .15, duration: 1.35, easing: 'quintic' } }
```

Use `motion.elevation` in degrees above horizontal, `yaw` in degrees, `distance` in metres to the pivot, `orbit` for droneOrbit, and `clearance` in metres beyond the near plane. Use `motion.anchor` for asset sockets or measured anchors. For a moving car use `{time:0,camera:'droneFollow',focus:'sedan',motion:{anchor:'vehicleCenter',deadzone:[.08,.04],anticipation:.12,response:.3,settle:.5,maxSpeed:6,maxAcceleration:18}}`. The tracking duration follows the action. Allow time to settle. Keep the camera on the root, never the head.

For a connected flight use `locations:['forest','farmland'],connections:[{length:8}]` with a 2.5 second beat and `{time:0,camera:'droneLocationTransition',motion:{duration:2.5}}`. Extend travel time with a reason for longer routes. Match the destination to the actual route clock.

### Measured openings and extensions

In an episode module import `installAerialSet` from `../world/aerial.mjs`. Register once in direct using measured local values. Use the same ID on every seek. The helper is idempotent per production.

```js
installAerialSet(world, 'facade', {
  parent: measuredMount,
  anchors: { entrance: doorCenter, lowerDeck: cabinCenter },
  openings: [{id:'windowOpening', kind:'window', at:windowCenter,
    size:clearWidthHeight, span:wallWidthHeight, depth:wallThickness}],
  parts: [{kind:'roof', at:roofCenter, size:roofSize, color:0x875642}]
})
```

The helper builds a wall around a hole. An existing wall behind it stays solid. Use measured gaps. Closed glass uses sealed:true. Name an approved alternate by ID. Window and door normals point toward local +Z. Hatch normal points up. Set yaw in radians on mounted geometry. Use positive local sizes. Use motion.opening and optional reverse for traversal. For a section, build interior walls, floors, backing and thickness. Only its front panel opens. Use openThroughHold:true to keep it out through the landing until the next shot. Restore it with the next cut. Maintain scale, lighting and physical contacts on both levels.

Use the asset or mounted sockets for entrance, lowerDeck, shipBow, shipStern and specific architectural features. Derive subjectCenter, subjectRoot, vehicleCenter, vehicleHeading, buildingCenter, roofCenter, terrainCenter, roadCenter, waterSurface, deckCenter, routeAhead, aerialPivot, destination and revealTarget from measured transforms. Supply explicit sockets for nonstandard pivots and moving decks. Check forward direction on the asset.

Use parts for measured roof, building, wall, floor, road, ground and water slabs, trim, ceilings or distant shells. Match existing materials. Extend irregular terrain, water animation, vegetation and sky using the destination world kit. Inspect tile seams, silhouette backs, tree cover, lane alignment, wheel contact, hull draft, water reflections, fog, sun and shadow continuity. Never rely on fog to cover a hole.

## Delivery checks

Run `npm run check:story -- Episode-Name`, then `node build-episode.mjs Episode-Name`. Inspect the actual standalone player. A missing or sealed opening, unsafe swept lens, unverified coverage, unreadable face or occluded subject must be repaired. Inspect the recorded repairs for alternate headings and openings. A clean programmatic audit still needs rendered evidence. The [diagnostic fixtures](aerial-scenes.mjs) demonstrate measured examples only. Keep them out of stories.
