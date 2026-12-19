# SNACK SMASH! — three palm shots per level

## Current game
- Game id `timber`, hub order 171, procedural. `index.js` owns the icon and preview.
- `game.js` holds the build, play, win, retry and next-level loop. `state.play(n)` is a zero-based dev hook.
- Preserve the eight `levels.js` layouts, mirrored laps, `board.js` plaque and stars, and `playwall.timber.v2` level and best-star saves.
- `cast.js` seats Bumbo, Wiggle and Pip. Knock them all down to advance. They can re-perch, eat and grow. King Bumbo takes two normal direct hits or falls with his cake.
- `hands.js` reads PlaySystem palms, normals, curls and controller trigger edges. Match Crystal Rush's 6-sample, 120 ms window, curl < .35, push below −.58 m/s, rearm above −.22, 140 ms cooldown.
- `shots.js` pools three independent shots. Push to fire at 17.5 m/s or synchronize both palms for a heavy 20.5 m/s shot. Assist favours standing food with up to .12 m extra correction at the target.
- Three shots per attempt. If jellies remain after the last shot and two seconds to settle, reset the same level. Winning saves stars by shots taken and advances after the celebration.
- `collapse.js` handles support and swept contacts. A sweep returns a bit mask, 1 for food and 2 for rock. Rock stops the shot. Chili powers the next two balls.
- `flight.js` draws the spinning gold balls, cyan bands, trails, palm wave, aim glint and three small ammo indicators. No pendulum, rider, catch or grab.
- `audio.js` uses a pooled positional palm launch and shared foley. `effects.js` supplies impacts, splats and fireworks. `moods.js` sets the level sky.

## Contracts
- Glass-local metres, +Z toward the room. Floor E − .52. Counter width .95 PW at Z −.55 to −2.45.
- `stage.js` uses stencil bit 0x80 for recessed objects. Clip balls and trails at z=0. Room objects are unstencilled.
- `hand-punch.js` reuses the SDK hand rig. Start audio on the first update. Release owned nodes and meshes at disposal.

## Verification
- 32 game tests including clears of all eight levels and mirrored layouts at three wall widths. All 266 repository tests and production build passed.
- Quest 3 IWER passed three misses, fourth-shot lockout, same-level retry, open-palm hit, three-star win and two-hand launch. Physical Quest feel remains untested.
