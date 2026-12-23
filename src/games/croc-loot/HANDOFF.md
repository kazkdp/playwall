# CROC LOOT

Carnival ride `croc-loot`, order 208. The board finds the stall through `index.js`.
No tool, loading screen, navigation or shared files. The ring returns to Carnival.
Development shortcut from the locked hub is `__open('carnival')`, then `__open('croc-loot')` once playing.

## Files

- `index.js` draws the stall and its animated cutout. Only `game.js` loads the ride.
- `game.js` poses the glass and table once using head height, depth and the adult's wall size.
  Input arrives in PlaySystem stage metres. Subtract table.x, table.y and room.glassZ, then divide by table.scale.
  The narrow-wall shift keeps the rightmost gem away from the ring exclusion.
- `round.js` owns phases, jewels and hands. The SDK supplies pinch, fingertip midpoint, palm curl, trigger and grip.
  The custom swept test handles moving mouth exits and exclusive ownership through a snap.
  A missing hand gets 140 ms to recover. A lost gem goes back on its tongue or to the recovery tray.
- `craft.js` batches indexed painted parts. `clockwork.js` uses a rigid joint palette per automaton.
  `lagoon.js` uses a 0x80 stencil. Crossing geometry checks the sight line through the glass in each eye.
- `counter.js` drives the dial, countdown, coffer, key and bell. `loot.js` pools ten cuts and star bursts.
  `audio.js` synthesizes on PlayWall's game bus. The first update starts sound. Dispose stops all sources.
  PlaySystem owns disposal of attached materials, geometry and instances.

## Play

Withdraw the practice ruby and lower it into the chest. It counts toward the first round.
Three lights lead into 30 seconds. The third lane joins at 7 seconds, higher values at 17.
The regular heads withdraw at 24.45. The gold head enters at 25 with twelve independent gems.
Warnings last 0.78–0.99 s before a 150 ms closure. A catch clears the streak and releases the jewel.
Bonus coins cap at five per deposit. Prize thresholds are 0, 10, 30 and 68 points.
Touch the miniature's key to wind it. Tap the left bell to replay directly from the countdown.
Prizes last for the current round. There is no persistent inventory.

## Checks

- `node --test src/games/croc-loot/*.test.js tests/game-folders.test.js` passed 39/39 including 11 ride tests.
- `npm run build` passed with Zod annotation, IWSDK source map and large chunk warnings.
- IWER on Chromium passed right-hand pinch and left-controller withdrawal and banking.
  Accelerated run with a time jump to the finale passed prize winding, bell replay and both home transitions.
  Used developer open/home hooks. No recorded frame errors. Two internal WebGL captures inspected.
- Full coin chest simulation, three wall sizes, 2,400 steps each at 72 Hz, peaked at 25 visible batches and
  79,670 triangles for the ride. This is scene accounting, not a hardware benchmark.
- Quest 3 still needs seated and standing reach, hand occlusion, warning feel, stereo edge clipping,
  physical stall and ring touches, audio levels and sustained 72–90 Hz profiling.
