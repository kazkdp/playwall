# Art brief: the Heartwood trunk (Blender sculpt and bake)

Written by Claude for Antigravity, 2026-12-17. Kas will hand you this file. You have
read-only access to this repository, so **do not change anything in Git**. Build the
asset in Blender, run the checks in section 7, and give Kas one zip (section 8). Kas
uploads it to Claude, who wires it into the game.

## 1. What this is for
Heartwood is a new PlayWall game for Meta Quest 3 in mixed reality (passthrough). The
player's real living room stays visible. In this game the play wall is replaced by **one
ancient, magical tree** that stands in the room. The player stands 0.6 to 1.5 m in front
of it and pours glowing potions between floating bottles. Each finished potion is poured
into an **open hollow in the trunk (the "heart")**. The tree then fills with the liquid's
light: the deep fissures in the bark glow and a pulse of light races from the heart down
into the roots and up through the limbs, and leafy vines grow out across the room.

Your job is the **shape and surface of the trunk only**. Claude's three.js shader does
the colour grading, the glowing fissures, the light pulse, swelling and all animation, using
the maps you bake. The leaves and vines are already built in code; the limbs disappear into
them.

## 2. Look
- An ancient tree, as if it has stood for a thousand years: think a very old oak or yew.
  Characterful and believable, **not cartoon and not photoreal**. It is magical, not
  realistic.
- The silhouette matters most. From the player's spot (1.2 m in front, eye 1.1 to 1.7 m
  high) it must read as a tree with no texture at all: buttress roots gripping the floor,
  an uneven (not round) trunk, a slow twist, a slight lean, limbs splitting near the top.
- The bark is made of **thick plates separated by deep, twisting fissures**. The fissures are
  where the magic light lives, so they are the most important surface detail (section 4).
- It must look good from **0.5 m away**. A child will put their face right up to it.
  Sculpt real depth into the plates and fissures; don't paint it on.
- Original design. Don't copy a tree from any existing game, film or product.

