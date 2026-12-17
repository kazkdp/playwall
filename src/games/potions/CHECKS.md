# Potion Pour release checks

## Repeatable checks

Use Node 22.12 or newer from the repository root. The project command selects only files in `tests/`. Run the Potion Pour suite separately to include game-local tests.

```sh
node --test src/games/potions/*.test.js tests/potions-*.test.js
npm test
npm run build
```

### Wizard’s window and spring valley

- Based on `8fbe4d483f6a`. The central lotus, bowl and arched wooden window replace the left receiver. The foreground is real geometry. The far hills use the 252,788-byte `spring-valley.webp` painting. The production asset matched the source byte for byte.
- Passed 62 Potion Pour tests and 196 project tests. The suites overlap. The build passed with the existing Rollup warnings for dependency annotations and chunk size.
- Across 96 wall sizes the animated lotus and the entire window cleared the swept glass and final courier approach. The game suite also tests the jet. A separate 2 cm grid of 7,881 wall sizes sampled 3–8 bottles and four eye heights. The central cup and first 8 cm of the jet were clear between the parked glasses from the sampled centred views. Minimum slot spacing in the XZ plane was 132 mm.
- A sweep of 66 wall and scan combinations found at most 60,413 vine vertices. At maturity the sampled points cleared the room bounds including flex by at least 17.5 mm and the projected vial centre line by at least 58.2 mm, including presentation and sag.
- Two internal WebGL2 views covered a first pour and a full canopy with seven playable glasses, three waiting bottles, an active jet and a loaded skiff. The latter used 117 calls and 285,942 triangles for one desktop eye. It showed the boat crossing behind a green bottle. The channel was then curved towards open water. Sampled projections on that same Hero view cleared the skiff centre. At other angles the boat can still pass behind glass, especially with a full Pocket rack.
- Chromium WebGL2 with simulated input passed nine sessions on the final channel. On Pocket, Compact and Hero, each with no scan, a shallow scan and a roomy scan, two units transferred and undid, the rack progressed during harvest and reached eight bottles, and exit and re-entry completed. All 54 deliveries matched their colours. No pending jobs remained after settling.
- Across 216 simulated eye views, the Home ring, socket and cord retained every sampled pixel at rest and through three full 24 cm pulls at three leans. This does not measure frame pacing, passthrough or tracked hands on Quest 3.

### Receiving lily and open wetlands (previous release)

- Based on `4e86f2e28b9c`. A single Three.js lily receives the jet on the left. Check that each colour reaches the pool, travels up its own bank and grows into the room. For right-hand fruit look for a current crossing the water first. The old oak and all frame hardware are retired.
- The game suite passed 61 tests. The project suite passed 196. The suites overlap. The production build passed with Rollup warnings about dependency annotations and large chunks. The only remaining Potion Pour model is the 818,492-byte harvest library.
- Across 96 wall sizes the opening flower and swaying reeds cleared the swept glass bounds and the courier approach. The jet stayed clear in the 12 game test layouts. A separate sweep of 66 wall and scan combinations found at most 57,406 vine vertices and at least 58.2 mm between sampled foliage vertices and the centre line of a presented vial.
- Two internal WebGL2 views checked the first pour and the mature canopy. The first led to softer emission on the petal veins. The second showed seven playable bottles, three awaiting the lily, a pour in progress and a loaded boat. That desktop eye used 118 calls and 293,888 triangles. A departing skiff passed behind a playable bottle. On Pocket some angles also line up the filled rack with the cup. Check how these overlaps feel in stereo.
- Chromium WebGL2 with simulated input covered Pocket, Compact and Hero without a scan and with shallow and roomy scans. Each transferred two units, undid the move, reached eight playable bottles, progressed during harvest and re-entered cleanly. All 54 deliveries matched their colours. No pending jobs remained after settling. The first pulse and crown flash registered at 0.22 s and 1.85 s with 30 simulation steps per second.
- The ring, socket and cord retained every sampled pixel in 216 simulated eye views across three leans, both eyes, rest and three full 24 cm pulls. The boat was submitted in both eyes during handoff. These checks cannot establish hardware performance or hand tracking.

### Oak across the edge and light rising from the hollow (previous release)

