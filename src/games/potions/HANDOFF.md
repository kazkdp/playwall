# Potion Pour

## Start here

- Use `kazkdp/playwall` on `main`. Read `AGENTS.md` and this file. Keep edits inside `src/games/potions/` and its own tests. Leave the wall, Home and other games alone.
- Open [PlayWall](https://kazkdp.github.io/playwall/) in a fresh Quest Browser tab and select **Potion Pour**. There is one game ID, `potions`, and one scene. Old query parameters do not select another tree. A fresh `?v=<commit>` URL avoids a cached entry page.
- The wetland test uses main `36d0b0b9e42b` as its base and the supplied Three.js scene from `potions/secret-wetlands-handoff` at `7ff7ca6`. See the latest successful **Build and publish PlayWall** run for the deployed SHA.
- The target is the [original painting](https://github.com/kazkdp/playwall/blob/a688cd99c56f90b5850f6e67871ed4eb55ea3abc/src/games/potions/antigravity-14/Art/01-Original.webp). Look for an old twisting oak with flared roots, honey-lit ridges, cool crevices and layered lobed foliage. Give candid visual feedback based on the running game.
- Kas chose the wetlands alone behind the glass. Keep the centre quiet, the living wood at the sides and the sky open. No cave, rim, boulders, people or second bird.
- Antigravity owns Blender work. Three.js owns foliage, growth, sap, liquid, particles and motion. No new bake or paid generation is pending.

## Scene and assets

- `garden.js` builds the garden at entry. The game stays in the current MR session. The locked opening owns the sill. The scanned floor only bounds room effects.
- `wetlands/create-wetlands.js` mounts the banks, one skiff and a twilight sky on the locked stage. `wetlandFit` in `wetlands/passage.js` shares the adaptive berth and timber post with the real courier. See [the wetlands handoff](wetlands/HANDOFF.md).
- `grotto-assets.js` stages only `TreeHero.glb` via IWSDK. The procedural oak remains playable if the load is slow or invalid. Preserve in-flight fruit, doses and vine routes during the swap. Release the transaction once on failure or exit.
- `oak-fit.js` bends the shoulders away from the channel, refits normals, tangents and master sockets together and keeps the nectar lining rigid. Seat lamps, pegs, crystals and shoots on connected wood. `oak-crown.js` fits the lobed clusters and `grotto-ferns.js` seats plants on the roots.
- `prepare-oak.mjs` converts Antigravity 15 offline. Keep the generated GLB and `oak-surface.webp` together. `ancient-oak.js` shades the bark using fitted MikkTSpace tangents. Preserve the undeformed positions in `cambium`. The second grain direction, cut rings and moss use master coordinates. The worn hollow uses fitted coordinates.
- `bark-plates.mjs` generates `oak-plates.webp` offline. Both detail textures load independently and fade in over the base finish. See CHECKS.md before replacing the tree or its maps.
- `harvest.glb` supplies the courier, wing, calyx, petal and leaf. Keep the procedural substitutes for slow or missing downloads. `bake-oak.mjs` is the offline source for `oak-grain.webp`.

## What changed in the oak

- PP15 retains the Meshy-derived sculpt with 29,800 triangles. The runtime GLB adds tangents. The packed linear map holds normal XY, ambient occlusion and roughness. The extra 715 KB plate map adds split bark, bevels and moss variation. The apparent raised edges are shading. The silhouette is still PP15.
- The skiff takes its colour only on `finale.js` delivery. Let the bird lift from the handle before the hull moves. Update the wetlands after the finale, release them on exit and recall only the matching voyage on undo.
- Side shoots taper, curl as they grow and unfold behind passing sap. In tight scans, fit the bends around the presented vials before measuring the routes. In `game.js`, keep Home protection on the SDK contact shadow as well as the pool, even when the shadow arrives late.

- `crown.js` grows the overhead tiers from existing stem rings. Use PlayWall’s padded `ceilY` and room bounds. A narrow vertical gap keeps the crown near the wall. `ceiling-leaves.js` fits curled oak fans around the glass and Home, submits them in one instanced draw and shares wind with the vines. A seal sends a ripple along the veins. Two near-simultaneous colours split left and right.

## Gameplay contracts

- Work in wall-local metres, +Y up and +Z toward the player. `wall-fit.js` owns the sill at −PH/2, heartSeat, crest and rackFit. Keep stageRoot synced with the unfolding wall. PH < 0.64 and PW ≥ 0.82 use two tiers, otherwise three. Scale glass from 0.70 to 1 while keeping 64 mm grab radii.
- Preserve IWSDK grab proxies, two-hand pours, tracking grace, undo, lip assist, positional audio and the nine emitters. Only core owns Home. The socket sits at PW/2 + 0.045, ring Z = 0.055 and Y clamped relative to the floor. Protect the cord and full 24 cm pull in both eyes.
- Eight fruiting lanes, four per side, serve six puzzle colours. Grow from the crown and sides into the room, slow towards the tips and respect scanned ceilings, heads and hands. Keep floor growth off. A colour owns its tip until pickup. A tight scan may permit only one tip per side. Preserve alternating assignment, stored partial fruit, undo and independent colour during overlap.
- `harvest-cycle.js` owns the eight settled doses per vial. `unfurled` tracks permanent growth. `fruiting` drives the reversible flowering spur. Keep one indexed vine draw, reveal each stage once and keep shader motion in sync with the courier, dew and sap.
- Clear the rack after 0.10 s. Stagger launches by up to 0.18 s with the last by 0.46 s. Only the final approach and 1.8 s jet queue. Sap travels for 5.5 s, fill takes 2.2 s and bloom takes 3 s. The courier plucks at 6.5 s, arrives at 14.5 s and returns over 5 s. Run `shelf.finishFrame(dt)` after `finale.update(dt)`.

## Checks and next steps

- [CHECKS.md](CHECKS.md) records checks and limitations. The previous canopy and slate figures are historical. Inspect the landing, colour and depth in a real Quest 3 room.
- For a visual change run `node --test src/games/potions/*.test.js tests/potions-*.test.js` and `npm run build`. Before publishing run `npm test` and `npm run build`. Confirm the Pages deployment for the exact SHA. Keep one production scene.

1. Watch consecutive deliveries on Quest 3. Check visibility of the loaded skiff through a busy rack, both leans, controller or hand reach, frame pacing under mature foliage and the view at low eye height.
2. Test Pocket (0.60 × 0.40 m), Compact (1.10 × 0.66 m) and Hero (1.85 × 1.30 m). Watch the loaded bird on short walls, simultaneous seals, two-hand grip loss, colour overlap, undo and the full Home pull. Gameplay must keep advancing during harvest.
3. Rank actual headset issues before changing art. Adjust surface contrast and leaf placement in Three.js. Consider sculpting overlapping plates only if the missing depth or silhouette remains visible in stereo. Preserve the sockets, fit and pouring clearance.
