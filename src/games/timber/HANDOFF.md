# TIMBER! — Studio Phase A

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
- `canyon.js` uses stencil bit 0x80, a 168° painted arc at 10.5 m, stars and two waterfalls.
  Cliffs and eight cloud banks share a draw. Shafts, lantern glows and fireflies share another.
- `moods.js` blends Morning Gold, High Noon Azure, Sunset Amber and Starlit Lantern Twilight
  over 1.6 s, starting from the live colours on each tap. Every third clear advances the mood
  unless the player tapped the dial within the last 45 s.
- The 0.95 PW deck sits at E − 0.52, Z −1.50, spanning −0.55 to −2.45.
- `crane.js` mounts the 0.92 PW arch out to +0.40. Pivot Y = min(E + 0.44, PH/2 − 0.14).
- Trolley Z runs from +0.36 to −2.05. Paired materials clip the ball, coatings and trolley at the glass.
- `pendulum.js` sets ball radius 0.12, rest Y = E − 0.30 and X limit max(0.18, min(0.40 PW, PW/2 − 0.19)).
- Horizontal head clearance is 0.54 near face height, otherwise 0.34 held and 0.42 free.
- Bell centre is (max(0.17, PW/2 − 0.21), E − 0.37, +0.28). Six clears light the crown.
- Sun-dial centre is (−max(0.17, PW/2 − 0.21), E − 0.37, +0.28). Tap within 0.135 at
  speed >0.30 m/s. Cooldown is 0.55 s. The disc turns inside the painted bracket draw.
- A brush within 0.22 at 0.18–1.05 m/s nudges the resting ball. Drag and ricochet bank
  the hoist by up to ±0.42 rad. Impacts spin the ball and the returning winch leaves a small sway.
- `hands.js` uses tracked palms for scoops and strikes outside the SDK pinch radius. Cradle grace
  is 100 ms. Slaps resume at Z +0.16. `hand-punch.js` shares the SDK rig at render order 998.
- `fortresses.js` cycles Domino Viaduct, Bell-Tower Pagoda, Fizz-Keg Brewery, Windmill Pinwheel,
  Crystal Domino Spire and Sky-Galleon Drydock. At 72% down the next set rises over 1.4 s.
- `collapse.js` computes supports, blade contacts, sweeps, orbit and blasts with a 68-block cap.
- A pickup grants two swings. The latest pickup replaces the previous power on return.
  Slime crosses three times, crystal pulls within 0.85 and gong blasts within 0.78 per contact.
- `art.js`, `finishes.js` and `blocks.js` batch enamel dominoes, bubbling slime, pulsing fuses
  and iridescent crystal. `brikkins.js` animates four builders. `audio.js` starts on the first update.
- `effects.js` pools 20 scorch, slime and dust marks at deck Y + 0.004. Rebuild fades them in 0.48 s.

## Tier 3 verification
- `node --test src/games/timber/timber.test.mjs tests/game-folders.test.js` passed 53/53 (33 pod, 20 folder).
- Estimated pod draws per view before culling were 26–27 at idle, 30 with power, crown and flag,
  and 36 peak across six simulated clears. A separate check with all powers on all sets reached 37.
  Counts exclude SDK hands and hub. The limits are 31 idle and 38 peak.
- `npm test` passed 264/264 on rerun. The first run failed Sky Noodle’s goodbye assertion.
- `npm run build -- --configLoader runner --outDir src/games/timber/.verify` passed with existing
  Zod annotation, IWSDK sourcemap and chunk-size warnings. Assets matched. Temporary build removed.
- WebGL loaded the GLBs, switched moods and reopened the pod. IWER entered immersive mode with hands
  enabled but logged two certificate errors. The final shader check linked 23 variants on Mesa GLES.

## Quest 3 checks still needed
1. Check 11.1 ms frame timing at 90 Hz during twilight, windmill blasts and crystal flings.
2. Inspect shaft brightness, waterfall edges, lantern alignment and glass crossings from both sides.
3. Try brush versus cradle, banked throws, dial and bell reach, and re-entry in the same XR session.
