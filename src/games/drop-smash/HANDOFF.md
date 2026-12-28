# Drop & Smash

## Entry and space
- Main wall pod `drop-smash`, order 193, room mode, no tool. The host owns passthrough, eye transforms, wall placement, pull ring and final geometry/material cleanup.
- `game.js` closes the home portal and attaches every render pool synchronously. Await `app.ready` for sound and WASM. PlaySystem checks only for literal false, so updates also wait for initialization. Exit during loading is safe.
- `layout.js` samples eye and floor once. +Y is up and depth is −Z from the lip, 24 mm behind the glass. The plank reaches 234 mm into the room. Fixed pitch and a small lateral shear keep the pit visible over the divider from both eyes. The 3.56 m drop and 16 × 185 mm rises are simulation dimensions.
- `stage.js` uses stencil 0x80 at order −90. The rack, ramp, controls and held items are separate from the recessed batches. The pitch is blended at the hinge. The left plank aims at the pit centre at depth 2.86 m. The board and target stacks share that centre. The staircase runs on gravity.
- `machinery.js` and `controls.js` own the raised 20° rack, gates and five spring caps. Left to right are drop wave, pit choice, rinse, stair wave and bottle dominoes. All aim points clear the 220 mm pull-ring cylinder.

## Play and simulation
- Pinch, curl or use the controller trigger at the rack. A distant pinch aims along the eye-to-fingers line. The last item selected sets both waves. Slots refill in 0.6 s. Tracking loss over 135 ms cancels a hold.
- The eight props are paint bottle, jug, cola, balloon, marble jar, melon, egg carton and mug. Both wave pads stage six items, two jugs or one egg carton. Sweep with a bare palm or fingertip, or flip the stopper.
- The stair gate stages cylinders horizontally. A gentle set-down also catches behind it. Opening adds 6–12° of yaw either way. The left row stays upright.
- `layout.js` sets the 43/57 split once. Use `L.pit` and `L.stairs` for gate and spawn centres, inner faces and bounds. The solid cheeks and backstop enclose a 1.89 m landing with a higher-friction lawn.
- Fragments inherit the launch side. Havok walls extend above the coping with a post-step guard against tunnelling. Beads get a final boundary pass after pair and body pushes. The vertex shaders use the source side to contain stretched particles and projecting parts.
- IWSDK provides OneHandGrabbable, PokeInteractable, RayInteractable and Pressed. Only rack items are grabbable. Both gates and all five caps support poke and ray input. The game borrows SDK hand skins for passthrough cutouts and disposes only its own copies and material.
- Pit modes cycle through bare, nails, 25 balloons and a 12-piece tower. The stair switch places ten upright bottles on alternate treads (internal mode `bowling`). Rinse removes spills, loose bodies and beads and restores the selected targets.
- `physics.js` lazy-loads IWSDK's transitive @babylonjs/havok 1.3.14 ESM files directly. The production SDK aliases the bare package to a stub with global physics off. Keep Vite's ?url for the WASM. Recheck raw QTransform and CollisionEvent layouts on any package upgrade.
- A private fixed 120 Hz world owns static geometry, moving gate and hand colliders and 60 pooled bodies. `dynamics.js` handles damage, cracks, secondary chunks, nail hits and off-axis cola thrust.
- Each bounce uses the strongest contact normal and combined impulse, with a 70 ms per-body cooldown. Standard glass accumulates fatigue against 0.72–1.45 strength. Only primary breaks emit bursts. Mass × normal speed squared controls size and sound. Cola thrust lasts 0.55–0.95 s.
- `marbles-sim.js` uses a 180 Hz typed-array spatial grid with 1,000 slots and 216 loose spheres per jar. A simplified body radius transfers kicks. Resting beads are recycled first.
- `objects.js` and `fracture.js` build the glass, contents and rind. `debris.js` and `optics.js` own opaque flakes, droplets, eggs, foam, crowns and shadows. These are ballistic and surface approximations.
- `liquids.js` keeps 216 spills and 288 tracks in stable slots. Their offset, depth-write settings and XZ-only shader growth protect against flicker. Rivulets bridge the tread and riser. Liquid kind travels with the pigment in the high byte.
- `gpu-spray.js` runs flight, bounce and expiry in the vertex shader for 1,920 micro-instances. Sub-frame impulses and plate contacts are aggregated. Secondary emission drops when average frame time exceeds 14 ms.
- `audio.js` uses 24 positional voices including a reserved rinse, 32/74 ms echoes and 48 kHz synthesized fallback. No clips are bundled.
- Optional CC0 .ogg or .mp3 files go under `sfx/`. Names are clink_1 through clink_3, shatter_1 through shatter_3, skitter_1, clang, balloon_pop, cola_fizz, splat_heavy, melon_split, ceramic_break, egg_splat, wood_roll and rinse_wave.

## Verification
- Run `node --test tests/drop-smash.test.js` and `npm run build`. For a full check run `npm test && npm run build`. Check the separate emitted Havok loader and WASM asset.
- Pass 3 IWER exercised all five caps, two sweeps, 12 releases, 55 stair hits and return to the wall. Unit tests cover real WASM teardown, re-entry, stereo geometry, both lanes, 1,000-bead containment, fast throws, targets, input recovery, audio wiring and wash.
- Seeded Havok sample at 120 Hz with 10 six-bottle waves each of paint and cola, measured after 9 s per wave, left 15/120 intact on the lawn and 2 stopped on the stairs. Hand motion and wall width can change the outcome.
- Pass 3 needs a Quest 3 retest. Check the raised bottom shelf, fingertip travel, stack shadows and divider sightlines. Check seated and standing views at 0.8–1 m, side parallax, narrow walls, direct and assisted reach, hand cutouts, controller release, return ring and repeated re-entry.
- Profile at 72 and 90 Hz with two loaded lanes, a cluster burst, three jars, a cola jet and repeated rinses. Inspect GC pauses, shader warm-up and sustained frame times. Compare isolated and stacked sounds at low volume.
