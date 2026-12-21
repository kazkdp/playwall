# Castle Crush

- PlayWall room game, id `castle-crush`, order 184, auto-discovered. The game's depth-tested rim replaces the core outline while playing.
- `game.js` owns lifecycle and clocks. PlaySystem supplies IWSDK palms or controller grips, with no grab gesture. Losing input for 120 ms pauses the rally.
- `rink.js` runs swept contacts at 180 Hz. Units are half the inside width, with +z towards blue. The default rink is 2.0064 m × .66 m. The centre is 42.86 cm behind the glass. The blue rail stays 57.46 cm in front.
- `layout().handZ` anchors reach 7.3 cm in front of the glass on the default wall. Both mallets keep their local end zones via `OFFSET`. Change `END` for length and leave `REACH` fixed.
- The blue mallet radius is .177 units, red .145. The first serve aims towards the player. The knight tracks after midfield. His movement ramps with live time and returns. Serve, shot and power-up speeds are restored. A previous round win makes the next round a little harder for the leader.
- Each tower impact stops every puck. Blue gets one winged shield save per round. Split needs nine seconds of rally play and three blue hits. Three towers win a round, two rounds win the set, then the scores reset.
- `tournament.js` draws the four crown sockets, rescue shield, trophy and confetti. `magic.js` handles pickups, trails, impacts and short shared synth sounds.
- `table.js` splits oak rails and ice at the glass seam, and animates instanced blocks. `craft.js` batches parts. `knight.js` controls facial expressions, arm, bow and cloth.
- `courtyard.js` clips the scene to stencil 0x80. The valley and ice WebP files are original generated paintings.
- Local checks on the longer court passed 327 PlayWall tests and 21 in `node --test src/games/castle-crush/rink.test.js`. IWER in Chromium passed portal launch, hand and controller motion, tracking pause, resume and return home without frame errors.
- Check the longer court on physical Quest 3 for reach, scale, balance and frame rate. Staging is unchanged pending a headset photo.
