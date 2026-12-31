# Carpet Cast · Lift-net Reef Rescue

Main wall, order 260. No tool or board. The crane is the only Carpet Cast game.
- index.js draws the crane and fish selector, supplies SDK planes and loads game.js.
- game.js always creates lift/game.js. Saved query strings have no effect.
- One attached tree for prewarming and PlaySystem disposal. Close the hub portal at first update.
- Stage +Y up, +Z toward player. placement.js maps world scans into the locked wall's frame.

## Room and control
- lift/layout.js tests mirrored front and side arrangements, guards the swing, flume, grip and approach.
- Floor and full crane stay planted. A short obstruction freezes play. Tracking loss always brakes.
- lift/inset.js puts the same game inside the aquarium if no layout fits at launch.
- Persistent obstruction during play moves the same living scene inside once, preserving captures.
- A reachable full-size grip controls the recessed lever. If its stroke is obstructed, a closed
  hand or held trigger in clear personal space can still drive the two axes. Unsafe poses are ignored.
- mechanism.js uses PlayWall palm curl or controller select. Rigid grabs cannot express this ratchet.
- Close around turquoise, lower 19 cm, watch the shoal, lift, then slide inward about 10 cm when loaded.
- Releasing brakes either axis. A tracking gap rebases translation. The brass stop starts discharge.

## Simulation and rendering
- shoal.js sweeps each belly across the sagging cloth. Re-immerse to release. Empty lifts are fine.
- A free bearing keeps the discharge rail parallel to the tank. Four lines follow the pitched corners.
- crane.js, net.js and workshop.js share turned and bevelled stock, a grain map and dynamic rigging.
- flume.js and fish share a downhill spline. Count after the tail crosses. Five arrivals trigger replay.
- drain.js pools sheets, drops and ripples. lift/audio.js excites positional buses from travel.
- portals.js owns bit 0x80. Inset mode intersects the projected disk and pane before restoring the pane.
- hand-mask.js borrows SDK skins at order 998. Leave skeletons, geometry and outlines intact.
- water.js supplies slopes and caustics. reef.js and coral.js share colonies. creatures.js uses +Z nose.
- Inspect __play().state for mode, compact, control, placementValid, owner, tracked, lever, lift,
  drum, angle, net, submersion, captured, slide, fish, phase, rescued and cycle.

## Verification
- Full npm test passed 681/681. Production build passed with bundler warnings. Source maps confirm a single crane implementation and no old game loader.
- All 16 game tests passed, including saved links, a fully blocked scan and relocating a loaded net.
- Inspected two offscreen views of the recessed crane. Lift frame before final sand tessellation
  used 47 draws, 105,962 triangles and 6 textures, excluding the hub.
- Focused Quest 3 IWER session with stepped time delivered three by controller and one by fist
  using the recessed control. No hardware measurements.

## Next Quest 3 checks
1. Compare seated and standing reach, side placement, the recessed grip and lateral stop discovery.
2. Try mid-swing release, late scans and re-immersion. Check stereo edges and sound.
3. Measure frame pacing and thermal performance across several replays.