## 3. Shape and size (metres, glTF space: +Y up, front faces +Z, floor at y = 0)
In Blender (Z up) the front faces **-Y** (Blender's Front view), which the glTF exporter
turns into +Z. The trunk's axis stands at the origin.

| Part | Spec |
|---|---|
| Whole tree bounds | x from -1.8 to 1.8, y from 0 to 2.45, z from -1.5 to 1.0 |
| Trunk | about 0.85 m wide by 0.70 m deep at y = 1.0, uneven cross-section, twist about 25 degrees bottom to top, lean at most 4 degrees |
| Base | widens below y = 0.5 into the buttress roots |
| Heart (the hollow) | opening faces +Z, centre at y = 1.25. Upright almond or teardrop mouth, 0.42 m wide by 0.62 m tall. Bark lips curl inward round the mouth. The front of the mouth is at about z = +0.36 |
| Inside the heart | goes 0.28 m back into the trunk, closed at the back (no hole through). Smoother heartwood with growth rings and grain lines that sweep up and down out of the hollow and join the fissure network |
| Roots | 6 or 7 surface roots spreading over the floor 1.1 to 1.5 m from the axis, tapering to 3 to 4 cm thick tips. They sit on the floor (lowest point y = 0, nothing below). **Keep the front clear:** within 30 degrees either side of +Z, roots stop by 0.7 m from the axis (the player stands there) |
| Limbs | 4 or 5 limbs split from the trunk between y = 1.75 and 1.95: left, right, back-left, back-right and one leaning forward over the player (reaching z = +0.9 at y about 2.35). They spread 1.2 to 1.8 m from the axis and end between y = 2.2 and 2.45 in blunt, broken-off ends 8 to 12 cm across. They end inside leaf canopy, so **no twigs and no leaves** |
| Not included | no leaves, no twigs, no moss or fungus geometry, no ground or floor plane, no base disc |

## 4. Fissures (most important)
- Deep fissures run between the bark plates over the whole tree: 2 to 4 cm wide and 1 to 3 cm
  deep, roughly one every 8 to 15 cm around the trunk. Long, mostly vertical, following the
  twist, merging and splitting like real old bark.
- **They must form one connected network**: from every root tip, up the trunk, through the
  lips of the heart, and out to every limb end. Light travels along them, so a fissure that
  dead-ends in the middle of a plate breaks the effect. A few short side cracks are fine.
- Around the heart's mouth the fissures gather and pour into it, as if everything flows from
  the heart.

## 5. Mesh rules
- One mesh, one material, one UV set (UV0). 40,000 to 70,000 triangles for the whole tree.
- Spend detail where the player looks: the front 180 degrees, the heart and the root
  bases. The back and the limb ends can be simpler.
- UV0: non-overlapping, at least 8 px padding at 2048, even texel density, with about
  1.5 times the density on the heart and the front half.
- Smooth normals. Apply all modifiers, scale and rotation (scale 1, rotation 0) before export.
- **Vertex colours (COLOR_0, RGBA, linear)**, computed by script, not painted:
  - R = **flow**: the distance along the surface from the heart's mouth to this vertex,
    divided by the largest such distance on the mesh (0 at the heart, 1 at the farthest
    tip). Use shortest paths along mesh edges (Dijkstra over the edge graph, edge length as
    weight), starting from every vertex within 3 cm of the heart's mouth rim.
  - G = **part**: 0 trunk and heart, 0.5 roots, 1 limbs.
  - B = **branch**: which root or limb the vertex belongs to, as (index + 1) / 16, and 0 on
    the trunk. Roots are numbered 1 to 7, limbs 8 to 12.
  - A = 1.
- **Empties** (glTF nodes, children of the scene root, exported with the mesh), positions only:
  - `Heart`: centre of the mouth opening, on the mouth plane.
  - `HeartBack`: the deepest point inside the hollow.
  - `RootTip_01` to `RootTip_07` (as many as there are roots): the very tip of each root, on the floor.
  - `RootMid_01` to `RootMid_07`: a point on the same root halfway back towards the trunk.
  - `LimbTip_01` to `LimbTip_05`: centre of each limb's end.
  - `LimbMid_01` to `LimbMid_05`: halfway back along each limb.
  Numbering must match the B channel (RootTip_03 is root 3, LimbTip_02 is limb 9).

## 6. Bakes (from your high-detail sculpt onto the game mesh, 2048 x 2048 PNG each)
1. `trunk_normal.png`: tangent-space normal map, **OpenGL convention (green up, +Y)**, the
   glTF standard. Linear (non-colour) data.
2. `trunk_mask.png`, linear, one value per channel:
   - R = **fissure mask**: 1 at the bottom of a fissure, fading to 0 on the plate tops over
     about 1 cm. Inside the heart, mark the grain lines the same way, softly.
   - G = **ambient occlusion**: cavity and contact shading only, with no lights. The inside of
     the heart should be darker towards the back.
   - B = **height**: 0 at the deepest fissure, 1 on the highest plate.
3. `trunk_albedo.png`, sRGB: **bark colour only, with no lighting, shadows, highlights or AO
   in it.** Grey-brown plates with warm and cool variation, darker fissures, a little soft
   green moss on the tops of the roots and the upper sides of the limbs, and a few pale
   lichen flecks. Keep the values in the middle range (not too dark); the game adds the light.

No emissive map, no roughness or metal map, and no lightmap. Don't use Draco or meshopt
compression: the game must load offline on the headset.

## 7. Checks to run before zipping (put the output in REPORT.md)
Write a small Blender Python script that prints these, and paste its output into REPORT.md:
- the triangle count of the exported mesh
- the bounding box (must sit inside section 3's bounds, with lowest y = 0.000 ± 0.005)
- every empty's name and position
- the COLOR_0 min and max for each channel (R must reach 0 and 1)
- the size of each texture (2048 x 2048) and the GLB file size
- that UV0 has no overlaps (Blender's UV overlap select finds nothing)
- the material count (1) and mesh count (1)

Then re-import the exported `trunk.glb` into an empty Blender scene, apply the three PNGs,
and render two 1024 px checks: `preview_front.png` (camera at (0, 1.4, 1.3) looking at the
heart) and `preview_side.png` (from the left at 2.5 m). Neutral grey lighting. These are only
for Kas and Claude to look at; they don't go into the game.

## 8. What to hand over
One zip, `heartwood-trunk.zip`, under 80 MB, laid out exactly like this:

```
heartwood-trunk/
  trunk.glb            mesh + empties + vertex colours; no textures embedded
  trunk_normal.png
  trunk_mask.png
  trunk_albedo.png
  preview_front.png
  preview_side.png
  REPORT.md            the check output from section 7, plus anything you changed and why
  source/
    heartwood_trunk.blend
    *.py               every script you used, so the asset can be rebuilt
```

If something in this brief can't be done, do the closest thing and say what and why in
REPORT.md, rather than stopping.
