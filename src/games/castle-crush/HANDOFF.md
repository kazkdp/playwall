# Castle Crush

- PlayWall room game, id `castle-crush`, order 184, auto-discovered. The game's depth-tested rim replaces the core outline while playing.
- `game.js` owns lifecycle and clocks. PlaySystem supplies IWSDK palms or controller grips, with no grab gesture. Losing input for 120 ms pauses the rally.
- `rink.js` runs swept contacts at 180 Hz. Units are half the inside width, with +z towards blue. The centre is 7.3 cm from glass on the default wall, previously 10.8 cm. Reach assistance tapers off at the resting position.
- The blue mallet radius is .177 units, red .145. The first serve aims towards the player. The knight's pace ramps with live time and returns. A previous round win makes the next round a little harder for the leader.
- Each tower impact stops every puck. Blue gets one winged shield save per round. Split needs nine seconds of rally play and three blue hits. Three towers win a round, two rounds win the set, then the scores reset.
- `tournament.js` draws the four crown sockets, rescue shield, trophy and confetti. `magic.js` handles pickups, trails, impacts and short shared synth sounds.
- `table.js` splits oak rails and ice at the glass seam, and animates instanced blocks. `craft.js` batches parts. `knight.js` controls facial expressions, arm, bow and cloth.
- `courtyard.js` clips the scene to stencil 0x80. The valley and ice WebP files are original generated paintings.
- Local checks on the tournament update passed 317 PlayWall tests and 18 in `node --test src/games/castle-crush/rink.test.js`. IWER in Chromium passed portal launch, hand and controller motion, tracking pause, resume and return home without frame errors.
- Physical Quest 3 checks still needed for reach, art scale, child play balance and frame rate.
