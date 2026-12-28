# Drop & Smash

## Entry and space
- Main wall pod `drop-smash`, order 193, room mode, no tool. The host owns passthrough, eye transforms, wall placement, pull ring and final geometry/material cleanup.
- `game.js` closes the home portal and attaches every render pool synchronously. Await `app.ready` for sound and WASM. PlaySystem checks only for literal false, so updates also wait for initialization. Exit during loading is safe.
- `layout.js` samples eye and floor once. +Y is up and depth is −Z from the lip, 24 mm behind the glass. The plank reaches 234 mm into the room. Fixed pitch and a depth-dependent horizontal flare keep both lanes in view. The 3.56 m drop and 16 × 185 mm rises are simulation dimensions.
- `stage.js` uses stencil 0x80 at order −90. The rack, ramp, controls and held items are separate from the recessed batches. The pitch is blended at the hinge. The left plank aims at the pit centre at depth 2.86 m. The board and target stacks share that centre. The staircase runs on gravity.
- `machinery.js` and `controls.js` own the raised 20° rack, gates and five spring caps. Left to right are drop wave, pit choice, rinse, stair wave and bottle dominoes. All aim points clear the 220 mm pull-ring cylinder.

## Play and simulation
- Pinch, curl or use the controller trigger at the rack. A distant pinch aims along the eye-to-fingers line. The last item selected sets both waves. Slots refill in 0.6 s. Tracking loss over 135 ms cancels a hold.
- The eight props are paint bottle, jug, cola, balloon, marble jar, melon, egg carton and mug. Both wave pads stage six items, two jugs or one egg carton. Sweep with a bare palm or fingertip, or flip the stopper.
- The stair gate stages cylinders horizontally. A gentle set-down also catches behind it. Opening adds 6–12° of yaw either way. The left row stays upright.
- `layout.js` sets the 31/69 split once. Use `L.pit` and `L.stairs` for gate and spawn centres, inner faces and bounds. The solid cheeks and backstop enclose a 1.89 m landing with a higher-friction lawn.
- The minimum simulation width is 3.32 m. The 31% pit fits the five-wide balloon grid. The 69% stair flight takes six horizontal bottles. Ramp trim, waves, target centres and gate spans share the same bounds.
- Keep simulation coordinates unflared. Apply `frameOffset` at the rigid pivot (aux.z) or per surface vertex for the static court, marks and runoff. The matching GLSL applies to spray and beads. The camera keeps normal stereo parallax. The outer apron sits below both lanes.
- Fragments inherit the launch side. Havok walls extend above the coping with a post-step guard against tunnelling. Beads get a final boundary pass after pair and body pushes. The vertex shaders use the source side to contain stretched particles and projecting parts.
- IWSDK provides OneHandGrabbable, PokeInteractable, RayInteractable and Pressed. Only rack items are grabbable. Both gates and all five caps support poke and ray input. The game borrows SDK hand skins for passthrough cutouts and disposes only its own copies and material.
- Pit modes cycle through bare, nails, 25 balloons and a 12-piece tower. The stair switch places ten upright bottles on alternate treads (internal mode `bowling`). Rinse removes spills, loose bodies and beads and restores the selected targets.
- `physics.js` lazy-loads IWSDK's transitive @babylonjs/havok 1.3.14 ESM files directly. The production SDK aliases the bare package to a stub with global physics off. Keep Vite's ?url for the WASM. Recheck raw QTransform and CollisionEvent layouts on any package upgrade.
- A private fixed 120 Hz world owns static geometry, moving gate and hand colliders and 60 pooled bodies. `dynamics.js` handles damage, cracks, secondary chunks, nail hits and off-axis cola thrust.
- Each bounce uses the strongest contact normal and combined impulse, with a 70 ms per-body cooldown. Standard glass accumulates fatigue against 0.72–1.45 strength. Only primary breaks emit bursts. Mass × normal speed squared controls size and sound. Cola thrust lasts 0.55–0.95 s.
- `marbles-sim.js` uses a 180 Hz typed-array spatial grid with 1,000 slots and 216 loose spheres per jar. Sleeping beads remain queryable. Moving bodies use a coarse XZ grid for radius-based kicks. Rinse resets the dense slot cursor. Resting beads are recycled first.
- `slosh.js` integrates a damped free surface for held and rolling paint, jug and cola. The volume lookup integrates each lathed profile at 65 angles. The liquid side and rippling cap share a draw in `objects.js`. Keep liquid mass in the same body, with the nominal value at 76% fill.
- `remains.js` builds complementary panels per parent from the intact profile plus a matching closure or broken mug handle. `palette.js` registers the parts. Box proxies use the mesh bounds and extra damping, reset on each launch. An unsealed cola already shed its cap. Preserve the 60-body pool.
- `objects.js` and `fracture.js` build the glass, contents and rind. `debris.js` and `optics.js` own opaque flakes, droplets, eggs, foam, crowns and shadows. These are ballistic and surface approximations.
- `liquids.js` keeps 216 spills and 288 tracks in stable slots. Their offset, depth-write settings and XZ-only shader growth protect against flicker. Rivulets bridge the tread and riser. Liquid kind travels with the pigment in the high byte.
- `gpu-spray.js` runs flight, bounce and expiry in the vertex shader for 1,920 micro-instances. Sub-frame impulses and plate contacts are aggregated. `game.js` trims secondary emissions after 4 late frames in 30, recovering gradually. Late means over 1.25 times the XR refresh interval, or 14 ms when the rate is unknown.
- `optics.js` welds the 80-face bead and droplet spheres to 42 vertices, reuses settled bead transforms and uploads changed instance ranges. Hidden dirty ranges must survive a rinse.
- `audio.js` uses 24 positional voices including a reserved rinse, 32/74 ms echoes and 48 kHz synthesized fallback. Eighteen bundled mono CC0 clips cover glass clinks, heavy knocks, fracture, skitter, wood, rail and splash. See `sfx/SOURCES.md`. Load in parallel with a 3 s network timeout. Alternate takes share the impact cooldown.
- Additional CC0 .ogg or .mp3 files go under `sfx/`. Names are clink_1 through clink_3, knock_1 and knock_2, shatter_1 through shatter_3, skitter_1, clang, balloon_pop, cola_fizz, splat_heavy, melon_split, ceramic_break, egg_splat, wood_roll and rinse_wave.

