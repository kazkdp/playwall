# Balloon Mania · Three levels

id balloon-mania, order 15. See [FINALISATION.md](FINALISATION.md) for
the agreed design, measurements, headset checklist and open sign-off.

- Touch to pop in Pop 'em (12) and Balloon Mania (100). Rescue (10) is
  catch only. No batting, menu or forced retry. The summary loops to play.
- rounds.js owns the sequence and device-local v3 bests. Older keys stay
  archived. Hidden sessions pause. Brief tracking gaps count, then motion
  and the timer both pause after 1.25 seconds without hands.
- game.js aligns the unclipped SDK entity to the wall and converts the eye
  to wall coordinates. The original fingertip signal is for popping.
  Rescue needs the SDK pinch midpoint, curl and palm from hand.shape.
- flight.js owns destinations, hash, collisions, late passes and gold.
  Four small confetti bursts and two or three deflations are selected by
  hit order per finale. A deflation counts once and travels under containment.
  spatial-room.js reads finite vertical XR walls and depth-only furniture.
  space() supplies safe limits. reach.js recovers blocked targets.
- rescue.js fans ten launches out from two rows, then alternates
  roaming with staggered reach passes. Free animals rebound
  earlier than held animals. tether.js shares cord points between drawing
  and two grips. SDK rigid handles cannot follow two points on a flexible
  cord. Brief tracking loss holds the animal, longer loss drops it.
- home.js assigns ring i to animal i. Loop and ring share a colour.
  Only a held animal raises a pulsing target 12 cm in front of the board.
  The magnet needs 4 cm of recent approach from the tracked grip.
  Allow a softer grip near the ring. Allow up to 24 cm laterally
  and 42 cm from the board. Trim the zone near neighbouring pins.
  No distance push, loose-end trigger or release. Body grip still works.
  Tracking loss resets approach. Resting inside cannot score.
  The end clicks onto its pin first. The animal stays above it.
- meadow.js paints the flat scene. animals.js uses one body and one cord
  batch. panel.js and panel-geometry.js reuse cached digits and prompts.
- balloon-system.js draws the satin rubber, strings, shadows and confetti.
  Keep instanced shaders off generic prewarm meshes. hand-cutout.js handles
  passthrough fingers. audio.js uses the SDK listener and caps spatial voices
  at six. The intro prepares one reusable sound buffer per frame.
- tests/balloon-mania.test.js covers the full loop and interaction rules.
- Optional ?balloonStats=1 prints per-level timings locally on exit.
  Update cost excludes rendering and compositor work. Verify 10% reserve
  from Quest CPU and GPU timings at the active refresh rate.
