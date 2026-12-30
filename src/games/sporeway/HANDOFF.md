# Sporeway

Main wall order 250, room game. Clover Glen release after #276. Keep both banks in the same habitat.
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
- Map 0 only, meadow.js projects upstream.webp and clover.webp onto fixed relief behind each aperture. Survey once, never reproject each eye. Real grass rims, mill wheel, moving door and planks. The brook highlights are shaded into the painting.
- The grass and its six instanced dewdrops use the same bend. Pollen stays behind the aperture and turns off at quality <= .51. Keep these effects on the continuous world clock.
- The shared acorn.webp threshold (615,1125 on 1254 square) aligns to the sill. cushion.webp wraps the lower lip and root bed. All four original generated paintings are local. horizons.js disposes them on leaving the glen.
- Both banks switch together once all four textures load. Procedural scenery is the fallback while loading or on error. The first settler joins the greeters at the mill dock.
- Maps 1 and 2 retain their original habitats.js plants, woodland.js towns, villageWalk() neighbour and shared lotus.webp or bluebells.webp horizons. Drop distant plants first.

## Checks
- Full npm test passed 710/710 on base f40c115. Production build passed with existing Zod, IWSDK source map and chunk warnings.
- 28/28 Sporeway tests. Simulated 15 crossings with harness-connected boards and return to 8 over 8,614 CPU scene updates with texture loading stubbed.
- Isolated geometry checked 1,584 sightlines from three heights plus 300 grazing rays with zero gaps. Later procedural water clearance at least 101 mm over 360 samples including fallback.
- Isolated mono WebGL sampled the village (19 calls, 101,535 triangles) and hollow (17, 80,131). Geometry and texture counts returned to zero on disposal. The hollow capture includes the final root shader.
- No input changes or IWER rerun. Earlier wall lift passed with CDN hand mesh errors. No physical Quest verification.

## Next on Quest 3
1. Inspect scale, blade overlap, painted edges and door clearance at both heights while leaning. Check the waterwheel from the side and look for stretched texture below the dock.
2. Watch first load and 5→6 for scenery changes during play or a texture hitch. Check stereo comfort, sustained frame time and repeated exits.
