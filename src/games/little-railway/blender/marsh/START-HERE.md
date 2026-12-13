# Little Railway • Lantern Marsh | World 2

## Assignment for the headless Blender artist

Complete one coordinated art pass over the three meshes in LanternMarsh.blend. The supplied GLB is the working first pass already integrated into Little Railway. Preserve its staging and improve the silhouettes, materials, small storytelling details and baked light. Return one archive, LanternMarsh-Deliverable.zip, containing LanternMarsh.glb, Finished.blend (pack all images), your reproducible artist.py, Front.png, Left.png, Right.png, and a short report with Blender version, triangle count, texture sizes and export checks. No game build is needed.

Start from the editable .blend. Keep a copy. Running build.py regenerates the supplied first pass and overwrites LanternMarsh.blend and LanternMarsh.glb. Use a separate directory if regenerating. Everything in this kit runs without the game repository. Blender 4.3.2 was used for verification.

### Headless workflow

From the extracted directory, write artist.py to open the supplied scene via the command below, use deterministic generation, work in metres and save your finished scene. Include this final line in artist.py after packing any images.

    bpy.ops.wm.save_as_mainfile(filepath=str(Path(__file__).resolve().parent/'Finished.blend'))

Import bpy and pathlib.Path in your script. Run these commands in order.

    blender -b LanternMarsh.blend -t 4 --python-exit-code 1 -P artist.py
    blender -b Finished.blend -t 4 --python-exit-code 1 -P export.py
    blender -b Finished.blend -t 4 --python-exit-code 1 -P review.py

To regenerate the reference only, use this command in a clean copy of the folder.

    blender -b -t 4 --python-exit-code 1 -P build.py

Review renders show the actual painted base colours against a uniform dusk background. InGame.jpg shows a WebGL check of the first pass in context. The runtime supplies all water, sky, hills, fog, fireflies, reflections, light sprites and animated lamps. Leave those out of the three meshes. The game also supplies both entrance gates, the shutter, railway, bridge pile rows, foreground receiving dock and chest, rope lights, workers, train and cargo. Existing Wayside pendants and a bell are reused. Do not duplicate these items. The only new models required for this map are the three below.

## Composition and coordinate contract

A quiet last ferry on a flooded plain. A small orange square of inhabited space in a great expanse of blue. The first read is the warm station window and passing dark green engine, then a generous willow silhouette, then the few rings of lily leaves. Aim for the delicate light, shapes and brushwork of an original hand-painted Japanese animation background. Preserve the silence between objects. Leave the moon and right skyline clear. Avoid a continuous shoreline, dense gardens, heavy outlines, perfect symmetry, candy neon, plastic gloss, black cavities, writing or logos.

All coordinates below use Blender metres. X moves right, Y recedes into the wall, Z rises. Origin at the centre between the two gates on the railhead. The viewer stands at negative Y. glTF Y-up maps (X,Y,Z) to (X,Z,-Y). The game applies room scale once. Leave all three origins at (0,0,0), rotation zero, scale one. Water is at Z −0.046. Rails pass through X ±0.360, Y 0. The stopped wagon centre is (0.011,2.150,0.180). At the unloading stop the train travels toward negative X.

KEEP_Rail is the true 26.53 m centreline sampled every centimetre. KEEP_Water is an alignment guide. Unhide KEEP_Swept for a wire volume covering the train, crew deck and rear lamp rope. Preserve the guides. clearance.json and rail.json are immutable. The clearance validator tests triangle intersections. Inspect the scene for enclosed objects, overlapping details, floating roots and gaps as well. Never place entire objects inside protected space.

### 1. LR_Ferry | target 14,000 triangles, maximum suggested 18,000

Keep the timber ferry office at X −0.115…0.340, Y 2.316…2.68, Z −0.075…0.542. Preserve the lit panes facing the player near (0.16,2.406,0.304). The deck top is at Z 0.231. Maintain the open undercroft. Submerge the legs 20–30 mm. Give the timber a cool dark wet band 12–18 mm above water and a slender silver edge. Peg the diagonal braces into the pilings. Add slender 2–3 mm edge bevels on nearby timbers, warm end grain, rubbed handrails and a tide ruler with uneven ticks. Save individual nails for places the light catches.

Shape the roof as a shallow hipped copper cap with raised tips, rolled ridge and visible underside. Replace the straight overlapping strips with 7–10 broad courses. Keep a thin warm brass drip edge. Use thin indigo shadow seams and sparing jade oxidation toward the rainy end. Leave enough separation for the roof silhouette to read from both sides. Preserve the bell hook at (0.315,2.330,0.346). The reused bell hangs 63 mm down and swings. Keep a 23 mm radius clear on the player side of the post. Shift the pole back locally if necessary.

