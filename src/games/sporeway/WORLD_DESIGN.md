# Designing Sporeway worlds

Aim for a miniature place you can imagine exploring at a traveller’s height. Give each bank its own reason to be there. Keep the real crossing easy to see and reach.

## Kas's direction (2026-12-31), above everything below

- Large structures stay large, in the background. The foreground is only the part you touch.
- The environment is the doors and the houses. No water wheels or other contraptions, they look weird.
- Start from what three.js draws best, then invent the world around it.
- Fuller. If it is dandelions, go massive. Put the effort into light, air, wind and subtlety.

The Lily Ocean (crossings 1–5) and Honeycomb Heights (6–10) are made this way. The other two still hold a mill, a workshop and cottages from before.

### What the Lily Ocean showed
- Skies computed per pixel along the view ray feel endless and stay sharp. A dome with a painting does not.
- One smooth spiral, one petal and one leaf, repeated from hand size to five metres, look richer than many small props.
- Still water doubles everything above it for the cost of drawing the tall things twice. Leave open water for it.
- A cut below the waterline gives the lower half of the window something to find.
- Bright pink takes over quickly. Keep the shadows teal and let one warm light mark the door.
- Keep the sky dark and let only the rings, the lit side of the giants and the sun be bright. The first pass was pastel all over and nothing glowed. Giants lit from one side look far bigger than full discs.
- A second giant half hidden behind the forest makes the first one look larger.
- Crowd the big things. Each great leaf now brings a younger leaf and a bud from the same root.
- Close up, dew on the pads and light running along the veins at night do more than extra geometry.
- Life in the deep: a manta and her calf circle under the window. They read well there because they are near and dark water is behind them.
- Tried and removed: flying rays across the planet. At that size they read as dirt.

### What Honeycomb Heights showed
- Cells traced in the shader beat modelled ones. Parallax inside a flat surface gives thousands of rooms, each with a floor, a back wall and somebody's shadow, for one smooth shape.
- Repeat one thing at every distance. The same comb is a doorway at 20 cm, a curtain at 3 m and a city in the haze at 10 m.
- Light from behind does the work. Honey glows where the sun pools behind it and goes dark under the boughs. Evenly lit it looked like plastic.
- Keep honey gold all the way through. Red in the thick parts looked like meat.
- Let limbs run on into haze and another tree. Seen from the side, anything that just ends at the window edge gives the set away.
- Lit windows need neighbours: lamps in loose groups look lived in, evenly scattered ones look like noise.

## What the five Quest views taught us
Seen in the Lantern Grove, which Honeycomb Heights has replaced. The lessons still hold.

| View | What to carry forward |
| --- | --- |
| Both banks across the room | The open room makes the crossing feel daring. Keep that gap, the hands and the tiny silhouettes clear. Concentrate detail inside the banks. |
| Red mushroom seen head-on | The cap and gills read beautifully. Below them the eye jumps from a big bright landing and bare stem straight to hazy giants. The small plants sit below that gap. Give the middle distance something to follow at eye level. |
| Village from across the room | The amber doorway is legible even at a distance. Small windows and rails give the giant mushroom a familiar scale. Let the brightest inhabited spot mark the goal. |
| Village up close | The eye can climb from the doorway around the stem, across the sagging bridge and up the terraced homes. A pocket of cool green behind the ropes makes the curve visible. Preserve these quiet gaps. |
| Village from the side | The stair, lower window and balcony come into view as other homes disappear behind the stem. Reward a lean with a discovery. Give major forms sides, undersides and convincing supports. |

The old village arranged twelve cottages on six ledges. What mattered was how it connected objects across height and depth. Even with the travellers standing still, you can tell where someone lives and how they get home.

## Build the next world in this order

1. **Give each bank a job.** Describe where the party sets out and what welcomes them home. Share a plant family, light direction and weather. Let the two silhouettes differ.
2. **Block in the view with simple shapes.** Stack a close lip, a distinctive landmark, an offset cluster partway back and a soft horizon. Step the cluster both upwards and away. Overlap a few forms at the edges so the habitat appears to continue beyond the opening.
3. **Connect the layers.** Trace one line by eye from the landing into the scene. A curling root, arching stem, worn trail or string of lanterns can do the work of a village bridge. Keep scenic routes behind the opening and visually distinct from the playable timber.
4. **Show scale twice.** Use an enormous familiar form such as a seed head or a blade with dew. Add a traveller-sized detail such as a handrail, step or little bundle beside it. Repeat the motif in loose groups at different ages, tilts and distances.
5. **Ground the scene.** Carry roots and broken ledges down to the floor. Let moss spill over some edges and expose rock under others. Darken contact points under overhangs and at stem bases. Soften the landing’s bright rings and let its edges grow into the bank. Keep the walking surface level, clear and readable at the surveyed height.
6. **Direct the light.** Give upward faces a common wash of sun and sheltered faces cooler shade. Reserve warm pools for places the travellers use. Check the little caps against the landing and the doorway against the stem. A bright sky or deck can steal attention from both.
7. **Choose one sign of life.** Let a gust travel between banks, lift a few seeds or bend the tallest stems in sequence. Keep movement close to the banks. Leave the space above the crossing clear so players can spot a falling traveller.

