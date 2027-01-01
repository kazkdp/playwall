# Designing Sporeway worlds

Aim for a miniature place you can imagine exploring at a traveller’s height. Give each bank its own reason to be there. Keep the real crossing easy to see and reach.

## Kas's direction (2026-12-31), above everything below

- Large structures stay large, in the background. The foreground is only the part you touch.
- The environment is the doors and the houses. No water wheels or other contraptions, they look weird.
- Start from what three.js draws best, then invent the world around it.
- Fuller. If it is dandelions, go massive. Put the effort into light, air, wind and subtlety.

The Lily Ocean, Honeycomb Heights, Bluebell Hollow, Dandelion Meadow, the Lantern Grove and Frostlight Lake are all made this way. The world changes after every crossing, in that order.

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

### Platforms and doors, the parts seen every time (Kas, 2027-01-01)
From the second pass over the Lily Ocean. Kas: these must be high quality, never a lifeless grey slab, and may be smaller or thinner.
- Make the ledge one living thing with a thin edge, a raised rim on the sides and a round end. Look for cuts at the back corners and under it. Keep the walking lane exactly flat and the footprint unchanged, because bridges and dropped mushrooms depend on it.
- Give the surface relief in the shader: work out the slope between two veins (or planks, or cells) and tilt the normal by it. Light then moves over it as you lean, for no triangles.
- Show a low eye something underneath. Small children look at the belly of the ledge, so it gets its own ribs and colour.
- Mark the way with a trace of use, such as settled pollen. Keep it fine: big specks look like confetti.
- Look through the open door, from straight on and from the side. Here the hall had holes, petals cut through it and the door went grey once open. Light the inside of each leaf from the hall.
- A door frame needs a frame: a ring of small petals, then a bead, then the hall. The same surface at a smaller size is enough.
- Layered leaves must share one curve with an offset, or the short ones cut through the tall ones.
- Windows drawn as plain bright dots look like fried eggs. A thin dark frame, a cross bar and a gradient make them windows.
- Patterns that zigzag along one line come from a closed `grid`: its last column squeezes the whole pattern into one cell. Pass `false`, go once round and put the seam where nobody looks.
- Check the view at a seated child's height too (`survey` lowers the ledge). Anything measured from the floor can end up in the wrong place.

### What Honeycomb Heights showed
- Cells traced in the shader beat modelled ones. Parallax inside a flat surface gives thousands of rooms, each with a floor, a back wall and somebody's shadow, for one smooth shape.
- Repeat one thing at every distance. The same comb is a doorway at 20 cm, a curtain at 3 m and a city in the haze at 10 m.
- Light from behind does the work. Honey glows where the sun pools behind it and goes dark under the boughs. Evenly lit it looked like plastic.
- Keep honey gold all the way through. Red in the thick parts looked like meat.
- Let limbs run on into haze and another tree. Seen from the side, anything that just ends at the window edge gives the set away.
- Lit windows need neighbours: lamps in loose groups look lived in, evenly scattered ones look like noise.

From the second pass (2027-01-01):
- Cut the platform from the same stuff as the world. Plain wax looked like cardboard; the comb cells laid flat in it, pale where feet pass and full of honey at the sides, made it part of the hive.
- Honey falls as a broad sheet looked like planed timber. A few round ropes, wide at the bough and thin below, read as honey at once.
- Anything that fades into the distance must fade into the real backdrop, mist pattern included. Fading to one flat colour left ghost outlines of the trunks.
- Where a limb meets a trunk, let it swell. A plain tube looks cut off.
- Round a big bright shape with a shadow side. That also brings its brightness down without making it dull.
- A frame round a door: a fat roll, a string of pearls, a thin lip, then a lined hall with a second door at the back. Keep pearls clear of both rolls, half sunk they look like insects.

### What Bluebell Hollow showed
- One good flower is a whole world. The same six-petal bell is a flower in the turf, a lamp overhead and the door the party walks out of.
- Thin things with a light inside beat painted houses. Petals and bulb skin glow amber in the middle and stay blue or rose at the rim. Dim the surface where the lamp burns, or it turns to pastel.
- Let the ground fall away behind the path and climb again. The far slope faces the player, so a carpet of flowers reads as endless. Mist in the dip hides where detail thins out.
- Real small flowers with real stems, sorted near to far, look fuller than any texture. Beyond 5 m three cones on a stem are enough.
- The cut through the turf gives the lower half of the window its own place: roots, lit bulbs, glowing caps.
- Tried and removed: a furry dormouse and pale moths. Both looked like cut-outs beside the plants.

