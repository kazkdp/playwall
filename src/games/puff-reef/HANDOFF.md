# Puff Reef

The game is auto-discovered as `puff-reef` at order 192. At integration it fills slot 19 of 20, the lower-left yellow puffer portal on a landscape wall, with the previous 18 placements unchanged. The fish waits for the first downward press, swims right automatically and never needs a restart. Pull PlayWall’s usual home ring to leave.

## Headset check

- Try the default wall first. Check that the entire cushion and fish stay visible together, including with the fish near the bottom. Try both hands without pinching. Check seated reach and a smaller wall.
- Press to rise over the coral, let up to go beneath the arch, then rise to the gold pearl. The fine turquoise ring on the cushion lights at neutral pressure. Hold there to stay level.
- Approach the elevated tunnel rising, ease off just before the lip, then return to half travel. Compare with holding full pressure. A bump should produce one wobble, a bubble burst and a gentle guide through.
- Take either side of the coral islands. The tighter side hides pearls. A big puff scares the butterflyfish away. The little school yields to a small fish.
- Move the active hand out of tracking while pressing, then reach back with either hand. Check hand occlusion, the pause cue, release, sound levels, stereo edges and motion comfort.
- Check 72–90 Hz on Quest 3 through a full circuit, especially the caves, wreck and return to the hub. Use PlayWall’s existing `?perf=1` report to inspect launch stalls separately.

## Contracts

- `game.js` uses the room lifecycle. Only the bellows, pipe and mount sit outside the aquarium. `sea.js` masks the entire underwater group at `room.glassZ` with stencil 0x80. No camera, lighting or render-loop changes.
- `dive.js` owns input, simulation, collision and the endless route. One simulation unit is the lesser of wall height, width / 1.36 and 1.05 m. Positive Y is up.
- The pump stays fixed after entry. At default placement the pad sits 18 cm to the right, 47 cm below the eyes and 49.9 cm forward. Narrow walls limit the lateral offset to protect the press area from home-ring capture. Hose and mount terminate at the lower rim. Travel is 12 cm with a 10.3 mm neutral band. IWSDK poke is binary, so continuous displacement uses PlaySystem’s tracked palm centre or grip, without selecting. Loss during a press holds for 160 ms before pausing.
- `pump.js` and `puffer.js` follow the simulation. `paint.js` batches indexed geometry and shades it. `garden.js`, `sea.js` and `encounters.js` build the banks, scenery and interactive props. The local `lagoon.webp` is an original generated painting on the far plane. `sparkle.js` batches the particles.
- `music.js` routes synthesis through the kit’s shared audio output. Sound starts in update. Game disposal stops its own voices, frees unbound geometry and shader textures, and leaves attached geometry and materials to PlaySystem.

## Checks

Run `node --test tests/puff-reef.test.js` and `npm run build`. The automated tests include scripted palms, coast timing, clearance, moving hazards, recovery and a 365-second swim. Desktop WebGL and IWER results are separate from physical Quest verification.

- Right-side pump adjustment passed 15 Puff Reef tests including projected clearance and home-ring separation. Check reach from both sides on Quest.
- At initial release the 13 original Puff Reef tests, the folder and metadata checks, and the production build passed. The lazy game chunk was 39.50 kB before gzip. The far painting was 306.86 kB.
- IWER with the Quest 3 profile exercised left palm 97% and 50%, source disconnect, right palm 76%, release, sideways viewer movement, hub return, reopen, controller 62% and release, and hub return again. No frame or page exceptions. Launch and home used PlayWall’s dev hooks.
- Chromium WebGL sampled 34 positions on each of five wall sizes including side views. No stencil misses or spills at the sampled points. At 1.1 × 0.66 m the game alone used 41–52 draws per view. At 2.8 × 0.4 m it reached 76 draws and 204,904 triangles. The sweep released all tracked audio sources, textures and geometries.
- Physical Quest 3 verification is pending. The draw counts do not establish headset frame rate.
