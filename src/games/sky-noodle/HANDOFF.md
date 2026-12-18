# Sky Noodle · Flight field

Pip is an original baby sky dragon. The test field keeps one clear backdrop across laps.
`concept.png` is design art only.

## Quest test

- Lift one hand with space to push and pull. A controller grip also works. The first palm or grip position is neutral.
- Steer with the whole hand. Stop to hover. Direct and Silk are combined, with no profile switch or Glide mode.
- A short pinch or trigger hold pauses flight so you can reposition the hand. Release to resume from there.
- Hold for 0.85 seconds to recall Pip to the window and reset neutral. The current ring is preserved.
- Three starter rings, five in a wide sky arc, four across the room. Both ends are open. Both faces score. No miss penalty.
- Push through the first two rings, climb left, sweep across the far sky, pull out to the right and bank back to the left.
- The course reaches 2.74 m behind the glass. Aim for gold. Teal previews the next turns. Music and tail effects vary by lap.
- Pull to explore the room beyond the edges, around a shoulder and behind the viewer. Keep the flying hand in view.
- For a hand change, pause the steering hand and lift or sweep the other. Both can stay visible. Pip stays put on the switch.
- A moving pilot or pinch keeps priority. If tracking drops, Pip hovers. A different hand can take over after 0.32 seconds.

## Integration

- Keep id `sky-noodle`, room mode and order 182. Lazy entry `game.js`. Metres, +Z toward player, glass at `room.glassZ`.
- `steering.js` uses PlayWall's IWSDK palm, roll, grip and select state. Continuous flight has no grab or poke target.
- One Euro filtering smooths jitter and opens up for deliberate turns. Position sets the destination, speed only affects timing.
- Gain adapts on outer sweeps when the starting hand is close to the glass or exit ring. Handoffs rebase without teleporting.
- Push and pull share a 3.5 gain. `courses.js` mirrors sky depth through the outer room ring, then eases back for shoulder flight.
- The frozen launch sight line continues through the glass. Projection tapers near the viewer and at wide reach.
- Room rings keep their stage coordinates. Use `pilotDepth` to convert physical depth limits before steering.
- `flight.js` limits motion before projection, scores actual head crossings and separates braking from animation. Camera stays fixed.
- `room.js` routes through the opening, guards the viewer and uses PlayWall space and world-space furniture boxes.
- Bounds are estimates. Without a scan, PlayWall supplies fallback limits. Furniture avoidance is approximate.
- `gate.js` instances the solid split rims and halos in two draws. The flared waist uses the scoring radius in `courses.js`.
- The gold rim pulses after a miss. No paths or destination markers. `trails.js` lights only the impact, palm and recall gesture.
- `wind.js` wraps three slipstream ribbons around the spine. A shared crest times the light, scales and wind.
- `magic.js` batches sparks. `song.js` uses the SDK listener for a stationary impact and a moving rush of air.
- `pip.js` and `ribbon.js` animate the face, bank, paddle and 64-link body. Scale is fixed per wall. Successful crossings add length.
- `sky.js` uses stencil 0x80. `sculpt.js` clips per eye.
- PlaySystem disposes the tree. Game disconnects the audio graph. No persistent storage or global timers.

## Verification

- Node tests cover hands and controllers at 72 and 90 Hz, both directions, braking, reach, tracking, recall, clearances and body motion.
- Scripted WebGL checks passed a forward hand lap and a reverse controller lap with all 12 haptic calls and audio cleanup.
- IWER passed the hand lap and re-entry, right to left to right handoff, tracking loss, free flight, recall, controller selection, steering and exit.
- On Quest 3, compare a short push and pull, reverse at the glass, and check gold and wind in passthrough and actual frame times.
- Aim for 90 FPS with a 72 FPS minimum goal. No hardware performance claim.
