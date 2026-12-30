# Carpet Cast · Tropical Ocean Rescue

Main wall, order 260. No tool or board.
- index.js supplies the diorama and SDK plane iterator. game.js owns the lazy room game.
- One attached tree for prewarming. First update closes the hub portal and starts sound.
- dispose stops private sound nodes. PlaySystem removes the tree and disposes meshes, shader maps and instances.
- Inspect __play().state for phase, elapsed, cycle, flood, level, rescued, total, opening, pools, reach, owner, tracked, ring, ready, armed, carrying, guide, greeting, wave and fish states.

## Play and tuning
- Spill → shallows → reunion → reef → call → whale → parade. First three arrivals unlock the reef.
- First launch starts a 5.6 s spill. The same three babies ride out through the glass and settle into their swim lanes.
- The surge drains toward the brass opening and stops drawing by 5.22 s. Replay uses the 2.86 s pool fill only.
- The worried parent glances down and sends bubbles to a waiting youngster. Any pool can be first.
- The parent greets each arrival at its wall endpoint. On the third, siblings circle and a wave reaches the brass lip.
- Reunion lasts 3.14 s. The compact rim expands with the wave. The reef stays locked until the crest passes.
- Original 10–12 deep animals plus whale. The same bubble works throughout. No fishing tackle or automatic pickup.
- hand.js reads only PlayWall SDK grip positions in stage metres. Hand or controller, no gesture gates.
- Centre at the end of the spill. Move up to 21 cm across the horizontal plane to cover the play area.
- bubble.js pairs the hand pearl and surface ring. A gold film hugs the selected baby. Up means lift 2.8–4.4 cm.
- After a miss, aqua chevrons at the pearl and pool show the 2.4 cm lowering reset.
- Hold ownership for 650 ms after loss. Reconnect rebases horizontal steering and discards any lift.
- rescue.js uses local half strokes of 3.9 s (easy), 2.95 s (wide slow turn) and 2.3 s (rest then dart).
- Ring radius is 36% of the nearest occupied pool, 29% in shared lanes. Allow up to 160 ms grace near the edge.
- Three local misses slow the next turn to 53% speed. No automatic catch. Deep selection uses the eye-to-fish surface crossing.
- pool or reef → held → rise → visit → enter → free. Secured fish wait for clearance, even across tracking gaps.
- Up to two visitors. Only actual arrivals count. After the whale an 8.6 s parade leads back to the spill.

## Space and rendering
- Stage +Y up, +Z toward player. Glass at room.glassZ. space().floorY is authoritative.
- placement.js converts world boxes and plane edges into stage space. Scan refresh every 1.18 s.
- Keep the deep opening separate. Place up to three clear coves around it. Siblings can share if space is tight.
- When only one clear footprint exists, temporarily contract the deep aperture beside a shared pool.
- No clear opening means waiting for scan or head movement. Hermite visits check eye, ceiling, edges and furniture.
- spill.js draws a waterfall and one moving surface up to 26 cm high. floodGrid checks connected floor on each scan.
- One 128 × 128 slope map drives simulated sky reflections per eye on the surge, pools, deep rim and tank ceiling.
- The pearl stirs highlights on the water. Each baby has its own shadow and wake, including in a shared pool.
- tide.js shares one model for the basalt, scallops, coral, sand and sea star. Keep the centre clear.
- rescue.js hides obstructed parts of the outgoing ride. tide.js only updates the rock pools once the flood ends.
- effects.js carries the wall cascade and ripple across the disk. brass.js lights the enamel and wet metal.
- portals.js writes only stencil bit 0x80. Wall stamp −90, erase −80, deep floor stamp −79.
- Creatures, soap film and bubbles clip per eye. brass.js makes the rim. reef.js and coral.js share instanced colonies.
- geometry.js and creatures.js build one indexed geometry per species. skin.js bakes 256 × 128 markings.
- Local +Z is nose. swimming.js animates expression, fins, spine, puffer, turtle strokes, ray wings and flukes.
- water.js bakes one 192 × 192 light texture. effects.js pools 144 particles. audio.js uses five positional buses.
- No new dependencies, scene lights, physics, model files or render targets.

## Verification for the ocean opening and water polish
- Tier 3 passed 715/715 tests including 16 Carpet Cast tests. Production build passed with a large-chunk warning.
- At 40 Hz over 12 s, a centred ring was ready 68%, 34%, 23% of frames in three separate pools.
- Tests cover deliberate lifts, shared pools, blocked arrivals, loss of head, hand and floor, reef, whale and replay.
- WebGL checks covered the surge, lit shallows and a close pool. Wide view measured 39 draws, excluding hub.
- Prior IWER check with simulated time passed miss, reset, scoop and arrival on left hand and right controller. Input unchanged.
- No physical Quest result or headset frame-rate measurement yet.

## Next Quest 3 checks
1. Watch an unprompted first rescue seated and standing. Check the gaze, bubble trail, target choice, lift and reset.
2. Try each pool first, including shared layouts, jitter, hand changes, tracking loss and late furniture scans.
3. Check surge comfort, stereo edges, stranded fish, sound and 72 Hz pacing through room scans, reunion, reef, whale and replay.
