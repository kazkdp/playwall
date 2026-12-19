# SNACK SMASH! — Touch levels

## Current game
- Folder `timber`, hub order 171. The default `game.js` pod now runs the touch levels in `playground.js`.
- One brass ball, unlimited swings. Knock every jelly off its perch and onto or past the counter to advance.
- `bites.js` builds First Bite, Banana Split, Pop Parade, Maple Mountains, Donut Bells, Chocolate Express,
  Jelly Palace and King of Cake. Every other lap mirrors the layouts. Wall span scales from PW 0.6 to 2.8.
- A star button in front of each structure triggers a one-hit collapse. It stays available after partial damage.
  After three swings it slides toward centre when the ball comes home. A real contact is still required.
- `smash.js` builds the striped button and toasted wedges. `collapse.js` handles support loss, direct hits,
  the spreading star collapse, soda blasts and falling layers. Crisp pancakes shatter on either pass
  or when they land. A loose pancake remains hittable until it breaks.
- `cast.js` seats Bumbo, Wiggle and Pip, handles reactions, falls and re-perching. No hitchhiker in touch play.
- `board.js` shows level and stars. Three stars for one swing, two for two or three, one thereafter.
  `progress.js` saves touch levels and best stars separately under `playwall.timber.touch.v1`.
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
- Passed 59 Snack Smash tests, 270 repository tests and the production build. The final 30-minute
  touch simulation cleared 395 levels across three wall widths, with face clearance and peak 25 meshes.
- Headless WebGL checked all eight layouts and in-flight breakups. The hand input remains as tested in the
  earlier Quest 3 IWER run. Physical Quest performance and first-time play remain unverified.
- Next, watch whether a child discovers the stars, follows the falling crew and enjoys a second swing.
