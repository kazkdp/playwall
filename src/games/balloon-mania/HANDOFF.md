# Balloon Mania · Three levels

id balloon-mania, order 15. Touch only in Pop 'em (12) and Balloon Mania
(100). Rescue (10) is catch only. No batting, menus, or forced retries.
After the final time summary the opener runs again automatically.

- rounds.js owns the sequence, clock and three device-local best times.
  v2 inherits v1 pop and rescue times only. Keep the old finale archived.
  Timers exclude intros, results and frames with no tracked hands.
- game.js aligns the unclipped SDK entity to the wall and converts the eye
  to wall coordinates. The original fingertip signal is for popping.
  Rescue needs the SDK pinch midpoint, curl and palm from hand.shape.
- flight.js owns the 27 destinations, hash, collisions, visits and final gold.
  spatial-room.js reads finite vertical XR walls and depth-only furniture
  from the SDK. space() supplies the safe limits in wall coordinates.
- rescue.js alternates free flight with staggered reach passes. Scans feed
  the same collision logic as popping. tether.js shares cord points between
  drawing and both hand grips. Rigid handles cannot attach at arbitrary
  points on a bending cord.
  Brief tracking loss holds the animal, longer loss drops it without scoring.
  Release after 7.5 cm forward travel or bring it to the glass.
- animals.js batches bodies, cord loops and distant models. home.js sends
  animals through the opening into meadow.js (sky writes only bit 0x80).
  The room copy and stencilled copy share one pose as the centre crosses.
  panel.js paints one canvas per layout. panel-geometry.js selects cached
  digits and prompts without repainting the board for each interaction.
- balloon-system.js draws the satin rubber, strings, shadows and confetti.
  Keep instanced shaders off generic prewarm meshes. hand-cutout.js handles
  passthrough fingers. audio.js uses the SDK listener and caps spatial voices
  at six. The intro prepares one reusable sound buffer per frame.
- tests/balloon-mania.test.js covers the full loop and interaction rules.

Quest checks pending: seated string reach, release comfort, visual alignment,
scan quality and frame time in the 100-balloon rush. Target 10% headroom.

## Polish and profiling
- The flood uses one pool from the packed window through the final pop.
  Each distance batch includes its string strip. Contact axes deform the
  balloon and the knot together. Scenery shares the distant animal batch.
- reach.js helps blocked balloons and animals return to a clear spot without
  awarding credit. Never ask players to reach behind real furniture.
- Optional ?balloonStats=1 prints aggregate per-level timings to the local
  developer console on exit. No player data is stored. Long frame intervals
  indicate missed cadence. Update cost excludes rendering and compositor work.
  Verify the 10% reserve with Quest CPU and GPU frame timing on device.
