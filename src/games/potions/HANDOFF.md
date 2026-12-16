# Potion Pour · Living Grotto

Living Grotto is the default Potion Pour scene on PlayWall. The old `?potions=grotto` links still work. Use [Woodland](https://kazkdp.github.io/playwall/?potions=woodland) to play the original valley. Both modes open from the Potion Pour portal.

## Scene and assets

- `garden.js` chooses the scene at entry. The game stays in the current MR session. The locked opening owns the sill. The scanned floor only bounds room effects.
- Keep the dark cave, open gaps around the forked oak, one integrated cyan hollow and clear glass silhouettes. Keep the player's approach and the full Home pull unobstructed.
- `grotto-assets.js` stages `TreeHero.glb` and `BouldersKit.glb` together via IWSDK. A procedural grotto remains playable if the pair is slow or invalid. Never discard in-flight fruit, doses or vine routes during the swap. Release the transaction once on failure or exit.
- `oak-fit.js` fits the trunk and lining from the master every time. Use only the connected wood for lamps, pegs, crystals and shoots. `slateKit` batches six modules over an opaque 3 m shell. `grotto-ferns.js` plants the ledges. Keep the artist's static moss, fungi and foliage.
- Woodland uses the compact or wide Elderbloom and Valley pair, the pond and the shop. Both modes use `harvest.glb`. `bake-oak.mjs` is the offline source for `oak-grain.webp`.

## Gameplay contracts

- Work in wall-local metres, +Y up and +Z toward the player. `wall-fit.js` owns the sill at −PH/2, heartSeat, crest and rackFit. Keep stageRoot synced with the unfolding wall. PH < 0.64 and PW ≥ 0.82 use two tiers, otherwise three. Scale glass from 0.70 to 1 while keeping 64 mm grab radii.
- Preserve IWSDK grab proxies, two-hand pours, tracking grace, undo, lip assist, positional audio and the nine emitters. Only core owns Home. The socket sits at PW/2 + 0.045, ring Z = 0.055 and Y clamped relative to the floor. Protect the cord and full 24 cm pull in both eyes.
- Eight fruiting lanes serve six puzzle colours. A colour owns its tip until pickup. A tight scan may permit only one tip per side. Preserve alternating assignment, stored partial fruit, undo and independent colour during overlap.
- `harvest-cycle.js` owns the eight settled doses per vial. `unfurled` tracks permanent growth. `fruiting` drives the reversible flowering spur. Keep one indexed vine draw, reveal each stage once and keep shader motion in sync with the courier, dew and sap.
- Clear the rack after 0.10 s. Stagger launches by up to 0.18 s with the last by 0.46 s. Only the final approach and 1.8 s jet queue. Sap travels for 5.5 s, fill takes 2.2 s and bloom takes 3 s. The courier plucks at 6.5 s, arrives at 14.5 s and returns over 5 s. Run `shelf.finishFrame(dt)` after `finale.update(dt)`.

## Verification

- A01–A16, PP13 integration B01–B03, desktop C and canopy D01–D09 are complete. See [release checks, artist references and desktop measurements](GROTTO-CHECKS.md).
- Quest 3 verification remains open. Check the short-wall pickup, hand tracking and Home first. Then measure sustained performance and inspect the close bark, moving veins and overlapping colours in stereo.
