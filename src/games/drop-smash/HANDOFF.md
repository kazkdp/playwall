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
- `slosh.js` integrates a damped free surface for held and rolling paint, jug and cola. The volume lookup integrates each lathed profile at 65 angles. The liquid side and rippling cap share a draw in `objects.js`. The shared mass template represents 76% fill.
- `remains.js` builds complementary panels per parent from the intact profile plus a matching closure or broken mug handle. `palette.js` registers the parts. Box proxies use the mesh bounds and extra damping, reset on each launch. An unsealed cola already shed its cap. Preserve the 60-body pool.
- `objects.js` and `fracture.js` build the glass, contents and rind. `debris.js` and `optics.js` own opaque flakes, droplets, eggs, foam, crowns and shadows. These are ballistic and surface approximations.
- `liquids.js` keeps 216 spills and 288 tracks in stable slots. Their offset, depth-write settings and XZ-only shader growth protect against flicker. Rivulets bridge the tread and riser. Liquid kind travels with the pigment in the high byte.
- `gpu-spray.js` runs flight, bounce and expiry in the vertex shader for 1,920 micro-instances. Sub-frame impulses and plate contacts are aggregated. `game.js` trims secondary emissions after 4 late frames in 30, recovering gradually. Late means over 1.25 times the XR refresh interval, or 14 ms when the rate is unknown.
- `optics.js` welds the 80-face bead and droplet spheres to 42 vertices, reuses settled bead transforms and uploads changed instance ranges. Hidden dirty ranges must survive a rinse.
- `audio.js` uses 24 positional voices including a reserved rinse, 32/74 ms echoes and 48 kHz synthesized fallback. Eighteen bundled mono CC0 clips cover glass clinks, heavy knocks, fracture, skitter, wood, rail and splash. See `sfx/SOURCES.md`. Load in parallel with a 3 s network timeout. Alternate takes share the impact cooldown.

## Verification
- Run `node --test tests/drop-smash.test.js` and `npm run build`. For a full check run `npm test && npm run build`. Check the separate emitted Havok loader and WASM asset.
- Kas reported flawless Quest 3 frame pacing for Pass 4. No measured timing margin is available. All 12 original clips matched the documented CC0 sources in the audio audit.
- Geometry checks cover seated and standing views, both eyes, side peeks and wall widths from 0.6 to 2.8 m. Seeded Havok checks cover flat resting pieces, single cola cap and opposing waves with 1,000 beads. No Quest verification of the new framing or leftovers yet.

- The intact shell vanishes on the contact tick. A deep crack can shed a section. Panels can split once. Damage uses velocity at the contact point including spin about the centre of mass.
- The five-band bottle proxy follows the shoulder and neck. Fill changes mass, balance and inertia. Slosh feeds a damped torque back into the shell.
- A breach releases a finite moving core and sheet. Only landing deposits pigment. Same-surface pools merge and excess runs downstairs. The 900-sample performance window and secondary detail control live in `game.js`.

- Pass 5 shipped on main at 4bb4442. See [PASS-5.md](PASS-5.md) for local measurements and remaining Quest 3 performance checks. Kas reported exploding marbles, runaway pieces, fast stair motion and bottle-like melons and balloons.
- Marbles pack in staggered rings inside the tilted jar. Reactions share momentum between beads and fragments. In the seeded vertical drop the peak marble speed fell from 18.57 to 1.89 m/s after both jar changes. 39/39 game tests passed.
- Reduced fragment rebound, spin and flake travel. Secondary cuts open locally. No high-speed dry shockwave. Five isolated rigid drops rested within 55 cm. 39/39 passed.
- Fast rolls lose horizontal speed and spin on tread contact. Gravity and launch motion remain unchanged. Across 54 seeded bottle and jar releases one cola rested on a tread at 9 s. 40/40 passed.
- Melons bruise, thump and split into seven independently colliding hulls with striped rind, seeded flesh and pulp. No juice geyser. 41/41 passed and all 18 seeded stair melons split.
- Water balloons deform along the hit normal, rebound and tear into a low water ring with coloured latex. Median downhill speed was 0.83 m/s for 18 seeded releases. 42/42 tests passed. Chromium compiled 10 impact programs. Build emitted separate Havok loader and WASM.

## Quest feedback and gameplay audit
- Hard impacts now dissipate slip in packed marbles and fragments. A six-jar wave at 120 Hz (seed 17203) reduced maximum part travel from 2.11 m to 0.99 m. Added 90 Hz regression. 43/43 passed.
- A destructive floor strike during fast descent can override a lighter graze within the 70 ms cooldown. Seeded tower jug previously survived a 7.26 m/s concrete hit 25 ms after brushing a mug. 44/44 passed.
- Egg trays thud and crease on light contact, then release 12 paint eggs from the moving cups. Removed the glass clink, crack count and coloured chip burst. 45/45 passed.
- Balloon targets pop under load without automatically breaking the incoming vessel. Heavy jars hit the paving before spilling. All 25 targets popped for each prop at 72 and 90 Hz. 46/46 passed.
- Ran eight props across bare pit, nails, balloon pad, tower, stairs and bowling at simulated 72/90 Hz. 468 wave props, 96 rinses, no lane escapes or missing wave props. 2 mugs stopped on open stairs. Bowling stopped 6 mugs, 1 paint bottle and 1 cola at 9 s.
- Cola jet foam measured up to 12 cm wide in the stair replay. Reduced to 3.2 cm with air drag. 46/46 tests and production build passed with separate Havok loader and WASM.
- Node CPU only, 90 Hz warm p95/p99 5.22/7.37 ms. 9/540 cold and 7/1,620 warm frames exceeded 11.11 ms. Verify on Quest 3.
## Next
1. On Quest 3, compare upright and tilted marble spills, mug and jar scatter, light and heavy melon hits, balloon rebound on the steps and rupture on nails.
2. Check stair pace, mug stops, cola foam size, egg tray releases and the tower and balloon pad chain reactions. Measure `state.performance` at 72/90 Hz during three jars, both waves, rockets and repeated rinses.
3. Check leaning views at both jambs and rear wall, rack and ring, left targets and caps, rail spray, runoff and sound direction.
