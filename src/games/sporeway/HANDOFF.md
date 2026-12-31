# Sporeway

Room game at 250. PlaySystem owns the locked wall, ring, passthrough and return. See [World design](WORLD_DESIGN.md) for the Lantern Grove benchmark and Quest observations.

## Ownership
- index.js is the only eager module. game.js owns the single room root, cutout and sound buses. Gate sound and play on opened(). Hidden warm-up calls do nothing.
- Freeze layout at create. layout.js converts furniture AABBs to glass space. Coordinates are metres from room.glassZ. Positive Z goes to the opposite bank.
- Both opaque front-sided masks face inward and use only 0x80. Recessed meshes including rear docks test that bit. The windows cannot overlap on a view ray from between them. No extra camera, lights, physics or XR session.

## Play
- levels.js contains twenty crossings. After A Thousand Wishes the loop resumes at The Little Menace.
- Pinch or curl above a log, lift to the fireflies and relax. Two grips steer. The gate switches branches. The leaf shelters only those underneath. For Leapfrog move the short trailing board ahead.
- hands.js consumes PlaySystem select, palm, normal, curl, wrist and tips. IWSDK OneHandGrabbable needs an individual object. The cast is instanced, so simulation.js resolves local cap pinches before assisted timber grabs. Keep the relative two-hand timber offset.
- Use the thumb/index midpoint within 55 mm of a cap once crossing starts. Release over the gold dots or another palm. Both docks work without boards. Walking through the far door after any delivery counts toward a complete win.
- Hold a hand edge-on or point across the path to stop the queue. Turn palm up to offer a ride or catch a fall. The survey prefers left on ties and insets the right dock because PlaySystem reserves 22 cm around the ring, even at the far end.
- cutout.js borrows SDK skinned geometry and bones. Only detach the clones and dispose their private material.
- simulation.js steps at 90 Hz. track.js supplies sockets, load, distance samples and branch selection to both movement and pieces.js.
- visitor.js owns the bird, bird.js its articulation. Shoo gently or pinch the captive free. reactions.js assigns temporary roles on landing. Keep space behind the reversing runner. Drops and lost tracking lead to dandelion return.
- mushrooms.js uses millimetres, +Z forward. Puffball joins at 2 and Chanterelle at 3. Great Migration uses all seven. Luggage rolls once per trip, independent of mass. The village remembers its first arrival’s pack.
- travellers.js uses six vec4 pose attributes. Batches split by species, detail and stencil. Distant and recessed variants share static buffers. Gear shares the body draw. Keep close details on hands. Foot phase follows distance. Use craft.js for indexed surfaces and effects.js for bounded sparks and contact shades.
- audio.js mixes generated buffers into audioOut() with ten spatial voices. Positions use head-relative coordinates in the kit context.

## The Fallen Log
- The lead looks down, greets the player at 2.91 s and hears the village at 3.58 s. readyTime(0) is 4.24 s. A remote pinch needs a real rise. Grip changes preserve the target before attraction. Paired steering is relative to joining. Freeze up to 140 ms of missing input, then release conservatively.
- Palm passengers stand 17 mm along the joint normal. orientFeet() aligns soles and shade. Check the rim before walking, keep the pushing foot on the moving hand for the first 24% of transfer. track.js and pieces.js share local Z flex. tapTime triggers a single wooden test and 3 mm lip deflection. Followers notice in sequence. The last wave lights the village.
- The short hand bridge has single-file boarding and a rescue leaf after 16 seconds. An obstructed scan brings the grab closer but cannot guarantee clear space.

## Clover Glen departure
- forest.js and roots.js use home === false for the mushroom side. Preserve the 77 shared seam vertices at Z=0, folded blades, perches and clear pickup lane at stageX. Keep the ground pinned through the lift.
- mushroom-home.js knoll() interlocks rock and turf. Red stores shade, green stores distance to the moss hem. Sample moss.js in undeformed space. The procedural landscapes share one mipmapped 32³ volume via roots.js and woodland.js. disposeGame releases it.

