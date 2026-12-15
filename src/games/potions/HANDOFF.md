# Potion Pour handover

## Start here
- Kas playtested the garden on Quest. Keep the valley composition and the long overhead vines. The four views show exposed joins when leaning. Play at [PlayWall](https://kazkdp.github.io/playwall/).
- Game revision `c67244c` follows the spatial valley Kas liked on Quest at `2d0bbe8`. The release includes the garden, frame, pour cutoff, celebrations and sound pass. The newer Little Railway work is preserved.
- Stay inside src/games/potions and its own tests. Follow AGENTS.md. The approved per-game outline option is the only shared change in this pass. Keep further work game-local. No buttons, new puzzles or difficulty changes. Keep the existing hanging gems, lanterns and Home pull ring.
- The old tiny shelves, books, orb, hourglass, vials, coloured runoff, open-air spills and spinning ring finale are gone.

## Stage and window
- Use wall-local metres, +Y up, +Z towards the room. PlayWall unfolds the wall group. game.js synchronises the separate stageRoot for shelf props, hands, bottles and effects. Preserve passthrough and SDK ownership.
- index.js uses walnut accent 0x493324. hideWallOutline suppresses the PlayWall line and halo only during play. living-edge.js now uses depth-tested rounded bark, ivy and stem sockets. The hub and transitions keep their outline.
- elderbloom.js and valley-art.js stage one GLB each via IWSDK on the main thread. Choose compact 1.10 × 0.66 m or wide 1.85 × 1.30 m at 1.475 m width. Both use identity meshes and shared atlases. Preserve fallback, late upgrade and rollback on exit.
- Keep the Antigravity bakes. Elderbloom has six meshes merged to 17,350 triangles. Valley has nine merged to 33,670 compact or 33,742 wide. VALLEY-BRIEF.md records the Blender layout. The art is already integrated.
- tree-shape.js locates the trunk and pendants. Back bark reaches z=-0.1293, supports -0.135, foliage -0.158 and terrain -0.19. Keep the front edge below the back-tier glass plane at +0.0955 m.
- valley-layout.js fits the arches, water, smoke and flight anchors together. Door z=-2.68 m, cascade joins -3.04, -2.76 and -2.42. The roof covers 58% of the clear opening at the reference views. Keep the world fixed as the viewer leans.
- valley.js clips per eye and batches land, foliage, shore, water and sky. cottage.js, woodland.js and spring.js build moving layers and fallback scenery. Only the far mountains and water reflections use valley.webp.

## Living garden
- garden.js shares lighting, time, growth, wind and proximity. shelf.js passes existing inputs and level changes. lighting.js adds moving dapple, contact bands and crystal bounce. Two lantern PointLights and bottle ContactShadow remain. No extra tracking permissions.
- vines.js and room-garden.js unfurl up to six shoots per side from the crown and sill over rounds 2–10. The tip depth limit is 1.14 m without a scan or 1.86 m with space. Tight scans skip shoots. The two floor runners join the sill at 0.375 and reach 1.14 or 1.96 m. Bounds do not describe individual furniture.
- Home stays at x=w/2+0.045 and z=0.055. The fitted tree and lip recess at the socket. CPU clearance fades moving objects and the shader protects each eye. game.js reads existing SDK grip distance for visual clearance throughout the 24 cm pull because PlayWall reserves nearby hands. Never route them into gameplay.
- The first cork of each colour plants a flower until game exit. Undo removes the affected spell. The next level clears active spells while the garden keeps its growth. enchantment.js owns frost, sunlight, bloom, sprout, embers and stars.
- breeze.js, proximity.js and vines.js share motion and clearance for leaves, hands and perches. Keep the centre, held bottles, head and Home clear. drift.js carries 22–106 leaves and petals. wisps.js adds up to 144 motes tinted by saved colours. Both quiet down during a pour.
- butterflies.js has four window flights and up to eight smaller room flights. nectar.js adds four jewel damselflies and an occasional 62 mm emerald hummingbird visiting the bellflowers. Keep the old crown wren, its call and the mushroom picker out.

## Woodland atmosphere
- breeze.js drives a travelling gust every 19 seconds. Keep gustAt aligned in JS and GLSL for perches and leaf tips. Some bellflowers tuck their stamens inside a glowing cup, then reopen in the breeze.
- dew.js follows the actual tips from vines.js, then freezes the release point for free fall. wisps.js shares its batch with the sparks and two groups of fireflies that form crescents and butterflies.
- moonlight.js projects two soft pools on the floor plane, using a single generated canopy texture. The lace texture belongs to garden.js. No furniture occlusion or extra tracking.
- audio.js follows the front and the hummingbird using the existing nine emitters. Woodland calls alternate sides in quiet passages. Offline 48 kHz checks exercised both spatial and stereo ambience, silence after an update pause and anchor cleanup.

## Pouring and celebrations
- game.js owns IWSDK OneHandGrabbable proxies and separate visual roots. Preserve hand-punch.js, tracking grace, two-hand pours and lip assist. layout.js and shelf.js set the three tiers. levels.js generates deterministic four-unit puzzles with up to six colours.
- Glass spans -0.114 to +0.136 m. The four marks go from the -0.090 m floor to +0.070 m in 40 mm steps. Keep CAVITY, liquid-physics.js and liquid-shader.js aligned. optics.js borrows the SDK environment. No transmission or extra render targets.
- Only active transfers show a rim sheet. Glass highlights fade in place. stream-physics.js and falling-stream.js track emitted versus landed volume. impact.js drives the splash. Keep arrivalCap and the final bead before corking. A last emission and cutoff may share one frame.
- recipes.js controls viscosity and motifs. completeBottle starts reaction.js, the cork, the colour trail and a four-note phrase. Empty bottles retire after solving. finale.js lifts sealed bottles in place and opens a cupped flower for each colour.
- A regular clear releases one butterfly per flower. Every fifth level adds two per colour flying towards the floor vines. Level 15 can show 18. Reset the batches before loading the next level. No white rings or throwing.

## Sound
- audio.js synthesises Web Audio through the SDK listener. It owns nine positional emitters per visit, one for flowing liquid, six shared by short cues and two for falls and leaves. The stereo fallback uses a private return to kit.js. Never close the shared context.
- game.js sends flow, receiving fill, drop height, viscosity and arrival surges. Source glugs and receiver impacts use separate positions. Pitch follows glass fill. The return clink coincides with shelf contact. The pour and garden fade if XR frames stop. Exit disconnects all emitters.
- Overlapping seals share one melody for 440 ms. A flower answers the trail at its destination. Every fifth clear has a longer musical answer and a soft left/right landing at the floor plants.
- Verification for the previous garden release (c67244c) included 189 repository tests, 33 Potion Pour tests and the production build. Run npm test, node --test src/games/potions/*.test.js tests/potions-*.test.js and npm run build from the repository root before publishing.
- For c67244c, Chromium with simulated poses checked post-pour hold, two-hand pours, undo, level transitions and exit. Geometry checks covered ten wall sizes and 240 edge sightlines. Offline 48 kHz Web Audio checks covered spatial and stereo output, overlap, pause and exit. The six-cork stress mix peaked at −8.5 dBFS. These are desktop checks. This revision still needs Quest measurements.

## Quest feedback pass
- spring.js sweeps wet slate and moss around the pool. The near edge is now at −0.222 m. A geometry guard checks the crest against the water’s 2 mm wave. valley-art.js samples the fitted bed once for the shallows. Both drops have foam at impact.
- garden.js anchors the folded plant bases and passes the sockets to elderbloom.js for contact shade. Keep CPU sway and the vine shader in sync. Floor growth waits until the sill fork is open. The path, root shadows, tree grain, stepping rocks and fir haze use the existing valley atlases.
- shelf.js sizes the two lanterns by wall width and height, about 1.42× and 1.48× on the two reference walls. The mounts start at ±0.40w. The 0.22 m mystery reveal follows the swinging centre.
- Desktop checks passed for all 36 Potion Pour tests and the production build. Simulated wall states checked outline visibility. Offscreen Chromium checked growth through round 10 and attachment points at ten wall sizes. The final 96 stereo eye views of Home matched the isolated ring, cord and socket across two wall sizes, with and without scan bounds, at rest and during straight and diagonal pulls. No Quest sign-off yet.

## Next Quest check
1. Retake the four playtest angles with ±30 cm leans and a close downward view. Check both eyes for the bank, cut stems, crown joins and wall outline. Check the Home ring and return transition.
2. Watch the first cork grow a continuous runner. Check held bottles, high pours and mystery reveals at both lanterns. Compare the level 5 and level 15 landings, audio and frame pacing.
3. Compare rounds 1, 5 and 10 in passthrough. Check side growth, moonlight contrast, dew attachment, wingbeats, directional rustling and frame time. Pull Home diagonally with both eyes open at full growth.
