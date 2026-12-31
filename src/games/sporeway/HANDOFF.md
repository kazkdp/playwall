# Sporeway

Room game at 250. PlaySystem owns the locked wall, ring, passthrough and return. See [World design](WORLD_DESIGN.md) for the Lantern Grove benchmark and Quest observations. See [Next world art pass](WORLD_HANDOVER.md) for the prioritized handover and new chat prompt.

## Ownership
- index.js is the only eager module. game.js owns the single room root, cutout and sound buses. Gate sound and play on opened(). Hidden warm-up calls do nothing.
- Freeze layout at create. layout.js converts furniture AABBs to glass space. Coordinates are metres from room.glassZ. Positive Z goes to the opposite bank.
- Both opaque front-sided masks face inward and use only 0x80. Recessed meshes including rear docks test that bit. The windows cannot overlap on a view ray from between them. No extra camera, lights, physics or XR session.

## Play
- levels.js contains twenty crossings. After A Thousand Wishes the loop resumes at The Little Menace.
- Touch the wood with a pinch or wrap a palm around it. Lift to the fireflies and release to seat it. Two grips steer. The gate switches branches. The leaf shelters only those underneath. For Leapfrog move the short trailing board ahead.
- hands.js consumes PlaySystem select, palm, normal, curl, wrist and tips. IWSDK OneHandGrabbable needs an individual object. The cast is instanced, so simulation.js resolves local cap pinches before timber contact. Keep the relative two-hand timber offset.
- Use the thumb/index midpoint within 55 mm of a cap once crossing starts. The gold dots follow a vertical drop onto either full ledge or supported timber. Keep the last held position on release. Off-centre landings walk back into the queue. Walking through the far door after any delivery counts toward a complete win.
- Hold a hand edge-on or point across the path to stop the queue. Turn palm up to offer a ride or catch a fall. The survey prefers left on ties and insets the right dock because PlaySystem reserves 22 cm around the ring, even at the far end.
- cutout.js borrows SDK skinned geometry and bones. Only detach the clones and dispose their private material.
- simulation.js steps at 90 Hz. track.js supplies sockets, load, distance samples and branch selection to both movement and pieces.js.
- visitor.js owns the bird, bird.js its articulation. Shoo gently or pinch the captive free. reactions.js assigns temporary roles on landing. Keep space behind the reversing runner. Unsupported drops lead to dandelion return.
- mushrooms.js uses millimetres, +Z forward. Puffball joins at 2 and Chanterelle at 3. Great Migration uses all seven. Luggage rolls once per trip, independent of mass. Keep the first three arrivals and gear in villages. Light homes at 1 and 10, start walks at 3 and smoke at 5. The first win keeps the village lit.
- travellers.js uses six vec4 pose attributes. Batches split by species, detail and stencil. Distant and recessed variants share static buffers. Gear shares the body draw. Keep close details on hands. Continue at full scale after credit at +.18 m until hidden. homeward.js supplies plank centres, covered exits and walking distance for all four villages. Use craft.js for indexed surfaces and effects.js for bounded sparks and contact shades.
- audio.js mixes ten spatial voices plus two filtered loops. Keep the soundscape tied to world.map and world.light. Positions use head-relative coordinates in the kit context.
- Kas (2026-12-31): the old crossings were one-shotted, don't patch them. Redesign each from scratch, one at a time, and check it on the stump, in the hand and joined before the next. Agreed list, in order: Rope Walk (2, done), Short and Long (3, done), Curled Fern (4, done), Drawbridge (6, done; the old hand bridge stays at 5 for now), Shell Ferry (7, done), Flower Wheel, Acorn Scales, Vine Swing, Sleepy Caterpillar. No words or arrows.
- links.js owns joints, 13-point verlet chains and piece lengths in units, linkage.js bends the models along them in the vertex shader. Rules for a new piece: both ropes at RAIL/SINK/GIRTH with whole turns, half a tread gap at each end, `ends()` for collars and acorn, same size on the stump and in the bridge. Joins happen in the hand at 38 mm, never on lost tracking. Pulling a tied piece 23 cm off its line takes it off again. `track.pieces` is empty on these levels, use `track.chain`.
- fern.js owns crossing 4: a spiral of 49 points that unrolls when its curl is gripped and pulled or stroked with an open hand, and curls back after 1.8 s. Held near the far bank it settles fully open. The acorn only seats on the brass dish beside the lane while it is open; that sets `linked`. frond.js draws it.
- drawbridge.js owns crossing 6: two sprung halves, each with a rope and loop. The rope pulls its half down, a loose loop lets it spring up, and both loops over the one peg set `linked`. bascule.js models it with linkage.js `bender()`, which bends any model along 13 live nodes.
- boat.js owns crossing 7: a boat on a pulley, pulled by hand or pushed. Three hop in at the near bank, sit in mode `ride` (boat.js moves them, not updateActor) and hop off at the far one. The edge never becomes `linked`. coracle.js draws it. Compare shader part ids after floor(id+.5), or they speckle.
- The lead looks down, greets the player at 2.91 s and hears the village at 3.58 s. readyTime(0) is 4.24 s. All pieces rest on stumps. Require a new grip at the surface. Preserve the grasp in piece coordinates through scaling and turning. Paired steering is relative to joining. Freeze up to 140 ms of missing input, then release conservatively.
- Palm passengers stand 17 mm along the joint normal. orientFeet() aligns soles and shade. Check the rim before walking, keep the pushing foot on the moving hand for the first 24% of transfer. track.js and pieces.js share local Z flex. tapTime triggers a single wooden test and 3 mm lip deflection. Followers notice in sequence. The last wave lights the village.
- The short hand bridge has single-file boarding and a rescue leaf after 16 seconds. An obstructed scan brings the rack closer but cannot guarantee clear space.
- In Clover Glen, forest.js and roots.js use home === false for the mushroom side. Preserve the 77 shared seam vertices at Z=0, folded blades, swaying clover and clear pickup lane at stageX. Keep the ground pinned to the room floor.
- mushroom-home.js knoll() interlocks rock and turf. Red stores shade, green stores distance to the moss hem. Sample moss.js in undeformed space. The procedural landscapes share one mipmapped 32³ volume via roots.js and woodland.js. disposeGame releases it.