## Verification
- Run `node --test tests/drop-smash.test.js` and `npm run build`. For a full check run `npm test && npm run build`. Check the separate emitted Havok loader and WASM asset.
- Pass 3 IWER exercised all five caps, two sweeps, 12 releases, 55 stair hits and return to the wall. Unit tests cover real WASM teardown, re-entry, stereo geometry, both lanes, 1,000-bead containment, fast throws, targets, input recovery, audio wiring and wash.
- Kas reported flawless Quest 3 frame pacing for Pass 4. No measured timing margin is available. All 12 bundled clips matched the documented CC0 sources in the audio audit.
- Focused fixes after Pass 4 (`8be67d6`) passed all 611 repo tests including 31 Drop & Smash tests. The production build emitted the separate Havok WASM and loader. Local EGL ES3 compiled and linked 38 shader pairs.
- Geometry checks cover seated and standing views, both eyes, side peeks and wall widths from 0.6 to 2.8 m. Seeded Havok checks cover flat resting pieces, single cola cap and opposing waves with 1,000 beads. No Quest verification of the new framing or leftovers yet.

## Pass 5
- Local Node timings below are warm p95/p99 milliseconds for simulation + instance preparation, 3 × 540 frames at simulated 90 Hz after one cold run. Seed 17131, both lanes, 648 beads, cluster, cola and rinse. Baseline 3.82/5.08. No GPU, headset or thermal data.
- 1A removed rigid squash and fragments immediately after event collection. Changed slots wait one tick. Latex keeps recoil. 32/32 tests passed, 4.79/7.40.
- 1B uses pre-step COM, spin and linear motion for both contacts including the rising board. Outward normals close positively. 33/33 tests passed including spinning heel and gentle roll, 5.74/7.68.
- 1C caches six curved sectors and four shared cut rows. Deep cracks shed one chip, whole panels can split once. Settled pieces recycle first. 34/34 passed, build emitted Havok and WASM, 2.73/4.10.
- 2A packets carry contact motion, fill and slosh into flight. Only landing starts a stain and crown. 5 m/s rail strike 49.5 cm up stayed dry at 100 ms. 35/35 passed, 4.60/6.97.
- 2B added 16 pooled ribbons in one opaque batch. Paint holds longest, water spreads widest and cola tears into mist. 35/35 passed, 5.04/7.87. Chromium WebGL2 compiled 40 programs with no GL error.
- 2C reserves sheet volume, debits each tear and deposits once at the receiving height. 36/36 passed, 4.62/6.51. Ledger check follows 86% fill across a chip and final break.
- 3a uses per-slot fill mass, COM, specific inertia and dissipative torque. 37/37 passed including matched free fall and different angular response, 5.07/7.11.
- 3b tuned drag and the residual wet collar by liquid. Breaches inherit reacted spin. 37/37 passed, 4.57/6.75. Dry baseline 60 stair releases, one intact on landing, zero stuck, one clang.
- 4 uses five round bands at 120 Hz. Five waves each of paint and cola, 60 releases, one intact on landing, zero stuck, five rail hits. Breaks at indices 3–16. Clang assertion moved to the direct strike. 37/37 passed, 5.24/8.13.
- 5 merges same-tread pools, transfers excess via timed drips and tints rolling glass. Dry friction retained. 37/37 passed including 216-slot wrap, rinse and four fatigue waves, 4.78/6.58.
- 6a added six CC0 effects with source intervals and edits in sfx/SOURCES.md. Chromium decoded 18/18, fallback graph passed. 37/37 passed, 4.70/6.67.
- 6b ties roll, snap, slosh, drip and splash to events and projects audio with frameOffset. Six primary slots and rinse protected. 37/37 passed including stereo coordinates, 4.99/7.89.
- 7a added a bounded 900-sample state.performance window and benchmark.mjs. 37/37 passed. See PASS-5.md for cold and warm costs. Hardware timings still pending.

## Next
1. Finish [Pass 5](PASS-5.md) with adaptive detail checks and final build.
2. Quest 3 still needs both jambs and rear wall while leaning, rack and ring, left targets, caps and settled shards. Check frame pacing at 72/90 Hz.
