# TIMBER! — Competition build

## Hub and assets
- `index.js` keeps the canyon icon and moving portal preview lightweight. Order 171 is slot 16.
- `game.js` owns calibration, prewarm, hitstop, rebuilds and the session tally.
- `bakery.js` loads the full-detail daebaaf drop on the main thread via IWSDK AssetManager.
- `assets/TimberHeroKit.glb` contains eight meshes, 42,912 triangles and 2,222,748 bytes.
- `assets/QuarryPlinth.glb` contains 14,232 triangles and 1,246,108 bytes.
- Both use unlit 2048² WebP Q90 atlases without Draco or meshopt.
- `assets/sky-arc.webp` is 2048 × 1152 and 175,812 bytes. `assets/manifest.json` is 4,610 bytes.
- The pod borrows GLB buffers and atlas maps. Session materials, sky wrapper, procedural maps,
  instancing buffers and audio nodes are released on exit. Bounds proxies are for headless Node only.

## Play and rendering contracts
- All distances are metres relative to `room.glassZ`. +Z points into the room.
- Opening eye height E stays clamped to [−0.10 PH, +0.22 PH] for the session.
- `canyon.js` uses stencil bit 0x80, a 168° painted arc at 10.5 m, cliffs and eight cloud banks.
- The 0.95 PW deck sits at E − 0.52, Z −1.50, spanning −0.55 to −2.45.
- `crane.js` mounts the 0.92 PW arch out to +0.40. Pivot Y = min(E + 0.44, PH/2 − 0.14).
- Trolley Z runs from +0.36 to −2.05. Paired materials clip the ball, coatings and trolley at the glass.
- `pendulum.js` sets ball radius 0.12, rest Y = E − 0.30 and X limit max(0.18, min(0.40 PW, PW/2 − 0.19)).
- Horizontal head clearance is 0.54 near face height, otherwise 0.34 held and 0.42 free.
- Bell centre is (max(0.17, PW/2 − 0.21), E − 0.37, +0.28). Six clears light the crown.
- `hands.js` uses tracked palms for scoops and strikes outside the SDK pinch radius. Cradle grace
  is 100 ms. Slaps resume at Z +0.16. `hand-punch.js` shares the SDK rig at render order 998.
- `fortresses.js` cycles Domino Viaduct, Bell-Tower Pagoda, Fizz-Keg Brewery, Windmill Pinwheel,
  Crystal Domino Spire and Sky-Galleon Drydock. At 72% down the next set rises over 1.4 s.
- `collapse.js` computes supports, blade contacts, sweeps, orbit and blasts with a 68-block cap.
- A pickup grants two swings. The latest pickup replaces the previous power on return.
  Slime crosses three times, crystal pulls within 0.85 and gong blasts within 0.78 per contact.
- `art.js`, `finishes.js` and `blocks.js` batch painted shapes. `brikkins.js` animates four builders.
- `effects.js` pools trails, aim guides, puffs and waves. `audio.js` starts its synth on the first update.

## Tier 3 verification
- `node --test src/games/timber/timber.test.mjs tests/game-folders.test.js` passed 46/46 (27 pod, 19 folder).
- All blocks could be dislodged at PW 0.6, 1.2 and 2.8. Two sessions reused the same parsed GLBs
  with image decoding stubbed. A simulated hand sequence cleared all six sets.
- Estimated pod draws per view before culling were 26–27 at idle and peaked at 35 in that sequence.
  Counts use visible mesh batches, exclude SDK hands and hub, and are not GPU measurements.
- `npm test` passed 237/237. `npm run build -- --configLoader runner --outDir src/games/timber/.verify`
  passed with existing Zod annotation, IWSDK sourcemap and chunk-size warnings. Removed temporary build.
- Verified the hub's lazy chunk, all six layouts and byte-identical GLBs and sky in the build.
- Gameplay diff confined to this pod. The separate pickup moved the four assets and removed bakery notes.

## Quest 3 checks still needed
1. Measure frame time against 11.1 ms at 90 Hz during the mill and orbit bursts. Check audio headroom.
2. Inspect glass crossings, visor readability, deck contact and finger occlusion from steep angles.
3. Try palm flicker, quick return slaps, bell reach and re-entry from the hub in one XR session.