From the second pass (2027-01-01):
- The platform was a green leaf on green turf and read as a plank. A petal of the same flower as the door stands out from the grass and belongs to the world.
- Dark wavy lines turn any surface into wood. For petals and skin keep veins straight, soft and low in contrast, with one broad dark stripe down the middle.
- Look where the sun or moon actually stands, at every visit, and clear the tall plants in front of it. The moon was always there, hidden behind three giants. A few small flowers across its face make it look huge.
- Fill the gap under a thin platform: let the ground swell up to it and give the free end something to rest on.
- A door in a contrasting colour (blue in amber) is found at once from across the room.
- Inside a shader branch `fwidth` breaks at the edge of the branch and draws dashes. Take it before the `if`.
- Little glowing things as beads show their corners. A flat disc turned to the eye, bright in the middle, is rounder and a third of the cost.
- Drawing near things first made the view faster to draw even with a few more triangles in it.

### What Dandelion Meadow showed
- A dandelion clock is a sphere the shader fills with fine hairs, front and back, on a Fibonacci spiral. It costs six triangles, so it can be as big as a house and there can be forty.
- Lines thinner than a pixel must fade into their average, and sooner near the edge of the sphere where they crowd together. Otherwise they sparkle.
- See-through globes only glow against a darker sky. The first pass had a pale sky and they vanished.
- Roll off only the brightest light. Bending the whole range turned everything grey.
- Put the sun low behind the plants. Stalks, leaves and petals all light up from the back, and the shade underneath stays deep green.
- Stand the plants on the real floor and let the path run at the height of their heads. Looking down through the stalks makes them feel like trees.
- A reward you can see growing: the home is a bud, and the flower on top opens a little for everyone who gets there.
- Numbers passed to a pixel arrive slightly off. Keep whole numbers away from the edge before `floor()`, or the picture breaks up into dots.

From the second pass (2027-01-01):
- The platform, the way out and the path between them are one plant: a hollow stalk, split and unrolled. Its curled edges (a spiral in the cross-section, each upper point with a partner below) show the curl at the cut front.
- Dropped mushrooms land up to 22.5 cm either side of the platform's middle. Keep raised rims outside that, and let them shrink away before the hall.
- Put the world's own sign on the surface. Parachute stars, drawn in the shader and worn away where feet pass, say dandelion at once. Different sizes, or they look printed.
- A pale door with a round window in a green house is found at once. Tiny clocks round its frame light up with each arrival.
- Edges lit in orange turned the bud into a drawing. Shade under each scale gives depth, and the glow belongs in the evening.
- Leaves looked folded from card until each tooth got a slow swell, a point hanging back and a sharp cut behind it.
- Towards the sun let only the hairs burn and keep the down between them clear, or all the clocks melt into one white cloud.
- A pattern round a tube: count there and back again (`round`) and no seam can show, closed or not.
- Inside and outside of a hollow thing must lean with the wind together, or one pokes through the other.
- `hoop` and `hall` in garden.js give any arched home a frame and a lamplit hall.

### What the Lantern Grove showed
- Kas missed this world after it was replaced, so its outlook is the rule: warm caps, moss, round amber windows, homes stacked up a hillside.
- It was the clock, the shelter, the luggage and the covered passage that looked weird. Without them, with the same mushroom at every size, it became far richer for fewer triangles.
- Doors and windows drawn in the shader let a whole valley be inhabited. Somebody's shadow in a few of them is enough.
- A hillside in steps shows every house. On a smooth slope they hide each other.
- Leave one gap to the sky and put the sun in it. Filled from side to side the forest looked like a wall.
- Keep haze teal and only the air round the sun orange. Orange haze everywhere washed the red caps out.
- Small blue caps glow nicely at night, but by day they must be duller than the travellers.

From the second pass (2027-01-01):
- The platform looked sawn from wood because its rings were dark, wide and all over. Keep zones to the outer few centimetres, leave the middle plain velvet, and add one thin band in the opposite colour (teal in all that orange).
- Lobes along the edge, one behind the other, stop a long ledge from being a plank. Moss and a few caps fit in the notches.
- Work out distance from the edge per pixel from two numbers, side and front. Zones then run round the corners without kinks.
- At night a warm surface under blue light is grey. Give it lamps, and add their pools in the shader from the same list that places them.
- A pattern that leans on the vertex grid bends wherever the grid does. Pass the true angle round a stem, and move only the points beside the door.
- An angle that jumps from a whole turn to zero left a crack all the way up the stem. Wrap it before using its size.
- Something should live in every plain wall: two lit windows, roots and stones turned the brown cut into a burrow.
- Look for the sun in the picture. It was behind the houses at every visit.
- On slopes, take texture coordinates that grow along the slope. Ours cancelled out and smeared.

