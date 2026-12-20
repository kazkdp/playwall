# SNACK SMASH! — Jelly rescue

## Current game
- Hub order 171, folder timber. game.js opens playground.js by default. Touch the brass ball to swing.
  Both passes hit. Unlimited story swings. No grip, charge, aiming action, timer or failure state.
- Free every jelly. cast.js handles fall, glass slide, edge recovery and party tray. Free riders
  cannot re-perch or intercept another stroke. Score locks on release. Rescue counts at the tray.
- crew.js dresses three pooled rigs. Bumbo, Wiggle and Pip are joined by Soufflé, Rosie and Sprout.
  Each level seats at most one of each rig. All costumes, tray and food use procedural geometry.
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
- The boss ends at the party screen. Choose Mirror, Levels or Bonus. cup.js runs three optional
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

## Verification
- Passed 75 game tests, 274 repository tests and production build. IWER Quest 3 emulation passed
  a single push, hit, return and fingertip menu tap. Offscreen WebGL checked crew and controls.
- A 30-minute simulated palm run cleared 215 stages with face clearance and at most 27 visible meshes.
  All tricks triggered on three widths and both laps. The repeating diagonal pattern scored three
  stars on 15 of 33 layouts and widths. All 66 demo checks passed across six widths.

## Next
- Verify both real hands, menu reach, tray sight lines and performance on Quest hardware.
- Observe five first-time players without coaching. Check discovery, rescue comprehension and
  voluntary replay. Keep the wider graphics pass separate.
