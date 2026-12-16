# Potion Pour handover

## Start here
- Changes after fad48c0 add overlapping bottle flights, four short canopy shoots and modelled wall foliage. Verify the deployed revision in Build and publish PlayWall on main. Levels 1–2 use two colours. Level 14 onwards has six colours and two spare bottles.
- Stay inside src/games/potions and its tests. Follow AGENTS.md. Preserve the valley, shelves, hanging gems, reveal lanterns, existing puzzle rules, passthrough and Home pull. Kas wants growing vines above and beside the player. No floor runners, separate pot, crown wren or mushroom picker.
- Antigravity owns Blender. SPRING-BRIEF.md matches the extracted kit on branch potions/antigravity-12 in src/games/potions/antigravity-12/. Fetch that folder separately. Keep the ZIP and packed Blender masters outside Git. HARVEST-BRIEF.md covers the current harvest parts.

## Stage and window
- Use wall-local metres, +Y up, +Z towards the room. PlayWall unfolds the wall group. game.js synchronises the separate stageRoot for shelf props, hands, bottles and effects. Preserve passthrough and SDK ownership.
- index.js uses walnut accent 0x493324. hideWallOutline is active only during play. living-edge.js batches the rim with tree-garden.js wood, stems, folded leaves and flowers. The botanical atlas stays inside the valley. The hub and transitions keep their outline.
- elderbloom.js and valley-art.js stage one GLB each via IWSDK on the main thread. Choose compact 1.10 × 0.66 m or wide 1.85 × 1.30 m at 1.475 m width. Both use identity meshes and shared atlases. Preserve fallback, late upgrade and rollback on exit.
- All four Antigravity 12 GLBs passed the kit validator. Require seven tree parts including Heartwood and eleven valley parts including SpringSanctuary, SteppingStones, LilyPad and LilyPetal. Keep harvest.glb. The delivery omitted the packed Blender masters.
- tree-shape.js locates the trunk and pendants. Back bark reaches z=-0.1293, supports -0.135, foliage -0.158 and terrain -0.19. Keep the front edge below the back-tier glass plane at +0.0955 m.
- valley-layout.js fits both arches, pond, smoke and flights. Shop depth is 2.68 m, aimed at 1.57–1.72 m depending on wall width. Never follow the viewer. forest.js replaces the baked distant firs with one fixed layer shared by the sky and pond reflection. springPlan owns the roost, root and six pad footprints.
- valley.js clips per eye. spring-habitat.js supplies the procedural bank and roost until SpringSanctuary loads. Only low bank triangles affect shallows. lily-garden.js instances the six pads and petals. Shop deliveries open matching blooms, with underwater light after three colours. Undo reverses opening.

## Living garden
- garden.js shares lighting, time, growth, wind and proximity. shelf.js passes inputs and level changes. lighting.js adds dapple, contact, crystal bounce and live colour spill inside the tree. harvestFocus reduces ambient motion, light and sound during the harvest. No extra tracking permissions.
- Four potion vines and two flowering sprays per side. New fruit alternates sides. A colour retains its tip until pickup. Side growth reaches 1.29 m without a scan or up to 1.97 m with space. On an extremely shallow or narrow side use a single short crown tip. Partial fruit that yields a tip keeps its doses offscreen.
- Home stays at x=w/2+0.045 and z=0.055. The fitted tree and lip recess at the socket. CPU clearance fades moving objects and the shader protects each eye. game.js reads existing SDK grip distance for visual clearance throughout the 24 cm pull because PlayWall reserves nearby hands. Never route them into gameplay.
- The first cork of each colour tints garden motes for the visit. Undo removes the affected active spell. The next level clears active spells while the garden keeps its growth. enchantment.js owns frost, sunlight, bloom, sprout, embers and stars.
- vines.js shares joint flex, brush, load and clearance with dew, wisps and perched insects. vine-botany.js supplies modelled stalks, leaves, curls and two-tier bells. Each base must match a stem ring. Keep crownRings, the fork and the room samples aligned. drift.js shares the blade shading. Pour and harvest reduce ambient motion.
- butterflies.js has four window flights and up to eight smaller room flights. nectar.js adds four jewel damselflies and an occasional 62 mm emerald hummingbird visiting the bellflowers. Keep the old crown wren, its call and the mushroom picker out.

## Woodland atmosphere
- breeze.js drives a travelling gust every 19 seconds. Keep gustAt aligned in JS and GLSL. Some bells close around their stamens. orchard-flower.js holds the fruit petals cupped between feeds. On ripening they unfold in two waves. harvest-art.js shades Petal by local coordinates on both asset paths.
- dew.js follows the actual tips from vines.js, then freezes the release point for free fall. wisps.js shares its batch with the sparks and two groups of fireflies that form crescents and butterflies.
- No floor projections. crown.js grows wall ivy, two long top arms and up to four shorter shoots over rounds 2–10. Match each hanging fork’s time and wind to its parent ring. In low or shallow rooms use short curls against the top edge where space permits. Preserve ceiling, head and Home clearance.
- audio.js follows the front and the hummingbird using the existing nine emitters. Woodland calls alternate sides in quiet passages. Offline 48 kHz checks exercised both spatial and stereo ambience, silence after an update pause and anchor cleanup.

