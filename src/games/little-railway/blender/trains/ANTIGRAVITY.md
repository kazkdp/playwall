# Antigravity brief for the Bramble and Sunset trains

Build and bake **two original miniature train designs in one Blender session**. Use the three rows of [reference.png](reference.png) as the visual brief. Make three upper shells. The bottom row will be instanced twice by the game. Read the repository's `AGENTS.md` and the Railway handoff before working. Work from the branch containing this file. Leave the existing game, wagons, mines, train models and renderer untouched.

## Deliverables

From `src/games/little-railway/`, save the three independent GLBs below in `model/`. Put the repeatable Blender 4.3 build script in `blender/trains/alternates.py`. Include a short text report of the finished bounds, triangle counts, file sizes, and socket coordinates in railway millimetres. Keep Blender scratch files, test renders and loose texture maps outside Git. Commit the new assets, script and report to a branch and give Kas its name and revision. Leave deployment to the game integrator.

| Reference | GLB filename | Main mesh | Optional warm mesh | Maximum triangles | Length limit |
| --- | --- | --- | --- | ---: | ---: |
| Top | Bramble.glb | Bramble | BrambleLights | 8,000 | 284 mm |
| Middle | SunsetCab.glb | SunsetCab | SunsetCabLights | 6,000 | 272 mm |
| Bottom | SunsetTrailer.glb | SunsetTrailer | SunsetTrailerLights | 4,000 | 200 mm |

### Bramble, the one-car garden tram

Only one self-propelled cabin. Give it a long, friendly silhouette with a bowed green nose, cream panelling, a round honey-coloured lamp, curved copper roof, small bell, short chimney and jewel-like clerestory. The little birdhouse and tied wicker luggage tell the story of an itinerant gardener. Pick two bright clusters of marigolds. Readable shapes matter more than dozens of petals. Use open gaps for the doorway and dark recesses behind the curtains. Reserve an uncluttered centre section for a tiny parcel or passenger to peek out. Fit everything, including the roof ornaments, inside the box. Omit the weather vane if it looks too tall. No trailer, smoke, light sprites or track.

### Sunset Local, the three-car Japanese country train

One powered cab and two identical copies of the trailer. Match both shells in colour, sill levels, stripe height, window proportions, vents and weathering. The cab has a soft-cornered cream face, a narrow centre door, two blue-grey windscreens with fine wipers, persimmon-red skirts and brow, a centred warm round lamp and two small marker lights. The low silver roof has broad, painted highlights and inset vents. The trailer has a vestibule end, sliding side doors, hand loops and deep, warmly lit windows. Use a few seat backs and passenger silhouettes. Centre a side doorway at Z=0 on both sides of the trailer for the far stops. Keep the end faces simple and the outer corners rounded back for tight bends. No logos, destination text, pantograph, wheels or extra end cab.

## Mechanical fit

Read `journey/art.js`, `journey/coach.js`, `journey/route.js` and `blender/trains/coach.py`. The existing `model/LanternCoach.glb` is a working example of a shell at its actual height above the rails. The reference image guides styling. These dimensions govern the fit.

- Make each body at its own rail origin. Railway X is across the rails, Y is up, +Z points out of the nose. Railhead Y=0. The pivot is centred between axles at rail level. In Blender metres use `(x/1000,-z/1000,y/1000)` for railway millimetres. Export glTF with +Y up. Apply transforms and keep the origin at zero.
- Run `blender -P blender/trains/fit.py -- Bramble` in an empty Blender file or import `guides(name)` from `fit.py` after clearing the scene. Repeat with the other names. Reference empties show body limits, deck, rails, axle centres and drawbar points. Select only finished meshes for export.
- Bottom of every shell at **Y=50 mm**, max Y=170 mm, max X=±60 mm including handrails. Target a 106–110 mm lower body with some roof overhang. Centre lengths on Z=0. Limits are ±142 mm for Bramble, ±136 mm for the cab and ±100 mm for the trailer. Chamfer the corners, particularly within 20 mm of each end. Recess lamps into the face. Never stretch a completed body to force it through the gates.
- The game will supply the rolling bases. For clearance planning allow wheel centres at X=±40 mm and Y=21 mm, lead axles at Z=±43 mm, trailer axles at Z=±57.5 mm. Drawbars sit at Y=46 mm with ends at Z=±155 mm on the lead and ±107.5 mm on trailers. Leave all wheels, rods, buffers, couplers, axles and chassis out of the exports. Keep the existing steam locomotive intact.
- In your report give the centre of each powered car's headlamp lens and the top of Bramble's chimney. Also give a visible handoff point accessible from above for a tiny guest or parcel on Bramble and SunsetTrailer. Prefer a small open luggage recess on the roof, centred above Z=0, with 45 × 45 mm clear. Report its floor height. Leave attachment and movement to the integrator.

## Bake and validate

Use strong, readable silhouettes and soft painted shading. Use bevels where sunlight catches edges, muted undersides, gentle sun fading and restrained wear along door handles. Bake soft occlusion into vertex colours or a single embedded 1024² WebP atlas per unique shell, reusing the Japanese palette. Use at most two opaque meshes per GLB, one material per mesh. A separate warm mesh is optional for bulbs and windows. Prefer opaque, painted glass with dark reveals and a small reflection stripe. Avoid transparency, transmission, real lights, rigs, animation, Draco, external dependencies or scene objects. Keep reused meshes at the origin. No hidden copies.

Run `node blender/trains/check.mjs` from the game directory after exporting. Fix any errors. The checker verifies scale, names, origins and mesh budgets. Inspect the actual models from the front, rear, above and both sides. Confirm all three sit on the guide decks, face the same way and have no floating parts or flickering panels. Report any compromises. Stop after the asset handoff.

## Later integration by Codex

The game will choose one train per world as the shutter closes every two rounds, using a shuffled bag with no immediate repeat. Swap only while covered. Keep one complete train visible, clone the same Sunset trailer twice, and fall back to Emerald Express if loading fails. Use the existing path solver and wagon-style low running gear on the new bodies. Keep the Emerald's large steam wheels and connecting rods exclusive to it. The single tram needs its own handoff and station offsets. The middle Sunset trailer takes Waystop visitors and the rear one serves the platform. Recheck loaded clearances and timings on all 14 routes before enabling the rotation.
