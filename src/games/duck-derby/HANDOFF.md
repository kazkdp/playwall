# Duck Derby

The pod uses order 191 with room mode and no reactor tool. The illustrated sailor in `index.js` is the only part loaded at the hub. All assets are local procedural geometry, shaders, canvas or synthesis.

## Interaction and race

- `game.js` owns creation, updates and teardown. PlaySystem supplies wall-local grip, palm, target ray and the head listener. The gun selects a hand by aim, holds through jitter and can transfer when lowered. Losing tracking hides it and stops the stream. Race progress pauses without a tracked hand.
- `aim.js` and `toys.js` place the nozzle and solve the arc used by both physics and rendering. Custom targeting is needed because continuous fluid contact has no grab, pinch or poke target.
- `race.js` integrates at 120 Hz. The first spray near the yellow duck starts the race. Aim at the tail for acceleration or either flank for steering away from the stream. The current will carry a stalled duck out. Opponent pacing is independent of the player's lead.
- Four courses add hazards and rivals, then repeat mirrored. Skilled simulated runs take about 21, 26, 31 and 36–37 seconds. The player crossing the finish starts a 4.25-second celebration. The winner takes the floating podium and crown before the next start.
- Sustained spray builds pressure. Holding on the tail earns a golden wake. Narrow shortcuts under flowered arches beat the outside lane. Spray a gate's propeller to hold it open for 2.36 seconds. Blooms, bells, wheels and fountains share the same ballistic hit test. The first contact consumes the shot.
- The bucket tips as the player approaches. Its wave, the falls and the banked final slide use the same surface for shots, buoyancy and water. The red duck reacts to passing, mint spins out periodically and purple takes the fast channel. Race state owns all trigger timers.
- Model coordinates use +Y up and +Z into the room. Distance s increases away from the player. The root sits at room.glassZ and is sized once at entry. Duck scale and collision radius are reduced together by 11% while spray tolerance stays generous. Foot strokes drive spray, wings spread on jumps and the toys rebound on landing. The moving flume keeps the yellow duck between +.105 and −.265 model metres. Outside passing range only the displayed spacing of rivals compresses.

## Rendering and sound

- `riviera.js` owns the 0x80 stencil, baked vertex illumination and a single stationary waterfront. Keep the town fixed for motion comfort. Only the race channel and its encounters advance. `model.js` batches geometry and clips objects crossing the glass from each eye. `course.js` and `water.js` share track functions with the race. The bucket uses a single translucent sheet with reduced opacity in each eye’s sight line to the yellow duck. `spray.js` owns the reusable particle pool and stream.
- `audio.js` feeds synthesised Web Audio into the SDK listener via PositionalAudio because the SDK file source cannot play a live synthesised stream. Starts on first update. The pod releases audio, instance buffers and the water texture. PlaySystem frees the attached materials and geometry.

## Verification

- Run `node --test tests/duck-derby.test.js tests/game-folders.test.js` and `npm run build`.
- IWER in headless Chromium exercised a first-place finish, celebration, the next race, hand change, controller aiming, home and reopening. Separate WebGL checks sampled all courses on minimum, default and maximum walls and verified disposal. The last sampled peak was 22 draw calls and 53,418 triangles for the game in one view, excluding PlayWall.
- On Quest 3 check comfortable aim and gate reach with both hands, stereo visibility through the bucket splash, tracking recovery, sound balance and sustained frame timing in the four-duck finale.
