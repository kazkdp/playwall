# Potion Pour handover

Kas approved the enchanted tree with two windows after the glass and flow pass at 80b6eb0.
Live at 8ff8c0b, the painted cottage and falls read flat to Kas in the headset. Keep the baked frame. The new valley is a local spatial prototype pending the Antigravity art pass.

## Enchanted world
- elderbloom.js stages one art/elderbloom-*.glb on the main thread via IWSDK. Compact is 1.10 × 0.66 m, Wide is 1.85 × 1.30 m. Choose Wide at 1.475 m width. Keep the six wood meshes at identity with one shared colour, normal and roughness atlas set.
- The runtime merges 17,350 triangles into one draw, fits the trunk and windows separately and leaves depth in metres. Keep the centre darkest behind the glass. tree-shape.js defines trunk and pendant placement and the fallback on slow or failed loads.
- The deepest bark is at z=-0.1293. The supports reach z=-0.135. The prototype terrain starts at -0.19 and the foliage cards stay at or behind -0.158. Front bark stays at or behind z=0.073. Keep the 0.0955 m back-tier glass plane clear.
- valley-layout.js fits the walk, house, spring and flight anchors in wall metres. The door sits at -2.68 m. The falls travel from -3.04 through -2.76 to -2.42 m. At the reference eyes the roof spans 57% of each measured opening. Keep the world fixed when leaning.
- cottage.js, woodland.js and spring.js build geometry through valley-mesh.js. valley.js batches land, foliage, water and sky into four draws and clips each eye at the wall. Only the distant ridge at -5.45 m and water reflections sample valley.webp. PlayWall owns the unfold stencil.
- VALLEY-BRIEF.md describes the Antigravity delivery. The Blender 4.3 kit contains both scenes, cameras, named anchors, guides and an exporter. Only the nine static meshes per size go back. Preserve procedural water, plants, flight corridors, smoke, spray and depth clipping during integration.
- The prototype passed 32 game tests, production build, simulated stereo gameplay and ten wall-size checks. Blender export and reimport matched both layouts at 29,114 static triangles each. No Quest measurements of this prototype yet.
- garden.js owns the atlas, three inner herb depths, matched shader uniforms and cleanup. shelf.js passes the existing head, hands, held bottles and play phase. The existing space() supplies room limits on entry. No new tracking permissions.
- shelf.js holds six hanging crystal level markers, the lanterns used for mystery reveals, the rack, and curios on large walls. The two former corner poke entities and touch checks were removed. Undo and reload are dev helpers only.
- vines.js shares six paths and wind between the growth shader, butterfly perches and lights. Growth continues across levels. Keep Home clear beside the right edge and hold central foliage behind the glass.
- butterflies.js animates four instanced insects. wisps.js draws fireflies, spray, smoke and up to six simultaneous cork trails. Fade near the head and between the viewer and held bottles. audio.js plays a quiet answer at the flower when a trail lands.
- The returned Elderbloom_Sculpted.blend uses Blender 5.3. Runtime GLBs come directly from Potion-Pour-Elderbloom-Baked.zip. The game owns all props. No progress plate or corner buttons.

## Living room and lighting
- lighting.js shares the warm cottage and cool falls light across bark, shelves, leaves and petals. Shelf contact bands, moving dapple, hanging crystal bounce and two fireflies are shader effects. Keep the two lantern PointLights and SDK ContactShadow under bottles.
- breeze.js drives damped gem and lantern swings, staggered foliage, smoke and insects. A bottle returning to its slot nudges the chains. The mystery reveal uses the same lantern coordinates.
- proximity.js smooths wall-local hand positions for brush and startle responses. Hand loss fades influence. Butterflies approach a steady bottle at the side. Keep input decisions in game.js.
- drift.js sends folded petals out of both windows continuously. Reach is capped at 1.22 m without a scan and 2.15 m with space. The play box supplies limits. Individual furniture is outside that model. clearView in vines.js protects the eyes, held bottle sight lines, Home and the window edges.
- enchantment.js derives frost, sunlight, bloom, sprout, embers and stars from corked colours. Undo and level changes remove them. Base vines and drift continue. The valley animates panes, swifts, shafts, spray and ripples.
- audio.js reserves two spatial buses for waterfall and rustling. Wing beats, birds and shelf creaks share the short sound pool. Movement and ambience recede during pours. Check physical mix and headroom on Quest.
- 30 Potion Pour tests and production build passed. Chromium simulated poses checked both arches, two-bottle pouring, hand loss, audio routing, undo, six effects, level 15, cleanup, 1,500 supports across ten sizes and slow or failed GLB loads. IWER entered XR, opened the game, loaded eight bottles and returned Home. No Quest hardware measurements yet.

