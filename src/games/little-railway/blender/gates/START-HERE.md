# Little Railway • The Bell and the Letter

## Your job

Build two original, richly painted miniature railway gates in headless Blender with bpy. Deliver the finished meshes and baked artwork. Work in Gates-Starter.blend. Write build.py, render, inspect, revise, export and validate. Use the supplied Python tools unchanged. Use the installed Blender 4.3.2 or a compatible newer version. Use relative paths and deterministic seeds. No network dependencies.

Read Windroot-Arrival.jpg for scale and the actual open sightline to the island. The existing teal hoops in that shot are disposable. sundown.webp is the active sky and the colour reference. Neither belongs in the GLB. The train, floating rails, window, distant station, moving lights, steam and fireflies already exist. Produce only the two thresholds, floating with the railway. No legs to the floor, islands, walls or opaque portal surface.

## The story in one glance

This is a postal railway crossing the last few feet between the clouds and a family living room. On the left the keeper has hung a brass bell so nobody misses the returning engine. On the right the outgoing post is announced by a cloth pennant cut from a retired mailbag. Years ago the keeper mended both gates with the same green copper and cream sail thread. The same little seed carried beneath Windroot appears here as a simple painted postmark.

Give the pair the warmth of hand-painted Japanese animation backgrounds. Study the single flag against sky and grazing porch light in From Up on Poppy Hill, the great weight carried by slim sunlit edges in Castle in the Sky, the restrained rhythm of lit eaves in Spirited Away and the tactile scale of domestic repairs in Arrietty. Invent every building detail, motif and colour combination for this railway. No borrowed scenes, logos, characters, film textures or readable writing.

At across-room scale read two light, slightly bowed cedar canopies against peach clouds. At arm's length discover paper ribs, tool marks, the clapper and a crooked stitch. Only one main accent on each gate. Spend detail on the outside shoulders. Keep the gap between the gates open so the locomotive and island remain the focal point. Never fill the two openings with signage, strings of lights, foliage or curtains.

## Locked coordinates

All dimensions below are millimetres for workshop readability. Divide by 1000 for bpy. One Blender unit is one metre. X right, Y away from the viewer into the sky, Z up. The viewer is on negative Y. The glass plane is Y 0, railhead Z 0. Each table entry uses local lateral offset u. Set world X to gate centre plus u. All other coordinates are absolute. Keep BOTH origins at world zero. Bake translations into vertices. Do not mirror the final meshes or recenter on selection.

| Part | Placement in mm |
|---|---|
| LR_Home | Left, centre X −360. Empty train comes toward the player. Outer side u negative. |
| LR_Post | Right, centre X +360. Loaded train goes away. Outer side u positive. |
| Hard limit for each object | u −160…160, Y −77…96, Z −163…283. Stay 1 mm inside. |
| Clear opening, full depth | Absolutely empty for u −81…81 and Z −46…194. Allow another 3–5 mm on every edge. No rope ends or braces crossing this box. |
| Built rails | Centres u ±40, sleepers extend to ±64. The starter contains a short straight reference section. All rails and ties stay out of export. |
| Post centres | u ±118, Y +24. Width about 30–34, depth 40–47. |
| Four lantern bodies | One per post. Centres u ±118, Y −44, Z 69. Position tolerance 0.5 mm. |
| Four powered faces | Game adds a 14 wide × 21 high × 2 deep luminous rectangle at each post X, Y −56, Z 69. Keep a clean open front 16 × 24, centred here. Recess the painted paper plane to Y −53. No geometry forward of Y −54.5 inside the 15 × 22 protected face. |
| Two lower pendants | Centres u 0, Y +31, Z −130. Match to 0.5 mm. Keep tips above −162. The game supplies soft halos. |

The red wire guides in GUIDES_NEVER_EXPORT are protected volumes. Socket empties mark the six bodies. The vehicle allowance includes pitch near the start of the climb. Some compact windows clip the very bottom of the pendant. Put all essential storytelling above the rails. Keep the gate fronts near the glass. No separate transforms for headset scale. Blender exports Y up, so game XYZ = Blender X,Z,−Y.

## Sculpt in this order

### 1. A light timber silhouette

Make a pair of weathered cedar frames with open headroom. Block the two posts from Z −61 to 218. Taper the tops by 2 mm. Turn one front corner into a 2 mm hand-planed chamfer. Break the base into a patinated copper shoe, a shallow timber lip and two square-headed pins. Each post should look held by its own joint. Keep the wood grain aligned with its load.

