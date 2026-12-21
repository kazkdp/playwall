# Drop & Smash

## Entry and coordinates
- `index.js` registers `drop-smash`, order 185, room mode, no tool. The animated blue balloon is portal 19. No shared files change.
- `game.js` mounts under the supplied group. The stock outline would cross the descent, so the game opts into `hideWallOutline` and supplies continuous cobalt trim.
- `layout.js` fixes the origin at the initial head position in stage space. The axes remain aligned with the locked wall. Distances in the simulation are metres before uniform reach scaling. Forward distance d is −z.
- `stage.js` joins wall, bend and balcony into one indexed stencil mesh, writing only 0x80 at order −90. The near lip stays ahead of the feet. Approaching it hides the mask. The headset view is never adjusted.
- `courtyard.js` builds the loggia, hills and orchard. Static vertex pigments, analytic lighting and contact shading avoid shadow passes. All assets are local procedural geometry.

## How to play
- Take one of 16 objects from the four shelves on the left. The top row holds marbles, fizzy soda, dice and striped rubber balls, nearest to farthest. Pinch, curl a hand, or use a controller trigger. A reaching pinch draws distant stock closer. A depleted socket refills.
- Release left of centre for the lift or right of centre above the stairs. Gentle forward motion carries farther. Velocity is capped. Set objects down low over the small tray on the right to load it.
- Squeeze the red hopper lever for one balloon. Move it about 6 cm to release all nine. Let go for refill after the run clears.
- The low orange handle tips the tray. The blue pause wheel toggles slow motion. The left brass crank toggles deck height or follows a vertical drag. The cyan knob rinses the court. Leave with PlayWall’s pull ring.
- `controls.js` uses SDK OneHandGrabbable proxies, Grabbed, and PlaySystem hand shape/select for fist, assisted pickup and release. The SDK fixed grab radius alone misses back rows. A tracking gap over 135 ms retires held stock.
- `machinery.js` separates the moving woodwork from input targets. Clocks slow only for the simulation and its effects.

