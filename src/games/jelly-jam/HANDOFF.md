# Jelly Jam • Jelly Park

The jelly-jam portal at order 180 now opens straight into a miniature amusement park. The shared pull ring exits. The music modes, theatre, act selector and result buttons have been retired.

## Playing
- Follow the glove. Touch the big jelly or its passenger to launch. Lift to tap again. Hat, curl, arms, cheek squishes and fingertip dents still respond. Force never improves a shot.
- After the first landing, touch a different jelly to pass to another ride with space. The first launch for each ride always lands. Then time the star for gold. Blue banks in, pink returns to try again. Two misses hold the star in the middle.
- Bumbo on the left launches into six upright Ferris wheel gondolas. Wiggle in the middle sends riders to four moving Jelly Express wagons. A lateral stroke during compression redirects to a vacant outer car.
- Pip on the right bounces off spring pads to five Bouncy Castle seats. A second tap before the first pad adds a bonus bounce. Gold gives a longer sequence.
- Riders keep their colour and the park lights up. All 15 trigger fireworks. Tap any jelly after the show to start another tour with different speed, colours and timing direction. Score, stars, occupied seats, tour count and best score save locally after landings under playwall.jelly-park.v1. No storage required.

## Implementation
- index.js sets room mode. game.js closes the hub portal, owns the game lifecycle and passthrough hand copies. PlayWall supplies filtered SDK joints and select state. play.js and hands.js measure continuous displacements for deformable bodies and two-hand props. dive-input.js extends the same contact to the baby and rail.
- dive.js owns timing, routes and progress. rides.js is the single source for positions and flight paths. One unit is the distance between launchers. Positive Z faces the player. The two passenger branches share the park origin on the glass, 1.36 units above the stage.
- window.js writes stencil 0x80 and seals every material inside after population. Do not share materials across the glass. passengers.js switches at Z zero and maintains both trails. Keep moving seats on the same clock as their passengers.
- candy.js batches procedural geometry. midway.js models the three rides. park.js controls scenery, fireworks and lighting. stage.js and signs.js own the shelf and hints. ensemble.js, singers.js and sugar.js animate the characters. effects.js and spatial.js use short effects. speech.js decodes local Flite slt cues.wav.
- PlayWall frees mesh resources. game.js releases instance buffers, audio and hand copies on exit.

## Verification
- 23 Jelly Jam tests include complete tours at 20, 72 and 90 Hz, saved seats, missed and banked launches, boost, steering and wall clearance.
- WebGL exercised full tours and replay. Eight open/dispose cycles returned geometry, texture, shader and emitter counts to zero. Offline audio exited silently.
- IWER passed the three launches, controller pass, tracked-hand pass and tap, moving the headset, exit and saved passengers on reopen.
- Pending on Quest hardware are touch comfort, readability at close range and whether first-time players discover passing and double taps.
