# Carpet Cast · Tropical Ocean Rescue

Main wall, order 260, slot 21 of 25 against 2ba7e79. No tool or board.
- index.js supplies the small animated diorama and SDK plane iterator. game.js owns the lazy room game.
- create builds one attached tree for PlayWall prewarming. First update shuts the little hex and starts sound.
- dispose stops private sound nodes. PlaySystem removes the tree and calls disposeGame on its meshes, shader maps and instances.
- Inspect __play().state in dev for cycle, phase, rescued, total, opening, owner, tracked, hook, lure and fish states.

## Play and tuning
- hand.js reads only the SDK grip translation in stage metres, identical for either hand and controllers.
- The first grip sets neutral. Lower by about 2 cm to wet the float. A 21.5–34 cm stroke covers the depths.
- Ownership holds for 650 ms after loss. Reconnect rebases the same offset and resets the lift baseline.
- line.js bends a dynamic six-sided cord through a point constrained to the aperture. No gesture gates.
- rescue.js runs reef → approach → inspect → bite → rise → visit → enter → free. Aborted approaches return.
- First clown gets priority. Swept attraction grows with time underwater. Lift 2.8–6.7 cm from the recent low.
- Up to two simultaneous visitors. The float is free again on breach. Arrival counts derive from actual states.
- After 10, 11 or 12 arrivals a shadow and low call introduce the whale. Same lift, then an 8.6 s parade and reuse.
- geometry.js builds indexed patches. creatures.js shares one geometry per species. skin.js paints 256 × 128 mipmapped markings.
- Local +Z is nose. swimming.js vertex weights animate fins, jaws, eyes, spine, puffer, turtle strokes, ray wings and vertical flukes.
- effects.js uses a single surface and one preallocated pool of 144 bubbles, droplets and motes. audio.js feeds five spatial buses on the SDK listener.

## Space and rendering
- Stage +Y up, +Z toward player. Glass at room.glassZ. space().floorY is authoritative.
- placement.js converts world furniture and plane edges into stage space. Scan refresh every 1.18 s.
- The disk can shrink in close quarters. No clear location means waiting for new scan or head position.
- Sampled Hermite visits check eye, ceiling, edges, furniture and sightline. Obstruction can pause travel.
- portals.js uses opaque passes writing only bit 0x80. Wall stamp −90, erase −80, floor stamp −79.
- The fish, bubbles and tackle use per-eye ray intersections so crossing fragments can render in open air.
- reef.js shares seven instanced colonies from coral.js. The open canyon slopes along the initial viewing ray.
- water.js bakes one 192 × 192 texture for caustics, shafts, surface and skin light. brass.js builds the rim and sleeve.
- Large masked meshes use the opening as their culling bound. Keep the sky after the opaque reef but before stencil reuse.
- No new lights, dependencies, model files, rendering passes to texture or physics. Sound and motion are local.

## Visual pass verification
- Eight game tests passed, including room clearance, two cycles, tracking and exit during five phases.
- No edits to rescue.js, hand.js, placement.js, audio.js or species lengths. The same ten starters and whale.
- Two Chromium visual inspections. Adjusted coral placement, depth and cliff silhouettes after inspection.
- Same camera and simulated catch sequence, desktop scene counts before and after, excluding hub.
- Floor 37 → 34 draws, 79,432 → 67,698 triangles. Six arrivals 29 → 28 draws, 68,020 → 49,992 triangles.
- Final Chromium WebGL replay through the parade reached zero tracked textures, geometries and programs after test teardown.
- Per creature 2,700 triangles clown/tang/angel, 3,460 puffer, 3,056 turtle, 3,088 ray, 2,480 whale.
- The earlier isolated IWER check passed hand and controller lifts. No input change or IWER rerun this pass.
- See the PR workflow for full tests and build. No Quest hardware result or measured headset frame rate.

## Next Quest 3 checks
1. Lock small and broad rotated walls. Inspect the floor and wall in both eyes standing, seated and leaning.
2. Check neutral reach, gentle left/right lifts, tracking gaps, partial scans and blocked paths near real furniture.
3. Follow a full whale lap, replay, pull-ring exit mid-bite, reopen. Check spatial volume and frame pacing at 72 Hz.
