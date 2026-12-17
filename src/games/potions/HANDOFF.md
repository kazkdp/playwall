# Potion Pour

## Start here

- Use `kazkdp/playwall` on `main`. Read `AGENTS.md` and this file. Keep edits inside `src/games/potions/` and its own tests. Leave the wall, Home and other games alone.
- Open [PlayWall](https://kazkdp.github.io/playwall/) in a fresh Quest Browser tab and select **Potion Pour**. There is one game ID, `potions`, and one scene. Old query parameters do not select another tree. A fresh `?v=<commit>` URL avoids a cached entry page.
- The release includes PP15 integration `80129c4f831c` and Three.js finish `1337a52154bc`. Compare to PP14 `ee9c594` in Git only. For the deployed revision check the latest successful **Build and publish PlayWall** run on main.
- The target is the [original painting](https://github.com/kazkdp/playwall/blob/a688cd99c56f90b5850f6e67871ed4eb55ea3abc/src/games/potions/antigravity-14/Art/01-Original.webp). Look for an old twisting oak with flared roots, honey-lit ridges, cool crevices and layered lobed foliage. Give candid visual feedback based on the running game.
- Preserve the standalone, wall-responsive trunk. The same slate kit forms the opening and first cave returns. Leave the interior dark for now. Keep the cottage, waterfall and customers retired. Prioritise the vines and glass. Keep puzzle design separate.
- Antigravity owns Blender work. Three.js owns foliage, growth, sap, liquid, particles and motion. No new bake or paid generation is pending.

## Scene and assets

- `garden.js` builds the garden at entry. The game stays in the current MR session. The locked opening owns the sill. The scanned floor only bounds room effects.
- Keep the dark cave, open gaps around the forked oak, one integrated cyan hollow and clear glass silhouettes. Keep the player's approach and the full Home pull unobstructed.
- `grotto-assets.js` stages `TreeHero.glb` and `BouldersKit.glb` together via IWSDK. A procedural oak and cave remain playable if the pair is slow or invalid. Never discard in-flight fruit, doses or vine routes during the swap. Release the transaction once on failure or exit.
- `oak-fit.js` fits the trunk and lining from the master every time. Reproject the PP15 master sockets through the same fit. Use only the connected wood for lamps, pegs, crystals and shoots. `slateKit` batches six modules over an opaque 3 m shell. `grotto-ferns.js` plants the ledges. The PP15 mesh supplies only wood. Keep leaves in Three.js. `oak-crown.js` seats up to eleven clusters in the garden draw and computes soft shade on the surviving forks at assembly. `grotto-ferns.js` also seats fungi and the plants around the hollow.
- `prepare-oak.mjs` converts Antigravity 15 offline. Keep the generated GLB and `oak-surface.webp` together. `ancient-oak.js` shades the bark using fitted MikkTSpace tangents. Preserve the undeformed positions in `cambium`. The second grain direction, cut rings and moss use master coordinates. The worn hollow uses fitted coordinates.
- `bark-plates.mjs` generates `oak-plates.webp` offline. Both detail textures load independently and fade in over the base finish. See CHECKS.md before replacing the tree or its maps.
- `harvest.glb` supplies the courier, wing, calyx, petal and leaf. Keep the procedural substitutes for slow or missing downloads. `bake-oak.mjs` is the offline source for `oak-grain.webp`.

## What changed in the oak

- PP15 retains the Meshy-derived sculpt with 29,800 triangles. The runtime GLB adds tangents. The packed linear map holds normal XY, ambient occlusion and roughness. The extra 715 KB plate map adds split bark, bevels and moss variation. The apparent raised edges are shading. The silhouette is still PP15.
- The Three.js pass based on `be578b808b71` recesses slate around the forks, builds layered fans of lobed oak leaves, seats thicker moss on the roots and shades contacts on the fitted wood and stone. Sun patches move together across the surfaces. Preserve the lower stones around the courier's perch.
- Side shoots taper, curl as they grow and unfold behind passing sap. In tight scans, fit the bends around the presented vials before measuring the routes. In `game.js`, keep Home protection on the SDK contact shadow as well as the pool, even when the shadow arrives late.

- `crown.js` grows the overhead tiers from existing stem rings. Use PlayWall’s padded `ceilY` and room bounds. A narrow vertical gap keeps the crown near the wall. `ceiling-leaves.js` fits curled oak fans around the glass and Home, submits them in one instanced draw and shares wind with the vines. A seal sends a ripple along the veins. Two near-simultaneous colours split left and right.

## Gameplay contracts

- Work in wall-local metres, +Y up and +Z toward the player. `wall-fit.js` owns the sill at −PH/2, heartSeat, crest and rackFit. Keep stageRoot synced with the unfolding wall. PH < 0.64 and PW ≥ 0.82 use two tiers, otherwise three. Scale glass from 0.70 to 1 while keeping 64 mm grab radii.
- Preserve IWSDK grab proxies, two-hand pours, tracking grace, undo, lip assist, positional audio and the nine emitters. Only core owns Home. The socket sits at PW/2 + 0.045, ring Z = 0.055 and Y clamped relative to the floor. Protect the cord and full 24 cm pull in both eyes.
- Eight fruiting lanes, four per side, serve six puzzle colours. Grow from the crown and sides into the room, slow towards the tips and respect scanned ceilings, heads and hands. Keep floor growth off. A colour owns its tip until pickup. A tight scan may permit only one tip per side. Preserve alternating assignment, stored partial fruit, undo and independent colour during overlap.
- `harvest-cycle.js` owns the eight settled doses per vial. `unfurled` tracks permanent growth. `fruiting` drives the reversible flowering spur. Keep one indexed vine draw, reveal each stage once and keep shader motion in sync with the courier, dew and sap.
- Clear the rack after 0.10 s. Stagger launches by up to 0.18 s with the last by 0.46 s. Only the final approach and 1.8 s jet queue. Sap travels for 5.5 s, fill takes 2.2 s and bloom takes 3 s. The courier plucks at 6.5 s, arrives at 14.5 s and returns over 5 s. Run `shelf.finishFrame(dt)` after `finale.update(dt)`.

## Checks and next steps

- [CHECKS.md](CHECKS.md) records hashes, reproduction steps and limitations. All 68 game tests, 196 project tests and the production build passed. Desktop checks covered 879 canopy layouts, 66 fitted vine layouts and 216 simulated Home eye views. Confirm the pass on Quest 3 before judging frame pacing or stereo depth.
- For a visual change run `node --test src/games/potions/*.test.js tests/potions-*.test.js` and `npm run build`. Before publishing run `npm test` and `npm run build`. Confirm the Pages deployment for the exact SHA. Keep one production scene.

1. Get Quest 3 impressions of the first rack and after ten solves on the same wall. Look up from the rack and lean both ways. Inspect vein colour during overlapping seals, the clearance above held glass and the view through the canopy. Check sustained frame pacing and memory in the mature canopy.
2. Test Pocket (0.60 × 0.40 m), Compact (1.10 × 0.66 m) and Hero (1.85 × 1.30 m). Watch the loaded bird on short walls, simultaneous seals, two-hand grip loss, colour overlap, undo and the full Home pull. Gameplay must keep advancing during harvest.
3. Rank actual headset issues before changing art. Adjust surface contrast and leaf placement in Three.js. Consider sculpting overlapping plates only if the missing depth or silhouette remains visible in stereo. Preserve the sockets, fit and pouring clearance.
