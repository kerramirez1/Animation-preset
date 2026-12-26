# Round Windows · AI animation guide

## Code-driven production

For new storytelling animations, copy the JavaScript modules from [Episode-Flow](Episode-Flow/) and follow [the code-driven workflow](AI-PRODUCTION-RULES.md). Write the episode's own camera path and custom choreography. Build the local HTML and check the exported `episode` with its `direct` callback. [Preview the example](Episode-Flow/index.html).

Treat the JavaScript modules in `Episode-Flow/` as the episode source. Do not author a new story by loading or saving a scene in Production, or by editing a Director JSON sequence. Use [the production authoring guide](PRODUCTION.md) only when the user explicitly requests that optional JSON workflow. Read [the preset registry](production/presets.json) to select reusable assets, then implement story timing, choreography, persistent objects and camera transitions in the episode modules.

## Character rig reference

Use the supplied Three.js rigs for animation. Keep the selected character ID, proportions, colors and facial features consistent across shots. The PNGs and contact sheets are visual references. Import the modules in `src/` to pose the actual head, face, hands and legs.

**Rig demonstration.** Use the Character Studio to check a pose. Use the [user camera plan](AI/CAMERA-PLAN.md) when testing readable poses and framing.

For a journey between locations, follow [the world connection rules](AI-WORLD-CONNECTION-RULES.md). Use `locations` and `worldRoute` to keep one travel clock. For successive shots within [one world](WORLD.md), keep its ID and seed.

**Files to reuse**

| File | Purpose |
|---|---|
| `src/index.mjs` | Create and dispose actors, pose a rig, attach props, fit the camera |
| `src/sequence.mjs` | Edit an eight-second shot, interpolate motions, key mouth opening, plant feet |
| `example/smooth-shot.mjs` | Integrate the reference animation into an existing renderer |
| `src/motion.mjs` | Nine original actions and dispatch to 81 additional actions in `src/acting.mjs` and `src/adventure.mjs` |
| `src/expressions.mjs` | Fourteen named faces and numeric face interpolation |
| `src/views.mjs` | Direction, gaze, mirrored poses and side gait |
| `example/demo.mjs` | Full viewer with lighting, selectors, pause, scrub, PNG export |
| `test.mjs` | Reproducible checks for joints, poses, framing, facial controls and foot contact |

In a new project use a single copy of Three.js 0.186.0. Preserve the relative paths below, or adjust imports together. In an extracted copy, run `npm ci --ignore-scripts` with network access. For an isolated offline copy without node_modules, run `node offline-setup.mjs` instead. This extracts the bundled runtime modules for this project only. Run `npm test`. After editing episode modules, run `npm run build` to refresh the code-driven `Episode-Flow/index.html`. Use `npm run build:tools` only when the optional viewers are needed.

## Select the actor

| Group | IDs in Studio order |
|---|---|
| Original 01–10 | `timo`, `bruno`, `oscar`, `tomas`, `remy`, `vera`, `lila`, `mina`, `ines`, `sol` |
| Everyday 11–20 | `nico`, `ben`, `elio`, `joel`, `iko`, `aya`, `nina`, `rosa`, `tala`, `mia` |
| Story 21–28 | `rifleman`, `officer`, `kid`, `parent`, `soldier2`, `soldier4`, `townhat`, `bonnet` |

Use **Everyday** for ordinary people with simple clothing. These ten have an empty role. Nico wears a two-tone cap and teal shirt. Kid is shorter and wears a red cap. See `Cast.jpg`, `Everyday.jpg`, `Story.jpg` and `Expressions.jpg`. Use string IDs rather than positions in the exported cast array.

## Play the worked example

This ES module example assumes an empty browser page with a bundler resolving `three`. For a standalone offline preview, use the included Studio.

```js
import * as THREE from 'three';
import { createSmoothShot } from './example/smooth-shot.mjs';

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
document.body.style.margin = '0';
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera();
const key = new THREE.DirectionalLight(0xffedce, 2.05);
key.position.set(-4, 7, 5);
scene.add(key, new THREE.HemisphereLight(0xfff8f3, 0xe4d5dc, 1.88));

const shot = createSmoothShot(scene, camera, renderer, {
  id: 'nico', width: innerWidth, height: innerHeight, fps: 60,
});
const resize = () => shot.resize(innerWidth, innerHeight);
window.addEventListener('resize', resize);
let start;
renderer.setAnimationLoop(ms => {
  start ??= ms;
  const t = Math.min(shot.duration, (ms - start) / 1000);
  shot.draw(t);
  if (t >= shot.duration) renderer.setAnimationLoop(null);
});
// On scene teardown, stop the loop, remove the resize handler,
// then call shot.dispose() and renderer.dispose() if you own the renderer.
```

