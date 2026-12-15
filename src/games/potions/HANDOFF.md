# Potion Pour handover

Reconstructed from the game and Kas's feedback. No previous handover was present in the checkout or main history.
Kas confirmed the dynamics improved after 201d522. Keep that pour feel while testing the new liquid and completion effects.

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
- recipes.js maps the visible top colour to damping, film lifetime and four-note motif. Transfer rates, thresholds and puzzle rules stay shared.
- The shared surface field curves up the glass. Six recent bottle-local planes and neck limits bound the transient glass film and beads. No volume is deducted.
- completeBottle starts the coil, aura, reaction.js constellation and audio.js motif. Cyan frost, amber sun, magenta flower, emerald sprout, coral fountain, violet spiral.
- Effects follow the bottle and fade during gathering. Undo clears the visual reaction. Per-bottle materials and shared shapes are disposed separately.
- Run node --test src/games/potions/*.test.js tests/potions-*.test.js separately. npm test only discovers tests in the top-level tests directory.
- Desktop Chromium with simulated poses checked rendering, pour, undo, cork timing, six simultaneous effects, finale and level advance. Quest hardware remains unverified.

## Next checkpoint
1. Kas to playtest on Quest 3. Compare cyan and amber after a wrist turn, inspect the draining wall and look for false layer edges.
2. Check the last landing, cork, melody and symbol in hand and on the rack. Check visibility and frame pacing at level 14.
3. Review playtest feedback before changing gameplay or starting another pass.