## What to preserve
- Work in src/games/potions and its own tests. Follow the repo AGENTS.md.
- Wall-local metres, +Y up and +Z into the room. The backdrop lives on the wall. The stepped rack and held bottles live on stageRoot.
- game.js owns IWSDK OneHandGrabbable proxies, one per bottle, with independent visual roots. Keep one- and two-hand pours, tracking grace, lip assist and hand-punch.js.
- layout.js and shelf.js place the three tiers. levels.js owns deterministic puzzles, four units per bottle, reveal rules and up to six colours.
- Physical glass spans y=-0.114 to +0.136 m. The four fill marks run from the -0.090 m pool floor to +0.070 m in 40 mm steps.
- liquid-physics.js owns CAVITY, volume planes, slosh and wet lip. Keep its profile aligned with liquid-shader.js and the outlet. No transmission or postprocessing.
- stream-physics.js and falling-stream.js track emitted versus landed volume. impact.js drives crowns and ripples. Keep arrivalCap gating corking until the last bead lands.
- Four matching layers seal in place. The last cork leads into the existing ring finale, then the next level. No throwing.

## Glass and flow baseline
- The SDK 1.2.0 scene uses the built-in room IBLTexture with intensity 0.8. optics.js borrows the same cube-UV map for the meniscus, rim, stream and droplets. The SDK owns it. No camera sampling or extra render targets.
- liquid-shader.js uses 1.52 IOR, specular-dependent glass opacity, short local refraction through the barrel and a refracted chord estimate for absorption. Keep the rolled rim, punt, etched marks and sealed cork clear of the cavity.
- IWSDK has no dedicated layered liquid solver. Keep the custom volume, contact and flight maths in bottle/stage metres. The lagging submerged interfaces and shoulder draw are optical only.
- recipes.js maps the visible top colour to damping, film lifetime, gulp cadence, stream stretch, impact response and four-note motif. Target rate, thresholds and puzzle rules stay shared.
- traceStream carries filtered lateral momentum through the guided pour. Air enters the pouring bottle on glugs. The final emission and cutoff can occur in one frame, so advance the clock only once.
- The shared surface field curves up the glass. Six recent bottle-local planes and neck limits bound the transient glass film and retain the old tint after draining. No volume is deducted.
- completeBottle starts the coil, aura, reaction.js constellation and audio.js motif. Cyan frost, amber sun, magenta flower, emerald sprout, coral fountain, violet spiral.
- Effects follow the bottle and fade during gathering. Per-bottle materials and shared shapes are disposed separately.
- Run node --test src/games/potions/*.test.js tests/potions-*.test.js separately. npm test only discovers tests in the top-level tests directory.
- Chromium with simulated poses and the built-in RoomEnvironment checked short and high pours, undo, cork timing, six simultaneous effects, finale, level 15 advance and disposal. Quest hardware remains unverified.
- Geometry check measured 3 mm minimum wall thickness, 4 mm rack clearance, 101 mm between adjacent bottles and at least 1.6 mm cork clearance inside the neck.

## Next checkpoint
1. Inspect the returned valley meshes against the Blender anchors. Verify the path, eaves, waterline and both cascade joins at both sizes and from oblique views before publishing.
2. Brush the vines, hold a bottle still, then pour. Check the Home ring, lantern reveals, spatial mix, room reach, re-entry and level 14 frame pacing.
3. Check high pours, wrist turns, final beads and the cork melody on hardware before making further changes to flow.
