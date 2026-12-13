# Windroot II · The last post above the clouds

## Job for the headless Blender artist

Rebuild the single Windroot island for Little Railway. Work from Windroot-Starter.blend and guides.json. Inspect previous/Centre.png, previous/Ticket.png, previous/Roots.png and Windroot-Arrival.jpg first. These document the problems. Use previous/*.py as editable construction sources after review. Put your revised modules and build.py beside the starter. Make original artwork. Use no characters, film frames, copied buildings, logos or external textures in the asset. The two WebP files show the actual ambient colours, for comparison only.

**A mail stop run by one person, high enough that the wind never stops.** At dusk, one patched signal flag says the post is still open. The ancient tree has bent over the roof. Through an opening in its leaves, amber light grazes the clock and catches a brass mail slot. The tree roots have grown around an old lamp under the cliff. The green locomotive must read clearly against a quiet band behind it. Keep the existing rail alignment, scale, four lantern sockets, two window overlays, beacon and gameplay. Build the island only. The game owns both gates, bridges, track lights, cloud layers, dock, porters, effects and moving train.

### What to take from the film research

These are observations from individual frames, not a universal studio palette. Study the relationships and invent new shapes. Frame numbers are file suffixes in [this public stills index](https://github.com/ChrolloKyber/ghibli-wallpapers/tree/39b6ced2a07a04b550ca5c2d6ef2bed8e4f90d11). The job is fully specified below even if offline.

| Visual study | Decision for Windroot |
|---|---|
| From Up on Poppy Hill 04, 22, 25 | A small flag breaks the sky. A lamp grazes the underside of an eave. Use a single mast and let a narrow band of warm plaster reveal where the light lands. |
| Castle in the Sky 11, 17, 25 | A fine sunlit edge, heavy cool cliff shadow, roots crossing old surfaces. Interrupt the island's straight grassy horizon and let sky show between roots. |
| Arrietty 16, 24, 31 | Climbing leaves interrupt masonry. Aged tile edges, damp shade and little touches of colour indicate scale. Grow ivy from a specific crack around the terrace support. |
| Spirited Away 19, 23 | A single small destination in open air. Repeated red lights appear as one restrained rhythm against dark architecture. Keep the existing string and vary the four tree lamps. |
| My Neighbor Totoro 03, 13 | Protect large, quiet shadow shapes. The little square of warm interior light has to work even when the rest is cool. |
| Kiki's Delivery Service 09, 04 | Window light falls in a designed shape across a staircase or floor. Bake one interrupted sun patch across the path, ending under the overhang. |
| Howl's Moving Castle 01, 10 | Rich mechanical detail and open landscape have different densities. Concentrate hardware around the hatch and beacon clasp. Let the rest breathe. |

### First pass · silhouette and staging

Block in the three major shapes before painting. Render flat grey from all three starter cameras at 48 mm. Check at 320 px wide. Iterate until tree, depot and hanging seed each have their own contour. Use the fixed 0.38 m side offsets. The current crown reads as a single cushion and the island as an inverted cone. Preserve the station locations while changing both profiles substantially.

- **Tree.** Sketch a bent trunk with a broad flared base and a long elbow facing right. Fork twice into unequal limbs. Make a sky hole at least 45 × 28 mm between the upper sprays and a second smaller notch opening right. Keep clear sky over the chimney. Use three uneven foliage shelves with 20–30 overlapping lobes. Construct torn contours from folded, tapered leaf sprays with clustered pointed tips. Put the finest cuts on the upper-left backlit edge. Scatter 60–100 small groups of paired leaves along the perimeter and at branch tips. Mix front, side and oblique orientations for stereo. Texture the internal masses with painted clusters of five to nine brush marks in three values. Leave the lowest third mostly dark. Replacing displaced icospheres with higher subdivision icospheres fails this pass.
- **Island.** Start with a broken ledge on the left, a shadowed cleft below the dock and a receding right shoulder. Vary exposed strata thickness from 18 to 70 mm. Break the smooth lip with undercut turf, pale rock planes, roots and hanging grass. Give each root a directional taper and split. Leave at least two real gaps through the root cage, visible from below. Show one warm reflected edge on the underside beside a cool purple contact shadow. Retain the seed's negative space and make a purposeful bronze repair clasp. Do not hide errors behind a black underside.
- **Station.** Retain the clock and two apertures. Raise the far roof corner slightly, break the long roof edge with four uneven ridge caps and a bent rain gutter. Make a visible layer of rafter ends, pale limewash, faded blue-green joinery and cut copper flashing. Put a little brass envelope slot under the clock, a rolled mail sack at the sheltered side and a cup on the sill. Check the arrival JPG since the cart and porters obscure the lower facade. Spend detail above that line.
- **Signal.** Fix a 5 mm tapered timber mast on the terrace near (0.302,0.302,0.040), top Z 0.305. Attach one faded vermilion swallowtail roughly 112 × 48 mm flowing toward +X. Model three broad twists, a lighter linen patch, indigo hem and an original cream split-seed emblem with a dark seam. One much shorter indigo tie below. Thread a curved halyard through a brass eye to a cleat. Reposition within the terrace if clearance requires. It should remain readable at thumbnail scale. Bend grass, loose ties and highest branch the same way. This is a static wind pose.
- **Four tree lanterns.** Retain exact centres below. Stagger two squat and two elongated profiles, diameters 25–32 mm. Each hangs by a real cord from a branch, with a tiny bent metal handle, dark lacquer rings, warm translucent-looking opaque paper and 3–5 painted ribs. Give one a repaired paper strip bearing the split-seed mark. Use cream centres fading to apricot and red ochre near the rings. Put a dim warm patch on nearby bark or leaf undersides. No extra light strings, flat glare discs or baked halos. Leave the larger lower beacon visually distinct.

### Second pass · paint, light and budget

The current file contains 15,473 triangles. The following are working allocations for this asset, not headset limits. Target 30–36k if it improves the contours. Stay under 40k, four opaque meshes with one material each, one shared 2048 square PNG, 12 MiB GLB. Spend roughly 12k on canopy and tree lamps, 12k on geology/roots/garden, 10k on depot/mast, 1k on luminous surfaces. Shift detail toward visible edges. Bake fine stitches, grain and leaf interiors. Use the remaining budget only where the silhouette benefits.

**Fix the atlas before the expensive bake.** The exported V1 covers 8.451% of the texture at pixel centres. Glass takes 3.833%, canopy 2.796%, roots 1.491% and depot 0.331%. The glass alone takes over eleven times the ticket office. The original area allocations described bounding rectangles. Most of the pixels inside them were wasted.

1. Replace previous/wr_materials.py's per-object Smart Project with seam-aware, joint packing. Create continuous strips for trunks, roof planes and roots. Place seams behind and underneath. Join small coplanar faces into larger charts before unwrap. Unwrap hard props separately. Average island scale, then bias the house front, silhouette sprays and clasp. Include only the four low meshes in a single packing session. Preserve one UV0 on each. Scale glass down heavily. Avoid projecting every leaf triangle separately.
2. Aim for 45–55% unique occupied pixels after packing. Require at least 36% total, 10% each tree and roots, 9% depot, measured against the entire sheet. Aim for 1–2% glass. Start at a measured 8 px between unrelated charts, 4 px dilation at 2048, wider at high-contrast boundaries. Inspect at 1024, 512 and 256. Increase padding locally if seams bleed. Check UV overlaps in Blender including tiny faces. The supplied Python audit samples texel centres and cannot certify subpixel gaps or distortion.
3. Before Cycles, export a disposable candidate with a blank 2048 PNG and run the audit. Resolve failures before baking. Keep the source and final UVs identical. Replace the placeholder texture for shipping. Use an asymmetric checker with text temporarily to check stretched UVs. Inspect the station clock and flag at half atlas size.
4. Paint large shadow shapes first. Place clustered leaf impressions and ragged sun flecks near the upper rim. On stone layer broad scumbled colour, interrupted narrow seams, lichen and occasional pale chips. Let garden growth cluster around water runoff. Use directional brushwork tied to the local surface. An isotropic Noise node over a solid fill will not produce this result.
5. Use the rig below. Render direct and bounced diffuse light with colour, plus separate emission for the lantern paper and seed. Use Cycles 32 samples for tests and 128–256 for final as needed. Keep guides and duplicate source meshes invisible to bake rays. Use a fresh active bake target per source material sharing the same image. Clear once per pass. Composite emission using a coverage mask in scene-linear space. Apply exactly one sRGB encode. Verify a linear 0.18 neutral patch saves near byte 118, then remove the patch. Check the PNG on the reimported unlit GLB. The game supplies dusk tint and lights the windows after delivery. Keep both panes dim on the bake.
6. For a colour proof, use the supplied sunset in a temporary composite only. Warm edges should be visible against both peach and violet clouds. Squint and check the first read is the locomotive lane, then the little lit hatch, then the pendant below. Vary the values of adjacent foliage groups until the branches separate in greyscale. Preserve quiet open sky left and right.

## What to return

- Windroot.glb, one self-contained glTF binary with static baked surfaces, in the coordinate frame below.
- Windroot-Source.blend with editable high and low meshes, hidden source collection, lighting rig, packed images, final meshes in LR_EXPORT. Keep the starter guides intact.
- build.py and any local source files necessary to reproduce it with one documented headless command. No absolute paths or online dependencies. Set deterministic seeds.
- fit-report.json from the included checker, bake settings, triangle counts, atlas dimensions and bytes, and a note about any deviation.
- Three 1600 × 1000 PNGs from Centre, Left and Right. Also give one unlit base colour inspection, one close view of the ticket window and a low angle of the roots. Use the actual exported model for at least the centre beauty shot.
- Include atlas-report.json and a contact sheet comparing previous and final silhouettes at 320 pixels.

## Fit contract • do this before sculpting

One Blender unit is one metre. Use Blender X right, Y away from the viewer, Z up. The viewer stands on negative Y. Origin (0,0,0) is railhead height at the middle of the platform. Do not recenter on a mesh bounding box. The station track runs right to left, curving toward the viewer at the right. The parked wagon centre is (0.011,0,0) at rail level. The locomotive centre is near (-0.286,0,0). Read the real guide, especially for the right corner.

The game adds translation and room scale once. GLB export with Y up maps Blender (X,Y,Z) into Three.js (X,Z,-Y). The game will position that origin at (0,0.180,-2.150) in rail coordinates. **Never apply that translation yourself.** Use no artificial perspective or lens corrections in geometry.

| Guide or region | Instruction |
|---|---|
| LR_EXPORT | Only final objects, all meshes, named LR_*, one material each. Apply transforms and modifiers, real geometry, no parents. All origins at (0,0,0). |
| GUIDES_NEVER_EXPORT | All guide geometry stays out of the export, shadows, light bakes and final renders. Hidden guides can be inspected using hide_set(False). |
| REPLACE_IslandTree and REPLACE_Depot | Existing in-game proxies. Supply the replacement for BOTH, including the roof, rear terrace, foliage, roots and beacon. |
| KEEP_Centreline | The real 27.4 m route, sampled at 10 mm. Do not include rails, ties or bridges. |
| KEEP_Vehicles | Conservative swept engine and wagon boxes around the asset. Keep everything outside, including branches, signs and hanging lanterns. Leave another 8–12 mm where possible. |
| KEEP_DockChestString | The retained front platform, luggage chest, support posts and string of paper lights. Do not duplicate. The game draws the two porters, gems, moving light, train, steam, fireflies and sky. |
| KEEP_Crew | Front unloading zone. X -0.116 to +0.195, Y -0.317 to -0.100, Z 0.040 to 0.215. Preserve open sight from viewer to cart. |
| Absolute bounds | Every final vertex must lie in X [-0.60,+0.54], Y [-0.40,+0.56], Z [-0.62,+0.60]. Do not fill the whole box. |
| Soil under track | Aim for Z -0.043 to -0.038 beneath sleepers. The conservative envelope starts at -0.030 relative to the rail. Follow the curved guide near the edges and cut back any conflicting soil. |

In Blender Python the visible guide collections and cameras can be read from bpy.data. The file guides.json contains Blender-space triangle soups named study, depot and dock, an ordered track array and oriented envelopes. Every eight-corner envelope uses corners numbered by binary bits for longitudinal end, lateral side and height, least significant bit for height. Use the data if you prefer to generate a fresh scene.

## Placement details for the island, tree and station

1. Lay out an asymmetric oval, centre (-0.028,+0.051,-0.045), approximate radii 0.46 and 0.38. Flatten its top under the rails. Let the back shoulder rise into a little garden, Z 0.015–0.055 outside keep-outs. Cut two shallow notches into the front edge where the dock posts land. Let grass overlap the stone with a curled lip. Avoid any circular plate edge.
2. Sculpt three to five overlapping outcrops, broad bevels 0.004–0.012. Expose blue-violet slate and ochre sandstone. Soften one edge of each ledge and break its opposite side. Put narrow cracks in paint. Reserve geometry for changes in silhouette. Give the left side more weight beneath the tree.
3. Narrow the rock to a crooked point around (-0.04,+0.065,-0.39). Wrap 4–6 hand-shaped roots 0.022–0.048 thick around the rock, splitting into finer strands. One root should disappear into a crevice and reappear below. No identical radial spokes. Use a beaten-brass strap, two buckles and a visible wood shim where the cradle was repaired.
4. Centre the suspended beacon at **(-0.028,+0.051,-0.476)**. Make a honey-coloured glass seed 0.078 wide × 0.145 tall. Place a slender oxidised copper cage around it, with three irregular ribs and a short drop finial. The game supplies the additive halo. Give the glass a painted highlight and bake its light on the roots immediately above. Keep it opaque.


- Root flare near (-0.178,+0.256,-0.042). Trunk width about 0.110 at bottom, 0.052 at fork. Draw a slightly crooked S with one scar, flared roots and a fork around Z 0.17. Build three main limbs and five thinner branches tapering naturally. Show actual negative space through the forks.
- Crown centre around (-0.205,+0.295,+0.347), overall width 0.49–0.56, depth about 0.34, highest leaf around Z 0.48. Keep the bottom above Z 0.235 near the train. Sweep the highest bough to the right. Paint shadows inside the crown in dark petrol with blue bounce and tips in olive, wheat and apricot. One autumn branch catches direct sun.
- Group the 20–30 smaller lobes into the three major shelves. Paint scalloped groups of leaves, cast pockets of shade onto lower sprays, then add a few silhouette leaves on short twigs. No stacked spheres, cone trees, camera-facing billboards or thousands of individual leaf planes. Use opaque folded sprays throughout.
- Hang four paper lanterns with their glow centres exactly at **(-0.353,0.205,0.164), (-0.260,0.176,0.203), (-0.133,0.202,0.152), (-0.052,0.256,0.206)**. Nominal body radius 0.014, height 0.030, varied as above. Draw 3–4 fine paper ribs in paint, weathered teal caps, short cords disappearing into real branch sockets. The game supplies these four halos. Check the retained light string at Y 0.135.
### Ticket office and rear terrace

- Study the REPLACE_Depot mesh. The building faces negative Y. Centre approximately (0.171,0.352,0.093). Give it a plaster and timber body about 0.14 wide, 0.095 deep, on a plank terrace centred at (0.212,0.254,0.035). Terrace top Z 0.040, width 0.216 and depth 0.288. Keep it clear of the bend. Support it with stone footings and short diagonal timber braces.
- Preserve two game-controlled warm window overlays. Centres **(0.128,0.298,0.099)** and **(0.214,0.298,0.099)**. Each is 0.021 wide × 0.035 high. Recess the dark pane to Y 0.300–0.302. No solid surface across either opening nearer than Y 0.299. Put frames and shutters outside the light rectangles.
- Build a steep asymmetrical gable, ridge along Y at X 0.171, peak around Z 0.215. Lift the outer eaves subtly. Paint staggered terracotta tiles using 4–5 variations. Model the ridge caps and visible lowest row only. Add a soot-stained brick chimney, copper flashing, one rain chain and a ceramic catch pot.
- Under the eave add a faded teal-and-cream canvas awning, round ivory clock about 0.039 diameter with readable dark hands, narrow ticket hatch, folded map and a brass bell hanging from a curved iron bracket. No readable text, brands or characters. Place the bell away from the two window overlays.
- At normal distance the roof, bright windows and clock must each read separately. The shadow under the eave and the warm colour bleeding from the hatch are more important than tiny hardware.

Use a short curving path of pale worn stones between the door and platform. Border it with 3–5 clusters of butter-yellow, coral and ivory wildflowers. Thicken the grass under the tree and leave the area around the track bare. Trail ivy over one edge, hanging 0.07–0.19 with decreasing leaf size. Group leaves into broad painted silhouettes. Place a single copper kettle and two cups by a bench. Catch the prevailing wind in a tied ribbon, slanting grass and the canopy. Keep the front-left view of the train clear.

## Colour and lighting recipe

These are sRGB paint swatches. Convert to linear when assigning Blender shader float colours. Layer these hues in directional strokes.

| Material | Shade | Local colour | Light |
|---|---|---|---|
| Tree | #193846 | #527744 | #EAC05F |
| Meadow | #335D52 | #8A9F4C | #E5C979 |
| Slate | #343047 | #716074 | #C29178 |
| Cedar | #392332 | #81402B | #CA8352 |
| Plaster | #9B7780 | #EDC992 | #FFE3AB |
| Roof | #73333A | #BA5537 | #F4985A |
| Copper | #18434A | #30706C | #F2B451 |
| Lantern | #B35625 | #FFB547 | #FFF2B9 |

1. The sun is behind and to the viewer's left. Match sundown.webp. The starter has an amber SUN at (-3,4,2.4) aimed at the origin, energy 2.6, angle 9 degrees, linear colour (1,0.584,0.30). This raises the key above the painted sun to show roof and canopy form. Keep long, soft shadows extending towards front-right. One matching highlight direction across every asset.
2. Cool sky SUN at (2,-3,4), energy 1.15, linear (0.58,0.68,1). Lavender world fill (0.22,0.245,0.42). For Cycles set a Background node with that colour, strength 0.45–0.7. Add one low, broad peach area bounce from below the front edge if the roots go black. Keep the sheltered side readable.
3. Bake soft amber spill. Start with physical-radius point lights of 0.015–0.025 m and 0.06–0.25 W each near the hanging lights, 0.15–0.55 W under the eave, and 0.35–0.9 W near the seed. Tune by rendering. Keep warm pools local to about 0.04–0.09 m. Place lights just outside opaque glass so they reach surfaces. Bake only a faint baseline on the dynamic window surrounds. No bloom, lens flare, black outlines, full-scene fog or painted-on steam.
4. Check the render in Standard with exposure 0, gamma 1 and no look. Preserve cream highlights and blue-violet shadows. Keep the brightest painted areas for the station and leave room for the moving train light. Compare at full size and 320 pixels wide.

## Build and delivery

Use Blender 4.3.2 or the compatible newer build you already have. Use the same version throughout the job. Keep your script paths relative to the extracted folder. Build.py must save Windroot-Source.blend. Use shared mesh names LR_Canopy, LR_Roots, LR_Depot and LR_Glass. Wire Image Texture Color directly to Material Output Surface for KHR_materials_unlit and embed the PNG. Pack the source images. No added cameras or rig in LR_EXPORT.

Run in the folder containing this document, stopping on any failure.

```sh
blender -b Windroot-Starter.blend --python-exit-code 1 -P build.py
blender -b Windroot-Source.blend --python-exit-code 1 -P check_and_export.py
python3 audit_atlas.py Windroot.glb
blender -b Windroot-Starter.blend --python-exit-code 1 -P review.py
```

The checker exports only the collection and tests sampled train and crew clearances. Inspect the retained dock and string by eye. The audit checks the exported atlas and unlit extension. Use --baseline only for inspecting previous/Windroot.glb. The review script renders five transparent PNGs from the exported GLB. Open and inspect them. Fix any floating lamps, stretched textures, stray black triangles, tangencies with the roof or hidden pennant. If a visual check fails, revise the generator, rebuild and rerun the checks. Return only the final delivery ZIP and a short list of known limitations. Do not weaken the validators.
