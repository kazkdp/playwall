# PEEK! · hide-and-seek across worlds

Game folder only. Keep the hub, other games and Little Railway unchanged.
Run node --test src/games/peek/*.test.js and npm run build. Use IWER for XR changes.
IWER stereo entry, both side turns, withdrawal and hand contact passed locally. Physical Quest retest pending.

## Build plan and implemented pieces
1. index.js registers a lazy room game with a custom wall portrait, order 224.
2. game.js closes the launch hex, hides the wall outline and leaves the home ring in PlayWall's care.
3. Peek pops out, waves, covers his eyes, vanishes in sparks and starts a search.
4. placement.js fits up to ten staggered openings of different widths and heights. Keep the first close, then spread them over clear routes to the scan limits. Positions stay fixed within an expedition.
5. Check the scan box, individual wall and floor edges (1 m centre clearance) and furniture. In compact mode reach or point and pinch to open a stationary window.
6. fracture.js shares the reserved stencil bit 0x80. One selected opening writes it. Other seams use a cheap moving film.
7. The mask expands behind the near plane. Both eyes share a centred approach latch adapted from the Sunstone Mine at 447256f.
8. Only a centred approach within 43 cm starts opening. A 30 cm lean limit and a neck offset for turns govern the exit. Covers are recessed another 27 cm. Check the route through the 55.8 cm tag depth.
9. scenery.js uses one mesh of vertex-coloured props and an analytical painted sky and floor. Only the chosen scene draws.
10. The ten themes are Palm Cay, Firefly Hollow, Moonrise, Buttercup Hill, Cloud Sea, First Snow, Toadstool Wood, Painted Mesa, Coral Garden and Crown Keep.
11. The intro prepares compact geometries over several frames. The game frees cached sheets and PlayWall frees the active tree.
12. aviator.js builds the Ear-Flyer in one skinned mesh with 6,662 triangles and 27 joints. Six joints per ear. Keep the drawn proportions at game scale.
    aviator-paint.js draws the 2K expression atlas. peek.js drives the wingbeats, eyes and hand contacts and frees the skeleton. No external models.
13. sound.js uses the SDK listener for positional squeaks. Inspected cracks dim when attention moves on.
14. Every round keeps its hiding place across visits. Peek glances out, ducks, emerges and waits for a tag.
15. Direct contact, short reach and pinch or controller aim all use PlayWall samples. The moving target needs a per-frame distance test.
16. A successful tag releases the mask and starts a victory hop. The next target is drawn only from unsealed gates.

17. clues.js batches themed flecks for the room and paw prints in the occupied world. The second trail follows the dash.
18. hunt.js stores the original side, reaction and timers across visits. Every other ordinary hunt allows one dodge. Never move the final tag away.
19. The first three tricks are ear pulling, sticking out his tongue, and sneezing. scenery.js uses coverId to shake only the occupied prop.
20. escape.js sends Peek into a hat in passthrough on hunt 4 and then every 5–6 hunts. Use a remote tag on surfaces, otherwise reuse another gate or the checked approach for widely spaced openings. Skip if none fit.

21. Expeditions start at five gates, grow by one up to ten and respect actual capacity. Re-scan on entry to the reward and for the next expedition. Reuse the ten fracture meshes.
22. Each catch seals a gate with a star. After every second catch with gates left, Peek flies to the next one with a glints.js wake. No midair tags.
23. The last seal triggers the finale and a golden portal. nest.js draws the loft and session souvenirs in one batch. Switch its stencil on entry and exit.
24. High-five Peek in the loft to continue. A held reach must release first. deal() prioritises uncollected worlds, including in a single-window room.

## Next checks
1. On headset try a room with a diagonal wall and a tight space. Check the path to every gate and the compact hand cue.
2. On Quest verify both eyes at the threshold, ear clearance at the rim, palm contact, sound direction and play space. Scanned boxes cannot guarantee clearance.
3. Check the fourth hunt, flight visibility, golden loft, hand release, return to six gates and sustained frame time.