## Pouring and harvest
- game.js owns IWSDK OneHandGrabbable proxies and separate visual roots. Preserve hand-punch.js, tracking grace, two-hand pours and lip assist. layout.js and shelf.js set the three tiers. levels.js generates deterministic four-unit puzzles with up to six colours.
- Glass spans -0.114 to +0.136 m. The four marks go from the -0.090 m floor to +0.070 m in 40 mm steps. Keep CAVITY, liquid-physics.js and liquid-shader.js aligned. optics.js borrows the SDK environment. No transmission or extra render targets.
- Only active transfers show a rim sheet. Glass highlights fade in place. stream-physics.js and falling-stream.js track emitted versus landed volume. impact.js drives the splash. Keep arrivalCap and the final bead before corking. A last emission and cutoff may share one frame.
- recipes.js controls viscosity and motifs. completeBottle starts the reaction, cork, music and one dose. finale.js connects gameplay to harvest-cycle.js. Only a corked bottle at rest can launch. Preserve tracking grace and return. Undo retracts just that dose, restores the glass and reverses pickup and stock if needed.
- harvest-cycle.js dispatches released, corked bottles together. RACK_CLEAR is 0.10 s, visual starts stagger by up to 0.18 s each and the last waits at most 0.46 s to lift. Only the hollow approach and 1.8 s jet run in sequence. game.js retires proxies with the rack and releases detached glass individually. Eight matching doses fill a vial across racks.
- vine-seat.js fits each stem to both the baked tree and the extra wood. Negative UV.y marks plants and is excluded from seating. Never resample these rings by length. Sap slows over 5.5 s and fills for 2.2 s. Slots 0–7 keep a faint tint after pickup. The pulse, moving spill and sparks share progress.
- Dose eight queues a 3 s bloom and chime. The pond rings in that colour. couriers.js sends the perched bird to pluck at 6.5 s, deliver at 14.5 s and return over 5 s. Leave 1 s before the next bloom. woodland-shop.js animates the handoff, windows, awning lamps, smoke and wayside flowers. No customers.
- harvest-art.js imports art/harvest.glb via a static Vite URL. Antigravity's 15 meshes share one 2048² atlas and total 13,201 triangles. Keep the file present at build time. The IWSDK main-thread transaction upgrades procedural parts in place and rolls back after staging settles.
- The calyx grip is 10 mm above the exported origin. Keep the 128 mm extension and petal retraction aligned with couriers.js. Leave 140 mm for the vial plus 26 mm sag. The two shop steps are at local Y .130 and .064. Settled stock uses a single opaque instanced batch. Ignore unused customer parts in harvest.glb.
- Heartwood blends from trunk fitting at Z .020 to rigid heartSeat at .090. heartwood.js shapes outer flutes without moving the liquid seal. heartJoined suppresses the separate Heart. root-garden.js adds a single mesh for roots, moss, ferns, mushrooms and seasonal buds on both paths. The dark sap tints only during a feed.
- Keep shelf.finishFrame(dt) after finale.update(dt). This appends newly opening vine surfaces to a single index buffer and reads current fruit, courier and sap poses for the light batch. The loop apex and leaf pivot share ROTOR_SEAT. The splash starts at jet contact. Shop bulbs sit on the two awnings.
- shelf.js batches rods, pads and ring colours. Full glass detail returns when held, targeted, hovering or within .56 m. At rest past .66 m the same profiles use 32 sectors. Keep the grab capsules and liquid simulation independent of mesh detail.

## Sound
- audio.js synthesises Web Audio through the SDK listener. It owns nine positional emitters per visit, one for flowing liquid, six shared by short cues and two for pond and leaves. The stereo fallback uses a private return to kit.js. Never close the shared context.
- game.js sends flow, receiving fill, drop height, viscosity and arrival surges. Source glugs and receiver impacts use separate positions. Pitch follows glass fill. The return clink coincides with shelf contact. The pour and garden fade if XR frames stop. Exit disconnects all emitters.
- Overlapping seals share one melody for 440 ms. The heart, bloom, pluck and shop each have positional cues. Every fifth clear plays a longer phrase.

## Checks and handoff
- 57 Potion Pour tests and production build passed locally. Two desktop simulations each ran 21 rounds, used all eight tips, delivered ten vials and opened six lilies. A new pour landed while two or six previous bottles flew on both widths. Undo and GLB failure fallback checked. No Quest verification of this update yet.
- Ten simulated wall sizes checked leaf joints, lantern clearance and pond edges. The Home ring and cord matched isolated pixels in 96 simulated eye views. Camera checks in this pass covered compact and wide walls with and without a scan.
- The vine canopy stays in one draw, about 75–77k triangles on the reference walls with room overhead. Dormant vines submit no geometry. Keep foreground branches and blossoms behind the glass. Watch total geometry at full growth. Water remains one draw with no waterfall.
- Run node --test src/games/potions/*.test.js tests/potions-*.test.js and npm run build for this milestone. Run the full repository tests and build before publishing.

## Next
1. Check the new canopy, trunk silhouette and leaves at an angle on Quest. For a future sculpt, carry a single flared trunk into asymmetric limbs around the openings. Obtain the missing packed masters for Blender edits.
2. Finish two bottles together, grab the next rack while the old pair are in flight and go Home mid-pour. Check for overlap with the shop or hands and confirm a clean return.
3. Profile first load, full canopy, glass, first harvest and texture memory after returning Home. One tree and valley pair adds about 3.5 MB over the prior pair before compression.
