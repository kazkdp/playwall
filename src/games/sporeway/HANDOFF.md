# Sporeway

Main wall order 250, room game. Shared landscape and Scout pass follows #272.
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
- Each map remembers arrivals for this session. Its first arrival occasionally walks between cottages. villageWalk() locates both planks and passenger. Wind drives the mill, leaves, flags, pollen and ambient sound.
- horizons.js shares a single current WebP across both views. Original generated landscapes are clover.webp, lotus.webp and bluebells.webp. Prefetch on the preceding crossing and dispose the cache on exit.
- habitats.js shares one plant mesh per map across the two banks. Drop the distant layer first. Keep the central view open, including at child height. Cut the channel below the lowest socket on each bank.

## Checks
- Release checks passed on main base b5c5475. npm test 702/702 and npm run build with existing Zod annotation, IWSDK source map and chunk size warnings.
- node --test src/games/sporeway/simulation.test.js passed 27/27. Includes all 15 crossings in one session, returning to 8, a low sill clearance check and the previous grip regressions.
- Isolated CPU scene updates kept the portals open and mill turning across 8,614 updates. 360 sampled dock approaches had at least 101 mm from water crest to deck top. 300 lower-aperture rays hit bank geometry.
- Isolated mono WebGL sampled Clover Glen (16 calls, 148,745 triangles) and Lotus Reach (13, 121,883). Earlier Bluebell Hollow sample (16, 134,481) preceded channel and perch fixes. All three paintings loaded. Disposal returned geometries/textures to zero.
- After capture, moved flowers to roots and flattened the trunk behind each arch. Trunk hits fell from 528 to 0 in 2,712 doorway rays across both layout signs.
- Full-wall IWER with dev controls held the log at rest on a stationary pinch, seated it with a 20 cm lift and returned to the locked menu. CDN certificate errors blocked hand meshes. Subsequent scenery edits only. No physical Quest verification.

## Next on Quest 3
1. Watch the first changeover, then 5→6 and 10→11. Check for scale pops, blocked horizons, abrupt weather or a hitch on first use.
2. Inspect the low entrances, mill and water from either side at both heights. Check hand occlusion, catch and toe-off.
3. Check stereo comfort, sustained frame time and repeated exits. Trim distant detail first.