| Seconds | Direction | Implementation |
|---|---|---|
| 0–0.60 | Hold, then glance to screen right | Blend idle toward the stepping pose |
| 0.60–2.36 | Four small lateral steps | Alternate the planted foot every 0.44 s |
| 2.36–2.69 | Settle | Ease the torso back to idle |
| 2.69–4.14 | Lift hand, wave, lower hand | Arc the wrist away from the shoulder |
| 4.01–6.68 | Gesture while speaking | Override the sample mouth rhythm with timed keys |
| 6.61–8.00 | Nod, breathe, settle | End on a hold. The character has moved, so a loop would jump |

## Choose an expression

Use `actor.animate(t, 'wave', { expression: 'grin' })` for one action. Use `actor.pose({ t, expression: 'stern' })` for manual blocking. Keep one final pose call per actor per frame. With `createSequence(actor)`, pass the options as the second argument of `shot.at(t, options)`. With the wrapper above, supply a `face: t => ({ expression: 'smile' })` option at creation.

| Literal value | Visible effect | Literal value | Visible effect |
|---|---|---|---|
| `neutral` | Level mouth, resting eyes | `stern` | Angled brows, downturned mouth |
| `grin` | Curved closed eyes, teeth | `laugh` | Open mouth, pulsing laugh |
| `whistle` | Small round lips | `nervous` | Raised inner brows, tense teeth |
| `shock` | Wide eyes and open mouth | `relief` | Closed eyes, little exhale |
| `relief open` | Eyes open, relaxed mouth | `dazed` | Spinning pupils |
| `pained` | Squeezed eyes, clenched teeth | `smile` | Open eyes, gentle smile |
| `smile closed` | Closed eyes, smiling mouth | `lick` | Tongue moves across the lip |

Omit `expression` or use `'auto'` to recover the actor's own expression and action cues. `autoBlink: false` disables periodic blinking. `blink: 1` forces a blink, `blink: 0` keeps the normal eyes open. A preset with intentionally closed eyes keeps its shape. The `laugh` action moves the body. The `laugh` expression affects the face.

**Blend a reaction over 0.30 seconds** by evaluating the same function at each scene time. Expressions with special symbols such as spiral eyes switch that detail at a threshold. For a large change, time it with a blink or a cut.

```js
function reaction(t) {
  const u = Math.min(1, Math.max(0, (t - 1.2) / .30));
  return {
    expressionFrom: 'neutral', expression: 'smile',
    expressionMix: u*u*(3-2*u),
  };
}
// Inside your existing loop, once for the selected actor
actor.animate(t, 'idle', reaction(t));
```

## Direct motion, view and props

- See [Director](DIRECTOR.md) for V2 directions, actions and timed speech. The original basic actions are `idle`, `wave`, `walk`, `talk`, `think`, `point`, `laugh`, `surprise` and `march`. The Studio's Smooth sequence calls `createSequence` separately.
- `bodyFront` and `bodySide` keep the same two-eye face. Side stance narrows the outfit and changes the gait. Use eye direction, expression and background motion to imply a turn. Back directions lift the gaze toward the horizon.
- `facing: -1` mirrors the body and its local gaze. `0` and `1` use the unmirrored rig. An explicit `gaze` overrides the automatic horizontal glance. Keep the same `shapeSeed` from 0 to 10 through a shot. The default is 2.
- In custom scenes, call `actor.faceCamera(camera)` after sampling the pose and positioning the camera each frame. Apply this to every visible performer, including extras. Director and Production already do this.
- Use `stomp` from 0 to 2 on `march`, with 1 as the starting point. Use `lean` and `tilt` in radians. `nod`, `gaze` and `look` are normalized from −1 to 1. Small head turns usually read better than extreme rotations.
- Props are optional in code. Valid values for `makeProp` are `'sword'`, `'rifle'`, `'book'` and `'ball'`. Studio selects a default for Officer and Rifleman. To leave the hands empty, omit the attachment. Reuse each prop for its shot and detach it before reuse. Dispose externally owned resources after all actors using them have been released.

