# Potion Pour handover

Kas approved the enchanted tree with two windows after the glass and flow pass at 80b6eb0.
The baked Elderbloom frame, layered valley and room effects are integrated. Kas will test on Quest later.

## Enchanted world
- elderbloom.js stages one art/elderbloom-*.glb on the main thread via IWSDK. Compact is 1.10 × 0.66 m, Wide is 1.85 × 1.30 m. Choose Wide at 1.475 m width. Keep the six wood meshes at identity with one shared colour, normal and roughness atlas set.
- The runtime merges 17,350 triangles into one draw, fits the trunk and windows separately and leaves depth in metres. Keep the centre darkest behind the glass. tree-shape.js defines trunk and pendant placement and the fallback on slow or failed loads.
- The deepest bark is at z=-0.1293. The supports reach z=-0.135. The nearest painted terrain is at -0.25. Front bark stays at or behind z=0.073. Keep the 0.0955 m back-tier glass plane clear.
- valley.js fits art/valley.webp to a cut skyline, cottage at -1.04 m, falls at -1.68 m, sloping foreground and ridge at -4.8 m. Both eyes see fixed geometry clipped at the wall. PlayWall owns the unfold stencil.
- garden.js owns the atlas, three inner herb depths, matched shader uniforms and cleanup. shelf.js calls it with the existing head pose and bottle list. The existing space() supplies room limits on entry. No new tracking permissions.
- shelf.js holds six hanging crystal level markers, the lanterns used for mystery reveals, the rack, and curios on large walls. The two former corner poke entities and touch checks were removed. Undo and reload are dev helpers only.
- vines.js shares six paths and wind between the growth shader, butterfly perches and lights. Growth continues across levels. Keep Home clear beside the right edge and hold central foliage behind the glass.
- butterflies.js animates four instanced insects. wisps.js draws fireflies, spray, smoke and up to six simultaneous cork trails. Fade near the head and between the viewer and held bottles. audio.js plays a quiet answer at the flower when a trail lands.
- All 30 game tests and npm run build passed. Chromium checked two simulated eye offsets at both arches, ten wall sizes, active pours, simultaneous completions, level 15 advance and cleanup. No hardware measurements yet.
- The returned Elderbloom_Sculpted.blend uses Blender 5.3. Runtime GLBs come directly from Potion-Pour-Elderbloom-Baked.zip. The game owns all props. No progress plate or corner buttons.
- Baked integration passed 30 tests, the production build and Chromium checks of 1,500 support placements, six gem attachments across ten sizes, failed loads, exit during loading, pouring and level 14 to 15. No input changes.
- The earlier procedural pass used IWER for launch, eight-bottle loading and return home. Quest 3 review pending.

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
1. Check stereo depth near the chimney and falls on Quest at compact and wide sizes. Lean sideways, then inspect the sill, flower perches, butterfly turns and light trails.
2. Check the Home ring, held bottle visibility, chime volume, lantern reveals, first load, re-entry and level 14 frame pacing on Quest.
3. Check high pours, wrist turns, final beads and the cork melody on hardware before making further changes to flow.
