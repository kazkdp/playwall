# Potion Pour

## Start here

- Work from `kazkdp/playwall` on `main`. Read `AGENTS.md`, this file, [CHECKS.md](CHECKS.md) and [wetlands/HANDOFF.md](wetlands/HANDOFF.md). Keep edits inside Potion Pour and its own tests.
- Open [PlayWall](https://kazkdp.github.io/playwall/) in a fresh Quest Browser tab and select **Potion Pour**. A fresh `?v=<commit>` URL avoids a cached entry page. Check the latest successful **Build and publish PlayWall** run for the deployed SHA. One ID, `potions`, one production scene.
- The open wizard’s window looks across a sunlit meadow to a lake and distant mountains. Keep the central lotus, floating bottles and return ripples, growing room canopy, hanging fruit vials, courier and lantern skiff. Preserve negative space behind the puzzle. No tree, shelves, shutters, cave or people.
- The visual baseline is [the wizard’s window release](https://github.com/kazkdp/playwall/commit/687b3f8138e1). Fetch the latest `origin/main` before editing. The folder named `wetlands/` now implements the daylight valley. No separate world branch is required.
- The old foreground tree, its bakes and renderer are retired permanently. Leave them in Git history. The oak-shaped leaves in `ceiling-leaves.js` are live procedural canopy geometry. Keep both active assets, `art/spring-valley.webp` and `art/harvest.glb`. Three.js owns the scene. Antigravity handles any new Blender work.
- The design goal is a continuous plant growing from the valley into the player’s room. Protect the quiet centre and the view through the floating glass. The meadow looks more geometric than the distant painting. A full Pocket rack can briefly hide the skiff. Await Quest feedback before choosing changes.

## Where to start

- `index.js` loads `game.js`, which owns the game lifecycle, glass and input. `layout.js` positions the puzzle. `finale.js` connects the harvest clock, pouring flower and courier to the active scene.
- Keep this a single PlayWall MR session on Quest 3. Publish through PlayWall Pages only. No ChatGPT Sites.

## Scene and assets

- `lily-fit.js` supplies the shared arch dimensions, pool, paired runners and upper forks. `wizard-window.js` draws the arch, jambs, sill, brass accents and glazed bowl in one mesh. The bowl is in wall metres at the centre of the sill, independent of the lake level.
- `receiving-lily.js` builds three petal layers, calyx, stamens and pads with an opening pose. `orchard-flower.js` draws the tilted liquid, splash, jet and queued bottles. The bowl and smaller wild lotuses respond to the same dye and impact age.
- `wetlands/sky.js` projects `art/spring-valley.webp` in the distance and shades the lake. `wetlands/banks.js` and `vines.js` share `meadowPoint` to root the climbers beside the stream, cross the wall plane and meet the two runners.
- `floating-rack.js` places the two reveal flowers and protects the trim through Home pulls. Preserve the swing pivot, 22 cm reveal range and six progress lights. `garden.js` starts with planted runners. Ceiling fans fill in over nine clears where space permits.
- `vine-routes.js` carries each colour from the central lotus along the sill, up one post and out to a fruit. `vine-seat.js` seats the high shoots. `sap-current.js` wraps two lit strands around the pulse in one temporary draw.
- The first 0.19 s after impact charges the pool. At 1.84 s the colour reaches the upper fork and ripples through the expanding canopy, even after a rack change.
- `crown.js` and `ceiling-leaves.js` use the padded ceiling and room limits. Keep the instanced fans and one indexed vine draw. Protect presented fruit through the full reach and sag. Keep wind, brush, dew, foliage and sap on the same joints.
- `harvest.glb` supplies the courier, wing, calyx, petal and leaf. Preserve substitutes for slow downloads. `wetlands/passage.js` owns the berth and voyage. The courier appears from the distant bank for deliveries only. Only an actual delivery should colour the boat.

## Gameplay contracts

- Work in wall-local metres, +Y up and +Z toward the player. PlayWall owns the locked wall. Keep stageRoot synced through unfolding. `wall-fit.js` and `layout.js` place two rows when PH < 0.64 and PW ≥ 0.82, otherwise three. Keep the lower gap for the pour. Glass scales from 0.70 to 1 with 64 mm grab radii.
- `floating-rack.js` holds return ripples at stable positions and keeps the flower proximity reveal. Avoid physical platforms, contact planes or moving idle targets. Preserve IWSDK grab proxies, two-hand pouring, tracking grace, undo, lip assist, positional audio and the nine emitters.
- Core owns Home at PW/2 + 0.045, ring Z = 0.055 and Y clamped relative to the floor. Preserve the ring, socket, cord and full 24 cm pull in both eyes. Keep the held-bottle sight lines open.
- Eight fruiting lanes serve six puzzle colours. One tip can serve each side in a tight scan. Preserve alternating assignment, stored partial fruit, undo and independent colours. `harvest-cycle.js` owns eight settled doses per fruit. `unfurled` persists across levels, `fruiting` drives the reversible flowering spur.
- Clear the rack after 0.10 s. Stagger launches by up to 0.18 s with the last by 0.46 s. Only the final approach and 1.8 s jet queue. Sap travels for 5.5 s, fill takes 2.2 s and bloom takes 3 s. The bird plucks at 6.5 s, lands at 14.5 s and returns over 5 s. Keep `rack.finishFrame(dt)` after `finale.update(dt)`. Never wait for the skiff.

## Next steps after the chat reset

1. Ask for the latest Quest observations if none were supplied. On Pocket, Compact and Hero, check the view through empty glass, the jet between the bottom slots and where the valley vines cross into the room. Lean both ways during handoff and watch the pour, climbing pulse, hanging fruit and boat through the gaps in the glass.
2. Test two-hand grip loss, return slots, simultaneous seals, undo, active deliveries, room comfort, sustained frame pacing and Home in bright and dim rooms.
3. Compare the measured issues with [CHECKS.md](CHECKS.md) before changing art. Run the game suite separately, then `npm test` and `npm run build` before publishing. Confirm Pages for the exact SHA.
