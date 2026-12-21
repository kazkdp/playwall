# Puff Reef

PlayWall discovers `puff-reef` at order 192. The fish waits for the first downward press, swims right automatically and never needs a restart. Pull PlayWall’s usual home ring to leave. The current revision stays on one continuous reef. Visits, twilight and treasure are part of that swim. No extra controls.

## Headset check

- Try the default wall, both hands, seated reach and a smaller wall. Check that the cushion and fish stay visible together, including with the fish near the bottom.
- Press to rise over coral, let up under the arch, then rise to the gold pearl. The turquoise ring on the pad lights at neutral. Watch Pip anticipate, open wide, pull the pearl to his lips and swallow. A catch should sound once on the swallow.
- Approach the elevated tunnel rising, ease off just before the lip, then return to half travel. Compare with holding full pressure. A bump should produce one wobble, a bubble burst and a gentle guide through.
- Take either side of the coral islands. A clean pass on the tighter side reveals four extra pearls. A big puff scares the butterflyfish away. The little school yields to a small fish.
- Move the active hand out of tracking while pressing, then reach back with either hand. Check hand occlusion, the pause cue, release, sound levels, stereo edges and motion comfort.
- Check the 72–90 Hz target on Quest 3, especially the silver school, twilight, wide walls and hub return. Use PlayWall’s existing `?perf=1` report to inspect launch stalls separately.

## Contracts

- `game.js` uses the room lifecycle. Only the bellows, pipe and mount sit outside the aquarium. `sea.js` masks the entire underwater group at `room.glassZ` with stencil 0x80. No camera, lighting or render-loop changes.
- `dive.js` owns input, physics, bites, event timing, collisions and the endless route. One simulation unit is the lesser of wall height, width / 1.36 and 1.05 m. Positive Y is up.
- The fixed pad sits 18 cm right, 47 cm below the eyes and 49.9 cm forward by default. Narrow walls limit lateral offset for home-ring clearance. Travel is 12 cm with a 10.3 mm neutral band. IWSDK poke is binary, so continuous displacement uses PlaySystem’s tracked palm centre or grip. Loss during a press holds for 160 ms before pausing.
- `pump.js` and `puffer.js` animate the pump and Pip. `encounters.js` moves each bite to the animated mouth in tank coordinates. `paint.js` batches indexed geometry and shades it. `garden.js` and `sea.js` layer the banks over the local original painting `lagoon.webp`.
- `wildlife.js` stages a turtle, whale, manta, silver school and octopus, starting at 5 seconds of active swimming and then every 32 seconds. `sparkle.js` batches particles and the twilight plankton. Twilight lasts 18 seconds starting at 46 seconds and repeats every 96 seconds.
- `music.js` routes synthesis through the kit’s shared audio output. Sound starts in update. Disposal stops local voices, frees unbound geometry and shader textures, and leaves attached geometry and materials to PlaySystem.

## Checks

- All 20 cases passed with `node --test tests/puff-reef.test.js`. Includes controls, clearance, coast timing, bite and interruption at 20/72/90 Hz, both sides of the fork, moving hazards, recovery and a 365-second swim.
- IWER was last exercised at initial release. The pump placement has since changed. This revision keeps the same input code. Physical Quest 3 verification is pending.
- `npm run build` passed with Rollup annotation and large chunk warnings. Puff Reef’s lazy chunk is 51.85 kB before gzip, 22.70 kB compressed.
- Headless Chromium WebGL sampled 34 positions per wall at 1.1 × 0.66, 0.6 × 0.4, 2.8 × 1.8, 0.6 × 1.8 and 2.8 × 0.4 m including side views. No misses or spills at 850 sample points and no WebGL errors. All five visits were exercised. Scripted loss during a bite froze its progress, then the opposite palm resumed it for exactly one catch on every wall.
- Default wall 45–65 draws and up to 147,418 triangles per view. Widest aspect peaked at 85 draws and 219,538 triangles. Cleanup left zero tracked geometries or textures and all 628 tracked audio sources ended. Desktop counts do not establish Quest frame rate.
