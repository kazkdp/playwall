# Windroot Station • Little Railway
## Production brief for the headless Blender artist

Build one original floating railway island in Blender 4.3.2 using bpy. Work autonomously, render the results, review your own images and refine before handing over. Return the model, source scene, generating script and fit report. Use only original or rights-cleared assets. This is a small, stereoscopic, real-time world on a standalone Quest headset. Preserve true depth across a wide arc. The model will be seen through a rectangular wall window and sometimes from very close up.

**The artistic goal** is a warm, hand-painted Japanese fantasy animation background made tangible. A lone station keeper has kept the last light above the clouds burning for a hundred years. The huge old tree leans protectively over the little station. Its roots hold the island together. A brass cradle beneath the island carries a glowing amber seed. There is only one island. When the green locomotive arrives it must be the brightest, clearest story beat.

Start with the provided Windroot-Starter.blend and guides.json. The reference screenshots show the functional in-game study. Improve the silhouette, surface painting, structure and lighting substantially. Do not reproduce the blocky placeholder geometry. The sky image is the game's actual background and is supplied for lighting and colour matching only.

## What to return

- Windroot.glb, one self-contained glTF binary with static baked surfaces, in the coordinate frame below.
- Windroot-Source.blend with editable high and low meshes, hidden source collection, lighting rig, packed images, final meshes in LR_EXPORT. Keep the starter guides intact.
- build.py and any local source files necessary to reproduce it with one documented headless command. No absolute paths or online dependencies. Set deterministic seeds.
- fit-report.json from the included checker, bake settings, triangle counts, atlas dimensions and bytes, and a note about any deviation.
- Three 1600 × 1000 PNGs from Centre, Left and Right. Also give one unlit base colour inspection, one close view of the ticket window and a low angle of the roots. Use the actual exported model for at least the centre beauty shot.
- Optional sockets.json for any extra lanterns, with positions in Blender metres and radius of the glowing core. Do not export empty nodes. Keep the fixed sockets listed below.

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

In Blender Python the visible guide collections and cameras can be read from bpy.data. The file guides.json contains Blender-space triangle soups named study, depot and dock, an ordered track array and oriented envelopes. Every eight-corner envelope uses corners numbered by binary bits for longitudinal end, lateral side and height, least significant bit for height. Use the data if you prefer to generate a fresh scene. The starter file can be regenerated with prepare.py.

## Art direction and dimensions

Design for the thumbnail first. A tall, offset tree on the left, a low vermilion roof on the right, open amber air between them, a thin mossy lip and a tapered root mass pointing down into the clouds. Leave the distant train visible above and beside the crown. Cool, quiet lower planes and strong warm light on thin upward edges carry the scale. The island must hold up when the viewer moves 0.4 m sideways. No flat façade or single-view projection.

### A. Wind-sculpted island and root cradle • about 9,000 triangles

1. Lay out an asymmetric oval, centre (-0.028,+0.051,-0.045), approximate radii 0.46 and 0.38. Flatten its top under the rails. Let the back shoulder rise into a little garden, Z 0.015–0.055 outside keep-outs. Cut two shallow notches into the front edge where the dock posts land. Let grass overlap the stone with a curled lip. Avoid any circular plate edge.
2. Sculpt three to five overlapping outcrops, broad bevels 0.004–0.012. Expose blue-violet slate and ochre sandstone. Soften one edge of each ledge and break its opposite side. Put narrow cracks in paint. Reserve geometry for changes in silhouette. Give the left side more weight beneath the tree.
3. Narrow the rock to a crooked point around (-0.04,+0.065,-0.39). Wrap 4–6 hand-shaped roots 0.022–0.048 thick around the rock, splitting into finer strands. One root should disappear into a crevice and reappear below. No identical radial spokes. Use a beaten-brass strap, two buckles and a visible wood shim where the cradle was repaired.
4. Centre the suspended beacon at **(-0.028,+0.051,-0.476)**. Make a honey-coloured glass seed 0.078 wide × 0.145 tall. Place a slender oxidised copper cage around it, with three irregular ribs and a short drop finial. The game supplies the additive halo. Give the glass a painted highlight and bake its light on the roots immediately above. Keep it opaque.

### B. The shelter tree • about 11,000 triangles

