# Potion Pour release checks

## Repeatable checks

Use Node 22.12 or newer from the repository root. The project command selects only files in `tests/`. Run the Potion Pour suite separately to include game-local tests.

```sh
node --test src/games/potions/*.test.js tests/potions-*.test.js
npm test
npm run build
```

## Golden twilight and the Heart of the Glassvine

- Two internal desktop WebGL2 views checked the standing perspective on a 1.5 m square. During the cyan pour, colour reached the room vine, bells and water. The virtual glow and floor pattern need testing against real passthrough.
- The geometry suite sweeps the opening arms, orbits and stalk past the jet, parked glasses and courier. It also checks the new shoot against the soil point and the water reflection on both banks across ten walls. A separate loaded skiff sweep cleared the landscape on nine walls.
- A thin strip of turf escaped the opening at floor height with multisampling. On the reference square, scissored WebGL2 queries found landscape pixels outside the sill in 12 of 12 regions before tightening the clip and zero afterward. Both edges, both eyes and three lateral positions were sampled.
- Ten simulated setups kept the Heart and painting stationary over 400 views and released all 40 valley textures on exit. At level 15 with three active feeds, one desktop eye drew 115 calls and 280,860 triangles excluding the shell. That adds one call and 1,118 triangles over `754d910cd735`. The three paintings total 1,149,002 bytes with the same estimated 16.7 MiB including mipmaps.
- No blocked samples in 120 simulated Home depth checks including full 24 cm pulls. Six simulated sessions exercised transfer and undo, ten clears each, 18 deliveries and 54 stored units. All 198 doses settled and no jobs remained.
- Node 24 passed 66 Potion Pour and 212 project tests with overlap. Vite built successfully with existing dependency annotation and chunk size warnings. Hand and input mechanics were unchanged.

## River inlet, distant banks and side views (`754d910cd735`)

- Kas's Quest screenshots showed streaks at the sides and a floating landscape behind the bridge. The current ran towards a cut across the meadow. Two internal WebGL2 views inspected the revised valley from the centre and looking towards the left from 34 cm right at about 81 cm range.
- Across nine wall sizes, the water mesh's near end projected at least 29 mm outside the left edge in 360 simulated views. Both eyes were checked at five lateral positions from −34 to +34 cm, at distances of 0.8, 0.9, 1.2 and 1.55 m. The game suite checks the most exposed of these poses. All 13,131 samples along the water's sides and far end were under terrain. Both glint layers advanced towards increasing depth on every sampled strip. The loaded skiff cleared the terrain and bridge on all nine walls.
- Ten simulated WebGL2 setups used the same eyes and distances. The panorama frame and leaf stayed fixed across 400 views. All four textures loaded with mipmaps and released on each exit. This checks transforms and lifetime. Look for visible repetition at extreme angles in the headset.
- The 120 Home depth queries found no blocked samples. Six simulated sessions transferred and undid a pour, advanced through ten clears each and accounted for all 198 doses after settling. No jobs remained.
- One desktop eye at the same level 15 workload drew 114 calls and 279,742 triangles, up 1,667 from `a0d50bd6a483`. No extra textures. Quest frame pacing remains unmeasured.
- Node 24 passed 65 Potion Pour tests and 212 project tests, with overlap. Vite built successfully with existing dependency annotation and chunk size warnings. Hand and input mechanics were unchanged.

## Painted valley, phases C and D (`a0d50bd6a483`)

- Node 24 passed 65 Potion Pour tests and 212 project tests. The suites overlap. Vite built successfully with the existing dependency annotation and chunk size warnings. Input was unchanged.
- Two internal desktop views covered a still river with eight glasses at maturity and a right lean through six glasses with the loaded skiff approaching the arch. A bottle can hide part of the skiff when leaning. The main water painting stays fixed while only the finer strokes travel.
- A WebGL2 sweep of ten setups covered floor squares from 1.2 to 1.8 m, standing and lower eyes, Pocket, Compact, Hero, portrait and wide walls. Both eyes at three leans (±20 cm and centre) and three distances (0.9, 1.2 and 1.55 m) gave 180 simulated views. The landscape frame and receiving leaf position held steady. All four valley textures uploaded with mipmaps and released on each exit.
- Repeated the nine-wall skiff sweep and 120 Home depth queries below with zero intersections or blocked samples. Six simulated sessions exercised pour, undo, ten rapid clears each and re-entry. All 198 doses settled across 18 deliveries and 54 stored doses. No jobs remained.
- The same level 15 workload with three active feeds drew 114 calls and 278,075 triangles per desktop eye, down 1,869 triangles from `f888f851d05e`. The 128² RG8 water detail tile adds about 43 KiB with eight mip levels. The river now takes three extra texture samples per fragment. Check frame pacing on Quest 3.

## Painted valley, phases A and B (`f888f851d05e`)

- On Node 24 all 65 Potion Pour tests and 212 project tests passed. The suites overlap. Vite built successfully with the existing dependency annotation and chunk size warnings. No changes to input.
- An additional sweep tested the skiff envelope including its lantern against the terrain and bridge triangles at 20 ms intervals during the visible voyage. No intersections on floor squares of 1.2, 1.5 and 1.8 m or on 0.60 × 0.40, 0.60 × 1.80, 1.10 × 0.66, 1.85 × 1.30, 2.80 × 0.40 and 2.80 × 1.80 m walls.
- Six simulated desktop sessions transferred two units, undid the pour and cleared ten racks each during harvest. All 198 sealed doses were accounted for after settling across 18 deliveries and 54 stored doses. No jobs remained. Checked exit and re-entry.
- WebGL2 depth queries on a floor square, Pocket, Compact and Hero found no opaque obstructions at sampled points on the Home ring, cord or socket. Both eyes, three leans and five poses including four full 24 cm pulls gave 120 simulated views.
- At level 15 with three active feeds on a 1.5 m floor square, one desktop eye drew 114 calls and 279,944 triangles. The same setup on `e91ed1a97fb8` drew 114 calls and 279,456 triangles. These measurements exclude the PlayWall shell. The three paintings total 1,141,584 bytes and use an estimated 16.7 MiB with RGBA8 mipmaps, up from 8 MiB. Headset frame timing and texture residency remain unmeasured.

