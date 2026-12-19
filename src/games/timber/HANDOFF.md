# SNACK SMASH! — Touch playground

## Current experiment
- Folder `timber`, hub order 171. The default `game.js` pod opens `playground.js` directly.
- One brass ball, five pancake towers, unlimited swings. No text, scores, grab, charge, aiming or special gestures.
- `touch.js` uses the existing IWSDK fingertip, palm and controller samples from PlaySystem.
  Continuous surface contact needs motion and direction across frames, which a select/poke event cannot supply.
- Each hand contributes one contact impulse per physics tick. Two consistent samples and a short travel ramp
  suppress jumps. Assistance saturates at a comfortable swipe speed. No pinch or grip state is read.
- The cradle rocks under light taps. An inward push takes the ball past its lip into a free pendulum swing.
  A still hand can cushion the return. A moving hand can redirect it. Either pass can knock food down.
- `collapse.js` manages support loss and cascading falls. Missing layers refill after 1.6 seconds once
  the ball clears the counter. No need to let the ball settle between strokes.
- `pendulum.js` supplies geometry, swing integration and face protection. `crane.js` and `rope.js`
  render the mass and interlocked chain. `audio.js` supplies clinks, rushing air and impact sounds.
- `pastry.js`, `glaze.js` and `food.js` make the food and ground marks. `effects.js` emits crumbs and syrup.
- `stage.js`, `moods.js` and `art.js` own the candy landscape. All geometry is procedural.

## Campaign on hold during this experiment
- The previous eight-level loop is available to regression tests via `create({ campaign: true, ... })`.
  Its level board, jelly crew, control system and scores are inactive in the playground.
- `levels.js` holds the mirrored layouts. `cast.js` runs the jellies. `board.js` owns the plaque and win stars.
- `progress.js` uses `playwall.timber.v2` for level and best stars. The playground never opens this save.
- Keep this baseline until physical playtesting confirms how to integrate the touch model into levels.

## Contracts
- Glass-local metres, +Z toward the room. Floor = E − 0.52. Counter 0.95 PW wide, Z −0.55 to −2.45.
- Pivot (0, E − 0.39 + L, −0.68). Radius 0.12, HOME +0.28. Cradle lip 9 cm behind home.
- Stencil bit 0x80, ref 128, mask at renderOrder −90. Room parts are unstenciled and clip at z=0.
- Warm materials before visibility, preallocate frame state and start audio on the first update.

## Verification
- All 55 Snack Smash tests and 263 repository tests passed. Production build passed.
- A 30-minute playground simulation at 90 Hz passed face clearance across three wall widths.
  It recorded 514 swings, 216 return hits, 361 refills and 12 visible mesh batches at peak.
- Quest 3 IWER passed the open-hand approach, single swing, food contact, return and finite chain checks.
- Next, check fingertip reach, short pushes and return timing on a physical Quest with a first-time player.
