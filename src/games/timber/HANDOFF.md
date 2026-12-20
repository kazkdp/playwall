# SNACK SMASH! — Jelly rescue

## Current game
- Hub order 171, folder timber. game.js opens playground.js by default. Touch the brass ball to swing.
  Both passes hit. Unlimited story swings. No grip, charge, aiming action, timer or failure state.
- Free every jelly. cast.js handles fall, glass slide, edge recovery and party tray. Free riders
  cannot re-perch or intercept another stroke. Score locks on release. Rescue counts at the tray.
- Bumbo, Wiggle and Pip share three animation slots with Soufflé the blue whale, Rosie the
  rabbit and Sprout the axolotl. guests.js builds three separate bodies with appendages.
  jellies/sugar.js animates them with the original expressions. Keep character IDs 0–5 stable.
- pastry.js and glaze.js make the food. bites.js also uses macarons, banana sundaes, citrus
  slices, cream rolls, jam, brownies, custard and sandwich cookies within existing hit volumes.
- stage.js and art.js batch the bakery landscape, counter and sky. crew.js makes the rescue tray.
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
- menu.js uses the same SDK tip samples as the ball. Tap the left tab for levels, Show me or
  Friends. The right retry button is available after a swing. Demonstrations use a fixed 90 Hz
  sample of a gentle stroke without writing progress. Ignoring the controls advances the story.
- The boss ends at the party screen. Relaunch goes straight to the saved level. cup.js runs three optional
  boards with three swings each, daily local rotation and two-player pass-and-play. Rank rescues,
  then completed tricks, then fewer swings. No accounts, online scores or daily penalties.

## Contracts
- create({ campaign: true }) retains the grab regression baseline and separate playwall.timber.v2.
- Glass-local metres, +Z toward room. Floor E − 0.52. Counter 0.95 PW wide, Z −0.55 to −2.45.
- Pivot (0, E − 0.39 + L, −0.68). Radius 0.12, HOME +0.28. Cradle lip 9 cm behind home.
- touch.js uses IWSDK index tips, palms and controllers. hand-punch.js borrows the two SDK skins
  for depth-tested passthrough cutouts before the SDK outlines. No per-game tracking session.
- Stencil bit 0x80, ref 128, mask at renderOrder −90. Room parts unstenciled, clipped at z=0.
- Warm materials before visibility. Preallocate simulation state. Start audio on first update.
- Before the first update, pose the ball and chain and hide JamStar, Replay and PartyBook.
  JamStar is under 10 cm across including its pulse. Keep it on an intact support behind the glass.
  Each fingertip must enter a menu control from outside, including when tracking resumes.

## Verification
- Startup fix passed 76 game tests, 274 repository tests and production build. IWER Quest 3
  launched from the hub, confirmed a hidden hint, pushed once, hit, returned and opened Levels.
- A simulated 30-minute run on three widths cleared 215 stages with face clearance. Peak 26 visible
  meshes. The largest sampled WebGL frame was Maple Mountains at about 170k triangles per view.

## Next
- Check cold launch on physical Quest, then Maple Mountains, soda spray and the King of Cake collapse.
- Observe first-time players for hand visibility, rescue comprehension and voluntary replay.