## Shared landscapes
- landscape.js groups the existing routes by five. Both banks share Clover Glen (1–5), Lantern Grove (6–10), Bluebell Hollow (11–15) or Dandelion Meadow (16–20).
- Keep s.clock local to the puzzle and s.world.time continuous while playing. Only the first reveal scales the portals. Retire timber, then ease empty docks to new heights during the existing 3.2 s celebration. Mist covers map changes only.
- meadow.js extends both glen openings to the floor. mushroom-home.js places the doorway at −.706 m and lifts the landing 16 cm. Split room and stencil at Z=0. Mirror giant-meadow.js with the surveyed lane and draw three grass rings on low.
- The lantern tree stays fixed. Its inward-opening door at −.184 m follows the lift. horizons.js loads the four mill images and bluebells.webp on demand. Keep the mill wheel static and grass.webp on the sides.
- The butterfly needs both perches. Update them in forest.js before flight at 7.35–13 s. Delay the far gust by 1.1 s. Split petals at Z=0, shrink near the eye and drop pollen and petals on low. Only Bluebell Hollow uses habitats.js.

## Lantern Grove · crossings 6–10
- woodland.js prepares one bank at a time during the fifth celebration. lantern-grove.js owns the mask, soil, sky, bracket and stencil split. Both banks share the glen’s noise, canopy lighting and grove-floor.js rock, moss and root relief. Keep the room face between the glass and timber.
- gathering-station.js fits the clock, leaf shelter, packs, stairs and pennants to the red giant. Station boardwalk tags 28–29 encode lift along its centreline. Preserve the queue at Z −.71 to the sill. acorn-village.js supplies both banks’ walkways, lanterns and dandelions.
- Arrival only. acorn-village.js builds the terraced tree and mushroom homes. The working door pivots inward on s.door. Quality <= .51 drops chimney wisps and optional undergrowth.
- giant-caps.js wallPoint() seats the timber against the curved stem. Local +X is the lane side. Tags above 32 move with the existing lift, attenuated up the stem and toward the far end of the bridge. Keep the final 180 mm of the path clear.

## Dandelion Meadow · crossings 16–20
- woodland.js prepares the pollen post then seed roost during Moon Garden’s celebration. dandelion-meadow.js reuses the grove mask, bed, bracket, forebank and hollow doorway. Keep the slope below the room rock at the glass and scale the foreground roots to the survey.
- seed-houses.js fits the door, gallery and stairs to wallPoint(). Tags 28–29 follow the ramp. Add 64 for the gallery and left bridge or 96 for the right bridge. seed-trade.js uses 44–51 for the workshop, lifts, washing and villagers.
- meadow-life.js watches arrivals, falls, bird and cheer. The 18 s wind reaches the roost 1.1 s later. dandelions.js and seed-silk.js share bend(). Three post seeds cross above the route and shrink near eyes and hands. Keep rescue parachutes separate.
- Under the Leaves uses travellers heavy enough to tip the seesaw alone. The last crossing has a gate, curved bypass and spring flight. Both routes meet on the banked descent.

## Checks
- Sporeway 41/41 including room flights, both hand-delivery doors and all 20 CPU crossings with connected timber. Full npm test passed 692/692. Production build passed with existing Zod, source map and chunk size warnings. Input unchanged. No IWER rerun or physical Quest check.
- 18 surveys, 13,500 foot probes, 1,260 low rays and 432 lane and arch rays. Visible geometry and transforms for all prior crossings and three revisits matched e16a936 in the CPU harness.
- Isolated mono WebGL, mirrored 1.22 m survey. During flight the post used 7 draws and 56,001 triangles, low 7 and 54,209. Roost 7 and 66,655, low 7 and 64,751. One shared texture. Zero remaining geometries or textures after harness cleanup.

## Next on Quest 3
1. Check the 15→16 and 20→8 transitions, hand clearance on 19 and both branches on 20.
2. Lean and crouch to check the roots, door, seed shimmer and overhead flights. Measure sustained stereo frame time with the party in view.