At Z −57 run one 12 mm deep cross bearer under the track, width 272, centred Y 26. Sit its top at −51. Two slim diagonals lead from the shoes down to a small iron suspension fork at (u 0, Y 31, Z −97). Give them a gentle inward curve. Preserve both triangular openings. Seat the fork around the top of the lower lamp. Leave the central rail corridor clear even along bevels. Use two small outboard cheeks on each shoe to make it look fastened to the railway. No duplicate rail geometry.

Above, sweep a shallow laminated lintel through these (u,Z) underside samples in mm. Use a smooth interpolating curve with no undershoot.

    (-145,225) (-118,211) (-84,205) (-48,220) (0,231)
    (48,220) (84,205) (118,211) (145,225)

Section roughly 13 tall × 31 deep centred on Y 22. Shape small curved knees outboard of |u| 86. Layer the roof with a shaded 5 mm soffit, one narrow vermilion fascia and a shallow folded verdigris copper cap. Centre ridge near Z 263. Broadest eave ends near |u| 153. Front edge Y −24, back Y 76. Turn the last 25 mm upward 6–9 mm. Preserve a thin gold rim on the left lip. Five to seven unevenly spaced raised copper seams, two small visible timber pegs, dark rafter ends. Bright edges should disappear and reappear like a brushstroke. No full gold outlining or heavy arch tube.

### 2. Lanterns with real paper and little handles

The four post lights should look like tiny travelling lanterns. Use rounded rectangular shades, about 29 wide × 18 deep × 35 tall. Keep the central face flat so the game's powered rectangle is flush visually. Chamfer the side planes so a sideways glance shows a warm saffron edge. Cap and shoe are dark green lacquer with rubbed brass lips. A bent blackened wire handle rises from two brass ears to a curled 3 mm bracket anchored to the front post, around Z 111. Give it a convincing pivot. Verify the bracket reaches the handle from a side view. Put a knotted cord below one outer lamp only.

Paint 5–7 uneven paper ribs and fibres into the texture. Keep the central rectangle pale honey and relatively dim at rest. Paint the darkest rib shadows on the curved edges. Leave a 2 mm frame outside the protected opening. No geometry across the live face. Test with a temporary amber rectangle at the exact game position and remove it before baking and shipping.

The two under-track lights are enclosed, pear-shaped storm lanterns, 32 wide × 47 high, caged by three slender bronze ribs. Let one cloudy highlight bend around the luminous paper. Use a dark base button, a short hanging link into the iron fork and a tiny oxidised screw head. Colour echoes the island's suspended seed. No glare sprites.

### 3. The two signatures

**Home, left.** Put a cast bronze bell on a projecting carved bracket on the OUTER post. Centre near (−124,−31,163), mouth 37 across, 33 tall. Use a hand-drawn lathed profile, rolled rim, dark hollow mouth and separate clapper visible underneath. A small rope loop reaches the yoke above. One short vermilion ceremonial pull with two frayed ends stops above Z 122. Maintain daylight between the pull and lantern bracket. Add a small crescent of bright rubbed metal where the clapper strikes. A simple ivory split-seed badge is inlaid at the lintel centre. No second bell.

**Post, right.** Hang a faded vermilion mail banner from a bamboo spar on the OUTER shoulder. Spar spans u +90…+151, Y −32, Z 205. Use two tied loops and a little dark brass stop. Cut the cloth 43 wide × 75 long. Start it near u +96…+139, Z 198 and let the hem drift 11 mm toward +X, ending near Z 123. Sculpt a broad convex roll, a returning fold and a gently twisted swallowtail. Use a small grid, 8 by 12 quads is adequate. Model a thin back surface for stereo. Paint through-colour onto both sides. A cream postal emblem has two almond-shaped seed halves split by one curved dark seam, diameter 23 mm. Indigo bound hem, one hand-sewn patch and four ivory stitches. The fabric casts a soft coloured shadow onto the post. Keep a visible gap from the lantern. This is a static wind pose. No simulated cloth.

**Shared detail.** On the inner shoulder of each frame attach a small, faded indigo service tab, under 16 × 39 mm, at |u| 113 above Z 137. Keep it low contrast. Paint one tiny cream stitch motif. Put one sprig of three wind-swept leaves in a damp copper joint on Home and a repair plate with mismatched screws on Post. Stop there. Both gates share materials and construction. Offset scratches, ties and age marks. No mirrored lighting.

## Colour script and bake

Use sRGB paint values, converted once to scene linear for shader inputs. These are anchors for brushwork. Paint grouped shapes, grain following timber, thin gouache-like accents, verdigris pooling under seams and warm reflected colour along bevels. Keep at least half the broad faces quiet. Avoid uniform dirt noise and evenly spaced damage.

