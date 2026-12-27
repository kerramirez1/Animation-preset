# Using Episode-Flow

Replace both lists in [action-map.mjs](action-map.mjs) with the approved beats. Follow [Action Director V3](../AI/ACTION-DIRECTOR.md) for diagnostic review and final build. Keep review records local.

Use [Physics Validation V2](../AI/PHYSICS-V2.md) to plan and verify support, moving decks, props and water contact after direction.

Follow [workflow v33](../AI/WORKFLOW.md) and the [user camera plan](../AI/CAMERA-PLAN.md). No reference video is required. Replace demo moves with approved shots after full blueprint approval.

For missing geometry follow [BUILD](../AI/CUSTOM-ASSETS.md). Keep these four source modules in the new episode and add a sibling custom-assets.mjs only when needed. Re-export its assets binding from main.mjs. Soundings is a diagnostic fixture. Keep Episode-Flow as the template.

Keep `polish.cutout: { version: 1 }` in the new copy. For independent head motion use `headTurn` and `nod` with `fade` in choreography.mjs. See [Cutout Depth](../AI/CUTOUT-DEPTH.md) for limits, mirror signs and checks.

Keep [Hybrid 2.5D](../AI/HYBRID-CHARACTERS.md) enabled in main.mjs. Choose the model and costume in choreography.mjs. Use `bodyTurn` with `fade` where the action calls for a turn. The sample turns toward the bell without releasing the grip.

Follow [Story Polish v1](../AI/STORY-POLISH.md). Replace the bell-specific blueprint in main.mjs with measured beats for your approved story. Retain the versioned defaults and run `npm run check:story -- Episode-Name`.

Keep [Camera Stability v1](../AI/CAMERA-STABILITY.md) enabled. The template follows a walk, pushes in for 0.9 seconds, holds the reaction and pulls back for 0.85 seconds. Use strict stability. Edit the opening pose, cue timing and reasons in camera.mjs. Connected cues inherit the last landing. Choose `motion: { mode: 'locked' }` for a still shot and list required secondary subjects in `include`. Use deterministic time-based callbacks because the planner samples the full take before playback.

Read [the production rules](../AI-PRODUCTION-RULES.md) and [the physics guide](../PHYSICS.md). Get approval of a new story blueprint, then copy the four editable modules to an unused episode folder. Choose new local marks and supports. Never assume the example's XYZ positions fit another set.

Keep the same objects throughout the performance. Inspect `frame.items.get(id).physical`, use the actual hand and support anchors, and aim the camera after posing. Leave critical corrections to the author. Run `npm run check:physics -- Episode-Name`, inspect the animation and camera findings, build with `node build-episode.mjs Episode-Name`, then run **Run look check** at 9:16 and inspect the cuts in motion. Deliver only after critical checks pass.

## Optional elevated shot

In the new episode copy, substitute a camera cue such as `{time:0,camera:'droneDive',focus:'nico',motion:{start:.15,duration:1.35}}`. Match the subject ID and leave a landing hold. See [aerial staging](../AI/AERIAL.md) for measured openings, tracking and the six phases.