## Destruction and cost
- `dynamics.js` runs bounded 144 Hz substeps. Shared physics is off. Swept tread contacts, axial support, sphere and capsule pairs, rolling, damage and delayed rupture approximate rigid and soft bodies.
- `objects.js`, `fracture.js`, `palette.js` build the rack, slosh planes, glass profile patches and irregular fruit cells. Debris uses simplified support, with bounded bead pairs.
- `optics.js` and `debris.js` implement pressure deformation, tear, moving liquid crowns, drape, strands, droplets, films, drips and wash. These are procedural surfaces and ballistic approximations. Paint overlaps by alpha. No coupled fluid solver, VAT or physical refraction.
- The membrane sequence follows Lund and Dalziel, [Bursting water balloons](https://doi.org/10.1017/jfm.2014.453). The supplementary video was inaccessible. [SideFX VAT](https://www.sidefx.com/docs/houdini/nodes/out/labs--vertex_animation_textures-3.0.html) informed the decision to avoid per-frame lookup textures.
- `audio.js` builds original modal and noise buffers, 13 positional voices on the SDK listener, one early reflection and a compressor. No music or external assets.
- Limits are 36 bodies, 16 sheets, 432 secondary pieces, 72 loose contents and 108 marks. Slow frames reduce secondary detail. Batches exist before prewarm. Game disposal removes SDK proxies, hand skins, sound nodes and instance buffers. PlaySystem frees geometry and materials.

## Bottle collection
- `bottles.js` holds seven profiles for eight vessels. `rolling.js` tips right-side and tray releases, resolves rounded spines, and uses ring support, rolling inertia, wobble and slip. Impact speed, rim and edge loading, strength and accumulated damage decide the break. No scripted step numbers.
- `cargo.js` packs and spills the same nine marbles, six dice or five rubber balls. Small steps use simplified contacts, downhill assistance and a boundary at the split. Dice align to a face on settling. The 72-piece pool reuses settled pieces first. `cargo-view.js` draws the contents and the loose pieces with the same shaders.
- Glass splits into five pairs of matching shoulder and foot patches. Position and spin follow the parent. Glass, interior contacts, splash sheets and dice dynamics are approximations. There is no fracture solver or physical optical transmission.

## Bottle verification
- The 18 game tests include repeated short reaches, impact timing, mixed trays, a spill during a cascade and a later throw scattering settled marbles. All passed, as did the production build with existing Zod and large chunk warnings.
- In 40 seeded stair releases per new solid filling, 40 marble bottles, 40 dice bottles and 37 rubber ball bottles broke. All 360 marbles and 185 balls settled on the landing. 215 of 240 dice stayed on steps. All four new bottles broke at distinct locations in each of six mixed tray runs.
- A 64-second Node simulation with a fresh release every second reached the 72-piece limit. Update plus instance writes measured 0.46 ms median, 2.42 ms p95 and 10.87 ms maximum, excluding rendering, the host and XR.
- Desktop WebGL review covered the shelf and marble spill. The riser was subsequently recessed to eliminate overlapping faces. The browser analyser detected all eight new sounds. All 13 voices detached.
- Chromium/IWER stereo test passed with a controller marble pickup and stair spill, a hand pinch and direct dice drop, rinse from 15 loose pieces to zero and return to menu. No frame or shader errors. Only the existing favicon and parallel compilation extension warnings appeared in the browser.

## Slate and water update
- Satin slate treads and decks have lighter nosings. The splash uses a 96 × 20 grid, tangent normals, rolled edges, sky reflections and finer mist. Check simultaneous splashes on device for added vertex cost.
- 13 game tests and production build passed after this change. Reviewed courtyard and impact in desktop WebGL.

## Initial implementation checks before the slate update
- 13 game tests and the production build passed. The lazy module was 60.03 kB or 26.62 kB gzipped. Vite warned about existing large chunks and Zod annotations.
- Five layouts passed the aperture checks. The machinery ray test covers 204 paths through the actual mechanism geometry. Handle centres clear the reserved home-ring cylinder in 108 configurations.
- Scripted inputs produced 20 breaks in 20 blue drops, and nine successive single releases with a refill. The mixed test ran 24 cascades with six rinses.
- A separate 96-second simulation released 216 balloons with 24 refills. Node measured update and instance writes at 0.15 ms median, 0.41 ms p95, 11.34 ms max in isolation. With headless Chromium active, p95 was 3.74 ms and max 107.69 ms. These exclude rendering and the rest of PlayWall.
- Twelve Node create, cascade and dispose cycles ended with 102.1 MB heap used after forced collection versus 100.6 MB after the first. This does not measure GPU resources. A browser analyser detected all ten breakup sounds. All 13 voices detached.
- Chromium/IWER registered controller gate, slowdown, balloon, lift and tray input, hand pinches on melon and rinse, cleared residue, and returned via the dev home hook. Reopening reset the counters. No game frame or shader errors on the passing runs. Chromium reported a missing site favicon and no parallel shader extension.
- IWER initially had a zero IPD. With `IWER_DEVICE.ipd = .063` and stereo enabled, the active WebXR session reported two views 63 mm apart at centre and ±13 cm offsets, with the game origin fixed. The single gate and return worked in that pass. Validate the actual view on Quest.

## Verification and next checks
- Run `node --test tests/drop-smash.test.js` and `npm run build`. Tests cover sightlines, home-ring clearance and controls, breakage, repeated refill and wash, and disposal.
- IWER uses `npm run dev:runtime` and the injected Quest 3 in development. `__setWall()`, `__open('drop-smash')`, `__play().state` and `__home()` are available in the browser console.
- For hardware use this branch with `npm run dev:runtime` and its trusted HTTPS LAN address in Quest Browser. Use a clear space, place and lock the wall at a comfortable distance, then press the blue balloon.
1. Check seated, child-height and standing views. Look down naturally through both eyes, verify the first tread and both ends of lift travel, then peek from each side. Check real hand passthrough and reach without leaning.
2. Try 20 blue drops and repeated full loads, a mixed bottle tray, picking up each new bottle at short reach, the lift and slow motion during flight, interrupted tracking and both input modes. Listen quietly for separation and peaks.
3. Profile 72 Hz and then 90 Hz, including the first rupture, repeated cleanup and home/re-entry. Hardware timing, multiview clipping, fatigue and comfort remain unverified. Do not publish from this branch.
