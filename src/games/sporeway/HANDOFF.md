# Sporeway

Main wall order 250, room game. Keep both banks in the same habitat. PlaySystem owns the locked wall, pull ring, passthrough and return.
Use Lantern Grove’s arrival village as the visual benchmark for future worlds. Read [World design](WORLD_DESIGN.md) for the Quest observations, composition checks and dandelion concept.

## Mushroom bank · Clover Glen departure only
- In forest.js and roots.js, home === false selects crossings 1–5 on the mushroom side. Keep the giant folded blades, clear sky, daisies, clover, dew and perches. The short curls, stunted blades, slope fans and grass fringe are gone.
- mushroom-home.js knoll() uses the same chipped profile for interlocking grey boulders and overhanging moss. Stone red stores baked shade, green stores metres to the moss hem. Keep the moving bank behind the socket and the lowest vertices pinned.
- moss.js generates one mipmapped 32³ noise volume per game. roots.js shares it across both halves of the terrain and landing. Sample in undeformed model space. disposeGame releases texture uniforms. No external images on this side.
- forest.js shares 77 departure seam vertices at Z=0. Carpet patches taper short of the sill and leave space at stageX. glen-light.js batches their contact shadows with the threshold strip.

## Ownership
- index.js is the only eager module. game.js owns the single room root, cutout and sound buses. Gate sound and play on opened(). Hidden warm-up calls do nothing.
- Freeze layout at create. layout.js converts furniture AABBs to glass space. Coordinates are metres from room.glassZ. Positive Z goes to the opposite bank.
- Both opaque front-sided masks face inward and use only 0x80. Recessed meshes including rear docks test that bit. The windows cannot overlap on a view ray from between them. No extra camera, lights, physics or XR session.

## Play
- levels.js contains twelve crossings then Leapfrog, Chestnut Run and Moon Garden. The loop resumes at The Little Menace.
- Raise a hand over the log and pinch or curl. Lift to sill height, move toward the fireflies, then relax the grip.
- Steer with two grips. The gate switches branches. The leaf shelters only those underneath. For Leapfrog move the short trailing board ahead.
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

## Shared landscapes
- landscape.js groups the existing routes by five. Both banks share Clover Glen (1–5), Lantern Grove (6–10) or Bluebell Hollow (11–15). Moon Garden returns to Lantern Grove at 8.
- Keep s.clock local to the puzzle and s.world.time continuous while playing. Only the first reveal scales the portals. Retire timber, then ease empty docks to new heights during the existing 3.2 s celebration. Mist covers map changes only.
- Map 0 only. meadow.js extends both openings down to layout.floor and reveals horizontally. The departure has a higher crown. Keep the mill on clover.webp, including its static wheel. grass.webp still covers its sides.
- mushroom-home.js builds the stem, recessed doorway at Z −.706 m, gills, cap and landing in walking-surface coordinates. Follow the 16 cm lift, pin the bank foot to the floor and split the board and bank triangles at Z=0 for stencil and room.
- giant-meadow.js builds the departure sky, hills, giant blades, clover and daisies. Mirror the clearing with the surveyed lane. Draw three of five grass rings at quality <= .51. All departure surfaces use vertex colours and procedural shaders.
- roots.js keeps the lantern tree fixed on the mill side. The door at −.184 m opens inward by 90°. Its surround and dock follow the lift.
- horizons.js loads the four mill images and bluebells.webp as needed. Only the mill needs the loading fallback in the glen. Open the departure immediately. The butterfly needs both perches.
- The shared 18 s gust reaches the far clover 1.1 s later. forest.js updates both leaf centres before butterfly.js moves the visitor between them at 7.35–13 s. Use world time so a new puzzle cannot reset the flight.
- glen-light.js shares sunlight across timber, moss and a soft floor strip. Split drifting petals at Z=0. Both petals and butterfly shrink near the eye. Keep pollen and petals off at quality <= .51. Only Bluebell Hollow uses the habitats.js bells, cottages, rotor and suspension walk.

## Lantern Grove · crossings 6–10
- woodland.js prepares one bank at a time during the fifth celebration. lantern-grove.js owns the mask, soil, sky, bracket and stencil split. Both banks share the glen’s noise, canopy lighting and grove-floor.js rock, moss and root relief. Keep the room face between the glass and timber.
- gathering-station.js fits the clock, leaf shelter, packs, stairs and pennants to the red giant. Station boardwalk tags 28–29 encode lift along its centreline. Preserve the queue at Z −.71 to the sill. acorn-village.js supplies both banks’ walkways, lanterns and dandelions.
- Arrival only. acorn-village.js builds the terraced tree and mushroom homes. The working door pivots inward on s.door. Quality <= .51 drops chimney wisps and optional undergrowth.
- giant-caps.js wallPoint() seats the timber against the curved stem. Local +X is the lane side. Tags above 32 move with the existing lift, attenuated up the stem and toward the far end of the bridge. Keep the final 180 mm of the path clear.
## Checks
- Sporeway 38/38 including a hand delivery through the moving door. Full npm test passed 689/689. Production build passed with existing Zod, source map and chunk size warnings. Input unchanged, no IWER rerun or physical Quest check.
- 18 layouts, 13,608 foot probes, 2,520 low rays and 1,296 lane and arch rays. All 20 visible geometry and transform comparisons for Worlds 1 and 3 matched f2a142f.
- Isolated mono WebGL, 1.22 m survey. Station 5 draws and 61,832 triangles, low 5 and 57,896. Village 7 and 75,259, low 6 and 72,075. One shared texture. All released.

## Next on Quest 3
1. Check the door on 6 and 9, station boardwalk on 10, and floor contact on both sides at child height and oblique angles.
2. Check sustained frame time, rail shimmer and the 10→11 and 15→8 transitions.