- Based on `8966d2ddacae`. The fitted oak and opening on the 1.85 × 1.30 m wall scale from 0.4884 to 0.8125. The 156 mm master pool spans 127 mm here. Confirm the mirrored hollow faces the player’s glass and the roots meet the sill.
- Passed all 69 Potion Pour tests and 196 project tests. The suites overlap. The production build passed with Vite’s dependency annotation and chunk size warnings.
- At 88 sizes the sculpt and planting cleared the jet, crystals, approach and floating glass. A separate 66-layout scan sweep retained at least 58.4 mm to the presented fruit centre line and at most 58,371 vine vertices. The two new strands use a separate indexed draw only while colour climbs the tree.
- Two internal Hero views checked the first pour and a mature scene. The first check prompted moving the waiting group farther out on the bark. The second showed the pulse clearly during play with seven bottles, three more waiting, one pouring and a loaded skiff. The view submitted 124 calls and 342,256 triangles for one desktop eye. From an angled view one playable bottle partly obscured the skiff. Check stereo visibility and sustained frame pacing on Quest 3.
- Nine WebGL2 sessions with simulated input covered Pocket, Compact and Hero without a scan and with shallow and roomy scans. Each transferred two units, undid the move, reached eight glasses, advanced while harvests were active and re-entered cleanly. All 54 deliveries matched the expected colours, at least 23.5 s apart. The bird stayed hidden outside delivery flights. At 30 simulation steps per second the first pulse registered 0.22 s after impact and the leaves received colour at 1.85 s.
- The ring, socket and cord retained all sampled pixels in 216 simulated eye views across three leans, both eyes, rest and three full pulls. With the oak download blocked, the fallback also passed the timing, transfer, undo and re-entry checks, reached level 12, completed three deliveries and cleared another 24 Home views.

### Wetlands with the left-bank oak and floating bottles

- One PlayWall scene based on `9568206d63fd`. The restored wetlands use a right-hand berth and a narrower post. The original sculpt, foliage and collecting pool move together. Check the three standard openings with a clear sight line to the skiff. Test that the ripples stay below the glass through all tier changes.
- Passed all 69 Potion Pour tests and 196 project tests, including skiff colour, recall, post contact, uniform hollow fit, glass bounds, late loads, active pours and Home. The suites overlap. The production build passed with Vite’s large chunk warning.
- Two internal WebGL2 checks showed the opening and the second delivery on Hero. The latter included the full overhead canopy, seven playable bottles and harvests in flight. The desktop renderer submitted 122 calls and 341,472 triangles for that eye. These counts cannot establish Quest frame pacing.
- In a separate 66-layout sweep, including a narrow portrait wall and a 31 cm depth stress case, the mature vines used at most 58,371 vertices. Minimum sampled separation from the swept fruit centre line was 58.4 mm. The sampled vines cleared the playable glass envelope through the two eye-height limits.
- Desktop WebGL2 with simulated input ran Pocket, Compact and Hero with no scan, a shallow scan and a roomy scan. Each transferred two units, undid the pour, reached eight bottles, advanced during harvest and re-entered cleanly. Unscanned sessions reached level 22 with ten deliveries each. Scanned sessions reached level 15 with four each. All 54 deliveries matched the harvested colours and the minimum gap was 23.5 seconds. No pending jobs remained after settling.
- Across 216 simulated views, the Home ring, cord and socket retained all sampled pixels. Checks covered three leans, both eyes, rest and three full 24 cm pulls. A final recheck on the three openings repeated 72 views and verified submission of the boat in both eyes at each lean during the first delivery. With the oak GLB blocked, Hero reached level 12 using the fallback, including three deliveries, 24 clear Home views and a clean re-entry.
- On Quest 3, check actual two-hand tracking, the returning bottles, empty glass against sky and water, tree proportions, boat visibility from seated heights, ceiling comfort and sustained frame pacing during simultaneous harvests.

### Standalone oak (previous release)

- Restore the intact oak from `36d0b0b9e42b` with passthrough between its branches. The wetlands and slate releases below are historical. All 65 active Potion Pour tests, 196 project tests and the production build passed. The suites overlap. Four tests specific to the retired boat, landing and open channel were removed.
- Across 88 width and height pairs the fitted PP15 positions, normals, tangents, UVs, cambium and indices matched the pre-wetland tree exactly. The 66-layout vine sweep found 53.2 mm minimum sampled distance from the presented vial centre line.
- Offscreen WebGL2 views at entry and after ten solves showed a continuous trunk and transparent space around the tree. Pocket, Compact and Hero each reached rack 15 with a simulated two-unit pour and undo, eight glasses, active play during harvest, four deliveries and no pending jobs after settling. The ring, cord and socket retained every sampled pixel in 72 simulated eye views including full 24 cm pulls.
- Confirm contrast against real rooms, hand tracking, stereo clearance and sustained frame pacing on Quest 3.

