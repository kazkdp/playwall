# Balloon Mania · Three levels

id balloon-mania, order 15. Touch only in Pop 'em (12) and Balloon Mania
(70). Rescue (10) is catch only. No batting, menus, or forced retries.
After the final time summary the opener runs again automatically.

- rounds.js owns the sequence, clock and three device-local best times.
  Timers exclude intros, results and frames with no tracked hands.
- game.js aligns the unclipped SDK entity to the wall and converts the eye
  to wall coordinates. The original fingertip signal is for popping.
  Rescue needs the SDK pinch midpoint, curl and palm from hand.shape.
- flight.js owns the 27 destinations, hash, collisions, visits and final gold.
  spatial-room.js reads finite vertical XR walls and depth-only furniture
  from the SDK. space() supplies the safe limits in wall coordinates.
- rescue.js shares a moving polyline between drawing and gripping. A rigid
  one-hand entity handle cannot attach at variable points on a bending cord.
  Brief tracking loss holds the animal, longer loss drops it without scoring.
  Release after 7.5 cm forward travel or bring it to the glass.
- animals.js draws the ten multi-part characters and cords in two batches.
  panel.js paints prompts, meadow and results only when they change.
- balloon-system.js draws the satin rubber, strings, shadows and confetti.
  Keep instanced shaders off generic prewarm meshes. hand-cutout.js handles
  passthrough fingers. audio.js uses the SDK listener and caps spatial voices.
- tests/balloon-mania.test.js covers the full loop and interaction rules.

Quest checks pending: seated string reach, release comfort, visual alignment,
scan quality and frame time in the 70-balloon rush. Target 10% headroom.

## Polish and profiling
- The flood uses one pool from the packed window through the final pop.
  Each distance batch includes its string strip. Contact axes deform the
  balloon and the knot together. Rescue scenery shares the character batch.
- reach.js helps blocked balloons and animals return to a clear spot without
  awarding credit. Never ask players to reach behind real furniture.
- Optional ?balloonStats=1 prints aggregate per-level timings to the local
  developer console on exit. No player data is stored. Long frame intervals
  indicate missed cadence. Update cost excludes rendering and compositor work.
  Verify the 10% reserve with Quest CPU and GPU frame timing on device.
