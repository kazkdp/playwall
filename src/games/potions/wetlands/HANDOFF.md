# The Apothecary’s Secret Wetlands

Kas supplied the background on `potions/secret-wetlands-handoff` at `7ff7ca6`. The current scene restores the `b8f0041a8443` scenery and delivery code over the intact oak from `9568206d63fd`. The earlier bent tree is retired. Kas requested removal of the entire cave, including the stone rim. Keep the sky and water quiet. No people.

## Scene

- `create-wetlands.js` owns a single group under the game stage. The wall bounds cull the group’s draws when looking away. Dispose the shared buffers, instanced lamps, generated sky and all materials on exit.
- `sky.js` paints twilight once at 2048 × 512 using the prototype’s original drawing coordinates. The opening quad shades sky and water per eye at far depth. Banks, lights, reflections and wake use the same aperture in local coordinates. Keep the same session, wall lock and Home.
- `banks.js` builds the dim houses, trees, reeds, flowers and timber post. `paint.js` batches the banks and submits a reduced reflection index over the same vertex buffers. The glow batch uploads only the moving lamp and vial ranges on voyages. No reflection camera, shadow map or bloom.
- `wetlandFit` in `passage.js` places the berth in open water to the right of the floating glass. The mooring post is closer to the right edge. Posts and thick reeds stay away from the sailing route. The courier flies across the top of the play area and descends on the right. The bird, its feet and the flight spline use wall metres. The skiff and post draw in scaled scenery coordinates. Keep the loop and post tests when changing the fit.
- `../bank-oak.js` scales the entire PP15 master and hollow uniformly on the left. Preserve the rooted vine network, Home pull lane and canopy. A slow or failed oak download leaves the water visible behind the procedural tree.

## Delivery

Eight settled matching doses make one vial. The existing courier plucks at 6.5 seconds and arrives at 14.5 seconds of flight. Only `finale.js` delivery passes the colour and job ID to the skiff. Undo can recall the current trip by ID. The demo bird and demo clock are gone.

The boat waits 0.74 seconds, follows the channel for 16.25 seconds, disappears in mist and returns empty by 20.1 seconds. The rack never waits for a boat. Check the minimum interval between arrivals if the harvest clocks change.

See [the game handoff](../HANDOFF.md) and [release checks](../CHECKS.md) for deployment, tests and Quest follow-up.
