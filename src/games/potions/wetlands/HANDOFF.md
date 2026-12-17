# Glassvine Valley

The player looks down through the glass at the receiving leaf and into a low sunlit river valley. Keep the near bank low, the bend open on the right and the glass silhouettes easy to see. No house or waterfall.

## Scene

- `create-wetlands.js` owns the scenery under the wall stage. Cull at the opening and dispose the shared buffers, lamps, three textures and materials on exit. `../glassvine-fit.js` supplies the same arched aperture as `../wizard-window.js`.
- `meadow.js` describes the near ground in wall metres. The stalk enters the meadow and reaches `soilPoint` inside the lower left bank. That point anchors the bellflowers, both returning shoots and a short light on the soil. The grassy edge may cross the wall only at the floor.
- `course.js` fits one S-bend through the berth, stone arch and exit. It samples distance along the course in wall metres for the skiff. At the 1.5 m square the berth remains 1.81 m behind the opening. The bridge centre is 3.40 m back with the deck crest about 42 cm above the floor.
- `banks.js` shapes both banks and the foreground. `crossing.js` builds ledges, planted slopes, cypresses and the arched bridge. `pigment.js` binds the artwork and bakes contact shade into the terrain. These share one indexed draw. The clock moves grass and highlights independently of the shoreline.
- `sky.js` clips scenery per eye. The first usable wall-local head pose frames `art/blue-pass.webp` once. Keep both eyes on one stationary painting and project the same rays through the far bank to soften the join. No water in this image.
- `art/wild-meadow.webp` covers sloping ground and the floor lip. `art/riverbank.webp` packs stone, foliage and river in equal horizontal strips from the top down. Preserve the UV margins between bands. All three are original generated watercolour and gouache-style textures sampled in display space. Keep per-texture loading substitutes and mipmaps.
- `river.js` draws the channel from the bank stations with a small ripple in the painted water. `paint.js` projects the skiff reflection onto the water without another camera.
- `wetlandFit` in `passage.js` converts between scenery units and wall metres. Fit the courier to the same perch as the vial loop. The hull waits broadside on the right and turns onto the river tangent after handoff. The same course leads the empty boat back.

## Delivery

Eight settled matching doses make one vial. The existing courier plucks at 6.5 seconds and arrives at 14.5 seconds of flight. Only `finale.js` delivery passes the colour and job ID to the skiff. Undo can recall the current trip by ID.

The boat waits 0.74 seconds, follows the channel for 16.25 seconds, disappears in mist and returns empty by 20.1 seconds. The rack never waits for a boat. Check the minimum interval between arrivals if the harvest clocks change.

See [the game handoff](../HANDOFF.md) and [release checks](../CHECKS.md) for deployment, tests and Quest follow-up.
