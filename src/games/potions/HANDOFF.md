# Potion Pour handover

## Start here
- PlayWall on Quest is still at d80aeb3. Eight vines, the slow harvest, Whispering Spring and botanical polish are local on potions/eight-vines. Levels 1–2 use two colours. Level 14 onwards has six colours and two spare bottles.
- Stay inside src/games/potions and its tests. Follow AGENTS.md. Preserve the valley, shelves, hanging gems, reveal lanterns, existing puzzle rules, passthrough and Home pull. Kas wants growing vines above and beside the player. No floor runners, separate pot, crown wren or mushroom picker.
- Antigravity owns Blender. SPRING-BRIEF.md matches the extracted kit on branch potions/antigravity-12 in src/games/potions/antigravity-12/. Fetch that folder separately. Keep the ZIP and packed Blender masters outside Git. HARVEST-BRIEF.md covers the current harvest parts.

## Stage and window
- Use wall-local metres, +Y up, +Z towards the room. PlayWall unfolds the wall group. game.js synchronises the separate stageRoot for shelf props, hands, bottles and effects. Preserve passthrough and SDK ownership.
- index.js uses walnut accent 0x493324. hideWallOutline suppresses the PlayWall line and halo only during play. living-edge.js now uses depth-tested rounded bark, ivy and stem sockets. The hub and transitions keep their outline.
- elderbloom.js and valley-art.js stage one GLB each via IWSDK on the main thread. Choose compact 1.10 × 0.66 m or wide 1.85 × 1.30 m at 1.475 m width. Both use identity meshes and shared atlases. Preserve fallback, late upgrade and rollback on exit.
- Current bakes contain six tree meshes and nine valley meshes. The new exports have seven and eleven. Keep both loader paths until final art inspection. Legacy valley omits the cliff, distant firs and static lilies. Its stepping stones depend on the original index ordering.
- tree-shape.js locates the trunk and pendants. Back bark reaches z=-0.1293, supports -0.135, foliage -0.158 and terrain -0.19. Keep the front edge below the back-tier glass plane at +0.0955 m.
- valley-layout.js fits both arches, pond, smoke and flight anchors. Door z=-2.68 m. springPlan owns the roost, root and six pad footprints. Never move the world to follow the viewer. Keep the shore and water behind the front lip.
- valley.js clips per eye. spring-habitat.js adds the bank, glade and roost to the shore batch until SpringSanctuary loads. lily-garden.js draws the six lilies together. spring-memory.js follows shop stock. Undo reverses opening. First deliveries unlock matching blooms and the third distinct colour adds warm underwater lights.

## Living garden
- garden.js shares lighting, time, growth, wind and proximity. shelf.js passes inputs and level changes. lighting.js adds dapple, contact, crystal bounce and live colour spill inside the tree. harvestFocus reduces ambient motion, light and sound during the harvest. No extra tracking permissions.
- Four potion vines and two flowering sprays per side. New fruit alternates sides. A colour retains its tip until pickup. Seasonal growth fills in the canopy over racks 2–10. Depth limits are 1.29 m without a scan or 1.97 m with space. On an extremely shallow or narrow side use a single short crown tip. Partial fruit that yields a tip keeps its doses offscreen. Keep low ceilings clear.
- Home stays at x=w/2+0.045 and z=0.055. The fitted tree and lip recess at the socket. CPU clearance fades moving objects and the shader protects each eye. game.js reads existing SDK grip distance for visual clearance throughout the 24 cm pull because PlayWall reserves nearby hands. Never route them into gameplay.
- The first cork of each colour tints garden motes for the visit. Undo removes the affected active spell. The next level clears active spells while the garden keeps its growth. enchantment.js owns frost, sunlight, bloom, sprout, embers and stars.
- vines.js shares joint flex, brush, load and clearance with dew, wisps and perched insects. vine-botany.js supplies modelled stalks, leaves, curls and two-tier bells. Each base must match a stem ring. Keep crownRings, the fork and the room samples aligned. drift.js shares the blade shading. Pour and harvest reduce ambient motion.
- butterflies.js has four window flights and up to eight smaller room flights. nectar.js adds four jewel damselflies and an occasional 62 mm emerald hummingbird visiting the bellflowers. Keep the old crown wren, its call and the mushroom picker out.

## Woodland atmosphere
- breeze.js drives a travelling gust every 19 seconds. Keep gustAt aligned in JS and GLSL. Some bells close around their stamens. orchard-flower.js holds the fruit petals cupped between feeds. On ripening they unfold in two waves. harvest-art.js shades Petal by local coordinates on both asset paths.
- dew.js follows the actual tips from vines.js, then freezes the release point for free fall. wisps.js shares its batch with the sparks and two groups of fireflies that form crescents and butterflies.
- moonlight.js projects two soft pools on the floor plane, using a single generated canopy texture. The lace texture belongs to garden.js. No furniture occlusion or extra tracking.
- audio.js follows the front and the hummingbird using the existing nine emitters. Woodland calls alternate sides in quiet passages. Offline 48 kHz checks exercised both spatial and stereo ambience, silence after an update pause and anchor cleanup.