Build dark timber frames around glowing rice-paper lattice. Introduce subtle paper mottling and a single interior shadow of a kettle. Let two faded cinnabar curtains hang unevenly below the eave with a small cream stitched wave, three pale repairs, one lifted corner. Add a tied loop of rope and two worn parcels in the service bay. Allow a sliver of amber reflected light on the boards and red curtain. Retain one strong pool of light. Keep light sources out of the export.

### 2. LR_Willow | target 18,000 triangles, maximum suggested 23,000

Root flare at (−0.47,2.71,−0.08). Keep the limb fork around (−0.393,2.69,0.504). Spread branches over X −0.97…0.018, Y 2.31…3.18, highest tip Z 0.95. Avoid sweeping the track or ticket roof. The canopy should have one low shoulder trailing left over the water, a lifted right branch and two cut-through windows of sky. Preserve the bow in the trunk. Grow three branching trunks from a single weathered root mass with buttress roots disappearing beneath the surface. Replace straight branch joints with continuous tapered forms. Paint a few moonlit bark grooves, moss under crotches and amber on the side receiving light from the ferry.

Design five or six large clumps, each with medium skirts of hanging leaves. Use bent, tapered opaque ribbons with a handful of recognisable individual leaves on the outer silhouette. No rectangular alpha planes. Vary the ends, twist and lean gently in one prevailing breeze. Keep the underside petrol blue, middle jade, upper edge mist sage. A few dusty pink flower tips should be visible on the bank side. Keep at least a third of the space between hanging strands empty. Avoid a solid skirt or identical repeated clumps. Limit the brightest cool rim to edges facing upper left. No extra hanging lamps in this tree.

### 3. LR_Reeds | target 4,000 triangles, maximum suggested 7,000

Preserve the seven small planting pockets centred on (−0.72,1.29), (0.78,1.42), (−0.67,2.65), (0.83,2.55), (−1.69,3.40), (1.40,3.42), (−0.06,1.13). Vary their footprints within about 0.15 m laterally and 0.095 m in depth. The last is a low lily raft only. Cut notches into the leaves, give each one a fine folded central vein, and curl two rims. Keep pads 2–6 mm above water. Use six to ten small blush-white cups spread across the map. Let the occasional seed head break the skyline of a tussock. Keep reed tips below Z 0.165 near the player and roots below the waterline. Preserve the clear channel for the reflections. Do not bake rings or shadows into floating discs.

## Paint and bake

Use sRGB swatches as starting points. Shadow ink #232741, wet cedar #523840, warm wood #A56543, old brass #D6A05D, oxide #327977, midnight foliage #174454, reed jade #53877A, moon rim #A8CCBC, blossom #F5B4B2, curtain #B34839, amber #FF9946, paper core #FFE1A0. Match the in-game image. The islands of strongest contrast belong around the station and the train.

Use a broad cool key from upper left, a blue-violet sky fill and a local warm bounce around the panes. For Cycles start with a 1.1 m soft key at (−1.1,1.7,2.2), fill from (0.5,3.0,1.4) roughly one third as strong, and a soft amber rectangle at (0.16,2.38,0.31) facing −Y. Tune against the painted swatches. Bake occlusion under eaves and joints over 15–45 mm and 80–120 mm under the foliage. Soften it, avoid dirt everywhere. Include shadows cast by static architecture. Moving train shadows, the moon disc and lamp halos stay dynamic.

Use one of these two pipelines, consistently across all three objects.

* Preferred for fine paint. One shared opaque sRGB 2048² colour atlas with baked diffuse light, contact shade and hand-painted accents. Allocate approximately 45% to the office, 42% to the tree, 13% to wetland pockets. One unique nonoverlapping UV set, inside 0–1 with at least 12 px island padding. Bake to a linear working image, inspect in Standard, pack the sRGB texture. Connect the final image directly to Principled Base Color. Remove vertex colour attributes for this pipeline. Bake once. The game reads the map unlit. No normal, metallic, emission or separate AO maps.
* Lightweight alternative. Keep the supplied CORNER colour attribute Tint connected through a Vertex Color node directly to Principled Base Color. Write linear values. Keep all three meshes opaque. No textures required.

The example builds the second pipeline. review.py displays either pipeline without adding a second light pass. Keep the only three final meshes in LR_EXPORT, one material slot each, transforms applied, no instances or modifiers. Face normals outward. The engine uses both sides for thin leaves. Stay below 48,000 triangles total, ideally closer to 36,000 because the tree and office appear in the water too. Keep GLB below 6 MiB if possible. Use plain glTF binary without Draco or external paths. No animations or additional scene nodes. Inspect the three review PNGs and the export log before handing back the archive.