## Keep the crossing within reach

Set both ledges to the same surveyed height once. The first and last nodes of every crossing have zero vertical offset. Keep changes of slope inside the route, including the spiral, seesaws and flower lifts. While celebrating, retire the timber and leave the platforms in place.

Give each loose piece its own reachable resting place and enough space for fingertips on a compact rack. Grip at the visible wood or leaf, carry it from that point and release over the socket. Check both the silhouette and the actual pickup position after changing a piece’s profile.

The playable ledge extends farther inwards than outwards from the walking lane. Leave room to set down a traveller beside the queue and walk back in. The landing lights should follow the highest supported surface below a held cap. Keep gaps under the spring flights open.

## Give arrivals somewhere to go

Credit the rescue 18 cm beyond the glass. Keep the traveller at full size and continue the same stride until their backpack has passed behind the inner wall. The lantern tree and belfry fall into shade. The comb hall and the roost fill with amber light. Seal the underside as well as the sides so a low view cannot see the last step.

The first three arrivals in each valley keep their cap, size and luggage throughout the session. They emerge from a covered walk, pause to face the player, wave in turn and head back under cover. The first outing starts 1.4 seconds after the third rescue. Measure each step along the same planks the scenery uses. Keep the rail below eye level and the walkers behind the glass.

| World | Where to look |
| --- | --- |
| Lily Ocean | They ride the dugout canoe round the lotus and wave from the open water. |
| Honeycomb Heights | They ride a bumblebee round the combs and wave as it passes the glass. |
| Bluebell Hollow | Look through the gap beside the belfry, above the water. |
| Dandelion Meadow | The party descends the sagging bridge from the seed roost toward the lofts. |

## Time, weather and village life

Each valley has five connected periods of light. The simulation advances the sky with time at the crossing and the proportion of travellers delivered. The last few seconds of celebration take the sky to the next period. A player who takes longer to build still gets to see the finish. A new valley changes its sky behind the transition veil.

| Valley | Crossing sequence | What to watch and hear |
| --- | --- | --- |
| Lily Ocean | Dusk, nightfall, stars, a shower, dawn | The giant in the water, rain rings, glowing plankton where the wind passes, light in the leaf veins and falling stars after dark, a manta and her calf, slow swells, drips and a far whale |
| Honeycomb Heights | Afternoon, rain, gold, dusk, lantern night | Sun fingers through the boughs, pools of light sliding over the honey, slow drips, more windows lit each time somebody gets home. Listen for the bumblebee, then night insects. |
| Bluebell Hollow | Twilight, moonrise, rain, clearing skies, starlight | Ripples, reflected light, flexing petals, water beating against the paddles, frogs and a brass bell on arrival |
| Dandelion Meadow | Morning, bright sun, breeze, golden hour, sunset | Staggered grass ridges, seed filaments glowing against the light, stronger wind in the grass and a final wash of gold |

Use the six shared boundaries per valley in daylight.js for changes to the sky. The light and weather values also drive the travelling party, timber, shadows, rain, mist and spatial audio. Keep the golden socket markers legible in the darkest part of each world. The simulated mist lives on opaque surfaces. The moving shadows use the existing flat contact meshes.

The first rescue lights a home. Three start the village walk, five bring chimney smoke and ten occupy more homes. Finishing the first crossing lights the village for the rest of the session, including replay. Room-scale scenery stays behind the stencil and the floor stays fixed.

## Spend the Quest budget where a head turn reveals it

- Use real depth for silhouettes, intersections and nearby details that move against each other as the player leans. Use simpler profiles, softer contrast and haze for distant repetitions.
- Group static surfaces with `Clay` in `craft.js`. Reuse the mipmapped noise in `moss.js`, vertex shading and local colour gradients for surface variation, contact shade and warm spill. Avoid a light or draw call per window.
- Preserve the landmark, middle layer and route on low quality. Thin tiny filaments, secondary foliage and drifting effects first. Check fine lines for shimmer and overlapping translucent surfaces for fill cost.
- The original isolated mono views cost 5 draws and 54,287 triangles on departure, 7 and 72,204 on arrival. Use these as comparison points only. Check sustained stereo frame time on Quest with the full party and hands present.

