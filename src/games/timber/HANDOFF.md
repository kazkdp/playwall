# SNACK SMASH! — Chain reactions

## Current game
- Folder `timber`, hub order 171. The default `game.js` pod now runs the touch levels in `playground.js`.
- One brass ball, unlimited swings. Knock every jelly off its perch and onto or past the counter to advance.
- `bites.js` builds 11 layouts. Start with First Bite, then The Last Straw, Soda Run and Double Dip.
  Banana Split, Pop Parade, Maple Mountains, Donut Bells, Chocolate Express, Jelly Palace and a rebuilt
  King of Cake follow. Every other lap mirrors the layouts. Wall span scales from PW 0.6 to 2.8.
- `tricks.js` moves physical blocks during each simulation step. A one-legged bridge tips and sheds a rider,
  an orange rolls and drops onto a can, and a loaded shelf drops into the return path and stays hittable.
  `collapse.js` handles tilted contacts, mounted pieces, support loss, debris, section-local blasts and
  the boss cascade. Pancakes shatter on either pass and on landing.
- `smash.js` mounts a jam star on actual breakable wafers and draws toasted wedges. Only the boss pin
  triggers a full wave. After a dry swing, one structure moves toward the last lane. Real contact required.
- `cast.js` seats Bumbo, Wiggle and Pip. Jellies react to tips and misses. No re-perching or hitchhiker.
- `board.js` shows name, level, remaining faces, swings, par and stars. Par is one for the orange and
  return setups, otherwise one swing per jelly. Score locks on the last dislodgement. Unlimited swings.
- `progress.js` keeps `playwall.timber.touch.v1` level and stars. Existing saves start on The Last Straw
  at the saved number. The offset (tourStart) persists from the next win.
- No grab, charge, aiming guide or special gestures. `touch.js` uses existing IWSDK fingertips, palms and
  controller samples. Small contacts rock the cradle. A push takes the ball past the lip into a free swing.
  Two consistent samples and a short travel ramp suppress jumps. Assistance saturates at a comfortable swipe.
- `pendulum.js` supplies geometry, swing integration and face protection. `crane.js` and `rope.js` render
  the mass and interlocked chain. `audio.js` supplies clinks, rushing air, star chimes and pastry snaps.
- `pastry.js`, `glaze.js` and `food.js` own food geometry and shading. `effects.js` emits crumbs and syrup.
- `stage.js`, `moods.js` and `art.js` own the candy landscape. All geometry is procedural.

## Baseline and contracts
- `create({ campaign: true, ... })` retains the prior grab-and-release regression baseline. It uses
  `levels.js` and the separate `playwall.timber.v2` save. The public game opens directly into touch play.
- Glass-local metres, +Z toward the room. Floor = E − 0.52. Counter 0.95 PW wide, Z −0.55 to −2.45.
- Pivot (0, E − 0.39 + L, −0.68). Radius 0.12, HOME +0.28. Cradle lip 9 cm behind home.
- Stencil bit 0x80, ref 128, mask at renderOrder −90. Room parts are unstenciled and clip at z=0.
- Warm materials before visibility, preallocate frame state and start audio on the first update.

## Verification
- 66 Snack Smash tests, 272 repository tests and production build passed. The final 30-minute palm
  simulation advanced 230 levels across three widths, peak 24 visible meshes with face clearance.
- Verified both laps of the orange and return setups in simulations. Straight pushes cleared each of
  these in one on widths 0.6, 1.4 and 2.8. Last Straw kept a survivor after the first straight hit.
- Two headless WebGL checks covered the new layouts and boss. No input changes. Physical Quest
  performance and first-time play remain unverified.
- Next, watch which reactions kids anticipate. Alternating two diagonals still scored three stars in
  29 of 33 layout/width cases, so check replay difficulty on hardware before adding more levels.
