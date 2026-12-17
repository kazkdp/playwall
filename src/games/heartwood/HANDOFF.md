# Heartwood

The potion game (2026-12-17): Kas's living-tree version of Potion Pour. Potion Pour and Elixir Grove were removed (Kas 19:28), so this is the only one. Id `heartwood`, folder `src/games/heartwood/`, order 98.

## The idea (Kas)
No world through the wall. The wall becomes one magical tree standing in the room. Everything happens in front of it. Each potion that reaches the tree makes it "explode" with that potion's light, which drives the growth; the canopy and vines close round the player level by level until they are inside the tree. Neither real nor fake: magic. Bird destination doesn't matter yet.

## Preserve across growth work
- Pendant destinations, room clearance, bottles + two-hand pour (`game.js`, `floating-rack.js`, `liquid-*.js`, `layout.js`, `levels.js`), orbs and birds (`harvest-*.js`, `couriers.js`, `finale.js`).
- Window clipping was removed from the garden shaders. There is no window.

## Sap Seed (Kas likes the original on Quest, new tree pass pending playtest)
- `tree/heart.js` draws a neutral crystal drop with a pearl sprout. Amber belongs to a potion. The dose washes from the shoulder through the roots and clears by 0.55 s after the jet ends. The baked hollow and fallback use the same `placeTree` anchors. `seed`, `landing` and `pourLip` are in wall metres.
- `tree/shape.js` narrows the waist 6% on both meshes via `place.fitTrunk` at load. Pass original model coordinates to `toWall`, which includes this taper. The seed uses `place.seedScale` (93% of tree scale) around the fixed pour contact.
- `orchard-flower.js` curves the automatic jet into the left shoulder. `layout.js` opens a central gap at rack creation while preserving height, depth and Home clearance. Hand pouring is unchanged.
- `harvest-cycle.js` calls drink at IMPACT, then burst after CHARGE (0.52 s), independent of fruit availability. `finale.js` forwards both to the tree. The receiving leaf, bead and stalk are gone.
- Check brightness, stereo clearance and frame time on Quest before signing off.

## The tree (`tree/`)
- `shape.js`: `TREE`/`ROOTS`/`LIMBS` = the bake contract (docs/briefs/heartwood-trunk.md). `placeTree(space)`: stands on the real floor, scale from ceiling height (.85-1.12), axis z = -.42*scale, fits each side independently, lifts constrained limbs and spreads under low ceilings. `fitTrunk` and `toWall` share the deformation, including the rear room gap. `standInTrunk()`: code-built trunk to the same contract (COLOR_0 flow/part/branch, anchors).
- `bark.js`: one shader. The stand-in has Voronoi bark plates and fissures per pixel. The `BAKED` define uses albedo/normal/mask maps. Lighting in WALL space (`wallFromWorld`, updated in onBeforeRender). Warm sapwood, directional grain, moss and a split above the heart. `pulse.js` shares `barkTime` and `BARK_MOTION` across wood and shoot.
- `root-contact.js` uses low vertices of the fitted mesh for the contact and pulse map. `first-shoot.js` finds the split at `BUD` by raycast, reads flow from the hit triangle and grows once per visit on the first potion burst. Leaves share `bladePoint` with the seed. Both refit on GLB swap.
- Next Quest check: watch just above the heart on the left at the first delivery. Check sightlines, bark detail, floor contact and frame time.
- `pulse.js`: `BURSTS` (3) slots in `magic.bursts` (rgb*strength, start time), `magic.afterglow` breath. Pure, tested.
- `create-tree.js` sets `magic.dose` on contact. A burst drives the bark and `audio.treeSurge`. A returning bird gives a half burst.
- `world-fit.js`: courier perch on the right limb, roost in its leaves, `passX` keeps the bird round the trunk's right side.
- Dev: `__heartwood.burst(hex,k)`, `.grow(k)` (show enclosure stage now), `.sendOrb(hex)`, `.sap(hex)` (intake only), `.demoSolve()` (full delivery), `.state.tree`.

## Growth (Section 2, pending Quest)
- `tree/surface.js` samples position, normal and flow at the first bud and both shoulder splits. `glassvine-fit.js` fits a `Bough` from each split to its lantern. `sap-current.js` renders the two woody supports, sap and paired leaves in one mesh and refits on the GLB swap. The soil joint, feeder root and window runners are gone.
- `vine-routes.js` shares the bough to FORK_TIME (1.84 s after impact), then follows the individual fruit route to TRAVEL (5.5 s). `finale.js` starts sap at CHARGE + barkTime(flow), including queued doses. `garden.js` and `vines.js` open each side separately. `crown.js` seats its leaders in the upper wood before sampling their children. Ceiling flashes follow the fed side.
- Check the first two pours and late level sightlines in headset.

## Room growth (Section 3, pending Quest)
- `garden.js` advances the whole canopy with `gardenStage(level)`. The crown starts at level 2, reaches around the sides and matures by level 10 where space allows. Undo keeps the growth.
- `tree/curtain.js` fits arches onto crown rings and grows trailing shoots. The hanging foliage clears the 40° half-angle to the tree, a minimum height of 1.15 m above the floor, presented vials and room boundaries. Narrow or shallow scans can prune an entire side.
- `vines.js` batches stems. `ceiling-leaves.js` fits fans to a common motion envelope. `tree/limb-leaves.js` samples four rear and side limbs on the fitted mesh and replants on GLB swap.
- `crown.js` measures distance along the parent chain. `lighting.js` carries the latest two `leafFlash` pulses per side at 1.7 m/s to the tips. Check the amber transition, peripheral density and frame time at full growth on Quest.

## Leaf collection (pending Quest)
- Kas wants the surrounding garden to carry the magic. The heart takes the dose and the light moves on.
- `leaf-collection.js` pairs cyan with willow, amber with oak, magenta with ivy, emerald with plantain, coral with eucalyptus and violet with fern. `foliage.js` shares six instanced batches across the limbs, ceiling and hanging shoots.
- At FORK_TIME the potion favours its species on that side. Existing leaves keep their shape. Some buds wait for their first matching dose even after the canopy fills the room.
- `node art/bake-leaves.mjs` in this folder regenerates `art/lamina.png`. Keep it linear and unflipped. The first shoot, boughs, climbing ivy and falling leaves share its vein detail.
- Desktop WebGL ran 256 of each species separately, then 1,536 mixed in six draws. A simulated six-potion solve reached 1,532 in a 4 m wide room. Check close leaves, overhead shimmer and frame time in headset.

## Baked trunk (Antigravity, PR after 215)
- `art/trunk.glb` (58k tris, COLOR_0 flow/part/branch, empties) + `art/trunk_{albedo,normal,mask}.webp` (PNG→WebP). Loaded by `tree/baked.js` via `?url` + GLTF transaction; swaps out the code stand-in once ready (stand-in stays as the loading/fallback shape and test contract).
- Anchors copied into `tree/shape.js` `BAKED` (Heart, HeartBack, LimbMid/LimbTip/RootTip). Perch = LimbMid[1] + 13 cm; roost = LimbTip[1]. Brief: docs/briefs/heartwood-trunk.md.

## Tests
`node --test src/games/heartwood/*.test.js tests/heartwood-*.test.js`, then `npm run build`. `world.test.js` covers tree placement (floor, ceiling, room), the stand-in contract, pulse slots, courier perch and curtain safety.
