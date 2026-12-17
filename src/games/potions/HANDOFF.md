# Potion Pour

## Start here

- Work from `kazkdp/playwall` on `main`. Read `AGENTS.md`, this file, [CHECKS.md](CHECKS.md) and [wetlands/HANDOFF.md](wetlands/HANDOFF.md). Keep edits inside Potion Pour and its own tests.
- Open [PlayWall](https://kazkdp.github.io/playwall/) in a fresh Quest Browser tab and select **Potion Pour**. A fresh `?v=<commit>` URL avoids a cached entry page. Check the latest successful **Build and publish PlayWall** run for the deployed SHA. One ID, `potions`, one production scene.
- Keep the Secret Wetlands, floating playable bottles, return ripples, the receiving lily, growing room canopy, hanging fruit vials, courier and lantern boat. Leave open water and quiet sky behind the glass. No foreground tree, wooden frame, stone rim, cave, shelves or people.
- Based on `4e86f2e28b9c`. The oak, fallback and its textures are retired. Three.js owns the flower and all growth. Antigravity owns Blender work.
- The [original painting](https://github.com/kazkdp/playwall/blob/a688cd99c56f90b5850f6e67871ed4eb55ea3abc/src/games/potions/antigravity-14/Art/01-Original.webp) remains a lighting and foliage reference.

## Scene and assets

- `lily-fit.js` is the common source for the impact point, pool scale, tilt and two banks. The pads sit at WATER × the fitted scenery height scale. The short-wall rack leaves more room in front of the water. Move the receiving cup with its whole plant, leaving hand targets fixed.
- `receiving-lily.js` makes the three petal layers, calyx, stamens, pads and reeds in one indexed mesh. The vertex shader opens the petals in sequence. `orchard-flower.js` draws the tilted liquid, splash, jet and incoming bottles. `wetlands/sky.js` reads the same impact age and dye for the ripple.
- `floating-rack.js` places a reveal flower on each stalk. Keep the existing swing pivot, 22 cm mystery reveal range and six progress lights in the dewdrops. `garden.js` starts with the planted reeds. New growth follows the first pour. The ceiling fans fill in over nine clears, subject to available space.
- `vine-routes.js` routes leftward sap up the near reeds. The other four paths cross the water as light before growing from the right bank. `vine-seat.js` seats the base of each high shoot. `sap-current.js` wraps two lit strands around the climbing pulse in one temporary draw.
- The first 0.19 s after impact charges the pool. At 1.84 s the colour reaches the upper fork and ripples through the expanding canopy, even after a rack change.
- `crown.js` and `ceiling-leaves.js` use the padded ceiling and room limits. Keep the instanced fans and one indexed vine draw. Protect presented fruit through the full reach and sag. Keep wind, brush, dew, foliage and sap on the same joints.
- `harvest.glb` supplies the courier, wing, calyx, petal and leaf. Preserve substitutes for slow downloads. `wetlands/passage.js` owns the berth and voyage. The courier appears from the distant bank for deliveries only. Only an actual delivery should colour the boat.

## Gameplay contracts

- Work in wall-local metres, +Y up and +Z toward the player. PlayWall owns the locked wall. Keep stageRoot synced through unfolding. `wall-fit.js` and `layout.js` place two rows when PH < 0.64 and PW ≥ 0.82, otherwise three. Glass scales from 0.70 to 1 with 64 mm grab radii.
- `floating-rack.js` holds return ripples at stable positions and keeps the flower proximity reveal. Avoid physical platforms, contact planes or moving idle targets. Preserve IWSDK grab proxies, two-hand pouring, tracking grace, undo, lip assist, positional audio and the nine emitters.
- Core owns Home at PW/2 + 0.045, ring Z = 0.055 and Y clamped relative to the floor. Preserve the ring, socket, cord and full 24 cm pull in both eyes. Keep the held-bottle sight lines open.
- Eight fruiting lanes serve six puzzle colours. One tip can serve each side in a tight scan. Preserve alternating assignment, stored partial fruit, undo and independent colours. `harvest-cycle.js` owns eight settled doses per fruit. `unfurled` persists across levels, `fruiting` drives the reversible flowering spur.
- Clear the rack after 0.10 s. Stagger launches by up to 0.18 s with the last by 0.46 s. Only the final approach and 1.8 s jet queue. Sap travels for 5.5 s, fill takes 2.2 s and bloom takes 3 s. The bird plucks at 6.5 s, lands at 14.5 s and returns over 5 s. Keep `rack.finishFrame(dt)` after `finale.update(dt)`. Never wait for the skiff.

## Next headset checks

1. On Pocket, Compact and Hero, judge flower visibility, the open water and empty-glass readability on early and full puzzles. Lean both ways during handoff and watch the pour, climbing pulse, hanging fruit and boat through the gaps in the glass.
2. Test two-hand grip loss, return slots, simultaneous seals, undo, active deliveries, room comfort, sustained frame pacing and Home in bright and dim rooms.
3. Compare the measured issues with [CHECKS.md](CHECKS.md) before changing art. Run the game suite separately, then `npm test` and `npm run build` before publishing. Confirm Pages for the exact SHA.