### First Secret Wetlands test (previous release)

- The first wetland test uses `36d0b0b9e42b` and the supplied scene at `7ff7ca6`. The stone kit and cave are retired. The older measurements below describe previous releases. The game suite passed 69 tests, the project suite passed 196 tests and the production build passed. The suites overlap.
- The wetland tests checked the skiff loop, two voyages, cancellation, finite scenery buffers, the timber landing and the view through the loaded branches from both eyes. A separate 88-layout sweep checked the root jet, crystal swing and landing with 58 mm of headroom. The 66-layout vine sweep kept every sampled vertex at least 51.1 mm from the presented vial centre line.
- Desktop WebGL2 used simulated entities and hands. Pocket, Compact and Hero each ran without a scan, in a shallow scan and with overhead room. A two-unit pour and undo, active play during delivery and re-entry succeeded. Unscanned sessions reached rack 22 with ten deliveries. Scanned sessions reached rack 15 with four deliveries. Each run ended with no pending jobs after 90 simulated seconds. Cyan and amber arrived in order. The shortest interval was 23.5 seconds.
- The socket, cord and ring retained every sampled pixel across 216 views. Each layout used three leans, two eyes, rest and three full 24 cm pulls. The last fit and culling pass repeated 72 views with the loaded oak. The skiff was submitted in both eyes at each lean during the first delivery. With the oak GLB deliberately blocked, Hero reached rack 12 with three deliveries, a clean re-entry and 24 clear Home views.
- Check actual Quest 3 stereo, sunlight and glass readability, boat visibility on crowded racks and sustained frame pacing. Verify low seated views, real tracking loss, two-hand pours and Home. Desktop checks cannot establish headset comfort.

### Previous oak release

- The PP15 oak release passed 66 Potion Pour tests, 196 project tests and the production build. The counts overlap. The geometry tests load the shipped oak and slate and check the procedural branches against the swept volumes of the rack slots. Node supplies synthetic texture metadata, so check image decoding in WebGL too.
- Select Potion Pour on Hero (1.85 × 1.30 m), Compact (1.10 × 0.66 m) and Pocket (0.60 × 0.40 m). Check the carved oak and slate. The game ignores previous scene parameters.

### Ceiling canopy

- All 68 Potion Pour tests, the 196 project tests and the production build passed. The suites overlap. Preserve the separate instanced leaf batch and the existing single draw for the vine network. The overhead leaves use the same clock, wind and brush as the shoots.
- The fitting sweep sampled 879 combinations of opening, floor, ceiling and room depth. Check the bends between stem knots and bound the full blade from petiole to tip including the rolled edge, a 55 mm allowance times flex and the swept vial path. Include a tall 0.60 × 1.80 m wall with 0.83 m of depth. The root and vine sweep also passed 66 layouts with a maximum of 56,077 vine vertices.
- Desktop WebGL2 with simulated entities and grips ran Pocket, Compact and Hero without a scan, with a shallow scan and with overhead room. Each run transferred two units, undid the pour, reached eight bottles and kept playing during harvest. Unscanned runs reached rack 22 and scanned runs reached rack 15 with no jobs left after settling. Across 216 eye views after ten solves, the ring, cord and socket retained all sampled pixels.
- In the roomier scan (wall-local ceiling 1.19 m, floor −1.40 m, depth 2.12 m, sides −1.82 and 1.90 m), the mature Hero crown submitted 538 additional leaf instances in one draw. Density varies with available space. Check sustained frame pacing, overhead visibility and comfort during two overlapping colour ripples on Quest 3.

### Three.js foliage and lighting changes based on be578b808b71

