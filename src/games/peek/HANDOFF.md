# PEEK! · hide-and-seek across worlds

Game folder only. Keep the hub, other games and Little Railway unchanged.
Run node --test src/games/peek/peek.test.js and npm run build. Use IWER for XR changes.
Hardware and emulator verification remain pending.

## Build plan and implemented pieces
1. index.js registers a lazy room game with a custom wall portrait, order 224.
2. game.js closes the launch hex, hides the wall outline and leaves the home ring in PlayWall's care.
3. Peek pops out, waves, covers his eyes, vanishes in sparks and starts a search.
4. hunt.js places up to ten inward-facing fractures from the initial head in stage metres.
5. Reject approaches outside the scan box and near supplied furniture. Missing or inadequate space gives three stationary windows.
6. fracture.js shares the reserved stencil bit 0x80. One selected opening writes it. Other seams use a cheap moving film.
7. The mask expands behind the near plane. Both eyes share a centred approach latch adapted from the Sunstone Mine at 447256f.
8. A short lean enables the surrounding scene. Pulling back, exiting sideways, exceeding 16 cm or losing pose cancels immersion.
9. scenery.js uses one mesh of vertex-coloured props and an analytical painted sky and floor. Only the chosen scene draws.
10. The ten themes are Palm Cay, Firefly Hollow, Moonrise, Buttercup Hill, Cloud Sea, First Snow, Toadstool Wood, Painted Mesa, Coral Garden and Crown Keep.
11. The intro prepares compact geometries over several frames. The game frees cached sheets and PlayWall frees the active tree.
12. peek.js poses an instanced plush, including ears, eye highlights, paws, eyebrows, squash and tail. No external models.
13. sound.js uses the SDK listener for positional squeaks. Inspected cracks dim when attention moves on.
14. Every round keeps its hiding place across visits. Peek glances out, ducks, emerges and waits for a tag.
15. Direct contact, short reach and pinch or controller aim all use PlayWall samples. The moving target needs a per-frame distance test.
16. A successful tag releases the mask and starts a victory hop. A new round avoids the most recent opening.

## Next checks
1. IWER with head and both hands, especially a rotated wall, seam at oblique angles, loss of tracking and reopening.
2. On Quest verify both eyes at the threshold, rim clipping, hand depth, sound direction and play space. Scanned boxes cannot guarantee clearance.
3. Check long-session frame time, draw calls, repeat launches, ring exit during surround and compact play before release.
