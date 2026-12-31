# Sporeway

Main wall order 250, room game. Keep both banks in the same habitat. PlaySystem owns the locked wall, pull ring, passthrough and return.

## Next pass · Mushroom bank only
Kas liked the giant grass in PR #296 (`147b5c2`). The bare green slope under the deck breaks the illusion. Work only on Clover Glen’s departure in crossings 1–5. In roots.js and forest.js, `home === false` selects this side. Preserve the mushroom house, mill bank, later habitats, routes and interactions.
1. Remove the nine short curls in giant-meadow.js field() and check the ring heights, knoll() leaf fans and forest.js fringe for small grass. Keep huge folded blades, an open view of the sky, clear Scout silhouettes, daisies, clover, dew and butterfly perches. The field already shares one merged mesh.
2. Rework mushroom-home.js knoll() into interlocking, weathered grey rocks supporting the landing. Shape thick moss cushions from the same rock contours. Let uneven lobes curl over ledges, trail down faces and fill cracks. Leave stone showing. Use real geometry for the silhouette and stable, procedural 3D shading in turf(), groundMaterial() and finish() for fine detail. Keep this side free of paintings.
3. Carry growth across the seam in forest.js hillside(), soil(), pasture() and fringe(). Taper into irregular patches on the real floor, spreading sideways before the sill. Keep the log, sockets and hands clear in compact and mirrored layouts. Pin the base during the lift. Use glen-light.js contact shading and batch repeated detail. Reduce distant detail first.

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

## Baseline from PR #296
- Production build on base 36bde42 passed with existing Zod, source map and chunk warnings. Full npm test passed 719/719.
- 30/30 Sporeway tests. Simulated all 15 crossings and return to 8 over 8,614 CPU updates with harness-connected boards and stubbed texture loads.
- Isolated geometry across three eye heights. All 7,056 low sightlines covered through ±83°, all 1,908 seam vertices matched. No ground drift during lifts. 3,000 doorway samples cleared at least 193 mm. Procedural stream clearance at least 101 mm over 360 samples.
- In 18 layouts including compact surveys, 522 plank centres matched the walking surface and all 324 extra lane rays cleared at least 205 mm inside the mushroom.
- Isolated mono WebGL at Bark Slide, departure 15 draws / 69,576 triangles with no image samplers, mill 16 / 37,412 including ambient meshes. All three habitats loaded and disposal released the geometry and textures.
- No input changes or IWER rerun. No full wall end-to-end or physical Quest verification this pass.

## Verify and release
- Follow AGENTS.md. Run Sporeway tests, geometry clearances, later crossings, npm test and npm run build. IWER only for input changes. At most two internal offscreen captures in /tmp/ for wide and low side views. Compare draw calls and triangles. Update this file under 60 lines before committing.
- After green CI, verify the merged commit deployed to Pages. Separate isolated, full-wall and physical results. On Quest 3, lean and crouch to check moss thickness and floor contact, pick up the first log, check 3→4→5 and 5→6, stereo comfort and sustained smoothness.
