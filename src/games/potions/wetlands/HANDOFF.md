# Glassvine Valley

The player looks down through the glass at the Heart and into a low river valley at golden twilight. Keep the near bank low, the bend open on the right and the glass silhouettes easy to see. No house or waterfall.

## Scene

- `create-wetlands.js` owns the scenery under the wall stage. Cull at the opening and dispose the shared buffers, lamps, three paintings, water detail texture and materials on exit. `../glassvine-fit.js` supplies the same arched aperture as `../wizard-window.js`.
- `meadow.js` describes the near ground in wall metres. The stalk enters the meadow and reaches `soilPoint` inside the lower left bank. That point anchors the bellflowers, both returning shoots and a short light on the soil. The grassy edge may cross the wall only at the floor.
- `lanterns.js` adds folded fronds and hanging bells to the terrain draw. The shoot leaves the soil and follows the turf to the measured shoreline. The water carries its colour across to the left bank. The bell wave reaches the far end 1.14 seconds after soil contact. Keep both dose timestamps during overlaps.
- The first six completed deliveries light pairs of bridge bells from the ends inwards. Read the actual reversible stock from `finale.js`. Keep the boat and bird independent of the effect.
- `course.js` runs from outside the left edge, round the near meadow, through the berth and under the stone arch. It samples distance along the course in wall metres for the skiff. At the 1.5 m square the berth remains 1.81 m behind the opening. The bridge centre is 3.40 m back with the deck crest about 42 cm above the floor.
- `banks.js` intersects the near turf with the water, seats foliage on the ground triangles and closes the far bank beyond the turn. Keep the water edges under both banks. Only the narrow floor verge can skip aperture clipping. Multisample interpolation at the sill can give the bank a positive Z. `crossing.js` builds ledges, planted slopes, cypresses and the arch. `pigment.js` bakes contact shade and applies the same haze to ground and trees. These share one indexed draw.
- `sky.js` clips scenery per eye. The first usable wall-local head pose frames `art/sunset-pass.webp` once. Keep the angular projection stationary. Continue the lateral slopes with horizontal mirrored wrapping, with a fade before the central peaks recur. Keep this painting off the ground so the tree bases stay attached on a lean. The sun position drives a broken strip of gold on the water for each eye. Only the Heart reuses the painting as a lens.
- `art/wild-meadow.webp` covers sloping ground and the floor lip. `art/riverbank.webp` packs stone, foliage and river in equal horizontal strips from the top down. Preserve the UV margins between bands. All three are original generated watercolour and gouache-style textures sampled in display space. Keep per-texture loading substitutes and mipmaps.
- `river.js` fixes the painted bed to the channel. `water-detail.js` makes one 128² RG8 tile with mipmaps on entry. Red holds stationary pebble relief. Green carries two sets of glints. Subtract phase from the distance coordinate so glints move away from the player with the loaded skiff.
- Reflect the bridge by extending each eye ray through the surface to the crossing plane and using the arch profile from `course.js`. The hull matrix drives soft contact on the water. `paint.js` projects the skiff reflection without another camera.
- `wetlandFit` in `passage.js` converts between scenery units and wall metres. Fit the courier to the same perch as the vial loop. The hull waits broadside on the right and turns onto the river tangent after handoff. The same course leads the empty boat back.

## Delivery

Eight settled matching doses make one vial. The existing courier plucks at 6.5 seconds and arrives at 14.5 seconds of flight. Only `finale.js` delivery passes the colour and job ID to the skiff. Undo can recall the current trip by ID.

The boat waits 0.74 seconds, follows the channel for 16.25 seconds, disappears in mist and returns empty by 20.1 seconds. The rack never waits for a boat. Check the minimum interval between arrivals if the harvest clocks change.

See [the game handoff](../HANDOFF.md) and [release checks](../CHECKS.md) for deployment, tests and Quest follow-up.
