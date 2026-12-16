# Potion Pour   /   12    •    Heartwood & the Whispering Spring

**Antigravity production handoff for Quest 3.** Sculpt the portal tree, its potion hollow and the woodland spring together. Deliver four replacement GLBs and the packed Blender masters. The working game is in Three.js. All Blender work belongs to Antigravity.

## The scene

The player sorts luminous glass bottles on a dark walnut trunk. Each finished bottle flies over a hollow, drains, and sends its colour up one of eight channels into the room. After eight matching bottles a flower opens. A tiny bluebird leaves a nest above the spring, picks the vial and flies through the opposite arch to a woodland apothecary. One lily opens for each distinct colour delivered. Leave the live vines and the glass as the brightest, clearest elements.

### 1   Make the bowl inseparable from the tree

The current heart reads as a separate container. Start with a single trunk sculpture. Split two broad, asymmetric buttress roots, curl them up and back and wear a bowl into the fork. Keep uninterrupted grain and forms from the underside up both shoulders. Cut the export boundary on a hidden crease deep in the roots after sculpting. Match the normals and the atlas across that boundary. Check from the side and below. No exposed join, horizontal band or freestanding base.

Let the front rim dip towards the player. Use a satin worn lip, fine end grain, deep umber inner wall, rolled bark and small areas of cool moss tucked into cracks. A few tiny shelf fungi on one shaded shoulder are enough. Preserve negative space above the liquid. Leave the centre of the trunk quiet behind the puzzles. Avoid pale orange tubes, even grooves, permanent glow and repeated ridges. Branches taper, fork and disappear under each other. Keep contact and cavity darkening subtle so the runtime lights have room.

Cut four shallow, naturally varying channels per side from the supplied sockets. Follow the coloured game paths in the guides. Favour a narrow 8–14 mm wide shallow cut on exposed grain, hiding it under bark at crossings. The paths guide the eye towards living green vines. Avoid eight parallel grooves. The game draws the running wood, light and tendrils. Where guides leave the surface, taper out the cuts. Do not sculpt the room extensions.

### 2   Give the spring depth and a purpose

Replace the straight grey cliff with a low, sloping bank of wet stone and ferns. Leave a view into a cooler glade through a break between trunks. Stage a near, middle and far silhouette. Let the existing mountain and sky show through. No cascade, bright white rock, foam, new focal prop or opaque distant backdrop. Use the cottage side's trees, bark, stone, moss and warm light from upper left. Retain the cottage, walk, counter clearances, chimney and door unchanged.

An old root reaches over the right bank. Attach its base to the actual oak near the root marker, with a small, woven grass nest set back from the bird's perch. Perch top touches the talon marker. The bird is about 60 mm high before the game scales it. Leave 90 mm each side for wings. Use the supplied flight corridor and leave the view from the nest to the arch open. Light the nest with quiet contrast. The player should discover it.

Shape a real submerged bed and irregular sloping bank under the live surface. Water, drifting highlights, ripples, glints, warm spill and motion are runtime effects. Keep six pad positions open. Remove the old fixed lilies. Supply one split pad and one sculpted ivory petal for live instancing. No static open flowers, bird, particle cards, sun shafts or water plane in the export.

## Set up in Blender

