# Sky Noodle · Wide circuit

Pip is an original baby sky dragon. The game uses articulated geometry and two painted sky plates.
`concept.png` is design art only. All three images were created for this game.

## Quest test

- Lift one hand with space to push and pull. A controller grip also works. The first palm or grip position is neutral.
- Steer with the whole hand. Stop to hover. Direct and Silk are combined, with no profile switch or Glide mode.
- A short pinch or trigger hold pauses flight so you can reposition the hand. Release to resume from there.
- Hold for 0.85 seconds to recall Pip to the window and reset neutral. The current ring is preserved.
- Three starter rings, five in a wide sky arc, four across the room. Both ends are open. Both faces score. No miss penalty.
- Push through the first two gold rings, climb left, sweep across the far sky, pull out to the right and bank back to the left.
- The course reaches 2.74 m behind the glass. Mint rims preview the next turns. Each lap changes the sky.
- Pull to explore the room beyond the edges, around a shoulder and behind the viewer. Keep the flying hand in view.
- If tracking drops, Pip hovers. A different hand can take over after 0.32 seconds.

## Integration

- Keep id `sky-noodle`, room mode and order 182. Lazy entry `game.js`. Metres, +Z toward player, glass at `room.glassZ`.
- `steering.js` uses PlayWall's IWSDK palm, roll, grip and select state. Continuous flight has no grab or poke target.
- One Euro filtering smooths jitter and opens up for deliberate turns. Position sets the destination, speed only affects timing.
- Gain adapts on outer sweeps when the starting hand is close to the glass or exit ring. Handoffs rebase without teleporting.
- `courses.js` projects through the frozen launch sight line. Forward travel expands smoothly past 42 cm in pilot coordinates.
- `flight.js` limits motion before projection, scores actual head crossings and separates braking from animation. Camera stays fixed.
- `room.js` routes through the opening, guards the viewer and uses PlayWall space and world-space furniture boxes.
- Bounds are estimates. Without a scan, PlayWall supplies fallback limits. Furniture avoidance is approximate.
- `gate.js` and `trails.js` show rings, aim, direction and impact. `magic.js` batches sparks. `song.js` uses the SDK listener.
- `pip.js` and `ribbon.js` animate the face, bank, paddle and 64-link body. Growth is normalized across the longer lap.
- `sky.js` and `landmarks.js` use stencil 0x80. `sculpt.js` clips per eye.
- PlaySystem disposes the tree. Game disposes shader textures and audio. No persistent storage or global timers.

## Verification

- Node tests cover hands and controllers at 72 and 90 Hz, both directions, braking, reach, tracking, recall, clearances and body motion.
- IWER passed a 12-ring hand lap and re-entry, tracking loss, room flight, recall, controller steering and exit.
- On Quest 3, check reversals, distant turns, reach on the outer room rings and actual frame times.
- Aim for 90 FPS with a 72 FPS minimum goal. No hardware performance claim.
