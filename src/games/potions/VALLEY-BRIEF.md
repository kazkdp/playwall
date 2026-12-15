# Potion Pour  /  Elderbloom Valley
## Blender art brief for Antigravity

Open **Elderbloom-Valley.blend** in Blender 4.3 or newer. Save a working copy. Use Material Preview, Numpad 0 and the Compact and Wide scenes. The camera looks through the actual baked Elderbloom frame. The bright water and still foliage are placement guides. The game supplies the dynamic lighting, distant painted sky, wind, spray, smoke, reflections and insects.

**Goal.** Make one small, inviting woodland beyond the tree. From the front, a sunlit lane leads to a warm apothecary on the left. A cool spring curls around the stones on the right. On leaning, the viewer should see past a fence post, around a porch corner or behind a falling stream. Keep the bottles the strongest colour and contrast in the centre. Use the packed valley painting for palette and brushwork only. Its original cottage was too large.

### What to make

Work in **01 Sculpt** in both scenes. Replace the rough shapes with finished, UV-mapped meshes. The reference pieces intersect and some are two-sided or open. Rebuild visible backs, fix normals and close cut edges before baking. Keep the nine object names, including their scene suffix, and world-space registration.

| Objects | Art direction |
| --- | --- |
| Apothecary · Shingles and chimney | Cream limewash, deep warm timber, handmade terracotta shingles with moss in the seams. Keep the skewed roof, eave overhang, framed attic light, recessed arched door, real porch depth and side windows. Add small flower boxes, iron hinges and a brass door handle. Keep the chimney top open for smoke. |
| Meadow · Garden walk · Wild mushrooms | Fit weathered flagstones and low fence rails to the sloping ground. Preserve the winding gaps in the plants so the path remains legible from sill to doorstep. Use clustered ground detail near the frame and quieter grass behind the house. Preserve the wide terrain wings for sideways views. |
| Old trees · Distant firs | Shape roots around the walk, with bent trunks and broad, irregular boughs. Replace the simple fir guides with varied groups that recede into blue-green haze. Leave patches of sky behind the chimney and above the falls. The game adds moving fine foliage. |
| Spring ledges · Stepping rocks and water lilies | Sculpt layered slate in cool blue-grey, amber mineral seams and velvety moss. Cut a real channel under each spill lip. Shape wet contact edges and pockets for white water. The submerged rock should continue below the guide. Leave the spring surface, vertical sheets and spray to the game. |

Keep the existing frame, dark central trunk, shelf positions and room side untouched. Leave out lettering, controls, characters, baked water, permanent flame effects and painted buildings in the distance.

### Locked sightlines and fit

All measurements below are **Blender metres**. X points right, positive Y goes into the valley and Z points up. The wall centre is (0, 0, 0). A game coordinate (x, y, z) becomes (x, −z, y) in Blender. Both scenes have independent, full-size geometry. Do not stretch one completed scene to make the other.

| Reference | Compact | Wide |
| --- | --- | --- |
| Wall width × height | 1.10 × 0.66 | 1.85 × 1.30 |
| Central eye | (0, −1.079, 0.045) | (0, −1.2215, 0.045) |
| Door threshold | (−1.341, 2.680, −0.249) | (−2.009, 2.680, −0.395) |
| Chimney mouth | (−1.448, 2.803, 0.125) | (−2.221, 2.867, 0.252) |
| Upper lip | (1.532, 3.040, 0.422) | (2.295, 3.040, 0.772) |
| Middle shelf | (1.466, 2.760, 0.049) | (2.209, 2.760, 0.070) |
| Pool impact | (1.344, 2.420, −0.281) | (2.034, 2.420, −0.554) |
| Pool surface Z | −0.28116 | −0.55380 |
| Roof width projected onto wall | 137 mm of 239 mm | 269 mm of 468 mm |

Use the named empties and the included layout.json for precise values in metres. The roof spans about **57% of the unobstructed arch at eave height**. Aim for 54–60%. Keep the door, chimney, both lips and pool impact at their pins. Keep all delivered geometry at least 150 mm behind the wall. The water and rock guides should overlap slightly at every join. Check the waterline all around the pond, including the banks revealed from the sides.

### Review in Blender

1. Inspect Front, Eye L and Eye R in each scene. The eye pair has a 64 mm separation. Both eyes should see the door, the attic window, the upper lip and the plunge pool. Check the eight bottle clearance guides with the rack visible.
2. Switch to Lean L and Lean R. These move 300 mm each way. Let the frame naturally hide parts of the view. Look for open backs, floating stones, exposed ends, detached tree roots or gaps behind the waterfall. Cameras are fixed guides. Nothing should track the viewer.
3. In the Outliner, enable the viewport monitor for collections 05 and 06 to see the pins, flight paths and rack wires. Turn on Extras under Overlays for pin labels. The large dark surround simulates the game window for inspection. Toggle it off to work from the side. The two flight corridors per window show where butterflies travel through the garden. Preserve those openings.
4. Keep the original blockout available in a separate file for comparison. The frame, planting, water, anchors and clearances are locked against accidental selection. Return a note on material count, triangles, texture sizes, any moved anchors and any known compromises. Final headset review happens in PlayWall.

### Return package

- One editable **Elderbloom-Valley-Art.blend** with both scenes and packed textures, plus **valley-compact.glb** and **valley-wide.glb**. Export only the nine finished mesh objects in each 01 Sculpt collection. No guide meshes, frame, cameras, lights or other collections.
- Apply transforms and modifiers. Each mesh origin stays at the wall centre, with identity transforms and positions baked in metres. Use standard glTF 2.0, Y up, no animation, no compression extensions. Keep object boundaries separate for runtime fitting.
- Aim for **30–35k triangles per size** across the static return, close to the 29,114-triangle guide. Use one shared opaque atlas material per size if possible, two at most. Prefer 2048² base colour in sRGB, a tangent normal map and packed roughness/AO in linear space. Use non-overlapping UV0 with padding. Keep opaque window panes separately identifiable with an emissive mask so the game can vary the light.
- Bake contact shading under the eaves, steps, roots and boulders. Keep direct sun, animated shadows, reflections and coloured potion light out of the bake. Replace the guide vertex colours with the final painted textures.
- The included **export_valley.py** checks the collection, names, transforms and front clearance before exporting. Run it in Blender with the finished file open, or use `blender -b Elderbloom-Valley-Art.blend --python-exit-code 1 --python export_valley.py`. It writes both files to a Return folder beside the blend. Inspect the exported GLBs in a clean scene.