### What Frostlight Lake showed
- Real bent light makes ice. Each flat facet looks up the sky along its own bent ray, so crystals flash and change with every step, for a few dozen triangles each.
- Warm light at the root and cold light at the tip. Amber in the foot of a crystal, northern lights in its point, and it looks lit from inside.
- A smooth dome with a lamp in it looked like a clay pot. Laid in blocks, each leaning a little, it became an igloo at once.
- Northern lights need a dark sky round them and a smooth hem. Noise in the hem drew zigzag mountains.
- Cracks that hang down into clear ice give it a metre of depth. Look the same picture up again at two depths.
- Keep snow dim and blue. White snow pulls the eye off the bridge.
- Cost is in the pixels. Draw near things first, and give reflections a cheaper sky.

From the second pass (2027-01-01):
- The platform was grey snow on grey snow. A pane of the lake's own clear ice, with cracks hanging down into it, belongs to the world, and the travellers stand out on it. Polish it where feet pass and let the lit door shine in it.
- Frost ferns (`etched`) grow in from every edge for no triangles. Fade them early when a pixel gets wide, or they turn into a comb.
- Snow goes only on the outer 2.5 cm of each side, beyond where anything can land.
- An amber house needs a cold door. Blue staves in a frame of clear ice blocks, with a lit round window, are found at once. A snowflake's twigs must point outwards and stay open. Joined up they are a spider's web.
- Amber over blue turns to peach and mud. Darken the ice first where the lamp burns, then add the light.
- Everybody who gets home goes about inside as a shadow on the wall.
- A tunnel can be one flat disc: follow the ray down a round passage in the shader. Keep its lanterns far apart, close ribs look like stairs.
- Reflections: far ones first, and no ferns. Theirs looked like roots and made the snow float.
- A falling flake that is moved away point by point gets drawn out into a thread. Let it lie flat instead.

## What the five Quest views taught us
Seen in the first Lantern Grove. The lessons still hold.

| View | What to carry forward |
| --- | --- |
| Both banks across the room | The open room makes the crossing feel daring. Keep that gap, the hands and the tiny silhouettes clear. Concentrate detail inside the banks. |
| Red mushroom seen head-on | The cap and gills read beautifully. Below them the eye jumps from a big bright landing and bare stem straight to hazy giants. The small plants sit below that gap. Give the middle distance something to follow at eye level. |
| Village from across the room | The amber doorway is legible even at a distance. Small windows and rails give the giant mushroom a familiar scale. Let the brightest inhabited spot mark the goal. |
| Village up close | The eye can climb from the doorway around the stem, across the sagging bridge and up the terraced homes. A pocket of cool green behind the ropes makes the curve visible. Preserve these quiet gaps. |
| Village from the side | The stair, lower window and balcony come into view as other homes disappear behind the stem. Reward a lean with a discovery. Give major forms sides, undersides and convincing supports. |

What mattered most was how objects connected across height and depth. Even with the travellers standing still, you could tell where someone lives and how they get home.

## Build the next world in this order

1. **Give each bank a job.** Describe where the party sets out and what welcomes them home. Share a plant family, light direction and weather. Let the two silhouettes differ.
2. **Block in the view with simple shapes.** Stack a close lip, a distinctive landmark, an offset cluster partway back and a soft horizon. Step the cluster both upwards and away. Overlap a few forms at the edges so the habitat appears to continue beyond the opening.
3. **Connect the layers.** Trace one line by eye from the landing into the scene. A curling root, arching stem, worn trail or hanging limb can do that work. Keep scenic routes behind the opening and visually distinct from the playable timber.
4. **Show scale twice.** Use an enormous familiar form such as a seed head or a blade with dew. Add a traveller-sized detail such as a doorway, a lit window or a little bundle beside it. Repeat the motif in loose groups at different ages, tilts and distances.
5. **Ground the scene.** Carry roots and broken ledges down to the floor. Let moss spill over some edges and expose rock under others. Darken contact points under overhangs and at stem bases. Soften the landing’s bright rings and let its edges grow into the bank. Keep the walking surface level, clear and readable at the surveyed height.
6. **Direct the light.** Give upward faces a common wash of sun and sheltered faces cooler shade. Reserve warm pools for places the travellers use. Check the little caps against the landing and the doorway against the stem. A bright sky or deck can steal attention from both.
7. **Choose one sign of life.** Let a gust travel between banks, lift a few seeds or bend the tallest stems in sequence. Keep movement close to the banks. Leave the space above the crossing clear so players can spot a falling traveller.

## Keep the crossing within reach

Set both ledges to the same surveyed height once. The first and last nodes of every crossing have zero vertical offset. Keep changes of slope inside the route, including flower and toadstool platforms. While celebrating, retire the timber and leave the platforms in place.

Give each loose piece its own reachable resting place and enough space for fingertips on a compact rack. Grip at the visible wood or leaf, carry it from that point and release over the socket. Check both the silhouette and the actual pickup position after changing a piece’s profile.

