# Sporeway

Main wall order 250, room game. Fallen Log pass based on 083d7d0. All assets are procedural.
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
- The gate switches branches. The leaf shelters only travellers underneath. For Leapfrog move the short trailing board ahead.
- hands.js consumes PlaySystem's select, palm, normal, curl, wrist and tips. Ordinary one-hand grabbing cannot preserve a two-hand offset, temporarily join a route or walk passengers off an oriented moving palm.
- cutout.js borrows SDK skinned geometry and bones. Only detach the clones and dispose their private material.
- simulation.js steps at 90 Hz. track.js supplies sockets, load, distance samples and branch selection to both movement and pieces.js.
- visitor.js owns bird timing, bird.js its articulation. Drops and tracking loss lead to dandelion return.
- mushrooms.js sculpts in millimetres, +Z forward. travellers.js packs poses per instance. Foot phase comes from distance. Luggage motion and cap follow-through are visual.
- craft.js builds indexed surfaces. woodland.js owns both groves and painted drums. effects.js owns bounded sparks and contact shades.
- audio.js mixes generated buffers into audioOut() with ten spatial voices. Positions use head-relative coordinates in the kit context.

## The Fallen Log
- The lead looks down, greets the player at 2.91 s and hears the village at 3.58 s. readyTime(0) is 4.24 s.
- A remote pinch needs a real rise. Grip changes preserve the target before attraction. Paired steering is relative to joining. Freeze up to 140 ms of missing input, then release conservatively.
- Palm passengers stand 17 mm along the joint normal. orientFeet() aligns soles and shade. Check the rim before walking, keep the pushing foot on the moving hand for the first 24% of transfer.
- track.js and pieces.js share local Z flex. tapTime triggers a single wooden test and 3 mm lip deflection. Followers notice in sequence. The last wave lights the village.
- The short hand bridge has single-file boarding and a rescue leaf after 16 seconds. An obstructed scan brings the grab closer but cannot guarantee clear space.

## Checks
- node --test src/games/sporeway/simulation.test.js passed 26/26. Includes compact clearance, tilted catch, dropout, grip changes, tap and all 15 crossings with pose updates. Bird calls used to crash non-walking greeters.
- Isolated transforms over 270 wrist poses agreed within 0.001 mm of the modelled planes. All 300 sampled lower-aperture rays hit bank geometry through 78 degrees off-axis.
- Two mono samples before the final sill, support and crowd detail adjustments measured 13 calls / 125,093 triangles and 16 / 184,015. Isolated disposal returned textures and geometries to zero.
- Isolated plugin IWER with 25 WebXR joints and handShape passed a stationary pinch, 22 cm lift and release.
- Full-wall IWER used dev controls to lock, enter and return. A stationary pinch held the floor log, a 20 cm rise seated it and release preserved it. No frame guard errors. CDN certificates blocked hand and controller GLBs, so the skin cutout remains unchecked.
- npm run build passed with Zod annotation, IWSDK source map and chunk size warnings. No physical Quest verification.

## Next on Quest 3
1. Observe a child-height first attempt without prompting. Check reach, eye contact, call direction, tap and farewell.
2. Join and release a second grip, briefly occlude a hand, roll a caught Scout and walk to the sill. Check skin occlusion, toe position and shadow.
3. Inspect both portals from low and grazing views. Check stereo comfort, sustained frame time and repeated exits. Keep publication subject to approval.
