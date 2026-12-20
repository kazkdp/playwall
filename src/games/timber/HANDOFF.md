# SNACK SMASH! — Jelly rescue

## Current game
- Hub order 171, folder timber. game.js opens playground.js by default. Touch the brass ball to swing.
  Both passes hit. Unlimited story swings. No grip, charge, aiming action, timer or failure state.
- Free every jelly. cast.js handles fall, glass slide, edge recovery and cake stand. Free riders
  cannot re-perch or intercept another stroke. Score locks on release. Rescue counts at the stand.
- Bumbo, Wiggle and Pip share three animation slots with Soufflé the blue whale, Rosie the
  rabbit and Sprout the axolotl. guests.js builds three separate bodies with appendages.
  jellies/sugar.js animates them with the original expressions. Keep character IDs 0–5 stable.
- pastry.js and glaze.js make the food. bites.js also uses macarons, banana sundaes, citrus
  slices, cream rolls, jam, brownies, custard and sandwich cookies within existing hit volumes.
- stage.js and art.js batch the bakery landscape, counter and sky. crew.js builds the cake stand.
  mess.js pools ballistic sauce trails in the effects.js droplet stream. food.js bounds shadows,
  growing splats and sliding glass marks. smash.js tumbles biscuit chips and round wedges.
- bites.js builds 11 layouts plus mirrors and 3 party remixes plus mirrors. First Bite and The Last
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
  Map opens the 11-stop star path. Tap a stop to play or replay, or Close to keep playing.
  Replays show the trick goal and return to the saved level. The boss rolls into the next lap.
- Party switches to unlimited free play from level one. Remixes alternate with larger towers
  across both laps. Count rescues locally until Story returns to the save. No forced menus.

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
- Score update passed 76 game and 281 repository tests plus build. Map and Party retain
  the positions and input path checked in IWER on the previous release.
- 77 sampled WebGL views across the story, no GL errors. Peak 175,106 triangles in Maple
  Mountains. A separate 30-minute Party simulation on three widths cleared 175 boards with
  511 rescues. Estimated peaks of 180,142 triangles and 27 visible draws, on different frames.
  Shared flying fragments reached 96/96 and Filling reached 343/414. No headset timing data.

## Next
- Check reach, score readability and rescued jelly visibility on physical Quest.
- Observe first-time players for rescue comprehension and voluntary replay.
