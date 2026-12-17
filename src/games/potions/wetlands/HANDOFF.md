# The wizard’s window and spring valley

The original wetlands handoff on `potions/secret-wetlands-handoff` at `7ff7ca6` supplied the starting point for the journey. Only the daylight valley is active. Keep the row of distant trees and the space above the lake quiet. No people.

## Scene

- `create-wetlands.js` owns a single group under the game stage. Cull at the opening. Dispose the shared buffers, instanced lamps, painting texture and materials on exit.
- `../lily-fit.js` supplies the aperture for both the per-eye clip in `sky.js` and the solid mouldings in `../wizard-window.js`. The visible portal is arched. The wall and Home positions are unchanged.
- `sky.js` samples the new `../art/spring-valley.webp` painting on the far side of the lake. The water shader uses the same horizon and moving reflection. The sky gradient is available during loading. No reflection camera, shadow map or bloom.
- `banks.js` draws the sloping meadow, stream, rocks, grass and wild lotuses as one mesh. The same gust travels through the grass and canopy. `meadow.js` also anchors the room vines in the banks. Convert those points through the scenery scale before joining the runners in wall metres.
- `wetlandFit` in `passage.js` places the berth on the right. The real courier flies from the trees to collect a vial and returns to mist after delivery. Its path and the handoff use wall metres. The skiff uses scenery coordinates. Fit the route to stage depth once so the boat retains parallax.
- `paint.js` shares hull geometry with the broken reflection. The glow batch uploads only the moving lamp and vial ranges on voyages. The foreground lotus pool is separate from the lake and receives every pour at the centre of the sill.

## Delivery

Eight settled matching doses make one vial. The existing courier plucks at 6.5 seconds and arrives at 14.5 seconds of flight. Only `finale.js` delivery passes the colour and job ID to the skiff. Undo can recall the current trip by ID. The demo bird and demo clock are gone.

The boat waits 0.74 seconds, follows the channel for 16.25 seconds, disappears in mist and returns empty by 20.1 seconds. The rack never waits for a boat. Check the minimum interval between arrivals if the harvest clocks change.

See [the game handoff](../HANDOFF.md) and [release checks](../CHECKS.md) for deployment, tests and Quest follow-up.
