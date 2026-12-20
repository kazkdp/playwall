# SNACK SMASH! — Jelly rescue

## Current game
- Hub order 171, folder timber. game.js opens playground.js by default. Touch the brass ball to swing.
  Both passes hit. Unlimited story swings. No grip, charge, aiming action, timer or failure state.
- Free every jelly. cast.js handles fall, glass slide, edge recovery and cake stand. Free riders
  cannot re-perch or intercept another stroke. Score locks on release. Rescue counts at the stand.
- IDs 0–8 in order are Bumbo, Wiggle, Pip, Soufflé, Rosie, Sprout, Honey the bee, Tango the
  dragon and Inky the octopus. Keep IDs stable for the nine-bit rescue album. Each uses slot
  ID % 3. guests.js builds one mesh per animal. jellies/sugar.js shares expressions and moves
  the wings, antennae, tail and arms. All three new guests play King of Cake.
- pastry.js sculpts the layers and toppings. glaze.js lights them. stage.js and art.js batch
  scenery and counter details. crew.js places the side stand.
- Direct breaks remove the collider immediately. Only food.js compresses the visual skin for
  32–58 ms before smash.js shows the fragments. cast.js gives neighbours a delayed flinch.
  effects.js and mess.js share pooled drops. Sauce can catch on a shelf and spill again.
  Ground splats, glass trails and fragment shadows share one stream in food.js.
- audio.js shares the fixed voice bank, uses the audio clock for win cues and follows album
  IDs for voices. break-sounds.js groups nearby breaks by material and pans them across the wall.
- bites.js builds 15 layouts plus mirrors and 3 party remixes plus mirrors. First Bite and The Last
  Straw offer one temporary hint each. Two empty swings wobble a survivor. Further misses ease
  one surviving section into the player's lane. A real hit is still required.
- tricks.js and collapse.js handle the tipping bridge, rolling orange, return gate, independent
  trays, travelling soda, inward pancakes, bell ramp, domino chain and bouncing fruit.
  King of Cake leans after one wing, exposes the prop after two and cascades on a direct prop hit.
- feats.js observes actual events. Each clear earns one star, par and the signature trick each add
  another. album.js combines achievements across clears and mirrors. progress.js keeps local
  playwall.timber.touch.v1, including old level, best and tourStart. Replays never rewind progress.
- board.js seats the score and win stars below the action, offset right when the resting ball
  would cover them. Calibrate once. trail.js keeps Map and Party at their own touch height.
  Map opens the 15-stop star path. Tap a stop to play or replay, or Close to keep playing.
  Replays show the trick goal and return to the saved level. The boss rolls into the next lap.
- Party opens with story stops 11–14, Waffle Wave, Fizzy Fireworks, Donut Swing and Sugar
  Drawbridge. Par two, one swing for the trick. Party never writes story progress or stars.

## Contracts
- create({ campaign: true }) retains the grab regression baseline and separate playwall.timber.v2.
- Glass-local metres, +Z toward room. Floor E − 0.52. Counter 0.95 PW wide, Z −0.55 to −2.45.
- Pivot (0, E − 0.39 + L, −0.68). Radius 0.12, HOME +0.28. Cradle lip 9 cm behind home.
- touch.js uses IWSDK index tips, palms and controllers. hand-punch.js borrows the two SDK skins
  for depth-tested passthrough cutouts before the SDK outlines. No per-game tracking session.
- Stencil bit 0x80, ref 128, mask at renderOrder −90. Room parts unstenciled, clipped at z=0.
- Warm materials before visibility. Preallocate simulation state. Start audio on first update.
- Before the first update, pose the ball and chain and hide JamStar and StarMap.
  JamStar is under 10 cm across including its pulse. Keep it on an intact support behind the glass.
  Each fingertip must enter a sign or map stop from outside, including when tracking resumes.
- Keep the stand and seated jellies entirely left of -ball.limit - RADIUS. crew.js supplies
  seat height, horizontal slot and depth to the rescue arc in cast.js.

## Verification
- The 15-stop build passed 77 game tests, 284 repository tests and the production build.
- Simulated all four one-hit routes on eight wall widths, both laps at 72/90/120 Hz.
  All 192 cleared. Straight shots leave survivors. All 300 simulated taps moved on frame one.
- Party at 90 Hz over 162,000 updates on three widths cleared 200 boards, peak 26 draws.
  Browser WebGL sampled the new towers at 14–18 calls. No physical Quest timing data.
- Earlier audio tests reduced commands per update from 375 to 105. Watch occasional stalls.
## Next
- Check frame pacing on Quest during Fizzy Fireworks, Chocolate Bridge and King of Cake.
- Observe first-time players for rescue comprehension and voluntary replay.
