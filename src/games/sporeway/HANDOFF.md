# Sporeway

Main wall order 250, room game. Keep both banks in the same habitat. PlaySystem owns the locked wall, pull ring, passthrough and return.

## Mushroom bank · Clover Glen departure only
- In forest.js and roots.js, home === false selects crossings 1–5 on the mushroom side. Keep the giant folded blades, clear sky, daisies, clover, dew and perches. The short curls, stunted blades, slope fans and grass fringe are gone.
- mushroom-home.js knoll() uses the same chipped profile for interlocking grey boulders and overhanging moss. Stone red stores baked shade, green stores metres to the moss hem. Keep the moving bank behind the socket and the lowest vertices pinned.
- moss.js generates one mipmapped 32³ noise volume per game. roots.js shares it across both halves of the terrain and landing. Sample in undeformed model space. disposeGame releases texture uniforms. No external images on this side.
- forest.js shares 77 departure seam vertices at Z=0. Carpet patches taper short of the sill and leave space at stageX. glen-light.js batches their contact shadows with the threshold strip.

## Ownership
- index.js is the only eager module. game.js owns the single room root, cutout and sound buses. Gate sound and play on opened(). Hidden warm-up calls do nothing.
- Freeze layout at create. layout.js converts furniture AABBs to glass space. Coordinates are metres from room.glassZ. Positive Z goes to the opposite bank.
- Both opaque front-sided masks face inward and use only 0x80. Recessed meshes including rear docks test that bit. The windows cannot overlap on a view ray from between them.
- No extra camera, renderer, lights, physics or XR session. Keep the game under its own folder.

## Play
- levels.js contains twelve crossings then Leapfrog, Chestnut Run and Moon Garden. The loop resumes at The Little Menace.
- Raise a hand over the log and pinch or curl. Lift to sill height, move toward the fireflies, then relax the grip.
- Use two grips to steer, an open palm to catch, a fingertip to stop, and a small hand movement to shoo. The gate switches branches. The leaf shelters only travellers underneath. For Leapfrog move the short trailing board ahead.
- hands.js consumes PlaySystem's select, palm, normal, curl, wrist and tips. Ordinary one-hand grabbing cannot preserve a two-hand offset, temporarily join a route or walk passengers off an oriented moving palm.
- cutout.js borrows SDK skinned geometry and bones. Only detach the clones and dispose their private material.
- simulation.js steps at 90 Hz. track.js supplies sockets, load, distance samples and branch selection to both movement and pieces.js.
- visitor.js owns bird timing, bird.js its articulation. Drops and tracking loss lead to dandelion return.
- mushrooms.js sculpts in millimetres, +Z forward. travellers.js packs poses per instance. Foot phase comes from distance. Luggage motion and cap follow-through are visual.
- craft.js builds indexed surfaces. woodland.js owns both groves and masks. effects.js owns bounded sparks and contact shades.
- audio.js mixes generated buffers into audioOut() with ten spatial voices. Positions use head-relative coordinates in the kit context.

## The Fallen Log
- The lead looks down, greets the player at 2.91 s and hears the village at 3.58 s. readyTime(0) is 4.24 s.
- A remote pinch needs a real rise. Grip changes preserve the target before attraction. Paired steering is relative to joining. Freeze up to 140 ms of missing input, then release conservatively.
- Palm passengers stand 17 mm along the joint normal. orientFeet() aligns soles and shade. Check the rim before walking, keep the pushing foot on the moving hand for the first 24% of transfer.
- track.js and pieces.js share local Z flex. tapTime triggers a single wooden test and 3 mm lip deflection. Followers notice in sequence. The last wave lights the village.
- The short hand bridge has single-file boarding and a rescue leaf after 16 seconds. An obstructed scan brings the grab closer but cannot guarantee clear space.

## Shared landscapes
- landscape.js groups the existing routes by five. Both banks share Clover Glen (1–5), Lotus Reach (6–10) or Bluebell Hollow (11–15). Moon Garden returns to Lotus Reach at 8.
- Keep s.clock local to the puzzle and s.world.time continuous while playing. Only the first reveal scales the portals. Retire timber, then ease empty docks to new heights during the existing 3.2 s celebration. Mist covers map changes only.
- Map 0 only. meadow.js extends both openings down to layout.floor and reveals horizontally. The departure has a higher crown. Keep the mill on clover.webp, including its static wheel. grass.webp still covers its sides.
- forest.js joins the two strips of terrain at local Z=0. The larger bank is stencilled. The clover, root, fallen leaf and mushrooms grow outside the pickup lane. The floor comes from PlayWall at creation, with layout.js fallback if missing.
- mushroom-home.js builds the stem, recessed doorway at Z −.706 m, gills, cap and landing in walking-surface coordinates. Follow the 16 cm lift, pin the bank foot to the floor and split the board and bank triangles at Z=0 for stencil and room.
- giant-meadow.js builds the departure sky, hills, giant blades, clover and daisies. Mirror the clearing with the surveyed lane. Draw three of five grass rings at quality <= .51. All departure surfaces use vertex colours and procedural shaders.
- roots.js keeps the lantern tree fixed on the mill side. The door at −.184 m opens inward by 90°. Its surround and dock follow the lift.
- horizons.js loads four mill images and one horizon for each later map as needed. Only the mill needs the loading fallback in the glen. Open the departure immediately. The butterfly needs both perches.
- The shared 18 s gust reaches the far clover 1.1 s later. forest.js updates both leaf centres before butterfly.js moves the visitor between them at 7.35–13 s. Use world time so a new puzzle cannot reset the flight.
- glen-light.js shares sunlight across timber, moss and a soft floor strip. Split drifting petals at Z=0. Both petals and butterfly shrink near the eye. Keep pollen and petals off at quality <= .51.
- Maps 1 and 2 retain the original habitats.js plants, woodland.js towns, villageWalk() neighbour and shared lotus.webp or bluebells.webp horizons.

## Checks
- Full npm test passed 681/681 on base 634b623. Production build passed with the existing Zod, source map and chunk size warnings.
- Sporeway 30/30 including all 15 CPU crossings with harness-connected boards and the return to 8. No input changes or IWER rerun.
- 18 layouts including compact and mirrored. 1,386 matching seam vertices, 2,646 low sightlines through ±83°, 522 plank centres on height and 648 doorway rays with at least 206 mm beyond the entry. Under 1 µm of simulated foot drift through the lift.
- Isolated mono WebGL at Bark Slide, same camera and 9.2 s. Departure 16 draws and 66,737 triangles vs 16 and 69,512 on 634b623. Low quality 13 and 64,297. Mill unchanged at 16 and 37,412. Loaded all habitats, released geometries and textures.
- Wide and low oblique views inspected before final moss edge refinement. No full-wall or physical Quest verification.

## Next on Quest 3
1. Lean and crouch to check flank coverage, moss thickness, floor contact, shimmer, stereo comfort and sustained frame time.
2. Pick up the first log. Check the stationary foot during the 3→4→5 lift and the change of landscape at 5→6.
