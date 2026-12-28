# CROC LOOT

Carnival ride `croc-loot`, order 208. The board finds the stall through `index.js`.
No tool, loading screen, navigation or shared files. The ring returns to Carnival.
Development shortcut from the locked hub is `__open('carnival')`, then `__open('croc-loot')` once playing.

## Files

- `index.js` draws the stall and its animated cutout. Only `game.js` loads the ride.
- `game.js` poses the glass and table once using head height, depth and the adult's wall size.
  Input arrives in PlaySystem stage metres. Subtract table.x, table.y and room.glassZ, then divide by table.scale.
  The narrow-wall shift keeps the right recovery pad away from the ring exclusion.
- `round.js` owns phases, jewels and hands. The SDK supplies pinch, fingertip midpoint, palm curl, trigger and grip.
  The custom swept test handles moving mouth exits and exclusive ownership through a snap.
  A missing hand gets 140 ms to recover. A lost gem goes back on its tongue or to the recovery tray.
- `hands.js` shares each SDK hand skeleton. The extra depth-tested pass writes transparent black
  at render order 998 so real hands show through passthrough. Only the copied materials are disposed.
- `craft.js` batches indexed painted parts. `clockwork.js` uses a rigid joint palette per automaton.
  `lagoon.js` uses a 0x80 stencil. Crossing geometry checks the sight line through the glass in each eye.
- `counter.js` drives the dial, countdown, coffer, key and bell. `loot.js` pools ten cuts and star bursts.
  `audio.js` synthesizes on PlayWall's game bus. The first update starts sound. Dispose stops all sources.
  PlaySystem owns disposal of attached materials, geometry and instances.

## Play

Withdraw the practice ruby and lower it into the chest. It counts toward the first round.
Three lights lead into 30 seconds against one central crocodile. Its first offer is a single gem.
From 7 seconds the next opening offers a pair. At 17 seconds both are high value.
An approaching hand starts one sideways dodge and a short pull back. The head stops dodging on pickup.
Each timed theft needs a fresh pinch or grip inside the mouth. Holding a fist in place cannot auto-collect.
Warnings last 0.92, 0.78 and 0.65 seconds before a 150 ms snap. A catch releases just the jewel.
At 25 seconds the same rig turns gold and guards twelve gems. Withdrawn loot survives new offers.
Bonus coins cap at five per deposit. Prize thresholds are 0, 10, 30 and 68 points.
Touch the miniature's key to wind it. Tap the left bell to replay directly from the countdown.
Prizes last for the current round. There is no persistent inventory.

## Checks

- `node --test src/games/croc-loot/*.test.js` covers timing, dodging, ownership, two hands, dropped loot,
  replay, hand mask cleanup and clearance across 36 width, height and eye combinations.
- Chromium IWER with developer launch and home hooks detected both SDK hand masks. A right pinch
  stole and banked the practice ruby. Approach triggered a dodge and warning. Both returns worked.
- Two internal WebGL captures inspected. Quest 3 still needs real passthrough alignment, seated
  and standing reach, warning feel, stereo clipping, physical ring and sustained frame timing checks.
