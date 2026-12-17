# The Apothecary’s Secret Wetlands

Kas supplied the background on `potions/secret-wetlands-handoff` at `7ff7ca6`. The current scene keeps the water, banks and courier route. The foreground tree and the entire wooden surround are retired. Leave open water and quiet sky behind the glass. No people.

## Scene

- `create-wetlands.js` owns a single group under the game stage. The wall bounds cull the group’s draws when looking away. Dispose the shared buffers, instanced lamps, generated sky and all materials on exit.
- `sky.js` paints twilight once at 2048 × 512 using the prototype’s original drawing coordinates. The opening quad shades sky and water per eye at far depth. Banks, lights, reflections and wake use the same aperture in local coordinates. Keep the same session, wall lock and Home.
- `banks.js` builds the dim houses, trees, reeds and flowers. `paint.js` batches the banks and submits a reduced reflection index over the same vertex buffers. The glow batch uploads only the moving lamp and vial ranges on voyages. No reflection camera, shadow map or bloom.
- `wetlandFit` in `passage.js` places the berth in open water to the right of the floating glass. The near mooring post and resting courier are gone. The courier flies out of the trees above the far bank, collects a vial and circles back into mist after delivery. Its flight and the handoff use wall metres. The boat draws in scaled scenery coordinates.
- `../lily-fit.js` positions the receiving flower on the near left bank. The pool and both reed beds share the fitted water level. Keep the impact and ripple aligned on a lean by converting water intersections to wall metres before measuring distance. The vines cross the opening into the room, keeping the Home pull lane clear.

## Delivery

Eight settled matching doses make one vial. The existing courier plucks at 6.5 seconds and arrives at 14.5 seconds of flight. Only `finale.js` delivery passes the colour and job ID to the skiff. Undo can recall the current trip by ID. The demo bird and demo clock are gone.

The boat waits 0.74 seconds, follows the channel for 16.25 seconds, disappears in mist and returns empty by 20.1 seconds. The rack never waits for a boat. Check the minimum interval between arrivals if the harvest clocks change.

See [the game handoff](../HANDOFF.md) and [release checks](../CHECKS.md) for deployment, tests and Quest follow-up.
