# Designing Sporeway worlds

Kas chose the **Lantern Grove arrival village** on crossings 6–10 as the visual benchmark. Aim for a miniature place you can imagine exploring at a traveller’s height. Give each bank its own reason to be there. Keep the real crossing easy to see and reach.

## What the five Quest views taught us

| View | What to carry forward |
| --- | --- |
| Both banks across the room | The open room makes the crossing feel daring. Keep that gap, the hands and the tiny silhouettes clear. Concentrate detail inside the banks. |
| Red mushroom seen head-on | The cap and gills read beautifully. Below them the eye jumps from a big bright landing and bare stem straight to hazy giants. The small plants sit below that gap. Give the middle distance something to follow at eye level. |
| Village from across the room | The amber doorway is legible even at a distance. Small windows and rails give the giant mushroom a familiar scale. Let the brightest inhabited spot mark the goal. |
| Village up close | The eye can climb from the doorway around the stem, across the sagging bridge and up the terraced homes. A pocket of cool green behind the ropes makes the curve visible. Preserve these quiet gaps. |
| Village from the side | The stair, lower window and balcony come into view as other homes disappear behind the stem. Reward a lean with a discovery. Give major forms sides, undersides and convincing supports. |

Before the station pass, the departure already had 31 background mushrooms in `giant-caps.js` (`towers`). The village in `acorn-village.js` arranges twelve cottages on six ledges. The important difference is how the village connects objects across height and depth. Even with the travellers standing still, you can tell where someone lives and how they get home.

## Build the next world in this order

1. **Give each bank a job.** Describe where the party sets out and what welcomes them home. Share a plant family, light direction and weather. Let the two silhouettes differ.
2. **Block in the view with simple shapes.** Stack a close lip, a distinctive landmark, an offset cluster partway back and a soft horizon. Step the cluster both upwards and away. Overlap a few forms at the edges so the habitat appears to continue beyond the opening.
3. **Connect the layers.** Trace one line by eye from the landing into the scene. A curling root, arching stem, worn trail or string of lanterns can do the work of a village bridge. Keep scenic routes behind the opening and visually distinct from the playable timber.
4. **Show scale twice.** Use an enormous familiar form such as a seed head or a blade with dew. Add a traveller-sized detail such as a handrail, step or little bundle beside it. Repeat the motif in loose groups at different ages, tilts and distances.
5. **Ground the scene.** Carry roots and broken ledges down to the floor. Let moss spill over some edges and expose rock under others. Darken contact points under overhangs and at stem bases. Soften the landing’s bright rings and let its edges grow into the bank. Keep the walking surface level, clear and readable at both lift extremes.
6. **Direct the light.** Give upward faces a common wash of sun and sheltered faces cooler shade. Reserve warm pools for places the travellers use. Check the little caps against the landing and the doorway against the stem. A bright sky or deck can steal attention from both.
7. **Choose one sign of life.** Let a gust travel between banks, lift a few seeds or bend the tallest stems in sequence. Leave still areas so players can spot a falling traveller.

## Spend the Quest budget where a head turn reveals it

- Use real depth for silhouettes, intersections and nearby details that move against each other as the player leans. Use simpler profiles, softer contrast and haze for distant repetitions.
- Group static surfaces with `Clay` in `craft.js`. Reuse the mipmapped noise in `moss.js`, vertex shading and local colour gradients for surface variation, contact shade and warm spill. Avoid a light or draw call per window.
- Preserve the landmark, middle layer and route on low quality. Thin tiny filaments, secondary foliage and drifting effects first. Check fine lines for shimmer and overlapping translucent surfaces for fill cost.
- The original isolated mono views cost 5 draws and 54,287 triangles on departure, 7 and 72,204 on arrival. Use these as comparison points only. Check sustained stereo frame time on Quest with the full party and hands present.

## Applying the lessons

**Lantern Grove · gathering station.** The red giant now carries a clock above a folded-leaf shelter. The queue, waiting ledge and upper lookout give the eye three heights to explore. A bench, packs and lanterns tell the departure story. Frame oblique views with oversized blades, dew and a dandelion. Let the sky silhouette the cap and keep a cool teal gap behind the warm lights. Check the view at about 55° as well as straight on. The visible sky changes with eye position, so use the legibility of the travellers and landmarks to judge the spacing.

**Both banks · ground contact.** In `grove-floor.js` a dark continuous bank backs overlapping rock courses. Turf follows each rock’s actual contour. Ground roots, streaks of moss on the supports and shadow under the shelf soften the boundary with the real floor. Check the full reveal from a low eye position for gaps and coplanar faces.

## Dandelion Meadow · crossings 16–20

**Pollen post.** The queue leads past baskets of golden pollen under a folded leaf. A loose seed has caught on the eave. Follow the diagonal walk to the counter, the stair to the upper house, then the sagging span across the back of the clearing. Keep the giant golden flower tilted toward the room so a low eye sees the curled tips as well as the green bracts. A pale seed head on the other shoulder introduces the destination.

**Seed roost.** The lit door sits in a hollow green stalk. A wraparound gallery links two bridges, with a stair and a low window on the side hidden from a straight view. Eight little houses occupy four root terraces. Their pleated roofs repeat the folds of the leaves. Leave a teal gap behind the white head so the missing wedge and ochre centre read against the sky. Keep sunlight higher than the seed head.

**Underfoot.** The moving lip and shelf share the grove profile and meet at Z=0. The taproot opens out below them and its foot stays planted. The first row of soil slopes down behind the moss cap so leaning sideways cannot expose a tall flat cut. The rock courses, descending roots and tiny yellow flowers share a room batch. Fit its depth to the sill even on compact surveys.

**Follow the wind.** The continuous 18 s gust bends the scapes, leaves, dew and seed heads together. Six loose seeds lift in sequence, carrying a small brown nut beneath each cup. The far bank follows 1.1 s later. The small umbrellas echo the rescue mechanic. They remain inside the windows to keep the hand space quiet.

**Filaments.** A golden-angle spiral distributes up to 198 seed sites on a near head. One transparent draw per bank contains the tapered shafts, shallow cups and flying seeds. Each cup carries 24 radial fibres. Screen derivatives blend them toward their average coverage at a distance. Keep the petals, leaf ribs, houses and ground opaque. Thin secondary rosettes first at low quality.

**Inspection.** In isolated mono WebGL the near head stayed legible at adult and child heights, at about ±55°, across the room and from under the landings. The mirrored low setting kept both landmarks. A short subpixel motion check sampled the seed layer at 0.62 and 1.94 m from the glass. Mean frame-to-frame red changes were 1.44 and 1.11 on a 255-point scale. Check fine shafts and stereo comfort on Quest before treating this as a hardware result.

## Before calling a world finished

Look from the room centre, straight into each bank, low down and obliquely from both sides. Repeat with the lane mirrored and the docks high and low. Can you see where to put a hand, where the party is going, what holds the scenery up and what is revealed by leaning? If a view feels empty, check the middle distance and the ground contact first.