1. Import the matching pair of GLBs from Reference at the origin, separately for compact and wide. Keep originals. Reference/harvest.glb is an overlapping part library. Isolate Heart and place its origin at heart for comparison only. Isolate Courier with feet on pond.nest if needed. Never return or alter harvest.glb. Reference textures indicate palette.
2. Import Guides/compact.obj or wide.obj as a separate, excluded wire collection. Use Y up, −Z forward, split by object, scale 1. Coordinates in placement.json and both guides are glTF metres, X right, +Y up, +Z towards the room. Convert a JSON point to Blender as (x, −z, y). No recentering. Origin is the middle of the wall. OBJ guides include the eight sockets and paths, nectar edge, outlet, lights, three sample shelves, bottles, pull, six pads, banks, nest and flight. Inspect the exports from the five eye coordinates in each scene, aiming into each arch. The rack guide is a representative pose. Height varies in play.
3. The liquid centre is fixed at heart. Its ellipse has radii 78 mm X and 60 mm Z. It rolls 14 mm down at the edge. Keep the inner radii near 73 and 55 mm at the surface, leaving the edge buried in wood. Allow at least 45 mm depth. Dip the front lip to about −6 mm, sides +20 mm, rear +55 mm relative to the surface. Leave a clear falling stream 44 mm in radius. Outer radii about 104 and 80 mm. Keep right shoulder clear of the nearby tier. The opening and the part touching liquid must sit at wall Z above .090 m. Attach the rear to the trunk at Z below .020 m. Runtime blends the two fitting spaces across that interval. Never move the mouth to the wall origin.
4. Keep other tree vertices between Z −.134 and +.095 m. Preserve arch openings, chain rail, lamp mounts and Home socket. Keep valley surfaces at or behind Z −.158 m. The two water bank guides include the submerged margins. Leave the existing boundary seating intact. Lip, Shelf and Pool in the JSON are historical layout markers. No waterfall is required. The first nine carving points per vine are wall guides. Reference trajectories beyond this vary with the room scan.

| Wall | Size in metres | Hollow centre | Water Y |
|---|---|---|---|
| Compact | 1.10 × .66 | −.2706, −.274, .170 | −.28116 |
| Wide | 1.85 × 1.30 | −.289, −.5226, .170 | −.5538 |

## Return contract

Supply both sizes with identical naming conventions. The GLBs contain the complete wall or valley respectively. Each file uses a single shared opaque atlas. Original names include the exact size suffix and spaces. New names below have no suffix.

| File pair | Required objects |
|---|---|
| elderbloom-compact.glb and elderbloom-wide.glb | Keep all six original node names including Hollow, Falls and Jewel bough. Falls names the right arch timber. Add **Heartwood** as the seamless front section in wall coordinates. Seven meshes total. |
| valley-compact.glb and valley-wide.glb | Retain the seven original names other than Spring ledges and Stepping rocks and water lilies. Replace those two with **SpringSanctuary** for banks, ledges, overhanging root and nest, and **SteppingStones** for just the stones. Add **LilyPad** and **LilyPetal** as local prototypes. Eleven meshes total. |

**LilyPad** lives at the origin, facing +Y. Radius .050 m in XZ, a small notch towards +Z, domed or cupped by 2–4 mm. Add vein relief and a restrained matte olive-to-jade gradient. **LilyPetal** has its hinge at the origin, points up +Z in the horizontal plane to .034 m, width about .016 along X, concave towards +Y, slight curled tip. Include a vertex at the hinge. Use neutral warm ivory and visible backs. One petal is repeated in two tiers, dyed and animated by Three.js. No pistil required. Keep below 140 triangles for the pad and 48 for the petal. Overlap of these prototypes at the origin is intentional. All other nodes use absolute wall coordinates.

Use ordinary glTF 2.0 with one flat scene, identity transforms, one indexed triangle primitive per node, smooth normals, UV0, same attribute layout throughout each file, no vertex colours or extra UVs. Apply modifiers. No empties, guide meshes, lights, cameras, skins, compression extensions or external textures. Embed PNG/JPEG. Use 2048² or smaller atlases with gutters of at least 12 px at 2048. Keep diffuse colour in sRGB and tangent normal and packed ORM in linear space. Bind base colour, normal and metallic-roughness on both. For the valley also bind AO and the original emissive map for cottage windows. Bake soft contact and wear. No directional sunlight, jewellery glow, reflection or potion colours in the atlas. Aim for 22–25k triangles per tree, 34–38k per valley. Ceilings are 28k and 41k respectively.

## Delivery check

Put just the four GLBs inside Return next to this file. Run `node check.mjs Return` from this folder with Node 20 or newer. No dependencies. `node check.mjs --references` checks the old inputs only. A structural pass cannot judge lighting, depth, fit or seams. Reimport each pair, place six linked copies of the pad using the supplied radii, review both eye points and leans and inspect the heart from below and above. Compare waterline, nest, vine crossings and rack. Keep all copies and guide objects out of the export.

Return the four files together, the check report, triangle counts, atlas dimensions, front and side inspection images and any issues. Keep editable packed .blend files and texture masters separate from the game-ready files.