## Glassvine Valley first playable pass (`e91ed1a97fb8`)

- Local Node 24 checks passed all 65 Potion Pour tests and 196 project tests. The suites overlap. Vite built successfully with the existing dependency annotation and chunk size warnings. Hand and input mechanics were unchanged.
- The geometry suite checks both leaf poses and swept bounds against glass, jet and courier. It traces the dose through the common soil point to the assigned fruit and sweeps the skiff, lantern and vial through both bends and the bridge. Full presentation checks now include three floor squares.
- A separate ray sweep checked the bead and first 8 cm of jet at 1 cm intervals, eye spacing 64 mm, with 3–8 parked glasses. Floor squares measured 1.2, 1.5 and 1.8 m. Eye heights were 1.1, 1.35, 1.6 and 1.75 m at distances 0.9, 1.2 and 1.55 m. Neither eye met a glass cylinder in the 216 centred cases. At ±20 cm lean, 34 of 432 cases intersected glass, including none at the reference pose. These poses also guided the fit. Real visibility depends on tilt, transparency, reach and player movement.
- Six desktop sessions with simulated input covered a standing floor square, a low eye on a smaller square, raised Pocket and Compact, Hero and a constrained portrait wall. Transferring two units and undoing succeeded. Ten rapid rack clears per session advanced during harvest. All 198 doses were accounted for after settling, including 18 deliveries. No jobs remained. Exit and re-entry were exercised.
- Chromium WebGL2 depth queries checked the Home ring, cord and socket on a 1.5 m floor square, Pocket, Compact and Hero. Two eyes, three leans, rest and four full 24 cm pulls gave 120 simulated views. No sampled point failed the depth check. This covers opaque occlusion only.
- At the same simulated level 15 workload with three active feeds on a 1.5 m floor square, the previous `047240432b86` build drew 113 calls and 275,315 triangles for one desktop eye. This pass drew 114 calls and 279,456 triangles. This comparison excludes the PlayWall shell. It does not measure sustained headset performance.

## Quest 3 checks still open

- Watch the meadow as the paintings load and while moving sideways. Check for grass shimmer, seams at the far hedgerows and movement of the distant landscape. The pebbles should stay still as glints travel over them. Follow the lantern under the arch and check for flicker where the reflected stone meets the hull.
- Start on a floor square at standing height. Look down through six and eight floating bottles. Follow one colour from the Heart into the left meadow, across the river and up the arch. Look for separation of the lit stem from the ground. Check the colour of a second dose while the first fades. Watch for a new pair of gold bridge lights on each of the first six deliveries. Lean both ways. Confirm the near grass meets the floor and the boat sits in water. At a high viewpoint the slopes and bridge may fill the opening with little sky.
- Compare a lower viewer, raised wall, Pocket (0.60 × 0.40 m), Compact (1.10 × 0.66 m) and Hero (1.85 × 1.30 m). Check two-hand pours, grip loss, undo, return ripples and full Home pulls at bright and dim light levels.
- After nine clears, check the ceiling, simultaneous doses and loaded courier. Confirm the next rack stays playable while the bird and boat finish. Measure sustained frame pacing and re-entry with and without a room scan.

## Earlier release measurements

### Wizard’s window and spring valley

- The [verified deployment](https://github.com/kazkdp/playwall/actions/runs/50069932474) of `687b3f8138e1` predates Glassvine Valley. Measurements below are from that build. The foreground is real geometry. The far hills use the 252,788-byte `spring-valley.webp` painting. The production asset matched the source byte for byte.
- Passed 62 Potion Pour tests and 196 project tests. The suites overlap. The build passed with the existing Rollup warnings for dependency annotations and chunk size.
- Across 96 wall sizes the animated lotus and the entire window cleared the swept glass and final courier approach. The game suite also tests the jet. A separate 2 cm grid of 7,881 wall sizes sampled 3–8 bottles and four eye heights. The central cup and first 8 cm of the jet were clear between the parked glasses from the sampled centred views. Minimum slot spacing in the XZ plane was 132 mm.
- A sweep of 66 wall and scan combinations found at most 60,413 vine vertices. At maturity the sampled points cleared the room bounds including flex by at least 17.5 mm and the projected vial centre line by at least 58.2 mm, including presentation and sag.
- Two internal WebGL2 views covered a first pour and a full canopy with seven playable glasses, three waiting bottles, an active jet and a loaded skiff. The latter used 117 calls and 285,942 triangles for one desktop eye. It showed the boat crossing behind a green bottle. The channel was then curved towards open water. Sampled projections on that same Hero view cleared the skiff centre. At other angles the boat can still pass behind glass, especially with a full Pocket rack.
- Chromium WebGL2 with simulated input passed nine sessions on the final channel. On Pocket, Compact and Hero, each with no scan, a shallow scan and a roomy scan, two units transferred and undid, the rack progressed during harvest and reached eight bottles, and exit and re-entry completed. All 54 deliveries matched their colours. No pending jobs remained after settling.
- Across 216 simulated eye views, the Home ring, socket and cord retained every sampled pixel at rest and through three full 24 cm pulls at three leans. This does not measure frame pacing, passthrough or tracked hands on Quest 3.
