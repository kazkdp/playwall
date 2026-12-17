# Heartwood

The potion game (2026-12-17): Kas's living-tree version of Potion Pour. Potion Pour and Elixir Grove were removed (Kas 19:28), so this is the only one. Id `heartwood`, folder `src/games/heartwood/`, order 98.

## The idea (Kas)
No world through the wall. The wall becomes ONE magical tree standing in the room; everything happens in front of it. Each potion that reaches the tree makes it "explode" with that potion's light, which drives the growth; the canopy and vines close round the player level by level until they are inside the tree. Neither real nor fake: magic. Bird destination doesn't matter yet.

## Keep exactly as is (Kas likes these)
- Room canopy and vines (`crown.js`, `ceiling-leaves.js`, `vines.js`, `vine-*.js`, `sap-current.js`), bottles + two-hand pour (`game.js`, `floating-rack.js`, `liquid-*.js`, `layout.js`, `levels.js`), orbs and birds (`harvest-*.js`, `couriers.js`, `finale.js`).
- Window clipping was removed from the garden shaders. There is no window.

## Sap Seed (pending Quest playtest)
- Option 01, Sap Seed, with a wave of growth rings from 04. `tree/heart.js` draws the amber drop, sprout and reflective skin. The baked hollow and fallback use the same `placeTree` anchors. `seed`, `landing` and `pourLip` are in wall metres.
- `orchard-flower.js` curves the automatic jet into the left shoulder. `layout.js` opens a central gap at rack creation while preserving height, depth and Home clearance. Hand pouring is unchanged.
- `harvest-cycle.js` calls drink at IMPACT, then burst after CHARGE (0.52 s), independent of fruit availability. `finale.js` forwards both to the tree. The receiving leaf, bead and stalk are gone.
- The existing vine climbs still start at the soil joint after SOIL_TIME. Decide how they emerge from the tree separately. Check brightness, stereo clearance and frame time on Quest before signing off.

## The tree (`tree/`)
- `shape.js`: `TREE`/`ROOTS`/`LIMBS` = the bake contract (docs/briefs/heartwood-trunk.md). `placeTree(space)`: stands on the real floor, scale from ceiling height (.85-1.12), axis z = -.42*scale, squeezes limbs/roots behind (room gap) and beside (room box); `toWall()` mirrors the shader squeeze. `standInTrunk()`: code-built trunk to the same contract (COLOR_0 flow/part/branch, anchors). `rootGeometry` builds the feeder root to `soilPoint`.
- `bark.js`: one shader. Stand-in: Voronoi bark plates + fissures per pixel; `BAKED` define uses albedo/normal/mask maps. Lighting in WALL space (`wallFromWorld`, updated in onBeforeRender). Bursts run along vertex flow (`FLOW_SPEED`), fissures widen and the bark swells at the front, the heart glows from within and lights its lips. `floorGlowMaterial`: additive pool on the floor.
- `pulse.js`: `BURSTS` (3) slots in `magic.bursts` (rgb*strength, start time), `magic.afterglow` breath. Pure, tested.
- `create-tree.js` sets `magic.dose` at first contact. A burst drives bark, canopy and `audio.treeSurge`. A returning bird gives a half burst. `setLevel` sets the curtain stage.
- `curtain.js`: hanging vine strands around the player (110 strands, 2 leaves/node, one instanced draw). Grow with `gardenStage(level)` in spurts driven by bursts. Rules: never below `LOWEST` (1.15 m above floor), never within 40 deg of the view to the tree, clamped to the room box (hang along real walls).
- `lighting.js` `WINDOW_LIGHT` now has `treeLight(p)` (burst shell racing out from `treeHeart` at 1.7 m/s + afterglow) and `throughLeaf()` (backlit glow + looking up into the canopy); used by vines, ceiling leaves and the curtain.
- `world-fit.js`: courier perch on the right limb, roost in its leaves, `passX` keeps the bird round the trunk's right side.
- Dev: `__heartwood.burst(hex,k)`, `.grow(k)` (show enclosure stage now), `.sendOrb(hex)`, `.sap(hex)` (intake only), `.demoSolve()` (full delivery), `.state.tree`.

## Baked trunk (Antigravity, PR after 215)
- `art/trunk.glb` (58k tris, COLOR_0 flow/part/branch, empties) + `art/trunk_{albedo,normal,mask}.webp` (PNG→WebP). Loaded by `tree/baked.js` via `?url` + GLTF transaction; swaps out the code stand-in once ready (stand-in stays as the loading/fallback shape and test contract).
- Anchors copied into `tree/shape.js` `BAKED` (Heart, HeartBack, LimbMid/LimbTip/RootTip). Perch = LimbMid[1] + 13 cm; roost = LimbTip[1]. Brief: docs/briefs/heartwood-trunk.md.

## Tests
`node --test src/games/heartwood/*.test.js tests/heartwood-*.test.js`, then `npm run build`. `world.test.js` covers tree placement (floor, ceiling, room), the stand-in contract, pulse slots, courier perch and curtain safety.