## Applying the lessons

**Both banks · ground contact.** In `grove-floor.js` a dark continuous bank backs overlapping rock courses. Turf follows each rock’s actual contour. Ground roots, streaks of moss on the supports and shadow under the shelf soften the boundary with the real floor. Check the full reveal from a low eye position for gaps and coplanar faces.

## Bluebell Hollow · crossings 11–15

**Why the change.** The old hollow used a smaller fallback window. Its cabin and bridge were legible, but the ground stopped in midair and most bluebells were hidden at the sides. Extend both banks to the floor. Keep the water below the path and the strongest flower silhouettes against open sky.

**Moonwater mill.** Follow the timber sluice down to the wheel and the pool of pink water lilies. The wheel turns with the shared wind. The drying loft above has a wraparound gallery and a stair to the departure pier. Keep the stair clear of the narrowest right-hand lane. The approach has to stay level through the full 710 mm queue.

**Belfry.** A warm passage under the clock leads into the village. The clock hand turns, the brass bell swings on each delivery and the cottage windows brighten as the party arrives. Seven houses are linked by sagging rope walks. Use the shared homeward.js path for the settlers and the planks under their feet. Measure both from the fixed sill and mirror them together.

**From below.** Real six-lobed bells flare out around gold stamens. Small sprays emerge among the rocks and roots beside a narrow overflow. Keep all the recessed geometry behind the glass and fit the foreground to the available sill depth. Water reflections and splashes use opaque surfaces. The low setting keeps the wheel, belfry, walks and main flowers, trimming distant foliage and fireflies.

## Dandelion Meadow · crossings 16–20

**Pollen post.** The queue passes the workshop under the giant golden bloom. Follow the wheel, pollen baskets and folded canopy up to the laundry, lookout and homes in the leaves. A hanging basket travels between the counter and the roots. Keep the flower tilted toward the room so a low eye sees the curled tips and bracts.

**Seed roost.** Leave cool air behind the great white head so the missing wedge and raised amber sockets stand out. The door in the green stalk opens onto a wraparound gallery. Follow the bridges to four terraces of lofts, leaf roofs and flower boxes. The first arrival lights the loft windows. Halfway through each party the neighbours come outside. A bird rustles the plants and sends them back in. The final delivery sends a band of gold across the clearing.

**Underfoot.** A lantern hangs below the lip. The fixed lip and shelf meet at Z=0 above a planted taproot. Keep the slope behind the room stones low enough to hide the cut from a sideways lean. Uneven ledges, forked roots, hanging moss and flowers in the cracks share a batch. Fit their depth to the sill on short surveys. Contact shade at the floor, backlit leaves and distant shafts use the existing surface shaders.

**Follow the wind.** A gust every 18 s moves from distant grass through the flowers to the nearest leaves. The roost follows 1.1 s later. Each large head has twelve detachable seeds. Six ride the wind, two lift after a nearby fall and four join the celebration. Three from the post can drift over the crossing toward the roost. They fade near the eyes and tracked hands. Keep the rescue parachutes independent.

**Filaments.** A golden-angle spiral places 213 potential seeds on each main head. Each cup has 19 forked spokes, with variable length, tint and curl across the head. Use screen derivatives to average fine strands at a distance. Keep shafts soft as they turn edge on. One transparent draw per bank holds the shafts, cups and nuts. The three room seeds reuse the post buffers and transforms in a short second draw during flight. Reduce secondary foliage first at low quality.

**Inspection.** Checked the banks in mono WebGL at adult and child heights, across the room, from below and at about ±55°. The mirrored low setting kept both landmarks. During a gust, eight frames of 0.45 mm camera steps gave 54 sharp red-channel changes near the head and two at a distance, down from 587 and 28 before filtering. The threshold was 80 out of 255 at 0.62 and 1.94 m from the glass. Check shimmer, flight comfort and sustained stereo frame time on a physical Quest 3.

## Before calling a world finished

Look from the room centre, straight into each bank, low down and obliquely from both sides. Repeat with the lane mirrored and different initial eye heights. Can you see where to put a hand, where the party is going, what holds the scenery up and what is revealed by leaning? If a view feels empty, check the middle distance and the ground contact first.
