# Sporeway

Main wall order 250, room game. Keep both banks in the same habitat.
The normal pull ring, passthrough and return belong to PlaySystem.

## Ownership
- index.js is the only eager module. game.js owns the single room root, cutout and sound buses.
- The first audible and playable frame is gated by opened(). Hidden warm-up calls do nothing.
- Layout is frozen at create. layout.js converts world furniture AABBs to glass space.
- All simulation coordinates are metres from room.glassZ. Positive Z goes to the opposite bank.
- Woodland masks face inward, both using only 0x80. Recessed meshes test that bit, including the rear portion of each dock.
- The opaque mask is front-sided. The opposed windows cannot overlap on a view ray from between them.
- No extra camera, renderer, lights, physics or XR session. Keep the game under its own folder.

## Play
- levels.js contains twelve crossings then Leapfrog, Chestnut Run and Moon Garden. The loop resumes at The Little Menace.
- Raise a hand over the log and pinch or curl. Lift to sill height, move toward the fireflies, then relax the grip.
- Use two grips to steer, an open palm to catch, a fingertip to stop, and a small hand movement to shoo.
- The gate switches branches. The leaf shelters only travellers underneath. For Leapfrog move the short trailing board ahead.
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
- Map 0 only. meadow.js extends the opening down to layout.floor and reveals horizontally. upstream.webp shows the brook beside the fallen branch. Reflect its UVs with the lane and keep the taller crown on this side. clover.webp includes the static mill and wheel. Side views still use grass.webp.
- forest.js joins the two strips of terrain at local Z=0. The larger bank is stencilled. The clover, root, fallen leaf and mushrooms grow outside the pickup lane. The floor comes from PlayWall at creation, with layout.js fallback if missing.
- bough.js owns the departure only. The fallen limb stays planted above a recess at Z −.706 m. The tunnel, moss shoulder and ledge follow the 16 cm lift. Pin the bank foot to the floor. Split triangle indices and clip at Z=0 for the room and stencil draws.
- bough.webp holds three painted strips in order from top to bottom, bark, moss, boards. Keep sampling off the band boundaries. The colour attribute carries UV and shade for textured bark, vault and planks.
- roots.js keeps the lantern tree fixed on the mill side. The door at −.184 m opens inward by 90°. Its surround and dock follow the lift.
- horizons.js loads five shared paintings and the upstream atlas. Keep the original mask and scenery for loading, errors and later maps. The mill can open without the atlas.
- The shared 18 s gust reaches the far clover 1.1 s later. forest.js updates both leaf centres before butterfly.js moves the visitor between them at 7.35–13 s. Use world time so a new puzzle cannot reset the flight.
- glen-light.js shares sunlight across timber, moss and a soft floor strip. Split drifting petals at Z=0. Both petals and butterfly shrink near the eye. Keep pollen and petals off at quality <= .51.
- Maps 1 and 2 retain the original habitats.js plants, woodland.js towns, villageWalk() neighbour and shared lotus.webp or bluebells.webp horizons.

## Checks
- Production build on base ef97904 passed with existing Zod, source map and chunk warnings. Full npm test passed 709/709.
- 30/30 Sporeway tests. Simulated all 15 crossings and return to 8 over 8,614 CPU updates with harness-connected boards and stubbed texture loads.
- Isolated geometry across three eye heights. All 7,056 low sightlines covered through ±83°, all 1,908 seam vertices matched. No ground drift during lifts. 3,000 doorway samples cleared at least 193 mm. Procedural stream clearance at least 101 mm over 360 samples.
- In 18 layouts including compact surveys, 522 plank centres matched the walking surface and all 324 extra lane rays cleared at least 206 mm inside the hollow.
- Isolated mono WebGL at Bark Slide, departure 16 draws / 61,126 triangles, mill 16 / 37,412 including ambient meshes. All three habitats loaded and disposal released the geometry and textures.
- No input changes or IWER rerun. No full wall end-to-end or physical Quest verification this pass.

## Next on Quest 3
1. Lean towards each cheek of the hollow. Check for gaps, repeating moss, or any sudden shift between the wood, 3D grass and painted brook. Verify floor contact and the first log pickup.
2. Watch clearance as the dock lifts and returns at 3→4→5. Check 5→6, stereo comfort, room clearance and sustained frame time.
