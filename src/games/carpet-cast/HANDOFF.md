# Carpet Cast · Tropical Ocean Rescue

Main wall, order 260. No tool or board.
- index.js supplies the diorama and SDK plane iterator. game.js owns the lazy room game.
- One attached tree for prewarming. First update closes the hub portal and starts sound.
- dispose stops private sound nodes. PlaySystem removes the tree and disposes meshes, shader maps and instances.
- Inspect __play().state for phase, elapsed, cycle, rescued, total, opening, pools, reach, owner, tracked, ring, ready, armed, carrying and fish states.

## Play and tuning
- Spill → shallows → reunion → reef → call → whale → parade. First three arrivals unlock the reef.
- The worried adult clownfish looks between the player and the coves. Three young orbit it as they reach the wall.
- Original 10–12 deep animals plus whale. The same bubble works throughout. No fishing tackle or automatic pickup.
- hand.js reads only PlayWall SDK grip positions in stage metres. Hand or controller, no gesture gates.
- Centre at the end of the spill. Move up to 21 cm across the horizontal plane to cover the play area.
- bubble.js pairs the hand pearl and surface ring. Gold and up chevrons mean lift 2.8–4.4 cm. Lower 2.4 cm to reset.
- Hold ownership for 650 ms after loss. Reconnect rebases horizontal steering and discards any lift.
- rescue.js chooses the closest overlapping fish with 160 ms grace. Deep matches use the head-to-fish surface intersection.
- pool or reef → held → rise → visit → enter → free. Secured fish wait for clearance, even across tracking gaps.
- Up to two visitors. Only actual arrivals count. After the whale an 8.6 s parade leads back to the spill.

## Space and rendering
- Stage +Y up, +Z toward player. Glass at room.glassZ. space().floorY is authoritative.
- placement.js converts world boxes and plane edges into stage space. Scan refresh every 1.18 s.
- Keep the deep opening separate. Place up to three clear coves around it. Siblings can share if space is tight.
- When only one clear footprint exists, temporarily contract the deep aperture beside a shared pool.
- No clear opening means waiting for scan or head movement. Hermite visits check eye, ceiling, edges and furniture.
- tide.js draws the spill and shallow water above the carpet with shared rock, sand, plant and starfish geometry.
- portals.js writes only stencil bit 0x80. Wall stamp −90, erase −80, deep floor stamp −79.
- Creatures, soap film and bubbles clip per eye. brass.js makes the rim. reef.js and coral.js share instanced colonies.
- geometry.js and creatures.js build one indexed geometry per species. skin.js bakes 256 × 128 markings.
- Local +Z is nose. swimming.js animates expression, fins, spine, puffer, turtle strokes, ray wings and flukes.
- water.js bakes one 192 × 192 light texture. effects.js pools 144 particles. audio.js uses five positional buses.
- No new dependencies, scene lights, physics, model files or render targets.

## Verification
- Two offscreen WebGL inspections before minor refinements. Shallows with ring lit measured 34 draws and 54,848 triangles excluding the hub.
- Isolated IWER grip poses with simulated time passed a miss, reset, selected scoop and wall arrival on left hand and right controller.
- See the PR workflow for the full test suite and production build. No physical Quest result or headset frame-rate measurement.

## Next Quest 3 checks
1. Try seated and standing on wide, narrow and rotated walls. Check the spill, rim and all pool locations in both eyes.
2. Test reach, gold cue, gentle lift, misses, hand changes and late furniture scans. Check if a child can discover the scoop.
3. Check the reunion, deep fish selection, whale, replay, mid-rescue exit, volume and 72 Hz frame pacing.
