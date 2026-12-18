# TIMBER! — Studio Phase B

## Hub and assets
- `index.js` keeps the icon and preview lightweight. Order 171 is hub slot 16.
- `game.js` owns calibration, prewarm, hitstop, combo, rebuilds and session tally.
- `bakery.js` loads the full-detail daebaaf kit through IWSDK AssetManager on the main thread.
- `assets/` contains TimberHeroKit.glb (42,912 triangles), QuarryPlinth.glb (14,232 triangles),
  sky-arc.webp (2048 × 1152) and manifest.json. Both GLBs use unlit 2048² WebP Q90 atlases.
- Borrow source buffers and maps. Dispose only local geometry, materials, textures and audio.
  The one-piece arch uses transformed copies of the two posts and beam. Node uses bounds proxies.

## Physical contracts
- Metres relative to `room.glassZ`. +Z faces the room. E is opening eye Y clamped to [−0.10 PH, +0.22 PH].
- `canyon.js` uses stencil 0x80 and a 168° sky at 10.5. The 0.95 PW deck spans Z −0.55 to −2.45 at Y E − 0.52.
- `crane.js` extends the 0.92 PW arch to +0.40. Pivot Y = min(E + 0.44, PH/2 − 0.14).
- Trolley Z moves from +0.36 to −2.05. Glass clipping preserves shader keys. Only the far ball takes sky tint.
- `pendulum.js` sets radius 0.12, rest Y = E − 0.30, X limit max(0.18, min(0.40 PW, PW/2 − 0.19)).
  Horizontal head clearance is 0.54 near face height, otherwise 0.34 held and 0.42 free.
- Right bell centre is (max(0.17, PW/2 − 0.21), E − 0.37, +0.28). The dial mirrors X.
- `hands.js` uses tracked palms for reach beyond the SDK pinch limit. The 45 ms cradle wins below
  0.55 m/s. Cradle grace is 100 ms. `hand-punch.js` shares the SDK rig at render order 998.
- `collapse.js` derives supports and sweeps for up to 68 blocks. Pickups grant two swings.
  Slime crosses three times, crystal gathers within 0.85 and gong blasts within 0.78 per contact.
- `fortresses.js` cycles Viaduct, Pagoda, Brewery, Windmill, Crystal Spire and Sky-Galleon.
  At 72% down the next set rises over 1.4 s. An early combo can accelerate the rise to 80 ms.

## Squad, music and discoveries
- `brikkins.js` gives Cog, Pip, Bramble and Tumble eight visor expressions, reactions and flights.
  Lean within 0.80 for Pip, wait 5.5 s for Bramble or 9 s for Tumble. `gear.js` batches all accessories.
- `moods.js` blends four skies over 1.6 s. Every third clear advances unless the dial pinned it for 45 s.
- `audio.js` starts on first update. Two formant voices share the four roles. Each mood selects a scale.
  Wake chains rest after 1.1 s. Fifth and octave join above 8 and 18. One swing earns a seven-note fanfare.
- Hold two hands at ≥78% tension for 0.45 s. Release together within 80 ms for 1.32× speed,
  55 ms hitstop, double recoil and a 0.95 blast. Tracking loss alone cannot launch.
- Ring three times within 2.6 s (0.42 s cooldown) to visit the 51-block Golden Vault.
  Clearing it resumes the next regular set. Six clears light the crown.
- Slap during return from Z +0.16 for +6% speed each, capped at three. The third adds a 0.55 blast.
  Holding or resting over 0.65 s ends the streak. `effects.js` reuses the existing pools for all cues.

## Tier 3 verification
- `node --test src/games/timber/timber.test.mjs tests/game-folders.test.js` passed 60/60 (40 pod, 20 folder).
- `npm test` passed 264/264. `npm run build -- --configLoader runner --outDir src/games/timber/.verify`
  passed with existing Zod annotation, IWSDK sourcemap and chunk-size warnings. Temporary output removed.
- Estimated draws per view before culling, excluding SDK hands and hub, were 24–25 fresh, 28 loaded idle
  and 34 peak across powers, Twilight Vault and combos. Limits are 29 idle and 38 peak.
- Mesa GLES linked 24 shader combinations. WebGL loaded both GLBs, cleared all 51 Vault blocks via
  simulated hands and reopened the pod. Perches were then raised for visibility and tests rerun.
- IWER entered immersive mode. CDN certificate errors blocked both external generic hand models.

## Next Quest 3 checks
1. Measure 11.1 ms frames at 90 Hz during Twilight meteors, crystal flings and consecutive slaps.
2. Try staggered releases, cradle versus nudge, hand occlusion, bell timing and return reach.
3. Inspect perch visibility and expressions. Listen for distinct vowels and fanfare balance over crashes.
