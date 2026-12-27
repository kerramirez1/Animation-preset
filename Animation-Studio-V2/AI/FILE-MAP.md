# File map

[Action Director V3](ACTION-DIRECTOR.md) · [Approved beats](../Episode-Flow/action-map.mjs) · [Recipes](../production/action-recipes.mjs) · [Evidence checks](../production/action-check.mjs)

- [Workflow v33](WORKFLOW.md) starts at [Start Here](START-HERE.md). Use the [user camera plan](CAMERA-PLAN.md) for shot decisions and compliance. The [brief template](CAMERA-PLAN-TEMPLATE.md) is optional.

- [Cutout Depth](CUTOUT-DEPTH.md) connects [paper and ink](../src/cutout.mjs), [head pose](../src/portrait.mjs), [final lens](../src/index.mjs), [inspection](../production/cutout-check.mjs), [diagnostics](cutout-review.mjs) and [rendered story review](cutout-story.mjs).

- [Hybrid character guide](HYBRID-CHARACTERS.md) covers the [rig](../src/index.mjs), [garment and outline](../src/garment.mjs), [texture](../src/garment-map.mjs), [costumes](../src/costumes.mjs), [checks](../production/garment-check.mjs) and [preview renderer](render-characters.mjs).

- [Story Polish](STORY-POLISH.md) is the authoring entry point. [Search recipes](recipes.mjs) describe supported interactions. [Acting](../production/acting.mjs), [performance](../production/motion.mjs), [environment detail](../production/stage-detail.mjs), [captions](../production/mobile-captions.mjs) and [story checks](../production/polish-check.mjs) are shared engine code.

- [Camera Stability v1](CAMERA-STABILITY.md) covers authoring, motion, mobile composition and delivery. [Preset recipes](../Camera-Presets/direction.mjs) feed the catalog. [Planning](../production/camera-plan.mjs), [detail anchors](../production/camera-detail.mjs) and [final inspection](../production/stability-check.mjs) run through the shared runtime. The Museum fixture and review sheets are diagnostics only.

Buksan muna ang angkop na category sa [index](PRESET-INDEX.json). Hanapin ang entry gamit ang pares na category at id. Puwedeng magkaroon ng magkaparehong pangalan sa magkaibang kategorya, gaya ng sailingShip. Sundan ang source at ang dependencies nito. Ang dependency map ay para sa local static imports at re-exports ng mga nakalistang module.

| Kailangan | Unang tingnan | Saan suriin ang behavior |
| --- | --- | --- |
| Eksaktong ID | [Registry](../production/registry.mjs) | [Scene validation](../production/plan.mjs) at [runtime](../production/runtime.mjs) |
| Character | [Cast](../Catalog/characters.json) | [Rig](../src/index.mjs), [acting](../production/acting.mjs) |
| World | [Worlds](../Catalog/worlds.json) | [Terrain](../world/land.mjs), [locations](../world/locations.mjs), [builder](../world/sets.mjs) |
| Props at pagkain | [Objects](../Catalog/objects.json) | [Prop routing](../production/props.mjs), [food](../production/food.mjs), [states](../production/phases.mjs) |
| Painting at ibang standalone props | [Gabay sa mga grupo](OBJECTS.md), [contact sheet](../Previews/Objects.jpg) | [Object pack](../production/object-pack.mjs), [geometry at anchors](../production/object-kit.mjs) |
| Kilos | [Actions](../Catalog/actions.json) | [Motion](../src/motion.mjs), [contacts](../production/contacts.mjs) |
| Camera | [Cameras](../Catalog/cameras.json) | [Keys](../Camera-Presets/Camera-Kit.mjs), [portrait guard](../production/story-camera.mjs) |
| Ilaw | [Lighting](../Catalog/lighting.json) | [Kulay](../world/story-light.mjs), [Look Check](../production/look-check.mjs) |
| Ruta | [Connectors](../Catalog/connectors.json) | [Planning](../world/connection-plan.mjs), [navigation](../production/navigation.mjs) |
| Physics | [Behaviors](../Catalog/physics.json) | [Physics Validation V2](PHYSICS-V2.md), [surface audit](../production/surface-audit.mjs), [Physics Check](../production/physics-check.mjs), [validation](../production/validation.mjs) |

## Apat na module ng episode

- [environment.mjs](../Episode-Flow/environment.mjs) para sa set, ilaw, weather, seed at props.
- [choreography.mjs](../Episode-Flow/choreography.mjs) para sa cast, galaw at hawak.
- [camera.mjs](../Episode-Flow/camera.mjs) para sa shot markers at sariling path.
- [main.mjs](../Episode-Flow/main.mjs) para sa episode at direct(frame).
