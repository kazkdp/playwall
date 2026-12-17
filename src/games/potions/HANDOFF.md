# Potion Pour

## Start here

- Work from `kazkdp/playwall` on `main`. Read `AGENTS.md`, this file, [CHECKS.md](CHECKS.md) and [wetlands/HANDOFF.md](wetlands/HANDOFF.md). Keep edits inside Potion Pour and its own tests.
- Open [PlayWall](https://kazkdp.github.io/playwall/) in a fresh Quest Browser tab and select **Potion Pour**. A fresh `?v=<commit>` URL avoids a cached entry page. Check the latest successful **Build and publish PlayWall** run for the deployed SHA. One ID, `potions`, one production scene.
- Kas chose the wetlands with a large oak straddling the left edge, magic growing out into the room, floating bottles, a courier and lantern boat. Preserve open water, dark reflections and quiet space behind the glass. No people, stone rim, cave, shelves or alternate scenes.
- This test builds on the wetlands release `8966d2ddacae` with the original PP15 asset. The earlier trunk deformation is retired. Antigravity owns Blender. Three.js owns placement, foliage, effects, liquid and motion. Evaluate the in-headset silhouette before requesting a new sculpt.
- The [original painting](https://github.com/kazkdp/playwall/blob/a688cd99c56f90b5850f6e67871ed4eb55ea3abc/src/games/potions/antigravity-14/Art/01-Original.webp) remains a lighting and foliage reference.

## Scene and assets

- `bank-oak.js` mirrors the fitted PP15 copy in X so the hollow faces the glass. Reverse triangle winding and tangent W together. The trunk straddles X = −PW/2. Scale uniformly by min(0.442 PW, 0.625 PH) and seat the roots at the sill. Apply the same transform to the fallback, sculpt, garden, nectar pool and sap sockets. The floor bounds room effects. Keep the bottle layout independent.
- `oak-fit.js` preserves the master positions and tangent handedness, welds only for connectivity and seats foliage in master metres. `grotto-assets.js` stages `TreeHero.glb` via IWSDK. `living-edge.js` keeps the procedural tree playable on late or invalid loads. Preserve the in-flight sap, tips and bottle clocks during a swap. Roll back once on failure or exit.
- `prepare-oak.mjs` converts Antigravity 15 offline. Keep the 29,800-triangle GLB and `oak-surface.webp` together. `bark-plates.mjs` supplies `oak-plates.webp` and `bake-oak.mjs` supplies `oak-grain.webp`. The optional maps fade independently. `ancient-oak.js` shades the master grain and scaled hollow.
- `canopyFrame` connects the upper fork to the far corner. Both lanterns, six progress gems and shoots sit on the same branch. `vine-routes.js` takes sap up the inward fork and across the arch for eastward routes. `vine-seat.js` seats permanent shoots once and refits active routes when the sculpt arrives.
- `sap-current.js` wraps two lit strands around the fitted sap line in one temporary draw. Refit after `vines.seat` on both trees. The first 0.19 s after impact charges the pool. At 1.84 s the colour reaches the upper fork and ripples through the expanding canopy, even after a rack change.
- `crown.js` and `ceiling-leaves.js` use the padded ceiling and room limits. Keep the instanced fans and one indexed vine draw. Protect presented fruit through the full reach and sag. Keep wind, brush, dew, foliage and sap on the same joints.
- `harvest.glb` supplies the courier, wing, calyx, petal and leaf. Preserve substitutes for slow downloads. `wetlands/passage.js` owns the berth and voyage. The courier appears from the distant bank for deliveries only. Only an actual delivery should colour the boat.

## Gameplay contracts

- Work in wall-local metres, +Y up and +Z toward the player. PlayWall owns the locked wall. Keep stageRoot synced through unfolding. `wall-fit.js` and `layout.js` place two rows when PH < 0.64 and PW ≥ 0.82, otherwise three. Glass scales from 0.70 to 1 with 64 mm grab radii.
- `floating-rack.js` holds return ripples at stable positions and keeps the lamp proximity reveal. Avoid physical platforms, contact planes or moving idle targets. Preserve IWSDK grab proxies, two-hand pouring, tracking grace, undo, lip assist, positional audio and the nine emitters.
- Core owns Home at PW/2 + 0.045, ring Z = 0.055 and Y clamped relative to the floor. Preserve the ring, socket, cord and full 24 cm pull in both eyes. Keep the held-bottle sight lines open.
- Eight fruiting lanes serve six puzzle colours. One tip can serve each side in a tight scan. Preserve alternating assignment, stored partial fruit, undo and independent colours. `harvest-cycle.js` owns eight settled doses per fruit. `unfurled` persists across levels, `fruiting` drives the reversible flowering spur.
- Clear the rack after 0.10 s. Stagger launches by up to 0.18 s with the last by 0.46 s. Only the final approach and 1.8 s jet queue. Sap travels for 5.5 s, fill takes 2.2 s and bloom takes 3 s. The bird plucks at 6.5 s, lands at 14.5 s and returns over 5 s. Keep `rack.finishFrame(dt)` after `finale.update(dt)`. Never wait for the skiff.

## Next headset checks

1. On Pocket, Compact and Hero, judge the oak silhouette, the open water and empty-glass readability on early and full puzzles. Lean both ways during handoff and watch the pour, climbing pulse, hanging fruit and boat through the gaps in the glass.
2. Test two-hand grip loss, return slots, simultaneous seals, undo, active deliveries, room comfort, sustained frame pacing and Home in bright and dim rooms.
3. Compare the measured issues with [CHECKS.md](CHECKS.md) before changing art. Run the game suite separately, then `npm test` and `npm run build` before publishing. Confirm Pages for the exact SHA.