## Pouring and harvest
- game.js owns IWSDK OneHandGrabbable proxies and separate visual roots. Preserve hand-punch.js, tracking grace, two-hand pours and lip assist. layout.js and shelf.js set the three tiers. levels.js generates deterministic four-unit puzzles with up to six colours.
- Glass spans -0.114 to +0.136 m. The four marks go from the -0.090 m floor to +0.070 m in 40 mm steps. Keep CAVITY, liquid-physics.js and liquid-shader.js aligned. optics.js borrows the SDK environment. No transmission or extra render targets.
- Only active transfers show a rim sheet. Glass highlights fade in place. stream-physics.js and falling-stream.js track emitted versus landed volume. impact.js drives the splash. Keep arrivalCap and the final bead before corking. A last emission and cutoff may share one frame.
- recipes.js controls viscosity and motifs. completeBottle starts the reaction, cork, music and one dose. finale.js connects gameplay to harvest-cycle.js. Only a corked bottle at rest can launch. Preserve tracking grace and return. Undo retracts just that dose, restores the glass and reverses pickup and stock if needed.
- orchard-flower.js lifts the real bottle and drains it into the tree. Keep heartSeat(w,h) and the shop basis aligned with placement.json. The rack advances after the last flight. Each colour fills one hanging vial in eight matching bottles, persisting across racks until exit. The liquid level uses spherical cap volume with 6% air space.
- vine-routes.js connects each socket and fork by arc length. Sap slows over 2.32 s then fills over 1.08 s. Keep vine, wisps, fruit load, dew and insect flex aligned. Slots 0–7 keep a faint tint after pickup. The last berry light follows airborne cargo. Undo restores the previous tint.
- Dose eight queues one 1.42 s bloom and chime. The pond rings in that colour. couriers.js sends the perched bird to pluck at 4.25 s, arrive at 9.45 s, then fly home over 3.65 s. Leave 1 s before the next bloom. woodland-shop.js handles plume, customer and wayside flowers.
- harvest-art.js imports art/harvest.glb via a static Vite URL. Antigravity's 15 meshes share one 2048² atlas and total 13,201 triangles. Keep the file present at build time. The IWSDK main-thread transaction upgrades procedural parts in place and rolls back after staging settles.
- The calyx grip is 10 mm above the exported origin. Keep the 128 mm extension and petal retraction in orchard-flower.js and finale.js aligned with couriers.js. Leave 140 mm for the hanging vial plus 26 mm branch sag. Shop stock sits at local Y .130 and Z .113. valley-art.js samples fitted flagstones once and shares the height profile with the customers.
- Heartwood blends from trunk fitting at Z .020 to rigid heartSeat at .090. heartJoined suppresses the separate Heart and its sprigs. Keep the same liquid and splash centre. The wall and valley upgrades are independent.
- Keep shelf.finishFrame(dt) after finale.update(dt). This appends newly opening vine surfaces to a single index buffer and reads current fruit, courier and sap poses for the light batch. The loop apex and leaf pivot share ROTOR_SEAT. The splash starts at jet contact. Shop bulbs sit on the two awnings.
- shelf.js batches rods, pads and ring colours. Full glass detail returns when held, targeted, hovering or within .56 m. At rest past .66 m the same profiles use 32 sectors. Keep the grab capsules and liquid simulation independent of mesh detail.

## Sound
- audio.js synthesises Web Audio through the SDK listener. It owns nine positional emitters per visit, one for flowing liquid, six shared by short cues and two for pond and leaves. The stereo fallback uses a private return to kit.js. Never close the shared context.
- game.js sends flow, receiving fill, drop height, viscosity and arrival surges. Source glugs and receiver impacts use separate positions. Pitch follows glass fill. The return clink coincides with shelf contact. The pour and garden fade if XR frames stop. Exit disconnects all emitters.
- Overlapping seals share one melody for 440 ms. The heart, bloom, pluck and shop each have positional cues. Every fifth clear plays a longer phrase.

## Checks and handoff
- All 50 Potion Pour tests and production build passed. Desktop Chromium simulations of 21 rounds per reference size with current GLBs and synthetic replacements used all eight tips, delivered ten vials per run and opened six lilies. Pour, undo and GLB failure fallback passed. No physical Quest verification yet.
- On ten wall sizes all 368 leaf bases matched stem joints, flex and load. Sampled swings and pickups cleared the glass for all six petals. The Home ring and cord matched isolated pixels in 96 desktop eye views. Synthetic replacements check loading only. Inspect the real bakes on arrival.
- The full eight-vine canopy is one draw with 55,884 triangles and 368 leaves. Dormant vines submit no geometry. Wall sprays use one instanced draw with the painted atlas, seated in living-edge.js. Keep cutouts off the room vines. The water remains one draw with no waterfall.
- Run node --test src/games/potions/*.test.js tests/potions-*.test.js and npm run build for this milestone. Run the full repository tests and build before publishing.

## Next
1. Run node check.mjs Return inside the kit. Inspect both pairs and replace the four matching files in art/. Keep harvest.glb. Check grain continuity, liquid seal, vine recesses, pad clearances, perched feet and branch joins from above, below and both leans.
2. Repeat tests, build and clearance checks. On a physical Quest check the glass, glow, loaded tip and rebound in both eyes, rounds 1, 7 and 8, two sequential deliveries and returns, lily colour, Home pull and a fresh visit.
3. Profile the full canopy and glass on Quest before cutting detail. Look for a hitch on first harvest and check texture memory after returning Home.
