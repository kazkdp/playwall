# Glassvine Valley

The player looks down through the glass at the receiving leaf and into a low sunlit river valley. Keep the near bank low, the bend open on the right and the glass silhouettes easy to see. No house or waterfall.

## Scene

- `create-wetlands.js` owns the scenery under the wall stage. Cull at the opening and dispose the shared buffers, lamps, texture and materials on exit. `../glassvine-fit.js` supplies the same arched aperture as `../wizard-window.js`.
- `meadow.js` describes the near ground in wall metres. The stalk enters the meadow and reaches `soilPoint` inside the lower left bank. That point anchors the bellflowers, both returning shoots and a short light on the soil. The grassy edge may cross the wall only at the floor.
- `course.js` describes channel centre and half width by depth in miniature units. `banks.js` draws the shelf, bridge, banks and planting together, plus a depth-writing water ribbon. The clock moves the highlights, never the shoreline. Slope and meadow grass share the room wind.
- `sky.js` clips scenery per eye and uses only the distant portion of `../art/spring-valley.webp`. Keep the lake out of view. `paint.js` projects the skiff reflection onto the water without another camera.
- `wetlandFit` in `passage.js` converts between scenery units and wall metres. Fit the courier to the same perch as the vial loop. The hull waits broadside on the right and turns onto the river tangent after handoff. The same course leads the empty boat back.

## Delivery

Eight settled matching doses make one vial. The existing courier plucks at 6.5 seconds and arrives at 14.5 seconds of flight. Only `finale.js` delivery passes the colour and job ID to the skiff. Undo can recall the current trip by ID.

The boat waits 0.74 seconds, follows the channel for 16.25 seconds, disappears in mist and returns empty by 20.1 seconds. The rack never waits for a boat. Check the minimum interval between arrivals if the harvest clocks change.

See [the game handoff](../HANDOFF.md) and [release checks](../CHECKS.md) for deployment, tests and Quest follow-up.
