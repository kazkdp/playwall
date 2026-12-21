# Castle Crush

- PlayWall room game, id `castle-crush`, order 184. Release base `de41073`. The existing folder registry supplies the portal and home transition.
- `game.js` owns lifecycle and clocks. PlaySystem supplies IWSDK palm centres or controller grips. Continuous planar tracking works with an open hand, so it does not require a grab gesture. Losing input for 120 ms pauses the rally.
- `rink.js` runs 180 Hz swept puck contacts. The wall project disables Havok. Units are half the inside width, with +z towards blue. Table centre sits 10.8 cm in front of glass. Width and height follow the locked wall.
- `table.js` builds the split oak rails, ice, mallets and instanced tower blocks. `craft.js` batches model parts. `knight.js` controls expressions, arm, bow and cloth.
- `courtyard.js` clips the village to the wall with stencil 0x80. `valley.webp` is an original generated painting. `magic.js` handles the five pickup effects, trails, impacts and short shared synth sounds.
- `node --test src/games/castle-crush/rink.test.js` passed 15/15. Vite production build passed using an isolated output directory. The game loads as a separate chunk.
- IWER Quest 3 emulation in Chromium passed portal launch, controller and hand motion, tracking pause, match completion, rebuild, re-serve and return home with no reported frame errors. A later covered-portal collision fix passed the unit suite, 360,000 simulated steps and a repeat build.
- Still needs Quest 3 hardware checks for comfort at the centre line, occlusion by the real hand, gameplay feel and frame rate.
