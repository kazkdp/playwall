# Sporeway

Main wall order 250, room game. Based on origin/main 5c876a4. All assets are procedural.
The normal pull ring, passthrough and return belong to PlaySystem.

## Ownership
- index.js is the only eager module. game.js owns the single room root, clock, cutout and sound buses.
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
- The gate switches branches. The leaf covers the procession. For Leapfrog move the short trailing board ahead.
- hands.js consumes PlaySystem's select, palm, normal, curl, wrist and tips. Ordinary one-hand grabbing cannot preserve a two-hand offset, temporarily join a route or walk passengers off an oriented moving palm.
- cutout.js borrows SDK skinned geometry and bones. Only detach the clones and dispose their private material.
- simulation.js steps at 90 Hz. track.js supplies sockets, load, distance samples and branch selection to both movement and pieces.js.
- visitor.js owns bird timing, bird.js its articulation. Drops and tracking loss lead to dandelion return.
- mushrooms.js sculpts in millimetres, +Z forward. travellers.js packs poses per instance. Animation only changes appearance.
- craft.js builds indexed surfaces. woodland.js owns both groves and painted drums. effects.js owns bounded sparks and contact shades.
- audio.js mixes generated buffers into audioOut() with ten spatial voices. Positions use head-relative coordinates in the kit context.

## Checks
- Run node --test src/games/sporeway/simulation.test.js and npm run build from the repository root.
- No physical Quest run. Check small-hand reach and pinch hysteresis, palm occlusion, furniture margins, stereo edges, audio balance, sustained frame time and repeated exits on hardware.
- 17/17 pod tests passed. Production build passed with the large-chunk warning.
- IWER with draw submissions disabled entered the pod, pinched and lifted the first log, connected it and returned home without frame errors. Both fully rendered emulator launches timed out.
- Staged mono WebGL samples (game only) measured 23 calls / 174,932 triangles wide, 15 / 146,053 at palm distance, 32 / 167,490 in the finale. 19 materials and two 1536×768 RGBA paintings (about 12 MiB with mips).
- Reopening kept the hidden clock at zero. Disposal returned the isolated renderer to zero geometries and textures.