- Root flare near (-0.178,+0.256,-0.042). Trunk width about 0.110 at bottom, 0.052 at fork. Draw a slightly crooked S with one scar, flared roots and a fork around Z 0.17. Build three main limbs and five thinner branches tapering naturally. Show actual negative space through the forks.
- Crown centre around (-0.205,+0.295,+0.347), overall width 0.49–0.56, depth about 0.34, highest leaf around Z 0.48. Keep the bottom above Z 0.235 near the train. Sweep the highest bough to the right. Paint shadows inside the crown in dark petrol with blue bounce and tips in olive, wheat and apricot. One autumn branch catches direct sun.
- Make 5–8 large irregular foliage masses with overlapping smaller sprays. Paint scalloped groups of leaves, cast pockets of shade onto lower sprays, then add a few silhouette leaves on short twigs. No stacked spheres, cone trees, camera-facing billboards or thousands of individual leaf planes. Prefer opaque silhouettes. If cutouts are essential, put a small number in one alpha-mask material, cutoff 0.5 with dilated RGB.
- Hang four paper lanterns with their glow centres exactly at **(-0.353,0.205,0.164), (-0.260,0.176,0.203), (-0.133,0.202,0.152), (-0.052,0.256,0.206)**. Body radius 0.014, height 0.030. Draw 3–4 fine paper ribs in paint, weathered teal caps, short cords disappearing into real branch sockets. The game supplies these four halos. Check the retained light string at Y 0.135.

### C. Ticket office and rear terrace • about 10,000 triangles

- Study the REPLACE_Depot mesh. The building faces negative Y. Centre approximately (0.171,0.352,0.093). Give it a plaster and timber body about 0.14 wide, 0.095 deep, on a plank terrace centred at (0.212,0.254,0.035). Terrace top Z 0.040, width 0.216 and depth 0.288. Keep it clear of the bend. Support it with stone footings and short diagonal timber braces.
- Preserve two game-controlled warm window overlays. Centres **(0.128,0.298,0.099)** and **(0.214,0.298,0.099)**. Each is 0.021 wide × 0.035 high. Recess the dark pane to Y 0.300–0.302. No solid surface across either opening nearer than Y 0.299. Put frames and shutters outside the light rectangles.
- Build a steep asymmetrical gable, ridge along Y at X 0.171, peak around Z 0.215. Lift the outer eaves subtly. Paint staggered terracotta tiles using 4–5 variations. Model the ridge caps and visible lowest row only. Add a soot-stained brick chimney, copper flashing, one rain chain and a ceramic catch pot.
- Under the eave add a faded teal-and-cream canvas awning, round ivory clock about 0.039 diameter with readable dark hands, narrow ticket hatch, folded map and a brass bell hanging from a curved iron bracket. No readable text, brands or characters. Place the bell away from the two window overlays.
- At normal distance the roof, bright windows and clock must each read separately. The shadow under the eave and the warm colour bleeding from the hatch are more important than tiny hardware.

### D. Garden, small stories and signs of wind • about 4,000 triangles

Use a short curving path of pale worn stones between the door and platform. Border it with 3–5 clusters of butter-yellow, coral and ivory wildflowers. Thicken the grass under the tree and leave the area around the track bare. Trail ivy over one edge, hanging 0.07–0.19 with decreasing leaf size. Group leaves into broad painted silhouettes. Place a single copper kettle and two cups by a bench. Catch the prevailing wind in a tied ribbon, slanting grass and the canopy. Keep the front-left view of the train clear.

## Colour and lighting recipe

These are sRGB paint swatches. Convert to linear when assigning Blender shader float colours. Use them as a starting palette, not flat fills.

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
3. Bake amber spill, not bright dots. Start with physical-radius point lights of 0.015–0.025 m and 0.06–0.25 W each near the hanging lights, 0.15–0.55 W under the eave, and 0.35–0.9 W near the seed. Tune by rendering. Keep warm pools local to about 0.04–0.09 m. Place lights just outside opaque glass so they reach surfaces. Bake only a faint baseline on the dynamic window surrounds. No bloom, lens flare, black outlines, full-scene fog or painted-on steam.
4. Check the render in Standard with exposure 0, gamma 1 and no look. Preserve cream highlights and blue-violet shadows. Keep the brightest painted areas for the station and leave room for the moving train light. Compare at full size and 320 pixels wide.

## Surface painting and baking