- The production build and all 67 Potion Pour tests passed. The new fork check casts rays from three leans and two eyes at both returning limbs. Presentation checks include three asymmetric scans in which bends between safe control points could cross a neighbouring vial.
- At 88 wall sizes with a ceiling 58 mm above the opening, wood, slate and plants cleared the jet and swinging crystal boxes. Projecting the backing alone across 11 openings from six eye positions left no gaps in 316,800 samples.
- Across 66 layouts, the minimum sampled vertex distance from the travelling vial centre line was 53.2 mm including 26 mm sag and 128 mm of presentation. The maximum vine buffer held 60,926 vertices. Fully open Hero vines used 83,842 triangles in one draw.
- Desktop Chromium WebGL2 used real assets with simulated entities and input. Pocket, Compact and Hero each passed a two-unit pour and undo. With no scan, 21 demo solves reached rack 22 with ten deliveries. In a shallow 0.83 m scan with 60 mm left and 210 mm right margins, 14 solves reached rack 15. Each run continued play during delivery, reached eight bottles and had no pending jobs after 90 seconds to settle.
- Compare the actual Home meshes with flat ID colours, alone and with the game, after ten solves. At 1.1 m, check three leans, two eyes, rest and three 24 cm pulls. Across 144 views, no socket, cord or ring pixels were lost. Include a downward, inward pull on Pocket. Exercise immediate and delayed creation of the SDK contact plane.
- Matched Hero views at (0, 0.25, 2.46) m used 64 calls at the first rack (41° vertical) and 121 calls during a harvest after ten solves (70° vertical). Both call counts matched the baseline. In the wider view, submitted triangles rose from 296,876 to 297,708. Measure sustained frame time and inspect leaf edges on Quest 3.

### Historical baseline on PP13 (e621b55)

- Five WebGL2 entries including older bookmarks passed a two-unit transfer, release, exact undo, level 14 with eight bottles and disposal. Every exit settled at zero geometries, two shared textures and zero programs. The tests used the game scene and real assets with simulated entities and input.
- At Hero and Pocket sizes, the initial view, active pour and mature garden had identical rendered pixel checksums, vine positions, joints and indices before and after cleanup. Both 21-round simulations reached rack 22 with all eight tips used, ten deliveries and no remaining jobs.
- With all three GLB requests forced to return 404, both sizes remained playable through a pour, undo, a full rack and exit. Delayed slate swapped in during an active pour without changing its state. Corrupt slate retained the procedural scene. Exiting during loading released the transaction once.
- In 192 simulated eye views of Hero and Pocket with and without a scan, the Home ring, cord and socket remained visible.
- When changing the canopy, repeat a full rack, simultaneous seals, new feeds during a delivery, cancellation, undo after pickup and tip reuse in shallow scans. Compare the ring, socket and cord in both eyes from centre and both leans at rest, pulled straight and on both diagonals.

## Antigravity PP15 oak with PP13 slate

Run `node src/games/potions/prepare-oak.mjs <extracted-PP15-directory>` from the repository root with Sharp available. The script consumes the untouched GLB and its two PNGs. It adds MikkTSpace tangents to the indexed master and packs normal XY, ambient occlusion and roughness into a single linear RGBA WebP. Set flipY to false and keep the positive green channel. The shader reconstructs positive Z. The oak is nonmetallic.

The archived PP14 checker at `a688cd99` accepts the original PP15 GLB. Run it before generating tangents because its format test expects only three attributes. All eleven geometry cases passed. Ignore its obsolete hardware coordinates and check the current fitted anchors in `baked-grotto.test.js`.

| Asset | Bytes | Triangles | SHA-256 |
|---|---:|---:|---|
| TreeHero.glb (source) | 1,041,116 | 29,800 | `813bd9757458704da9300f39504cf026afa2090c94b032b6dc9b93f1bf750f0b` |
| TreeHero.glb (runtime) | 1,320,272 | 29,800 | `c6038c82fdc8b849c7471f0b4cdcdbcd9d16b60ae5b384604807406f667f7286` |
| oak-surface.webp | 6,560,740 | — | `27dec2647ff92d62fc2c83c577bf8d048d244913dd4a87f96f4069c24451fea9` |
| oak-plates.webp | 714,914 | — | `c232b8ed0bef61b85c7d1baa02adb8287099064fcd8970e26db6d81ae022d9e5` |
| BouldersKit.glb | 666,348 | 4,256 across six solids | `23a999a98623974a46d05c97734570a3fff5561ffa715be59b27371697694adb` |

- The embedded colour image and all 89,400 triangle corners matched the source by position, UV and normal. All four packed channels round-tripped losslessly. The 46 extra vertices split tangent seams. Inspect the deep root folds in stereo for minor UV overlaps noted by the artist.
- At 88 combinations of width and height under a low ceiling, all fitted tangent frames stayed orthogonal and all lamp, crystal and shoot sockets reached wood. Sill gaps ranged from 0.050 to 0.485 mm.
- Desktop WebGL2 with real asset loading and simulated entities reached rack 11 in ten demo solves on both Hero and Pocket, with two deliveries and a third in flight. The Home pull interior stayed clear in 48 simulated eye views, excluding the one-pixel antialiased border.
- The game also advanced with the surface texture blocked or delayed. On exit, blocked, in-flight and delayed loads each settled at zero geometries and two shared textures. Quest performance and stereo appearance remain unverified.

