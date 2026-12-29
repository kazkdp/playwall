# Monster Munch • Tiny Town

- Branch `codex/monster-munch-tiny-town`, based on `6609255`. Previous game available there.
- Keep ID `munch`, title Monster Munch, order 110, original colour, lazy load and PlayWall exit.
- `index.js` is the small locomotive preview. `game.js` implements create/update/dispose and numeric debug state.
- Group contains the two painted landscape layers and moving train in `diorama.js`. Mask 0x80 yields to pwClip.
- Room entity mirrors group.matrixWorld. Wall metres, +Z toward player, Y up. Floor comes from XRPlane or space().floorY.
- `pit.js` stamps 0xc0 after opaque toys, then draws the tapered well and lip. Toy shader clips below-floor sightlines.
- `room.js` reads PlayWall planes and bounded XRMesh corners. The solver fits one rectangle to clear floor.
- The layout can rotate 90 degrees. Furniture and the wall stay excluded. No tabletops or depth occlusion required.
- Recheck every 1.28 s. Keep a valid layout, refit the same pieces if newly blocked, wait if no safe fit.
- `steering.js` uses existing SDK hand/controller rays. Continuous floor targeting has no fixed grab target.
- Reject slopes under 0.105. Allow 85 ms settling and 190 ms ownership grace. Grid detours only outside the town.
- `town.js` places seeded sites, starter marbles, arch by a clear edge and two loops sampled in `routes.js`.
- Normal start diameter 28 cm. Radii in toy units start at min(0.14 / scale, 0.214) and grow to 0.435.
- `simulation.js` owns all parts and reactions. Narrow toys fit end first. Each completed fall scores once internally.
- Cars brake at broken roads. The locomotive pulls trailing cars along the spline. Interruptions leave edible loose cars.
- Break the footing to tip the crane, a leg to roll the wheel, or a slab to release the house and roof.
- The rocket struggles once, then falls or lands spent. Clearing the last major pieces enables debris cleanup.
- All gone → burp, confetti, reset after 1.42 s. No feeding, tier gates, hand grabs, power-ups or extra worlds.
- `toys.js` builds centimetre-scale models. `renderer.js` packs parts into instanced shape pools and swaps out eaten slots.
- Reuse GPU resources between rounds. `audio.js` lazily makes seven positioned voices with no music transport.
- PlaySystem disposes the clipped group. Game dispose disconnects audio and frees the room group and SDK entity.

## Checks
- `node --test tests/munch.test.js` passed 27/27, including geometry, steering, cascades, delayed scan and lifecycle.
- Node sweep cleared three towns and entered round four, 139–142 pieces, 16 meshes and 10 materials throughout.
- Peak 13 concurrent falls and 37 effect/tether instances. Mean desktop update with stats ~0.42 ms over 3,435 steps.
- Two internal desktop WebGL samples during development measured 14–16 calls and 53,224–55,436 triangles, game only.
- `npm run build` passed. Rollup warned about Zod annotations, IWSDK sourcemaps and chunk size.
- Vite IWER in system Chromium passed via remote.dispatch. Direct pose assignment had timed out.
- Final pass opened via __open, ate 1 with controller and reached 16 with hands, __home, reopened at 0, __home.
- No page or frame errors. jsDelivr certificate failures and 404s occurred. SDK hand/controller visuals unverified.
- These are desktop and emulator results only. No physical Quest test, stereo comfort or headset FPS measurement.

## Next Quest checks
1. Try either hand seated and standing. Test first bite, room corners, tracking loss and handoff in scanned and unscanned rooms.
2. Check floor alignment, depth and clipping by the sofa. Try train nose/middle, broken bridge, crane, wheel and rocket.
3. Clear twice. Pull home during a fall and during reset. Check silence, reopen, and profile frame time under load.
