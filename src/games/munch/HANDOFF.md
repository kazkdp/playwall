# Monster Munch • Tiny Town

- Branch `codex/monster-munch-tiny-town`. The previous game is in main's history at e6ce6db.
- Preserve ID munch, title Monster Munch, order 110, colour, lazy loading, PlayWall input and exit.
- index.js holds a light locomotive preview. game.js implements create/update/dispose and debug state.
- diorama.js owns painted landscape layers and moving viaduct train in the clipped group. Mask 0x80 yields to pwClip.
- Free entity follows group.matrixWorld. Wall metres, +Z toward viewer, +Y up. Floor from XRPlane or space().floorY.
- pit.js stamps 0xc0 after opaque toys. A stretched well and shader clip below-floor sightlines through the same ellipse.
- room.js fits a rotatable rectangle to clear floor, avoiding the wall, XRPlane furniture and bounded XRMesh footprints.
- Recheck every 1.28 s. Preserve a valid layout, refit the same objects if blocked and wait if there is no safe fit.
- Optional cable to a flat table/desk plane 32–90 cm high within 1.04 m of the arch. Biting the arch reels in the parcels.
- Boxes alone never enable the cable. The basket stays at the arch without a suitable surface. No required elevated targets.
- steering.js projects either SDK ray. Reject slopes under 0.105. Settle for 85 ms, hold ownership for 190 ms.
- Freeze on loss. Only resume immediately for the same hand within 65 ms and 12 cm. Controllers have optional pulses.
- town.js rotates railway, fair, orchard and works layouts in one world. Reduced traffic in small rooms.
- Normal initial diameter 28 cm. Toy radii start at min(0.14 / scale, 0.214) and grow to 0.435 with consumed mass.
- routes.js intersects sampled splines. Gates stop queues. A removed barrier lets traffic surge for 1.35 s before roads peel.
- simulation.js owns each item and its cargo once. Intercept a train or cut a rail. Bite a barrier or a bakery delivery.
- Wheel rolls into other sites, crane tips into its frame, slab releases walls and roof. Rocket fires once and comes down.
- Fire engine extends its ladder. Mixer spills gumballs, tower spills water. Remaining crumbs converge after the last major.
- All gone → burp, confetti, restart after 1.42 s. No feeding, tier gates, grabbing, power-ups or extra worlds.
- toys.js uses centimetres. renderer.js batches by shape, packs out eaten slots, and reuses GPU resources between rounds.
- audio.js lazily positions seven voices. Dispose releases audio, room meshes and SDK entity. PlaySystem owns clipped art.

## Checks
- 33/33 game tests passed, covering clearances, scans, tracking, crossings, cascades, retries, round resets and disposal.
- Scripted desktop sweep cleared three towns and entered round four (198–210 pieces, 18 meshes and 11 materials).
- Peak 16 simultaneous falls and 37 transient instances. 3,446 updates averaged ~1.41 ms with stats under local load.
- Two internal desktop WebGL samples showed 17 calls, 73,466 and 74,398 triangles in the game-only view.
- Vite IWER in system Chromium passed. Controller bite, switch to hands, 4 consumed, Home, reopen at 0, Home.
- No page or frame errors observed. jsDelivr certificate errors and 404s occurred. SDK model appearance unverified.
- Production build passed with Zod annotation, IWSDK sourcemap and chunk size warnings.
- First full run failed the folder contract. Fixed icon signature and read existing IWSDK entities inside the game.
- Final npm test passed 705/705. The emulator pass preceded those integration fixes. No physical Quest measurements.

## Next Quest checks
1. Test seated and standing, both hands, brief tracking loss, controller haptics and a first bite from across the room.
2. Check real floor alignment, arch beside furniture and optional cable. Compare the engine, middle wagon and barrier.
3. Clear twice, exit mid-collapse and reopen. Check audio, comfort, draw cost and frame times in stereo.
