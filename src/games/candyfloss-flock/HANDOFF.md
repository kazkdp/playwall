# Candyfloss Flock

A Carnival Games ride at order 210. The board builds its stall from index.js.
Dev launch with `__open('carnival')` and then `__open('candyfloss-flock')`.
One ring pull returns to Carnival. A second returns to the main wall.

## Files and tuning

- index.js contains the illustration, preview and lazy entry. game.js owns the lifecycle.
- hands.js uses PlaySystem's IWSDK palm or controller grip in glass-local metres.
  The stick tip sits 158 mm forward and 34 mm above the grip. No grab is required.
  Continuous angular travel and a supported release need the pose history beyond a discrete poke.
- round.js owns winding, occupancy, assisted targeting, scores and replay.
  Circle within 38–182 mm of the head. Small, medium and large start at 0.86, 1.83 and 2.8 turns.
  Above 3.53 turns there is 0.94 s in the bowl to rescue a trembling sheep.
  Lift 11 cm and push 4.2 cm, release select or hold above 18.5 cm for 0.48 s.
- The opening delivery counts. A 2.1 s count-in precedes one 40 s revolution.
  Empty seats change at 7, 16 and 33 s. The final launch can finish after time expires.
  The highest-value passenger floats out. Scoop or squeeze to hold, squeeze to recolour,
  release to bounce, and wind another stick to replay. No persistent storage.
- seaside.js owns the 0x80 depth mask, pier, sea and stall. wheel.js animates 12 cabins.
- machine.js builds the room prop, paper sticks and particle pool. flock.js batches fleece,
  facial animation, waving legs and sugar filaments. craft.js merges painted geometry,
  shades the materials and clips objects crossing the glass separately for each eye.
- sound.js uses the shared game channel. PlaySystem frees attached buffers and materials.

## Checks

- `node --test src/games/candyfloss-flock/game.test.js tests/game-folders.test.js` passed 37/37.
- `npm run build` passed with IWSDK sourcemap and chunk-size warnings.
- Two internal WebGL captures checked composition and the stick against the face.
  Six simulated rounds filled all 12 seats across three wall sizes, with replay and disposal.
- Vite IWER in Chromium passed Carnival launch, right-controller winding and landing,
  countdown, left-hand winding and landing, then two dev home actions back to Carnival
  and the main menu. Accelerated time, no frame errors. SDK controller visuals failed to load
  from the CDN during the check. The stick uses tracked grip poses and replaces those visuals.
- On Quest 3, check both hands, seated reach, clipping from the sides, the physical ring,
  sound balance and sustained 72–90 Hz frame timing with a full wheel.
