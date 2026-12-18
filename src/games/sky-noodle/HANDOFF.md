# Sky Noodle · Flight Lab

Pip is an original baby sky dragon. The game uses articulated geometry and two painted sky plates.
`concept.png` is design art only. All three images were created for this game.

## Quest test

- Lift one hand comfortably, with some space to push and pull. A controller grip works too.
- The first palm or grip position is neutral. Move to guide Pip, stop to hover. The other hand cannot steal control.
- Briefly pinch and release the flying hand, or tap its trigger, to cycle A Direct, B Silk (default), C Glide.
- Hold for 0.85 seconds to recall Pip to the window and reset neutral. The current ring and profile are preserved.
- The sign above the wall shows the pilot and profile. One, two or three bell notes confirm the new setting.
- A straight push can clear both opening rings. Bank up and right, pull back through the window, sweep left and return.
- Pull toward you to explore the room. Fly beyond the edges, around a shoulder and behind the viewer.
- Keep the tracked hand in view. When tracking drops, Pip hovers. Another source can take over after 0.32 seconds.
- Six gates, three per side. Either end can start the circuit. Both faces score, misses cost nothing.
- A lap changes the sky and triggers a celebration. No course change, builder, scripted dive or progression.

## Integration

- Keep id `sky-noodle`, room mode and order 182. Lazy entry `game.js`. Metres, +Z toward player, glass at `room.glassZ`.
- `steering.js` uses PlayWall's IWSDK palm, roll, grip and select state. Continuous flight has no grab or poke target.
- All profiles use the same fixed hand displacement map and an adaptive filter. Timing varies. No incremental target or gate magnet.
- Gain fits narrow starts near the glass and pull ring. Broad sweeps extend the room reach. Handoffs rebase without teleporting.
- `courses.js` projects through the frozen launch sight line. Pilot coordinates are metres at the window plus signed depth.
- `flight.js` awards actual head crossings and separates braking from body animation. The camera never moves.
- `room.js` routes through the opening, guards the viewer and uses PlayWall space and world-space furniture boxes.
- Bounds are estimates. Without a scan, PlayWall supplies fallback limits. Furniture avoidance is approximate.
- `lab.js` draws the profile sign. `gate.js` and `trails.js` show rings, aim, direction and impact. `magic.js` batches sparks.
- `pip.js` and `ribbon.js` animate the face, bank, paddle and 64-link body from bounded flight history.
- `sky.js` and `landmarks.js` use stencil 0x80. `sculpt.js` clips per eye. `song.js` uses the SDK listener.
- PlaySystem disposes the tree. Game disposes shader textures and audio. No persistent storage or global timers.

## Verification

- Node tests exercise both directions at 72 and 90 Hz, reach, braking, tracking, switching, recall, clearances and body motion.
- IWER passed profile cycling, a hand lap and re-entry, tracking loss and resumption, room flight, recall, a controller pass, exit and a sharp diagonal portal return in all profiles.
- On Quest 3, compare stopping, reversing and drawing circles across A/B/C, then check room limits and actual frame times.
- Aim for 90 FPS with a 72 FPS minimum goal. No hardware performance claim.
