# TIMBER! — Competition-Ready Release Summary

## Studio Phase C
- Hub slot 16, order 171. Only `src/games/timber/` changed.
- 26 files with 5,421 text lines. 20 runtime JS files (3,775 lines), one test file (1,350),
  this handoff (51), the JSON contract (245) and three binary assets.
- `index.js` keeps the hub preview light. `game.js` prewarms all eight sets and starts play on first update.
- `bakery.js` borrows the AssetManager buffers and maps. All four production assets matched byte-for-byte.
  - TimberHeroKit.glb — 2,222,748 bytes, 42,912 triangles across eight meshes
  - QuarryPlinth.glb — 1,246,108 bytes, 14,232 triangles
  - sky-arc.webp — 175,812 bytes, 2048 × 1152
  - manifest.json — 4,610 bytes, Three.js Y-up bounds and pivots

## Play contracts
- Positions are metres from room.glassZ, +Z into the room. E stays clamped to [−0.10 PH, +0.22 PH].
- `canyon.js` uses stencil 0x80. Deck width 0.95 PW, Y E − 0.52, Z −0.55 to −2.45.
- `crane.js` extends the 0.92 PW arch to +0.40. Pivot Y = min(E + 0.44, PH/2 − 0.14).
- `pendulum.js` sets ball radius 0.12, rest Y E − 0.30 and rail Z +0.36 to −2.05.
  Horizontal head gaps are 0.54 near face height, 0.34 held and 0.42 free.
- `hands.js` uses tracked palms beyond SDK pinch reach. Cradle dwell 45 ms, grace 100 ms.
  Bell centre (max(0.17, PW/2 − 0.21), E − 0.37, +0.28). Dial mirrors X. Return slaps start at +0.16.
- `fortresses.js` cycles Domino Viaduct (36), Bell-Tower Pagoda (31), Fizz-Keg Brewery (36),
  Windmill Pinwheel (24), Crystal Domino Spire (22) and Sky-Galleon Drydock (26).
- Three rings in 2.6 s open Golden Vault (51). Every sixth regular clear adds Citadel of the Sky-King (49).
  Both count toward lifetime clears. Neither advances the regular cursor. Clear threshold 72%.
- A crown wake slows physics and effects to 0.45× for 0.38 s. Tracking, cutout and clearance stay live.
  The Citadel has ten lanterns, six fireworks and a 2.4 s four-voice concert with heart-eyed Brikkins.
- `progress.js` stores manual mood, lifetime clears and six charm bits in playwall.timber.v1.
  Blocked storage falls back to session play. `charms.js` draws all earned medals in one beam batch.
- Domino — 15 wakes without a 1.1 s pause. Comet — release a two-hand Meteor at ≥78% tension for 0.45 s.
- Bolt — three early return slaps. Key — clear Golden Vault. Bullseye — clear in one swing.
- Crown — clear the Citadel. The gilded ball and six orbiting glints return on future visits.

## Tier 3 production audit
- `node --test src/games/timber/timber.test.mjs tests/game-folders.test.js` passed 64/64 (44 pod, 20 folder).
- `npm test` passed 264/264. `npm run build -- --configLoader runner --outDir src/games/timber/.verify`
  passed with existing Zod annotation, IWSDK sourcemap and chunk-size warnings. Temporary output removed.
- 1,800 simulated seconds at 90 Hz, 162,000 frames, five fresh sessions. All eight sets, four skies,
  three mutations, 418 clears, 56 concerts, five Vault visits, 249 Meteors and five rhythm streaks.
- 31 tracking drops and 34 invalid palm samples. Zero nonfinite state values, head-gap violations,
  exceptions or shared asset disposals. GLB geometry and atlas fingerprints stayed unchanged.
- Estimated draws per view before culling, excluding hub and SDK hands, were 22–24 fresh, 28 loaded idle,
  33 endurance peak, 32 in Twilight encores with six medals and 34 in a separate power sweep. Limits 29/38.
- Mesa GLES compiled and linked 27 shader variants. WebGL reported 30 programs and no GL errors.
  Sampled per-view geometry was 128,412 triangles on Viaduct and 132,600 in Twilight Vault.
  WebGL restored Twilight and mastery on re-entry. Merged hardware paint was then corrected and checked.

## Quest 3 checks still needed
1. Measure the 11.1 ms frame budget in Twilight fireworks and crystal launches.
2. Check two-hand releases, return slaps and real-finger occlusion during a crown crunch.
3. Listen for concert balance and inspect the charms and gilded ball at both wall-width extremes.
