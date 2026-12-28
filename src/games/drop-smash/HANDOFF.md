# Drop & Smash

## Entry and space
- Main wall pod `drop-smash`, order 193, room mode, no tool. The host owns passthrough, eye transforms, wall placement, pull ring and final geometry/material cleanup.
- `game.js` closes the home portal and attaches every render pool synchronously. Await `app.ready` for sound and WASM. PlaySystem checks only for literal false, so updates also wait for initialization. Exit during loading is safe.
- `layout.js` samples eye and floor once. +Y is up and depth is −Z from the lip, 24 mm behind the glass. The plank reaches 234 mm into the room. A uniform scale and fixed pitch present the court through the sill. The 3.56 m drop and 16 × 185 mm rises are simulation dimensions.
- `stage.js` uses stencil 0x80 at order −90. The rack, ramp, controls and held items are separate from the recessed batches. The pitch is blended at the hinge. The left plank supplies forward carry to depth 2.86 m. The staircase runs on gravity.
- `machinery.js` and `controls.js` own the 20° rack, gates and six rim controls. Left to right are slow motion, drop wave, pit choice, rinse, stair wave, bowling. All aim points clear the 220 mm pull-ring cylinder.

## Play and simulation
- Pinch, curl or use the controller trigger at the rack. A distant pinch aims along the eye-to-fingers line. The last item selected sets both waves. Slots refill in 0.6 s. Tracking loss over 135 ms cancels a hold.
- The eight props are paint bottle, jug, cola, balloon, marble jar, melon, egg carton and mug. Both wave pads stage six items, two jugs or one egg carton. Sweep with a bare palm or fingertip, or flip the stopper.
- IWSDK provides OneHandGrabbable, PokeInteractable, RayInteractable and Pressed. The slow switch has a rotation-locked proxy. The game borrows SDK hand skins for passthrough cutouts and disposes only its own copies and material.
- Pit modes cycle through bare, nails, 25 balloons and a 12-piece tower. Bowling places ten bottles on alternate treads. Rinse removes spills, loose bodies and beads and restores the selected targets.
- `physics.js` lazy-loads IWSDK's transitive @babylonjs/havok 1.3.14 ESM files directly. The production SDK aliases the bare package to a stub with global physics off. Keep Vite's ?url for the WASM. Recheck raw QTransform and CollisionEvent layouts on any package upgrade.
- A private fixed 120 Hz world owns static geometry, moving gate and hand colliders and 60 pooled bodies. `dynamics.js` handles damage, cracks, secondary chunks, nail hits and off-axis cola thrust. Time scaling affects both physics tiers and effects.
- `marbles-sim.js` uses a 180 Hz typed-array spatial grid with 1,000 slots and 216 loose spheres per jar. A simplified body radius transfers kicks. Resting beads are recycled first.
- `objects.js` and `fracture.js` build the glass, contents and rind. `debris.js` and `optics.js` own opaque flakes, droplets, eggs, foam, crowns, wet tracks, shadows and 216 persistent decals. These are ballistic and surface approximations.
- `gpu-spray.js` runs flight, bounce and expiry in the vertex shader for 1,920 micro-instances. Sub-frame impulses and plate contacts are aggregated. Secondary emission drops when average frame time exceeds 14 ms.
- `audio.js` uses 24 positional voices including a reserved rinse, 32/74 ms echoes and 48 kHz synthesized fallback. No clips are bundled.
- Optional CC0 .ogg or .mp3 files go under `sfx/`. Names are clink_1 through clink_3, shatter_1 through shatter_3, skitter_1, clang, balloon_pop, cola_fizz, splat_heavy, melon_split, ceramic_break, egg_splat, wood_roll and rinse_wave.

## Verification
- Run `node --test tests/drop-smash.test.js` and `npm run build`. For a full check run `npm test && npm run build`. Check the separate emitted Havok loader and WASM asset.
- IWER exercised entry, open-hand wave pad and palm sweep through six breaks. Unit tests cover real WASM teardown, re-entry, stereo geometry, both lanes, capacities, targets, slow motion, input recovery, audio wiring and wash.
- Quest 3 remains unverified. Check seated and standing views at 0.8–1 m, side parallax, narrow walls, direct and assisted reach, hand cutouts, controller release, return ring and repeated re-entry.
- Profile at 72 and 90 Hz with two loaded lanes, a cluster burst, three jars, a cola jet and repeated rinses. Inspect GC pauses, shader warm-up and sustained frame times. Compare isolated and stacked sounds at low volume.
