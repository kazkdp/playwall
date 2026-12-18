# TIMBER! — Stage 1.5 pre-headset pass

## Pod files
- `index.js` provides the icon, preview and lazy loader. Order 171 places the pod in slot 16 of 20.
- `game.js` owns the room lifecycle, calibration, hitstop and fortress cycle.
- `pendulum.js` drives the crane. `hands.js` interprets tracked palms and pinch state.
- `hand-punch.js` shares the SDK skeleton for the NoBlending passthrough pass at order 998.
- `collapse.js` computes contacts and integrates impacts, tips, fuses and blasts without Havok.
- `fortresses.js` defines Domino Viaduct, Bell-Tower Pagoda and Fizz-Keg Brewery.
- `art.js`, `canyon.js`, `blocks.js` and `crane.js` build procedural meshes and instance pools.
- `brikkins.js` animates four builders. `effects.js` pools dust, splinters and shockwaves.
- `audio.js` starts a fixed synth bank on the first update and leaves the shared output intact on exit.
- `timber.test.mjs` exercises the pure simulation, input and pod lifecycle.

## Locked dimensions for Stage 2
All coordinates are metres in the wall frame. Z zero is `room.glassZ`, +Z points into the room.
E is the opening head height clamped to [−0.10 PH, +0.22 PH], held constant while the player leans.
- The window uses a 4 mm inset, rounded corners and stencil bit 0x80. The room is unmasked.
- The plinth is 0.95 PW wide with top Y = E − 0.52 and Z from −0.55 to −2.45.
- The arch spans 0.92 PW and reaches +0.40. Post bases sit at max(−PH/2 + 0.02, plinth top − 0.06).
- Pivot Y = min(E + 0.44, PH/2 − 0.14). Chain length = max(0.56, pivot Y − (E − 0.30)).
- Ball radius is 0.12. Centre Y at rest is E − 0.30. The winch takes up spare chain on short walls.
- Rail X travel is ±max(0.18, min(0.40 PW, PW/2 − 0.12 − 0.07)). Resting X has a 0.14 deadzone.
- Trolley Z runs from +0.36 to −2.05. The ball stops at −2.45 and brakes from +0.20 on return.
- Horizontal head clearance is 0.54 within 0.20 of face height. Otherwise allow 0.34 held and 0.42 free.
- Bell centre is at X = max(0.17, 0.5 PW − 0.21), Y = E − 0.37, Z = +0.28.
- PlaySystem supplies hand samples. The SDK's 7 cm pinch grab cannot cover a 26 cm scoop or a 30 cm slap.
- Smoothed strikes need speed >1.05 m/s and Vz <−0.55 m/s. Releases retain the strongest forward sample over 80 ms.
- Return takes 0.50 or 0.75 s. The first hit pauses motion for 38 ms, with further impacts ≥90 ms apart.
- Plinth bounces above 0.55 m/s share a 45 ms clatter cooldown. Brass metalness is capped at 0.30.
- At 72% awake, allow 0.86 s for the cascade, then pop up the next set in 1.4 s. The bell skips the wait.

## Verification
- `node --test src/games/timber/timber.test.mjs tests/game-folders.test.js` passed 37/37 (19 pod, 18 folder).
- Pre-publish `npm test` passed 201/201. The production hub bundle includes order 171 and loads all three sets.
- `npm run build -- --configLoader runner --outDir src/games/timber/.verify` passed. Temporary output removed.
- Build warnings concern Zod annotations, IWSDK source maps and chunk size. No emulator or headset run.

## Next three Quest 3 checks
1. Try chest pulls, slightly late releases and combo slaps. Check the face boundary and small sideways leans.
2. On short and tall walls, inspect the rail, post bases, finger cutout, brass highlights and bell reach.
3. Play each cascade. Check impact spacing, debris volume, frame timing and clean exit and re-entry.
