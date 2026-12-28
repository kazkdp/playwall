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
- home.js defines one magnetic ring. A tracked grip must move 3.5 cm
  closer since pickup or recovery, within 44 cm of the board and a
  lateral radius of at least 25 cm. A loose end alone cannot trigger it.
  Slow approaches and soft grips work. Opening the hand drops the animal.
  A hand can catch again after opening or 0.35 s, whichever comes first.
- Each hand has its own path through the ring. The string goes in first.
  At 55% of the 0.82 s trip the animal enters the recessed meadow.
  Its id determines where it settles. There is no slot reservation.
- meadow.js draws the sky, scenery and ring. animals.js batches the room
  and the meadow separately. Keep stencil bit 0x80 for the window.
  panel.js and panel-geometry.js reuse cached digits and prompts.
- balloon-system.js draws the satin rubber, strings, shadows and confetti.
  Keep instanced shaders off generic prewarm meshes. hand-cutout.js handles
  passthrough fingers. audio.js uses the SDK listener and caps spatial voices
  at six. The intro prepares one reusable sound buffer per frame.
- tests/balloon-mania.test.js covers the full loop and interaction rules.
- Optional ?balloonStats=1 prints per-level timings locally on exit.
  Update cost excludes rendering and compositor work. Verify 10% reserve
  from Quest CPU and GPU timings at the active refresh rate.
