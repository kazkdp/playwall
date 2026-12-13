# Windroot • The keeper's wind instruments

Build one reusable set of nine original miniature railway meshes in headless Blender. Use the supplied Wayside-Starter.blend, sockets.py and validators. Write build.py beside them. Render and inspect the actual exported work, improve it, then deliver the assets together. Use deterministic seeds and relative paths. The two gates and station are separate jobs already in progress. Leave all track, bridge structure, train, mine, landscape, game effects and placement to the game.

## Art direction

A postal railway above the clouds, maintained by the same hands that built the Bell and Letter gates. Wind carries a message down the line. A tassel bends, a mill turns, then a little bell answers. Make machines whose purpose a child can understand by their silhouette. Use the gentle Japanese animation background treatment of the gate brief. Take the clean flags against open sky in From Up on Poppy Hill, worn painted edges in Arrietty, and the contrast of tiny amber lights against quiet dark wood in Spirited Away as observational references. Invent the artwork. No characters, replicas, logos, writing or film textures.

Use the gate palette and light rig below. The same postal mark appears only on the banner and badge. Draw two cream almond halves divided by a single curved seam, like a seed about to open. Sun and wear collect on exposed edges. Verdigris settles around fasteners. Timber grain follows the load. A few grouped, broken brushstrokes at each material transition. Keep broad areas calm. The warm paper is brightest, the sailcloth second, the fittings a quiet third. Check against sundown.webp and against neutral mid-grey for passthrough. The old game photo shows scale and rail colour only.

## Assembly rules

Units below are mm. Divide by 1000 for bpy. Z up, front faces −Y, X across the artwork. Each mesh is a reusable part. Place at the exact display translation in sockets.parts, with local vertices built around the specified pivot. Each entry gives (display X,Y,Z), (maximum absolute local X,Y, minimum Z, maximum Z), triangle cap. These are hard bounds. Use the file directly. Apply rotation and scale only. Do NOT apply location. No parents. Markers and boxes in GUIDES_NEVER_EXPORT stay out of export and bakes. The runtime extracts each mesh and replaces its display translation. Three.js receives (X,Z,−Y). Do not export one joined diorama.

### Mill and sails — one assembled pair

- LR_Mill. Origin at centre of base underside. Base radius 45, height 11. A cut cedar sill, two iron dogs, warm ivory limewash tower tapering from radius 36 to 25 at Z 116. Add a curved indigo shutter and a tiny round amber window offset to the side. Let painted fine cracks follow a stone footing. An uneven, shallow flared copper roof from Z 119 to 170, radius 41 at eave, hand-rolled seams and a small finial to Z 185. Align the grain and carve a few deeper joints. Keep all surfaces within radius 47. Extend a brass bearing toward the viewer at X 0 Z 108 ending at Y −43.5. Leave the sweep in front clear.
- LR_Sails. Separate rotor. Pivot at local mill (0,−49,108). Axis Blender Y, disc in XZ. Four tapered wood spars with brass hub and four cupped ivory sail panels, all biased clockwise. Span radius 81, hub radius 11. Cloth starts at radius 24, chord roughly 14–20. Narrow vermilion tip stripe and a single repaired corner. Tilt the trailing edges slightly, stay inside ±5 depth and 83 radial. Rear hub reaches Y +5. Test a full revolution at 15° increments against the bearing and roof. No painted stationary shadow of sails on tower. Use soft occlusion around hub. The game drives rotation, including the gust of the passing engine.

### Three scales of lamp

- LR_Pendant. Pivot is top hanging eye at zero. Warm core centre (0,0,−59). Hook and fine double cord to −26, oxidised cap to −39, softly flattened persimmon paper body radius 20 to −79, lacquer lower ring, red silk knot and two unequal tapered strands to −105. Paint five irregular ribs and fine longitudinal paper fibres. Preserve the glow centre. This is the most repeated part. Keep the body legible from below. No long straight black stick.
- LR_PostLamp. A trackside shepherd's crook. Base underside zero. Bronze foot 27 wide, cedar upright at X −17 to Z 139, two slender scrolls supporting a rising iron arm to X 12 Z 151. Fit a suspended six-sided storm lamp with centre (11,0,99), radius 16, pale butter glass, copper cap, dark lower dish and two visible cage wires. Leave sky visible between pole and lamp. Show the hook passing through a real loop. Bake a small warm reflection down the inside of the pole.
- LR_Crown. Zero is the existing bridge tower light centre, 256 above rail. Tiny four-sided cab lamp, 21 square, dark ribs, brass bottom flange at Z −12, shallow pitched teal weather cap and cap button to +23. Keep amber centre at zero. This replaces the old tower light assembly. No tower or duplicate pedestal.

