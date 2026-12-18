# Sky Noodle · Dragon Flight · Phase 1

Pip is an original baby cloud dragon. The game uses articulated geometry and two painted sky plates.
`concept.png` is design art only. All three images were created for this game.

## Flight test

- Lift either hand at a comfortable height. A controller grip also works. No special pose or button is required.
- The initial palm or grip position is neutral. Move a few centimetres left, right, up or down to guide Pip.
- Push away to fly into the kingdom, pull back to fly into the room. Hold still anywhere to hover.
- Fly through the bright gold ring. The moving lights show the way. The other five rings show the course.
- Start at either end by pushing into the kingdom or pulling down and left into the room.
- Each lap has three rings on either side of the glass. Misses have no penalty. Both faces are open.
- A lap changes the sky and triggers a celebration. Flight continues uninterrupted on the same six gates.
- Phase 1 focuses on steering. The old butterfly, builder, progression and scripted dive are retired.
- The full adventure with changing obstacle courses is a later phase, after testing flight on Quest.

## Integration

- Keep id `sky-noodle`, room mode and order 182. Lazy entry `game.js`. Metres, +Z toward player, glass at `room.glassZ`.
- `steering.js` uses PlayWall IWSDK palms, palm normals and grips. Continuous flight has no grab or poke target.
- The hybrid controller uses displacement, velocity prediction and damping. A handoff resets the input reference.
- `courses.js` maps a small steering volume to the portal and room. Gate geometry and crossing share each centre, radius and normal.
- `flight.js` awards real head crossings, keeps the camera fixed and pauses on tracking loss.
- `pip.js` and `ribbon.js` animate the face, bank, paddle and 64-link body from bounded flight history.
- `gate.js` and `trails.js` render rims and steering cues. `sculpt.js` clips submerged geometry by per-eye rays.
- `sky.js` and `landmarks.js` use stencil 0x80. `magic.js` batches particles and `song.js` uses the SDK listener.
- PlaySystem disposes the tree. Game disposes shader textures and audio. No persistent storage, external assets or global timers.

## Verification

- Node tests cover both directions at 72 and 90 Hz, clearances, small wall gain, hover, handoffs, recovery and the moving spine.
- IWER exercise covers a six-gate lap, hand tracking loss, resumption, controller steering and returning to the wall.
- Check depth perception, neutral hand position, responsiveness and actual frame timing on Quest 3.
- Aim for 90 FPS with a 72 FPS minimum goal. Tune flight from headset feedback before building the full adventure.