| Surface | Cool shade | Local body | Catch light |
|---|---|---|---|
| Cedar | #332235 | #78412F | #CF8455 |
| Green copper | #163640 | #32726B | #90BE91 |
| Bell and clasp | #553332 | #AE6936 | #FFD486 |
| Mail cloth | #702E3B | #C6533B | #F99760 |
| Indigo | #222840 | #394C68 | #8390A2 |
| Paper | #AA4A2C | #E59647 | #FFE3A5 |
| Ivory paint | #997062 | #EACD99 | #FFEDC5 |

Use the starter suns. Key from back left (−3,4,2.4) m, 2.6 strength, angular diameter 9°, linear RGB (1,.584,.30). Cool front fill (2,−3,4), strength 1.15, linear (.58,.68,1). World Background node linear (.22,.245,.42), strength .50 to start. Leave an apricot upper-left rim, violet under-eave shadows and enough blue bounce to read the clapper. Place a small amber source between each paper lamp and its post, around Y −28 mm. Start at 0.04–0.12 W, radius 12 mm. Check for light leaks. The lit patch should fade within 50–65 mm. A little amber grazing the timber explains more than a bright white shade. Give the lower lamps a soft bounce on the fork. Do not bake the train beam, bloom, cast shadows on the sky, or the temporary powered rectangles.

### Runtime contract

- One combined Gates.glb, exactly two opaque mesh objects in LR_EXPORT named LR_Home and LR_Post. Each has one material slot. Use the same shared baked texture. Realised geometry, outward normals, no parents, applied transforms, object origins at world zero, one UV0 each. Remove helpers, extra material slots and modifiers from export. Keep editable high meshes in a separate hidden source collection.
- Target 14–18k triangles total. Maximum 20k for the pair and 9 MiB GLB. Prioritise rolled edges, lamp and bell silhouettes and cloth curvature. Bake paper ribs, smaller seams, grain and screw slots. No animation, additional textures, alpha planes, light objects or compression extensions. Budgets are design targets pending headset profiling.
- One 2048 square RGB sRGB PNG shared by both gates. Seam unwrap strips and broad faces. Pack jointly, with unique charts for each gate. No mirrored overlaps. Aim for 45–55% actual pixel occupancy, minimum 36% combined and 16% each. Start with 8 px between unrelated charts and 4 px bake dilation. Leave more on bright edges. Allocate extra density to the four paper fronts, banner, bell and fascia. Check at 512 and 256 for bleeding. Inspect overlaps in Blender separately from the sampled pixel audit.
- Before the final bake, use a disposable blank 2048 PNG to export a UV test and run both validators. Correct the UV layout early. Bake Cycles CPU, 32 preview samples and 128–256 final, 3 diffuse bounces. Use active unconnected bake targets on all participating source materials. Bake diffuse colour plus direct and indirect light together. Separately bake luminous paper with EMIT and composite by mask in linear space. Clear once per pass. Keep the guides and duplicate geometry invisible to rays. Save through a single sRGB conversion. Linear grey .18 should land near byte 118. Bake soft metal glints as painted values to keep them stable in stereo.
- Final atlas Image Texture Color connects directly to Material Output Surface for Blender glTF unlit export. Verify KHR_materials_unlit, white tint and one embedded PNG. Use Standard, exposure 0 and gamma 1. The shipped model must look finished viewed unlit.

## Run and review

Work beside the starter file. build.py should use pathlib.Path(__file__).resolve().parent, import no remote resources and save Gates-Source.blend with packed images and the final meshes in LR_EXPORT. The supplied starter is ready. Only use prepare.py with a fresh factory startup if you need to regenerate it. It resets the scene. Keep dimensions.py beside the scripts. Stop on any nonzero exit status.

    blender -b Gates-Starter.blend --python-exit-code 1 -P build.py
    blender -b Gates-Source.blend --python-exit-code 1 -P check_and_export.py
    python3 audit_atlas.py Gates.glb
    blender -b Gates-Starter.blend --python-exit-code 1 -P review.py

Open review/Centre.png, Left.png, Right.png, Bell.png and Flag.png. These are transparent reimports from the GLB. Also make a temporary proof over the supplied sunset, a rear three-quarter view looking back toward the room, and a side inspection with the light overlays enabled. Inspect at full size and 320 px. Confirm the two different silhouettes read, the centre sky stays open, both faces of the fabric are finished, the bell has a real opening and every cord meets something. The validator checks spatial keep-outs and bounds. Visually confirm six socket alignments, hardware attachment and fit against the rails. Fix problems in the source and rerun the full sequence. Do not weaken checks to pass.

Return one Gates-Deliverable.zip containing Gates.glb, Gates-Source.blend, build.py and dependencies, the final atlas PNG, fit-report.json, atlas-report.json, all review images and a short note with Blender version, reproducible command, measured counts, light settings and any limitations. No game build is required.
