# Balloon Mania · Stage 1

Ordinary balloons only. Keep id balloon-mania and order 15.
The room starts with 40 balloons, scaled down in small spaces.
Every touch counts once. No timeout or automatic finish. The last pop
triggers confetti, then the same size flood starts again after 0.85 seconds.

- game.js aligns the unclipped SDK entity with the wall, converts the head
  to wall space, and pairs SDK index tips with palms by side.
- flight.js owns the 27 destinations, hash, face clearance, visits, collisions
  and refill. Swept tests against moving balloons catch between-frame contact
  without individual ECS targets or a velocity threshold.
- space() supplies bounds including negative z behind a freestanding wall.
  spatial-room.js reads finite vertical XR walls, furniture and depth occluders.
- balloon-system.js draws the rounded count window, instanced latex, strings,
  shreds, confetti and shadows. Keep instanced shaders off stand-in warm meshes.
- hand-cutout.js keeps passthrough hands visible. audio.js uses the SDK
  listener with Web Audio envelopes for the six-voice positional pop limit.
- index.js supplies the icon and portal. Tests live in tests/balloon-mania.test.js.

Kas accepted the original flood. Retest 21–25.5 cm balloons, wall rebound,
gentle fingertip contact, seated reach, controller buzz, sound direction,
last few visits, refill and smoothness. Exit mid-flood and reopen.
After feedback, add Whizzers and golden finale, then Giants, opening squash,
growing rooms and changing palettes. No specials in this checkpoint.
