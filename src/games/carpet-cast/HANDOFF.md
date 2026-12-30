# Carpet Cast · Tropical Ocean Rescue

Main wall, order 260, slot 21 of 25 against 49936e6. No tool or board.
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
- geometry.js builds indexed patches. creatures.js shares one geometry and a 256 × 128 linear paint map per species.
- Local +Z is nose. Vertex weights animate fins, jaws, eyes, spine, puffer, turtle strokes, ray wings and vertical flukes.
- effects.js uses one ripple and up to 44 instanced bubbles. audio.js feeds five spatial buses on the SDK listener.

## Space and rendering
- Stage +Y up, +Z toward player. Glass at room.glassZ. space().floorY is authoritative.
- placement.js converts world furniture and plane edges into stage space. Scan refresh every 1.18 s.
- The disk can shrink in close quarters. No clear location means waiting for new scan or head position.
- Sampled Hermite visits check eye, ceiling, edges, furniture and sightline. Obstruction can pause travel.
- portals.js uses opaque passes writing only bit 0x80. Wall stamp −90, erase −80, floor stamp −79.
- The fish, bubbles and tackle use per-eye ray intersections so crossing fragments can render in open air.
- reef.js shares seven instanced garden shapes and merged ledges. The canyon slopes along the initial viewing ray.
- No new lights, dependencies, model files, rendering passes to texture or physics. Sound and motion are local.

## Checks
- Node game and game-folder tests passed 40/40, including two completed cycles and shutdown at five stages.
- npm run build passed with a large-chunk warning. Its game.js snapshot predates the two late scan guards.
- A focused Vite production build with Three external checks the final game modules. Rebuild the app for hardware.
- Two internal single-camera Chromium WebGL captures. Floor before reef adjustments 38 calls / 79,856 tris.
- Six arrivals plus a manta visiting, before lane changes, 29 calls / 68,020 tris. These exclude hub and XR overhead.
- Creature triangles per mesh 2,520 clown/tang/angel, 2,600 puffer, 2,688 turtle, 2,648 ray, 2,072 whale.
- Isolated IWER pass via the dev plugin in system Chromium. Left hand 15 cm down / 14 cm up, right controller 13 cm down / up.
- The test sampled actual emulated XR grip poses and advanced fixed game steps between samples, with the hub entry skipped.
- Complete Vite hub entry timed out during startup. No full XR launch/exit result or hardware performance claim.

## Next Quest 3 checks
1. Lock small and broad rotated walls. Inspect the floor and wall in both eyes standing, seated and leaning.
2. Check neutral reach, gentle left/right lifts, tracking gaps, partial scans and blocked paths near real furniture.
3. Follow a full whale lap, replay, pull-ring exit mid-bite, reopen. Check spatial volume and frame pacing at 72 Hz.