### Three.js oak finish

Run `node src/games/potions/bark-plates.mjs` with Sharp to regenerate the extra 1024 × 1024 repeat. Red carries the plate tone, green and blue carry slopes and alpha carries the independent moss field. Sample as data with flipY disabled. The three samples reuse one texture. The underlying GLB and tangent map are unchanged.

- Check the fork transitions, end grain and moss in both eyes. The raised edges are shaded relief. The trunk silhouette still comes from PP15. Inspect the hollow lip, low root fronds and the two smaller leaf clusters when leaning to either side.
- The production build and all 66 Potion Pour tests passed. A separate sweep used widths from 0.60 to 2.80 m and heights from 0.40 to 1.80 m with the ceiling 58 mm above the opening. The garden cleared the hollow jet and swinging crystal boxes on all 88 layouts.
- Chromium WebGL2 with simulated input, real assets and no scan reached rack 11 after ten demo solves at both sizes. From (0, 0.25, 2.46) m, vertical FOV 40°, 1632 × 1120, the Hero scene submitted 97 calls and 272,786 triangles. Pocket submitted 97 calls and 253,222 triangles. These are one-eye desktop counts. The Home pull interior stayed clear across 48 simulated eye views after the tenth solve.
- With the plate request blocked or delayed on Pocket, a demo solve advanced to rack 2. After a delayed response the change was measurable at 640 × 440. The fine relief is harder to resolve in a 256 × 176 thumbnail. Blocked, delayed and interrupted loads all exited with zero geometries and two shared textures.
- The new detail adds about 5.33 MiB as RGBA8 with mipmaps. Check sustained Quest frame pacing during a mature delivery.

## Harvest model

`art/harvest.glb` contains five rigid parts. The Calyx, Courier, Leaf, Petal and Wing vertex data, normals, UVs, indices and shared atlas were verified byte for byte against the earlier library. The GLB is 818,492 bytes.

## Mature garden measurements

These desktop measurements are from the D09 canopy at `75b78ee`. Chromium WebGL2 used SwiftShader, real IWSDK asset loading, simulated hands and world entities, a 65° camera at (0.03, 0.075, 1.57) m and a 1152 × 800 target. Submission counts cover one eye. Each run used 21 consecutive demo solves at 30 simulated seconds per round plus 90 seconds for returns. Both reached rack 22 with eight tips used, ten deliveries and no outstanding jobs.

| Opening without scan | Vine triangles | Scene calls | Scene triangles |
|---|---:|---:|---:|
| Pocket | 81,012 | 103 | 248,953 |
| Hero | 87,096 | 102 | 262,941 |

- The mature Hero vine draw used 61,580 vertices. The largest of 66 sampled layouts had 62,259. Keep 16-bit index limits in mind when adding detail.
- All eleven openings passed six room configurations each with 55 mm times flex in reserve. Rest poses cleared a 50 mm radius swept along the 128 mm presentation including 26 mm sag. Three ten-round sessions with constrained scans each ended with six deliveries and no outstanding jobs.
- In 192 paired-eye comparisons no ring, socket or cord pixels were lost. In 12 views no vine covered the centre of held glass. All 24 isolated sap probes and 64 probes with wood and stone changed visible pixels. The wide bend at slot 4 was least visible. Eight synthetic packets shared one draw.
- Across eleven openings, two eyes and three leans, 67,584 samples showed no holes in the cave backing. Most central samples were nearly black. No sampled oak or slate highlights clipped. No shader errors were observed.
- At 27 sizes plus five dense short-wall runs, minimum sampled clearance for the loaded courier was 1.54 mm from wood and 1.60 mm from slate. This margin is small.

## Quest 3 checks still open

- Inspect the loaded return, vial neck, wings and glass clearance on Pocket. Check tight tip reuse and simultaneous colours.
- Test grip loss, two-hand pouring, the full Home pull and player clearance in a scanned room.
- Inspect the pool, light crossing the lake and shoots emerging on both sides during slow head turns. Measure sustained frame pacing and memory with a mature canopy, several waiting bottles and an active delivery.
