# Potion Pour handover

Kas confirmed the dynamics improved after 201d522. 5d2c0f6 added wet glass and completion motifs.
Current focus is bottle, liquid and flow quality. Leave the background and progression alone until the Quest playtest.

## What to preserve
- Work in src/games/potions and its own tests. Follow the repo AGENTS.md.
- Wall-local metres, +Y up and +Z into the room. The backdrop lives on the wall. The stepped rack and held bottles live on stageRoot.
- game.js owns IWSDK OneHandGrabbable proxies, one per bottle, with independent visual roots. Keep one- and two-hand pours, tracking grace, lip assist and hand-punch.js.
- layout.js and shelf.js place the three tiers. levels.js owns deterministic puzzles, four units per bottle, reveal rules and up to six colours.
- Physical glass spans y=-0.114 to +0.136 m. The four fill marks run from the -0.090 m pool floor to +0.070 m in 40 mm steps.
- liquid-physics.js owns CAVITY, volume planes, slosh and wet lip. Keep its profile aligned with liquid-shader.js and the outlet. No transmission or postprocessing.
- stream-physics.js and falling-stream.js track emitted versus landed volume. impact.js drives crowns and ripples. Keep arrivalCap gating corking until the last bead lands.
- Four matching layers seal in place. Undo can uncork during play. The last cork leads into the existing ring finale, then the next level. No throwing.

## Current pass
- The SDK 1.2.0 scene uses the built-in room IBLTexture with intensity 0.8. optics.js borrows the same cube-UV map for the meniscus, rim, stream and droplets. The SDK owns it. No camera sampling or extra render targets.
- liquid-shader.js uses 1.52 IOR, specular-dependent glass opacity, short local refraction through the barrel and a refracted chord estimate for absorption. Keep the rolled rim, punt, etched marks and sealed cork clear of the cavity.
- IWSDK has no dedicated layered liquid solver. Keep the custom volume, contact and flight maths in bottle/stage metres. The lagging submerged interfaces and shoulder draw are optical only.
- recipes.js maps the visible top colour to damping, film lifetime, gulp cadence, stream stretch, impact response and four-note motif. Target rate, thresholds and puzzle rules stay shared.
- traceStream carries filtered lateral momentum through the guided pour. Air enters the pouring bottle on glugs. The final emission and cutoff can occur in one frame, so advance the clock only once.
- The shared surface field curves up the glass. Six recent bottle-local planes and neck limits bound the transient glass film and retain the old tint after draining. No volume is deducted.
- completeBottle starts the coil, aura, reaction.js constellation and audio.js motif. Cyan frost, amber sun, magenta flower, emerald sprout, coral fountain, violet spiral.
- Effects follow the bottle and fade during gathering. Undo clears the visual reaction. Per-bottle materials and shared shapes are disposed separately.
- Run node --test src/games/potions/*.test.js tests/potions-*.test.js separately. npm test only discovers tests in the top-level tests directory.
- Chromium with simulated poses and the built-in RoomEnvironment checked short and high pours, undo, cork timing, six simultaneous effects, finale, level 15 advance and disposal. Quest hardware remains unverified.
- Geometry check measured 3 mm minimum wall thickness, 4 mm rack clearance, 101 mm between adjacent bottles and at least 1.6 mm cork clearance inside the neck.

## Next checkpoint
1. Kas to playtest on Quest 3. Compare cyan and amber on wrist turns and high pours. Check clarity at grazing angles, layers at the neck and the final beads when tipping back.
2. Check the last landing, cork, melody and symbol in hand and on the rack. Check visibility and frame pacing at level 14.
3. Review playtest feedback before changing gameplay or starting another pass.
