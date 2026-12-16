# Potion Pour • Tree heart and woodland shop
### Antigravity production brief · v1

Kas owns the art direction. Antigravity owns Blender sculpting, UVs, baking and GLB export. Deliver one self-contained **harvest.glb** for `src/games/potions/art/` plus your editable source separately. Keep the four reference GLBs unchanged. They show the actual tree and shop in compact and wide wall sizes. Import each size pair together at the origin, without recentering. The supplied measurements describe the exported glTF coordinate system in metres. +Y is up and +Z faces into the living room.

## Look and priorities

1. Give the existing trunk a living hollow. Layer cinnamon ridges and dark heartwood into an asymmetric lip around the nectar, tapering into real wood at the rear. Add moss tucked into the seams and a few tiny amber fungi. No freestanding pot, metal machinery, pipes, floor runners or extra shelves.
2. The fruit is the hero. Its silhouette reads as a round glass berry, slightly squat, with a rolled green sepal cap in two tiers, curling leaf edges and a loop made of young stem. Use olive shadows, spring green ribs and pale yellow margins. A split tendril and a tiny side leaf should break symmetry. Keep the hook readable against a bright ceiling. No cork, gold hardware or painted glass on this fruit.
3. A tiny azure courier takes the curl in its feet. Round cream breast, indigo feather tips, warm cheeks, amber beak and distinct eye glints. Feet together at the origin. Give each feather a purposeful silhouette from above and below. Keep the crown wren and mushroom man out.
4. Dress the existing cottage as a working woodland apothecary. Vermilion and buttercream scalloped awning, carved potion silhouette sign, serving sill, herb bundles, crates and a landing perch. Keep the central door and chimney legible. No lettering. Tiny pawed customers each cradle the vial in front. Prioritise the squirrel, then rabbit, hedgehog with handcart, cloaked fox and mouse.
5. Three.js owns the growing wood, vein pulses, opening angles, fruit glass, liquid, propeller, flight paths, ripeness, smoke, ambient light, customers’ gait and interaction timing. Leave those moving volumes clear. The colour travels in the grain of a wood stem, then through green tissue. Never paint permanent multicolour stripes.

## Export contract

One opaque mesh per named part. Join its loose pieces. Apply transforms to geometry so every exported node has identity rotation, unit scale and zero translation. Each mesh is authored alone around its own pivot. Overlap at the origin in the exported library is intentional. For the working scene use linked duplicates in a separate excluded collection. The runtime places and articulates each part. Keep any authoring rigs out of the deliverable. No cameras, lights, skins, animations, negative node scales, Draco or external images. Use indexed triangles, UV0, smooth normals and one shared baked base-colour atlas with soft cavity AO. Bake in sRGB with 12 px padding at 2048. Avoid strong fixed light, black shadows, metallic highlights, lettering and emission. Target 2048² or less, PNG or JPEG embedded. A white or graphite neutral petal receives live dye. Keep all backs finished for stereo. Test a fresh reimport with the node list below. Partial exports work while iterating.

| Node | Origin, dimensions and orientation in metres | Target triangles |
|---|---|---:|
| Heart | Nectar surface centre. Leave ellipse radii .075 X and .057 Z open at Y 0. Outer rim radii .105 and .079. Front lip Y −.006, sides +.022. Rear buttress extends to Z −.275 and Y +.12. Bowl underside Y −.14. | 3200 |
| Calyx | Fruit pickup point at 0, hook curves down to neck at Y −.043. Hook inner diameter .014. Glass centre at Y −.085 with radii .050, .045, .050. Leaf skirt to Y −.062. | 950 |
| Petal | Hinge at 0. One cupped pointed petal extends down −Y .112, half-width .026, bulge +Z .034. Tapers towards axis at tip. White, gold-edged. | 120 |
| Leaf | Blade starts at 0, points +X .072, width .035 along Z and upward camber .006. Visible underside. | 90 |
| Courier | Talon contact at 0. Beak points +Z .061, tail to −.066, eyes Y .042. Wing sockets at X ±.015, Y .032, Z 0. | 1400 |
| Wing | One right fan from shoulder at 0 out to X .057, swept back .027 along −Z. Mirrored by game. | 380 |
| Shop | Same origin as cottage threshold, +Z out. Local facade width .82, front Z 0. Install sill spanning X −.39 to −.15 at Y .131, Z .115. Perch at (−.29,.245,.19). Preserve doorway X ±.11, Y 0 to .31. | 2300 |
| Door | Left jamb hinge at 0. Arched plank width .20 along +X, height .30. Face +Z. | 200 |
| Squirrel, Rabbit, Hedgehog, Fox, Mouse | Each faces +Z with feet at 0. Body height .145, ears may reach .19, width .08. Leave distance to ground at centre for feet. Forepaws cradle centre (0,.076,.052). Hedgehog includes its trailing handcart. | 850 each |
| Tail | Squirrel plume base at 0. Rise .145, sweep −Z .09, curl forward at tip. | 240 |
| Paw | One hind foot at ankle pivot. Sole at Y −.010, length .041 along +Z, width .022. | 80 |

## Placement checks

See placement.json. The live tree rescales with the wall, but the new hollow retains real-world size. Place Heart at the supplied seat. The mouth must be visible from above. Allow space for a narrow falling stream and keep the left approach clear. The game maps Shop to the supplied threshold basis vectors. Each vector is one local unit, including scale. Do not export the placement transforms. Inspect front, ±.30 m leans, low angle, over the shelves and directly under the calyx. Match the reference bark and tiled roof. Inspect at room scale before finalising tiny details. The game fits narrower walls at runtime.

## Return

Run `node check.mjs harvest.glb` with Node 22+. Supply the report, the single GLB and a list of parts still outstanding. Keep Blender source and texture masters outside the game. First delivery can be Heart, Calyx, Petal and Leaf alone. The remaining pieces switch over by name.