The playable ledge extends farther inwards than outwards from the walking lane. Leave room to set down a traveller beside the queue and walk back in. The landing lights should follow the highest supported surface below a held cap.

## Give arrivals somewhere to go

Credit the rescue 18 cm beyond the glass. Keep the traveller at full size and continue the same stride until their backpack has passed behind the inner wall. The comb hall, the bulb and the bud fill with amber light. Seal the underside as well as the sides so a low view cannot see the last step.

The first three arrivals in each valley keep their cap, size and luggage throughout the session. Something from their world carries them past, and they wave. Keep the riders behind the glass.

| World | Where to look |
| --- | --- |
| Lily Ocean | They sail off in a boat with a lotus petal for a sail, wave as they pass, and fade into the haze. |
| Honeycomb Heights | Nothing carries them for now. The bumblebee was removed (Kas, 2027-01-01). |
| Bluebell Hollow | They ride a snail round the turf beside the bulb, one on top of its shell. |
| Dandelion Meadow | They sink out of the sky under three seeds, drift past the bud and are lifted away again. |
| Lantern Grove | They stroll out over the rope walk with lanterns in hand, stop to wave and go back in. |
| Frostlight Lake | They skate out from behind the ice home in single file, wave, and glide away between the crystals. |

## Time, weather and lamps

Each valley has five connected periods of light, shared out over its three or four visits. The other valleys lie between two visits. The simulation advances the sky with time at the crossing and the proportion of travellers delivered. The last few seconds of celebration take the sky to the next period. A player who takes longer to build still gets to see the finish. The next valley changes the sky behind the transition veil.

| Valley | Periods in order | What to watch and hear |
| --- | --- | --- |
| Lily Ocean | Dusk, nightfall, stars, a shower, dawn | The giant in the water, rain rings, glowing plankton where the wind passes, light in the leaf veins and falling stars after dark, a manta and her calf, slow swells, drips and a far whale |
| Honeycomb Heights | Afternoon, rain, gold, dusk, lantern night | Sun fingers through the boughs, pools of light sliding over the honey, slow drips, more windows lit each time somebody gets home. Listen for the night insects. |
| Bluebell Hollow | Rose dusk, moonrise, rain, clearing skies, starlight | A huge moon climbing out of the flowers, mist sliding through the valley, wind crossing the carpet in waves, more bells lit each time somebody gets home. Every arrival rings them. Frogs and tiny far bells. |
| Dandelion Meadow | Morning, bright sun, breeze, golden hour, sunset | Giant clocks lit from behind, gusts that cross the silver down and carry seeds over the crossing, more lamps in the clocks and a wider flower for each arrival, then the sun going down behind them under the first stars |
| Lantern Grove | Sunset, dusk, lantern night, rain, morning | The sun going down between the caps, strings of paper lanterns swinging, windows lighting one by one, gills glowing under a thin moon, mist in the valley. Insects and tiny bells. |
| Frostlight Lake | Last embers, long night, rose dawn | Curtains of northern light that brighten when somebody gets home, more crystals lit from the root, a narwhal passing under the ice and its shadow above, loose snow snaking over the lake in a gust, the ice singing far off |

Use the six shared boundaries per valley in daylight.js for changes to the sky. The light and weather values also drive the travelling party, timber, shadows, rain, mist and spatial audio. Keep the golden socket markers legible in the darkest part of each world. The simulated mist lives on opaque surfaces. The moving shadows use the existing flat contact meshes.

Every rescue wakes more lamps, up to twelve. The first three arrivals come back for a ride. Finishing the first crossing in a valley keeps all its lamps lit for the rest of the session, including replay. Room-scale scenery stays behind the stencil and the floor stays fixed.

## Spend the Quest budget where a head turn reveals it

- Use real depth for silhouettes, intersections and nearby details that move against each other as the player leans. Use simpler profiles, softer contrast and haze for distant repetitions.
- Grow a world in short steps and ready its shaders while the game loads (see woodland.js and later.js), so arriving there never stops the picture.
- Group static surfaces with `Clay` in `craft.js`. Reuse the `cloudy` noise picture, vertex shading and local colour gradients for surface variation, contact shade and warm spill. Avoid a light or draw call per window.
- Preserve the landmark, middle layer and route on low quality. Thin tiny filaments, secondary foliage and drifting effects first. Check fine lines for shimmer and overlapping translucent surfaces for fill cost.
- A bank costs 75-157k triangles today and only the one the player faces is drawn. Check sustained stereo frame time on Quest with the full party and hands present.

## Before calling a world finished

Look from the room centre, straight into each bank, low down and obliquely from both sides. Repeat with the lane mirrored and different initial eye heights. Can you see where to put a hand, where the party is going, what holds the scenery up and what is revealed by leaning? If a view feels empty, check the middle distance and the ground contact first.