### Cloth, sound and bridge fittings

- LR_Banner. Bottom socket at zero. Slightly bent pole at X −30, top Z 165, spar X −38 to +33 near Z 151. Two tied loops. Faded vermilion banner from X −22 to +24, Z 140 down to 43. Sweep hem 12 toward +X with a swallowtail cut, two large folds and a twisted lower tip. Cream seed emblem 25 high, indigo binding, crooked linen patch and five stitches. Real back with softened reverse colours. Keep the emblem readable when reduced. Model resting wind in the same direction as the gate cloth.
- LR_Bell. Hanging pivot at zero. Small iron D shackle, cast bell with rolled mouth radius 21 at Z −53. Hollow interior, bright lip, dark clapper visible below. Short braided tail with split red cord to Z −87. Distinct bell profile at thumbnail scale. Keep the entire mesh rigid for game-driven swing.
- LR_Badge. Centre of rear mounting face zero, front toward −Y. Shallow 54 × 36 scalloped cedar joint cover. Inlaid enamel seed on brushed brass, two dark screw heads and a tiny filed notch. Relief projects at most 6. Reads on either a stone spandrel or a wood beam. No separate bolts in the export.
- LR_Sock. Pivot at mouth centre zero. Vane streams along +X to 46. A 27 diameter angled hoop, narrowing windsock, three broad alternating ochre and flax bands. Curve downward slightly. Open dark mouth and rim, fluttering narrow tail. Three cord stays converge at X −33 on a swivel pin. The runtime supplies the mast. Keep the local front and back convincing. No fabric simulation.

## Palette and light
| Surface | Cool shade | Local body | Catch light |
|---|---|---|---|
| Cedar | #332235 | #78412F | #CF8455 |
| Green copper | #163640 | #32726B | #90BE91 |
| Bell and clasp | #553332 | #AE6936 | #FFD486 |
| Mail cloth | #702E3B | #C6533B | #F99760 |
| Indigo | #222840 | #394C68 | #8390A2 |
| Paper | #AA4A2C | #E59647 | #FFE3A5 |
| Ivory paint | #997062 | #EACD99 | #FFEDC5 |

Convert sRGB paint swatches to linear shader values. Use the starter amber key from (−3,4,2.4) metres at 2.6 strength, cool fill (2,−3,4) at 1.15. Soft lavender world strength .55. Standard view, exposure 0. Bake broad colour gradients, local contact shade and soft bounce. Isolate each part from its neighbours during lighting. Never bake the lineup shadow onto another part. Keep moving pieces softly lit from above with no fixed directional glint. Leave the game to supply glow, moving shadows if used, swaying and train light. No transparent halos or scene lights inside GLB.

## Export and check

Use the starter LR_EXPORT collection. Nine mesh objects exactly, with the names in sockets.py. One shared opaque atlas material, one UV0 per object. Realise modifiers. Keep original source and editable shaders hidden separately. No animation, cameras, guides, extra texture maps or compression in GLB. Target 7–8k triangles across the library. Each instance costs real triangles, especially the pendants. Check the individual limits before painting.

Seam unwrap continuous strips, pack all nine meshes together into one 2048 square sRGB PNG. No mirrored overlaps. Start at 8 pixels clear between unrelated islands, 4 pixels dilation. Aim 45–55% unique coverage. Minimum 36% overall, 6% mill, 4% each sails, banner and post lamp. Inspect 512 and 256 reductions. Test the export with a blank 2048 PNG before baking. Bake Cycles CPU, 128 samples, three diffuse bounces, direct plus indirect plus colour. Separate EMIT for luminous masks, composite in linear. Clear only once per pass. Encode sRGB once. Pack the images into the source. Feed final image Colour directly to Material Output Surface for KHR_materials_unlit. Keep the PNG embedded. Maximum GLB 9 MiB.

Run from the extracted folder. build.py must save Wayside-Source.blend beside itself. The starter is ready. prepare.py is optional regeneration only and resets the scene.

    blender -b Wayside-Starter.blend --python-exit-code 1 -P build.py
    blender -b Wayside-Source.blend --python-exit-code 1 -P check_and_export.py
    python3 audit_atlas.py Wayside.glb
    blender -b Wayside-Starter.blend --python-exit-code 1 -P review.py

Inspect the five reimported views and a close view of each object. Test rotor clearance, contact at hooks, paper centres, backs of cloth and UV seams manually. The tools check local bounds, pivots, mesh budgets and sampled UV occupancy. They cannot judge finish or fit on every dynamic curve. Correct failures at source and rerun. Return one Wayside-Deliverable.zip with GLB, editable source, scripts and dependencies, PNG, fit-report.json, atlas-report.json, review images and a brief record of settings and any limitations. No game build.
