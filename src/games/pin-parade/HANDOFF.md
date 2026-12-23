# PIN PARADE

Carnival ride 209, id `pin-parade`. The board discovers the stall from `index.js`.
No main-wall portal or reactor tool. One Home pull returns to Carnival.
For dev, open Carnival first with `__open('carnival')`, then `__open('pin-parade')`.
Inspect `__play().state.lane` and `__play().state.fit`.

## Play

- Close either hand around a returned ball or use a controller trigger. Push gently towards the glass and release. Lateral movement adds hook.
- The opening ball rolls through the three-light countdown. The round runs for 45 seconds of tracked play. A lost grip drops its ball safely and play pauses if all tracking disappears.
- The Kingpin arrives at 35 seconds. Three distinct balls can topple him. The crown, stride and stars show damage.
- Touch the wind-up toy when it arrives to send it on a five-second walk. Roll either oversized return ball to replay. Variants are per round with no persistent inventory.

## Files and constraints

- `overlay.js` reuses the tracked IWSDK depth hand to clear game pixels for passthrough. It shares the original skeleton and geometry, and releases only its own material and mesh.
- Pinches carry the ball below the fingertips. A curled hand cups it along the palm normal. Palm motion drives release, with a 105 ms buffer for late opening. The landing uses the actual carry height and only steers inward for releases beyond the rails.

- `game.js` owns the SDK grab proxies, effects and lifecycle. PlaySystem releases the attached resources. `hands.js` samples wall-local palms and select state because SDK grabs alone have no soft bowling release or curl threshold.
- `lane.js` owns layout, formations, scoring and a fixed 144 Hz simulation. PlayWall disables SDK physics. The solver sweeps discs in the lane plane with a vertical separation check, elastic impulses, spin, lift and damped tilt. Scoring requires physical contact and tipping. Caps are 38 pins, 12 balls and four escapees.
- The deck is at local y=0, the factory is along negative Z, the player along positive Z. Fit is fixed on entry using eye height, wall dimensions and floor. Leave 22 cm around the Home socket in XY.
- `workshop.js` batches geometry and applies stencil 0x80 to the factory. Objects crossing the glass clip per eye. `midway.js` builds the machinery, drum score and lane. `cast.js` animates the instanced characters and balls.
- `sound.js` mixes live synthesis into the shared game channel on update. No asset downloads or new dependencies.

## Checks

- Run `node --test src/games/pin-parade/game.test.js tests/carnival.test.js tests/game-folders.test.js` and `npm run build`.
- Chromium IWER exercised the Carnival route, both controller grips, tracking loss, hand pinch and roll, prize, replay and Home via dev hooks. Two internal offscreen views checked idle and boss framing.
- Quest 3 still needs physical reach, seated and standing release, stereo edge clipping, escape paths, sound balance, ring pulls and sustained 72/90 Hz profiling in dense waves.