1. Block the silhouette and check the three cameras before detailing. The starter cameras are at (0,-2.77,0.21) and X ±0.38 looking at the origin. They have a 71 mm lens for a tighter crop. Use 48 mm to review the complete silhouette including the seed. The JPGs show in-game framing and train clearance. The two WebPs are palette references for the sky and cloud banks. They stay out of the GLB.
2. Keep editable geometry and source materials in a separate collection. Work in three scales. First paint broad pools of canopy shade, warm earth and light across entire faces. Next paint stone planes, timber grain following the cut, tile courses, broken bands of leaves and little lichen clusters. Last add a few narrow chipped edges, small warm reflected accents and the clock hands. Avoid uniform noise. Let 60–70% of each surface stay quiet. Check at quarter texture resolution for flicker and disappearing shapes.
3. Duplicate low meshes for export. Resolve bevels, curves and instances, apply transforms and clean normals. Check backfaces from below. Give every mesh exactly one UV layer in [0,1]. Share a single 2048 × 2048 sRGB atlas across the objects if possible. Use a second 1024 × 1024 or smaller only if necessary. Allocate roughly 35% to tree, 30% to architecture, 25% to roots and stone, 10% to hero props. Bias texel density toward the window, bell, clock, glass and nearest edge. Unique charts across all objects sharing a bake. No overlaps, mirroring or generated coordinates in the shipped material. Allow 16 px dilation and 32 px chart gap at 2048, scaling with resolution.
4. Use Cycles CPU for a portable bake. Start at 64 samples and raise to 128 for speckled shadow transitions. Use 2–4 diffuse bounces. Work with diffuse source colours, including painted metallic highlights. Keep the shadowing objects visible to bake rays and hide all guide objects. For a direct bake, avoid duplicate surfaces from the high mesh. If projecting high to low, use per-piece cages and check the thin canopy, bell and awning for projection leaks.
5. Create a new target image for each atlas. Put an unconnected active Image Texture node pointing at that target in every participating material. Bake DIFFUSE with COLOR, DIRECT and INDIRECT enabled into the same atlas for the selected meshes in one batch. Clear once per atlas. If baking sequentially, disable clear after the first pass. Bake the painted glass and luminous cores separately with EMIT and composite those masked areas into the diffuse result in linear space. Keep the amber spill in the diffuse bake. Use soft contact shade where objects touch. Avoid a second heavy AO multiplication. Save the final RGB to sRGB PNG with no view transform baked twice. Check highlights for clipping.
6. For each export material connect the final Image Texture Color directly into Material Output Surface. Blender 4.3.2 recognises this as glTF KHR_materials_unlit. Use white tint and opaque faces. Verify that the GLB JSON includes that extension and a baseColorTexture on each baked material. No live lights, separate normal maps, shadow planes, particles, extra sky, atmospherics or post effects. Retain the detailed source shaders in the source collection. Pack the images into the .blend.

## Headless build and acceptance

Use the extracted kit as the working directory. Write build.py using pathlib.Path(__file__).resolve().parent for paths. The supplied starter is ready. Only if rebuilding the starter from guides.json, run the following in a fresh process. This command resets Blender and overwrites Windroot-Starter.blend.

```sh
blender -b --factory-startup --python-exit-code 1 -P prepare.py
```

Have build.py save Windroot-Source.blend beside the scripts. Run the following in order.

```sh
blender -b Windroot-Starter.blend --python-exit-code 1 -P build.py
blender -b Windroot-Source.blend --python-exit-code 1 -P check_and_export.py
blender -b Windroot-Starter.blend --python-exit-code 1 -P review.py
```

- Aim for **34,000 triangles or fewer**. Maximum 40,000 triangles, 4 mesh objects, one material per mesh and 12 MiB for the entire GLB. Suggested names are LR_Roots, LR_Canopy, LR_Depot and LR_Glass. Merge by material when possible. Keep LR_EXPORT active, visible and selectable. Apply all object transforms including location. Keep each mesh origin at the shared anchor.
- The checker tests the selected collection, transforms, UV range, sampled train and crew clearance, bounds, triangle and mesh counts, embedded PNG/JPEG images and output size. It exports Y up automatically. Read FIT PASS and fit-report.json from the current run. A failed run can leave a previous GLB in place. Correct geometry at source and rerun. Never shrink the entire island, move guide volumes or change the checker to get a pass.
- review.py reopens the exported GLB in the starter, renders five transparent PNGs to review/ and leaves the blend files unchanged. Use Centre, Left, Right, Ticket and Roots. Render the separate flat base colour inspection yourself from the source before lighting. Place a copy of Centre over the sunset for a colour check. Keep the transparent original.
- Inspect for UV overlaps, reversed faces, edge bleed at reduced resolution, crushed shadows, doubled lighting, hidden clock hands and floating props. Check the retained dock and two window overlays by eye. Inspect the track between samples. The automatic report cannot judge these. Verify that the cart stays readable and that the seed is visible from below. Do a final 320 px silhouette check.
- Return one ZIP with all requested files and review renders. Include a short text file recording the Blender version, rebuild command, bake settings, atlas count, material extensions and any remaining issues. Keep editable source files out of the runtime GLB.
