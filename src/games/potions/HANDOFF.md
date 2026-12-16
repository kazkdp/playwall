# Potion Pour handover

## Start here
- The Quest build on [PlayWall](https://kazkdp.github.io/playwall/) is d80aeb3. The eight-vine revision lives on potions/eight-vines. Levels 1–2 use two colours. Level 14 onwards has six colours and two spare bottles.
- Stay inside src/games/potions and its tests. Follow AGENTS.md. Preserve the valley, shelves, hanging gems, reveal lanterns, existing puzzle rules, passthrough and Home pull. Kas wants growing vines above and beside the player. No floor runners, separate pot, crown wren or mushroom picker.
- Antigravity owns Blender. HARVEST-BRIEF.md is the export contract for the new artwork. The Antigravity ZIP also contains the reference bakes, textures, placement.json and check.mjs. Keep the ZIP and Blender files outside Git.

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
- Four potion vines and two flowering sprays per side. Solve order alternates sides, then reuses open slots. Only a potion grows a fruiting vine. Seasonal growth fills in ambient foliage over racks 2–10. Depth limits are 1.29 m without a scan or 1.97 m with space. A very shallow or narrow side uses a single short crown fallback. Keep low ceilings clear.
- Home stays at x=w/2+0.045 and z=0.055. The fitted tree and lip recess at the socket. CPU clearance fades moving objects and the shader protects each eye. game.js reads existing SDK grip distance for visual clearance throughout the 24 cm pull because PlayWall reserves nearby hands. Never route them into gameplay.
- The first cork of each colour tints garden motes for the visit. Undo removes the affected active spell. The next level clears active spells while the garden keeps its growth. enchantment.js owns frost, sunlight, bloom, sprout, embers and stars.
- breeze.js, proximity.js and vines.js share motion and clearance for leaves, hands and perches. Keep the centre, held bottles, head and Home clear. drift.js carries 22–106 leaves and petals. wisps.js adds up to 144 motes tinted by saved colours. Both quiet down during a pour.
- butterflies.js has four window flights and up to eight smaller room flights. nectar.js adds four jewel damselflies and an occasional 62 mm emerald hummingbird visiting the bellflowers. Keep the old crown wren, its call and the mushroom picker out.

## Woodland atmosphere
- breeze.js drives a travelling gust every 19 seconds. Keep gustAt aligned in JS and GLSL for perches and leaf tips. Some bellflowers tuck their stamens inside a glowing cup, then reopen in the breeze.
- dew.js follows the actual tips from vines.js, then freezes the release point for free fall. wisps.js shares its batch with the sparks and two groups of fireflies that form crescents and butterflies.
- moonlight.js projects two soft pools on the floor plane, using a single generated canopy texture. The lace texture belongs to garden.js. No furniture occlusion or extra tracking.
- audio.js follows the front and the hummingbird using the existing nine emitters. Woodland calls alternate sides in quiet passages. Offline 48 kHz checks exercised both spatial and stereo ambience, silence after an update pause and anchor cleanup.

## Pouring and harvest
- game.js owns IWSDK OneHandGrabbable proxies and separate visual roots. Preserve hand-punch.js, tracking grace, two-hand pours and lip assist. layout.js and shelf.js set the three tiers. levels.js generates deterministic four-unit puzzles with up to six colours.
- Glass spans -0.114 to +0.136 m. The four marks go from the -0.090 m floor to +0.070 m in 40 mm steps. Keep CAVITY, liquid-physics.js and liquid-shader.js aligned. optics.js borrows the SDK environment. No transmission or extra render targets.
- Only active transfers show a rim sheet. Glass highlights fade in place. stream-physics.js and falling-stream.js track emitted versus landed volume. impact.js drives the splash. Keep arrivalCap and the final bead before corking. A last emission and cutoff may share one frame.
- recipes.js controls viscosity and motifs. completeBottle starts the reaction, cork, music and one order. finale.js connects gameplay to harvest-cycle.js. Keep physical bottles in the hand through tracking grace and return. Only a corked bottle at rest can launch. Undo retracts its order, restores glass and removes any delivered stock.
- orchard-flower.js lifts the real bottle, spins the green blades and drains a visual fill override into the heart. heartSeat(w,h) and the shop basis in valley-layout.js must match placement.json. The last flight frees the rack after release. Jobs retain colour and continue through the next rack. Exit clears the visit.
- vine-routes.js joins each socket and crown fork to a hanging branch by arc length. Sap slows for 2.32 s from IMPACT before petals open. Keep vine, wisps, fruit load, dew and insect flex aligned. Slots 0–7 own their colour, with a fine tint in the grain after pickup. The last two berry lights follow the couriers. Undo restores the previous tint.
- couriers.js sends up to two bluebirds from the waterfall to ripe tips and through the left arch. A lone fruit waits 2.8 s. The feet and vial share one pickup pose. woodland-shop.js fits the storefront to the existing cottage. A delivery tints the chimney plume and sends a squirrel, rabbit, hedgehog, fox or mouse along the path with the vial. One wayside bloom persists per shared colour.
- harvest-art.js imports art/harvest.glb via a static Vite URL. Antigravity's 15 meshes share one 2048² atlas and total 13,201 triangles. Keep the file present at build time. The IWSDK main-thread transaction upgrades procedural parts in place and rolls back after staging settles.
- The calyx grip is 10 mm above the exported origin. Keep the 128 mm extension and petal retraction in orchard-flower.js and finale.js aligned with couriers.js. Leave 140 mm for the hanging vial plus 26 mm branch sag. Shop stock sits at local Y .130 and Z .113. valley-art.js samples fitted flagstones once and shares the height profile with the customers.

- Keep shelf.finishFrame(dt) after finale.update(dt). This appends newly opening vine surfaces to a single index buffer and reads current fruit, courier and sap poses for the light batch. The loop apex and leaf pivot share ROTOR_SEAT. The splash starts at jet contact. Shop bulbs sit on the two awnings.
- shelf.js batches rods, pads and ring colours. Full glass detail returns when held, targeted, hovering or within .56 m. At rest past .66 m the same profiles use 32 sectors. Keep the grab capsules and liquid simulation independent of mesh detail.

## Sound
- audio.js synthesises Web Audio through the SDK listener. It owns nine positional emitters per visit, one for flowing liquid, six shared by short cues and two for falls and leaves. The stereo fallback uses a private return to kit.js. Never close the shared context.
- game.js sends flow, receiving fill, drop height, viscosity and arrival surges. Source glugs and receiver impacts use separate positions. Pitch follows glass fill. The return clink coincides with shelf contact. The pour and garden fade if XR frames stop. Exit disconnects all emitters.
- Overlapping seals share one melody for 440 ms. The heart, bloom, pluck and shop each have positional cues. Every fifth clear plays a longer phrase.

## Checks and handoff
- All 44 Potion Pour tests and production build passed. Simulated double-rack runs on compact and wide layouts exercised all eight vine slots, all eight blooms and twelve deliveries each with audio. Pour and undo passed. No physical Quest verification of this revision yet.
- Desktop checks covered growth, stem attachment and water coverage at ten wall sizes. The Home ring and cord matched isolated pixels across 96 simulated eye views during harvest. With the delivered bake, both reference layouts exercised all 15 parts, all six vial pickups and the full delivery queue in desktop Chromium. No physical Quest verification yet.
- The mature canopy is one draw, 57,152 triangles. Dormant potion vines submit no geometry. The six-colour puzzle and SDK grab behaviour are unchanged.
- Run node --test src/games/potions/*.test.js tests/potions-*.test.js and npm run build for this milestone. Run the full repository tests and build before publishing.

## Next
1. Quest playtest the eight vines after release. Check colour, speed and visibility at solves one, seven and eight. Listen for all eight pickup notes.
2. Check close leans and both eyes, especially at Home, the water bank, tree joins and hanging tips. Compare rounds 1, 5 and 10 in passthrough. Check simultaneous pours, delivery colours, audio and frame pacing with the final art.
3. Profile the full canopy and glass on Quest before cutting detail. Look for a hitch on first harvest and check texture memory after returning Home.