- landscape.js groups the existing routes by five. Both banks share Clover Glen (1–5), Lantern Grove (6–10), Bluebell Hollow (11–15) or Dandelion Meadow (16–20).
- Keep s.clock local to the puzzle and s.world.time continuous while playing. Only the first reveal scales the portals. Both docks stay at layout.y across all crossings and celebrations. Only interior nodes vary in height. daylight.js shares six sky stops per world. Surface mist follows the weather. The full veil covers map changes only.
- meadow.js extends both glen openings to the floor. mushroom-home.js places the doorway at −.706 m at the surveyed height. Split room and stencil at Z=0. Mirror giant-meadow.js with the surveyed lane and draw three grass rings on low.
- The lantern tree stays fixed. Its inward-opening door at −.184 m shares the dock height. horizons.js loads the four mill images and bluebells.webp on demand. meadow.js projects the rotating mill wheel over the painted axle and runs the stream. Keep grass.webp on the sides.
- Each bank updates its own clover in forest.js. Delay the far gust by 1.1 s. Split petals at Z=0, shrink near the eye and drop pollen and petals on low. Only Bluebell Hollow uses habitats.js.
## Lantern Grove · crossings 6–10
- woodland.js prepares one bank at a time during the fifth celebration. lantern-grove.js owns the mask, soil, sky, bracket and stencil split. Both banks share the glen’s noise, canopy lighting and grove-floor.js rock, moss and root relief. Keep the room face between the glass and timber.
- gathering-station.js fits the clock, leaf shelter, packs, stairs and pennants to the red giant. Station boardwalk tags 28–29 retain the neutral shape at zero lift. Preserve the queue at Z −.71 to the sill. acorn-village.js supplies both banks’ walkways, lanterns and dandelions.
- Arrival only. acorn-village.js builds the terraced tree and mushroom homes. Six bridge lamps follow dusk. The door pivots on s.door. Quality <= .51 drops chimney wisps and optional undergrowth.
- giant-caps.js wallPoint() seats the timber against the curved stem. Local +X is the lane side. Tags above 32 retain the neutral gallery and bridge shape. Keep the final 180 mm of the path clear.
## Bluebell Hollow · crossings 11–15
- bluebell-hollow.js prepares the mill and belfry during The Spiral Tree. bell-village.js seals the arch below the pier and joins the side walks to the front edge of the rope bridge. The wheel, splashes and audio share world.rotor. Each rescue rings the bell. moon-pool.js splits the level pier at the glass. habitats.js owns the bell flowers.
## Dandelion Meadow · crossings 16–20
- woodland.js prepares the pollen post then seed roost during Moon Garden’s celebration. dandelion-meadow.js reuses the grove mask, bed, bracket, forebank and hollow doorway. Keep the slope below the room rock at the glass and scale the foreground roots to the survey.
- seed-houses.js fits the door, gallery and stairs to wallPoint(). Tags 28–29 follow the ramp. Add 64 for the gallery and left bridge or 96 for the right bridge. seed-trade.js uses 44–51 for the workshop, lifts, washing and villagers.
- meadow-life.js watches arrivals, falls, bird and cheer. The 18 s wind reaches the roost 1.1 s later. dandelions.js and seed-silk.js share bend(). Three post seeds cross above the route and shrink near eyes and hands. Keep rescue parachutes separate.
- Under the Leaves uses travellers heavy enough to tip the seesaw alone. The last crossing has a gate, curved bypass and spring flight. Both routes meet on the banked descent.

## Checks
- Earlier: Sporeway 47/47 including all 20 crossings, sky continuity, resident identity, replay and high drops. Build passed with existing Zod, source map and chunk size warnings. Simulated 324/324 rack pickups and placements. 18 Hollow surveys passed 13,500 foot probes, 432 lane and arch rays and 1,260 ground rays.
- 2026-12-31 snap-together crossings: Sporeway 57/57. Quest 3 IWER hands crossed The Rope Walk, joined and undid a piece on Short and Long, and unrolled the fern, seated the acorn and crossed, and hooked both drawbridge loops and crossed, and ferried three over, no frame errors. Physical Quest untested.
- All four worlds checked in mono WebGL at full and reduced quality. Offline Web Audio produced bounded samples in all four worlds. 1,152 sightlines into the four halls and covered walks were blocked. 204 walked plank centres clear. 649 full-size doorway samples kept the lead pack.

## Next on Quest 3
0. Kas tries crossings 2-4, 6 and 7: strength of the pull, sag, click sound, taking a piece off, stroking the fern. Then build Flower Wheel.
1. Check the Glen wheel from either side, night contrast on The Spiral Tree, bell level in the Hollow and sunset seed shimmer.
2. Drop from shoulder height onto both ledges, tilted timber and a full queue. Check hand tracking and sustained stereo frame time through replay.
