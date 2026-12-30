# Sporeway

Main wall order 250, room game. Craft pass rebased on eeb47b8. All assets are procedural.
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

## First crossing and assistance
- Wait for readyTime() in track.js. A grip below that time is ignored. Remote assistance starts with a real rise, never a stationary pinch. A two-hand hold can support the procession temporarily.
- Grip sampling and rendering share the rack scale. Compatible boards use the placed piece's arc. When editing the flex profile keep sample() and pieces.js in sync.
- Passengers occupy local palm coordinates and walk towards a nearby exit. The short hand bridge has single-file boarding and a rescue leaf after 16 seconds of inactivity.
- In a completely obstructed scan the visual crossing shrinks and the grab moves towards the player. This cannot guarantee a clear physical area.
- The first Scout taps the log before committing. Avoid synchronising or speeding up the rest of the queue.

## Checks
- Run node --test src/games/sporeway/simulation.test.js and npm run build from the repository root.
- No physical Quest run. Check small-hand reach and pinch hysteresis, palm occlusion, furniture margins, stereo edges, audio balance, sustained frame time and repeated exits on hardware.
- Craft pass 23/23 pod tests passed including path, hand and compact-layout clearance checks.
- IWER injected by the IWSDK plugin passed the isolated gesture check using 25 WebXR joint poses, the PlayWall handShape reader and this simulation. Pinching kept the log on the floor. Lifting connected the log and release preserved it.
- Full-wall emulator launches timed out loading modules. No end-to-end emulator verification of this revision.
- Two isolated mono WebGL samples during the pass measured 14 calls / 151,783 triangles at Scout height and 16 / 138,829 looking at the village. Disposal returned renderer counts to zero textures and geometries. Samples preceded the last edits to straps, cap variation and bank edges.
- Production build passed. Vite warned about Zod annotations, IWSDK source maps and large chunks.

## Next chat · The Fallen Log
Continue Sporeway from current origin/main. Read AGENTS.md and this handoff. Work only in src/games/sporeway/ on a fresh branch. Implement and test a focused first-level polish pass. Preserve wall order 250, the locked wall, passthrough, quiet pacing and every existing route. Leave publication for explicit approval.

1. Prioritise hand contact. Try a low one-hand lift, add and release the other hand, then interrupt tracking briefly. Check for a jump in yaw or grip offset and for unintended snaps. Let a Scout board a tilted palm, turn the wrist slowly and approach the far sill. Keep the supporting foot and its shadow on the palm through the last step. Add regression tests for reproduced failures.
2. Polish the Scout's performance. From above and beside the bridge, check both eyes stay readable under the brim, straps sit against the body, planted feet hold and the lead toe tap visibly meets the bark. Align the creak and a small local flex with contact. Keep the followers' reactions staggered and the last wave legible.
3. Finish the room illusion. Check both portals from a child's height, at grazing angles and on the way back. Look for daylight below the stream, clipping foliage, detached supports and competing highlights. Use warm lanterns and the final arrival to guide attention. Keep distant detail within the headset budget.

Use available Quest feedback first. If hardware is unavailable, implement the strongest reproducible fixes, state what remains unverified and give a short headset checklist. Follow repository test tiers and report measured results. Avoid new levels, menus and unrelated refactors.
