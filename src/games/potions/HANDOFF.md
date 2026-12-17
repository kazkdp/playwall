# Potion Pour

## Start here

- Work from `kazkdp/playwall` on `main`. Read `AGENTS.md`, this file, [CHECKS.md](CHECKS.md) and [wetlands/HANDOFF.md](wetlands/HANDOFF.md). Keep edits inside Potion Pour and its own tests.
- Open [PlayWall](https://kazkdp.github.io/playwall/) in a fresh Quest Browser tab and select **Potion Pour**. A fresh `?v=<commit>` URL avoids a cached entry page. Check the latest successful **Build and publish PlayWall** run for the deployed SHA. One ID, `potions`, one production scene.
- Glassvine Valley at golden twilight is the active Potion Pour scene. Fetch the latest `origin/main`. Kas confirmed that the standing perspective in `e91ed1a97fb8` works on Quest. Preserve that perspective. The valley art pass prioritises a hand-painted animation background, luminous grass and readable depth.
- Preserve floating bottles and return ripples, reveal flowers, clear centre, growing room canopy, hanging fruit vials, bird and lantern skiff. The Heart of the Glassvine replaces the receiving leaf. No house, foreground tree, old bakes, shelving or cave.
- Three.js owns the environment, plant and timing. Keep the three WebP paintings in `art/`, the tiny generated river detail map and `art/harvest.glb` for the harvest. No new Blender dependency. Antigravity handles any future Blender work.
- The primary view is a 1.5 m square starting at the floor with eyes 1.6 m high, 1.2 m away. A quiet low meadow leads to the river and bridge. The player should be able to trace the whole journey through the glass without bending down.

## Where to start

- `index.js` loads `game.js`, which owns the game lifecycle, glass and input. `layout.js` positions the puzzle. `finale.js` connects the harvest clock, Heart and courier to the active scene.
- Keep this a single PlayWall MR session on Quest 3. Publish through PlayWall Pages only. No ChatGPT Sites.

## Scene and assets

- `game.js` passes the initial wall-local eye and space to `glassvine-fit.js` through the rack. Pick one depth across 3–8 glasses, two eyes and modest leans. The reference fit is 30 cm out and 5.9 cm above the floor. Short, raised or uncertain placements stay close to the opening. Never follow the head or reposition the Heart between racks.
- `wizard-window.js` draws the open arch and brass. `glassvine-heart.js` draws the three curling arms, orbit threads, stalk, soil bells and a small glow. Show the caustic only at floor level. `orchard-flower.js` keeps the real bottle, rotor and jet and animates the suspended drop. `harvest-art.js` samples the same sunset painting inside it. The approach clears the glass before moving forward.
- `wetlands/meadow.js` anchors the soil inside the lower left bank. The opening gains a short grassy edge only near the floor. `wetlands/course.js` sets one channel for banks, river, bridge, berth and skiff. Keep water independent of the sky. See the valley handoff.
- `vine-routes.js`, `sap-current.js` and `vines.js` share the petiole and two climbs. Right-hand fruit uses an inside runner from the same soil joint. Keep the pulse on its own route. Each dose soaks for 0.19 s, lights soil and bells at 0.85 s and reaches the upper fork at 1.84 s on the same flow clock. The valley shoot shares the soil event and the current and previous dose colours. The first six deliveries light pairs of bells on the bridge.
- `floating-rack.js` keeps the two hanging reveal controls, swing pivots, 22 cm reveal range, six progress lights and Home masking. `garden.js` advances the season over nine clears.
- `crown.js` and `ceiling-leaves.js` use the padded ceiling and room limits. Keep the instanced fans and one indexed vine draw. Protect presented fruit through the full reach and sag. Keep wind, brush, dew, foliage and sap on the same joints.
- `harvest.glb` supplies the courier, wing, calyx, petal and leaf. Preserve substitutes for slow downloads. `wetlands/passage.js` owns the berth and voyage. The courier appears from the distant bank for deliveries only. Only an actual delivery should colour the boat.

## Gameplay contracts

- Work in wall-local metres, +Y up and +Z toward the player. PlayWall owns the locked wall. Keep stageRoot synced through unfolding. `wall-fit.js` and `layout.js` place two rows when PH < 0.64 and PW ≥ 0.82, otherwise three. Keep the lower gap for the pour. Glass scales from 0.70 to 1 with 64 mm grab radii.
- `floating-rack.js` holds return ripples at stable positions and keeps the flower proximity reveal. Avoid physical platforms, contact planes or moving idle targets. Preserve IWSDK grab proxies, two-hand pouring, tracking grace, undo, lip assist, positional audio and the nine emitters.
- Core owns Home at PW/2 + 0.045, ring Z = 0.055 and Y clamped relative to the floor. Preserve the ring, socket, cord and full 24 cm pull in both eyes. Keep the held-bottle sight lines open.
- Eight fruiting lanes serve six puzzle colours. One tip can serve each side in a tight scan. Preserve alternating assignment, stored partial fruit, undo and independent colours. `harvest-cycle.js` owns eight settled doses per fruit. `unfurled` persists across levels, `fruiting` drives the reversible flowering spur.
- Clear the rack after 0.10 s. Stagger launches by up to 0.18 s with the last by 0.46 s. Only the final approach and 1.8 s jet queue. Sap travels for 5.5 s, fill takes 2.2 s and bloom takes 3 s. The bird plucks at 6.5 s, lands at 14.5 s and returns over 5 s. Keep `rack.finishFrame(dt)` after `finale.update(dt)`. Never wait for the skiff.

## Next checks

1. Check the Heart and both branches in Quest passthrough. Watch a cyan pour and a contrasting second colour from standing height. Check that the river reflection joins the far bells and the room vine stays readable.
2. Check the edge of the floor, sides of the arch, sunset, distant banks and moving skiff while leaning. Check sustained frame pacing, hands, undo, the full Home pull and uninterrupted play through a loaded delivery.
3. See [CHECKS.md](CHECKS.md) for desktop evidence and limits. Run both test suites and the build before publishing, then confirm Pages for the exact SHA.