```js
import { createCharacter, makeProp, motionBounds, frameCamera } from './src/index.mjs';
const actor = createCharacter('parent');
scene.add(actor.root);
const detach = actor.attach('L', makeProp('book'));
const options = { view: 'bodySide', expression: 'smile', stomp: .75 };
const bounds = motionBounds(actor, 'march', 3, 90, options);
frameCamera(camera, bounds, width / height, .12);
function renderFrame(t) {
  actor.animate(t, 'march', options);
  actor.faceCamera(camera);
  renderer.render(scene, camera);
}
// When finished, call detach() and actor.dispose().
```

## Keep the head connected to the collar

The neck joint is anchored to the torso. Each pose places the base of the skull at that joint after head rotation and scaling. Use `lean` for the torso, `tilt` for independent head roll, `nod` for pitch and `yaw` for a glance. Use `bounce` to move the upper body. Avoid writing directly to the head or neck transforms. A custom grip target takes priority over automatic contact.

If a custom motion appears to detach the head, compare `actor.neck.getWorldPosition(new THREE.Vector3())` with `actor.head.localToWorld(new THREE.Vector3(...actor.headSocket))` after posing. Their distance should be below 0.000001 scene units at ordinary scale. Check the collar silhouette during a full turn in both available views.

## Make transitions smooth

Use one timeline in seconds. Read both poses at the same time and blend their values. Keep hand and foot targets in actor.body local coordinates. Here the character eases from idle into a wave. Reuse this pattern for other pairs. For a wrist that crosses the torso, add an outward arc like the one in `sampleSequence`.

```js
import { samplePose, blendPose } from './src/sequence.mjs';
function poseAt(actor, t) {
  const u = Math.max(0, Math.min(1, (t - .75) / .40));
  const w = u*u*(3-2*u);
  const a = samplePose(actor.profile, t, 'idle');
  const b = samplePose(actor.profile, t, 'wave');
  const pose = blendPose(a, b, w);
  pose.gripR[0] += .18 * Math.sin(Math.PI*w);
  actor.pose({ ...pose, expression: 'smile' });
}
```

For a traveling shot, the basic walk and march cycle in place. Use the lateral stepping example in `sideSteps` or author a world-space path. Save each stance foot's world contact, move the root, convert the saved point with `actor.body.worldToLocal(point.clone())` after updating world matrices, and give it to the corresponding foot target. Lift only the other foot. Keep targets within reach. The rig clamps excessive distances. Move the character closer when a prop is too far away.

## Dialogue and export

1. Record or load the actual voice track. Mark syllable peaks, closed lips and silences in seconds relative to the shot. Replace `speechKeys` with ascending pairs such as `[[0,0],[.12,.65],[.23,0],[.48,0],[.60,.8],[.79,0]]`. Keep zero keys at both ends of a pause. In the example wrapper pass `keys` in the options.
2. For a dialogue shot, use the audio clock, e.g. `shot.draw(audio.currentTime)`, when audio starts at shot time zero. For a single speaking action use `actor.animate(t,'talk',{expression:'neutral',talk:speechAt(t,keys)})` with `speechAt` from `src/sequence.mjs`. The rig animates mouth opening. It does not recognize speech or convert audio to phonemes. Poses with an open mouth such as shock can stay open in silence.
3. Precompute a bounding box across the whole path, including props, poses and view changes. Use `motionBounds` for one action or `sequence.bounds(60, options)` for the sample. For custom staging, sample every frame into one `THREE.Box3` with `expandByObject(actor.root)`. Apply `frameCamera` at setup and resize. Recomputing the zoom on every frame causes visible pumping.
4. For offline rendering use integer frames. Set the renderer pixel ratio to 1 for exact dimensions. For eight seconds at 60 fps call `shot.drawFrame(i)` for i = 0…479 and capture each frame immediately after rendering. Wait for each frame to be saved before advancing. At 30 fps create the wrapper with `fps: 30` and export 240 frames. The wrapper renders frames and the Studio exports still PNGs. Encoding a movie is a separate step.
5. Inspect the first and last frame, all hand contacts, the peak of each step, closed lips in pauses and the widest gesture. Confirm the same pose appears when seeking to the same time. Render a short preview before the full movie.
