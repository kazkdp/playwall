# Potion Pour handover

## Start here
- Kas plans to playtest this build on Quest and reply in a new chat. Read this file first. Play at [PlayWall](https://kazkdp.github.io/playwall/).
- Game revision `c67244c` follows the spatial valley Kas liked on Quest at `2d0bbe8`. The release includes the garden, frame, pour cutoff, celebrations and sound pass. The newer Little Railway work is preserved.
- Stay inside src/games/potions and its own tests. Follow AGENTS.md. Kas explicitly wants the shared wall untouched. No buttons, new puzzles or difficulty changes. Keep the existing hanging gems, lanterns and Home pull ring.
- The old tiny shelves, books, orb, hourglass, vials, coloured runoff, open-air spills and spinning ring finale are gone.

## Stage and window
- Use wall-local metres, +Y up, +Z towards the room. PlayWall unfolds the wall group. game.js synchronises the separate stageRoot for shelf props, hands, bottles, visitors and effects. Preserve passthrough and SDK ownership.
- index.js uses walnut accent 0x493324. living-edge.js returns the bark and ivy lip to the wall plane and draws the foreground at order 21. PlayWall still draws its fixed outline underneath. A fine brown line can show through. No per-game hide flag exists.
- elderbloom.js and valley-art.js stage one GLB each via IWSDK on the main thread. Choose compact 1.10 × 0.66 m or wide 1.85 × 1.30 m at 1.475 m width. Both use identity meshes and shared atlases. Preserve fallback, late upgrade and rollback on exit.
- Keep the Antigravity bakes. Elderbloom has six meshes merged to 17,350 triangles. Valley has nine merged to 33,670 compact or 33,742 wide. VALLEY-BRIEF.md records the Blender layout. The art is already integrated.
- tree-shape.js locates the trunk and pendants. Back bark reaches z=-0.1293, supports -0.135, foliage -0.158 and terrain -0.19. Keep the front edge below the back-tier glass plane at +0.0955 m.
- valley-layout.js fits the arches, water, smoke and flight anchors together. Door z=-2.68 m, cascade joins -3.04, -2.76 and -2.42. The roof covers 58% of the clear opening at the reference views. Keep the world fixed as the viewer leans.
- valley.js clips per eye and batches land, foliage, water and sky. cottage.js, woodland.js and spring.js build moving layers and fallback scenery. Only the far mountains and water reflections use valley.webp.

## Living garden
- garden.js shares lighting, time, growth, wind and proximity. shelf.js passes existing inputs and level changes. lighting.js adds moving dapple, contact bands and crystal bounce. Two lantern PointLights and bottle ContactShadow remain. No extra tracking permissions.
- vines.js grows the base branches over time and four side shoots over levels 2–14. Stem tips reach 0.83 m without a scan or up to 1.22 m with space. Two runners follow space().floorY at the sides, reaching 1.14 m or up to 1.96 m respectively. Room bounds do not describe individual furniture.
- The first cork of each colour plants a flower until game exit. Undo removes the affected spell. The next level clears active spells while the garden keeps its growth. enchantment.js owns frost, sunlight, bloom, sprout, embers and stars.
- breeze.js, proximity.js and vines.js share motion and clearance for moving leaves, hands and perches. Keep the centre, held-bottle views, head and Home clear. drift.js carries petals into the room. butterflies.js and wisps.js animate insects, spray, smoke and cork trails.
- visitors.js batches a wren that lands on the crown and a mushroom picker on the cottage path. The wren passes its perch to the sound system.

## Pouring and celebrations
- game.js owns IWSDK OneHandGrabbable proxies and separate visual roots. Preserve hand-punch.js, tracking grace, two-hand pours and lip assist. layout.js and shelf.js set the three tiers. levels.js generates deterministic four-unit puzzles with up to six colours.
- Glass spans -0.114 to +0.136 m. The four marks go from the -0.090 m floor to +0.070 m in 40 mm steps. Keep CAVITY, liquid-physics.js and liquid-shader.js aligned. optics.js borrows the SDK environment. No transmission or extra render targets.
- Only active transfers show a rim sheet. Glass highlights fade in place. stream-physics.js and falling-stream.js track emitted versus landed volume. impact.js drives the splash. Keep arrivalCap and the final bead before corking. A last emission and cutoff may share one frame.
- recipes.js controls viscosity and motifs. completeBottle starts reaction.js, the cork, the colour trail and a four-note phrase. Empty bottles retire after solving. finale.js lifts sealed bottles in place and opens a cupped flower for each colour.
- A regular clear releases one butterfly per flower. Every fifth level adds two per colour flying towards the floor vines. Level 15 can show 18. Reset the batches before loading the next level. No white rings or throwing.

## Sound
- audio.js synthesises Web Audio through the SDK listener. It owns nine positional emitters per visit, one for flowing liquid, six shared by short cues and two for falls and leaves. The stereo fallback uses a private return to kit.js. Never close the shared context.
- game.js sends flow, receiving fill, drop height, viscosity and arrival surges. Source glugs and receiver impacts use separate positions. Pitch follows glass fill. The return clink coincides with shelf contact. The pour and garden fade if XR frames stop. Exit disconnects all emitters.
- Overlapping seals share one melody for 440 ms. A flower answers the trail at its destination. The wren calls from a visible perch. Every fifth clear has a longer musical answer and a soft left/right landing at the floor plants.
- Verification for this release includes 189 repository tests, 33 Potion Pour tests and the production build. Run npm test, node --test src/games/potions/*.test.js tests/potions-*.test.js and npm run build from the repository root before publishing.
- Chromium with simulated poses checked post-pour hold, two-hand pours, undo, level transitions and exit. Geometry checks covered ten wall sizes and 240 edge sightlines. Offline 48 kHz Web Audio checks covered spatial and stereo output, overlap, pause and exit. The six-cork stress mix peaked at −8.5 dBFS. These are desktop checks. This revision still needs Quest measurements.

## Next Quest check
1. Hold the source tilted after the colour changes. Compare a quiet trickle with a high amber pour. Listen for an extra drip, harsh splash or lingering loop after Home and re-entry.
2. Lean towards the top and sides of the frame. Check the remaining outline, floor contact, bottle visibility and Home clearance as the garden spreads.
3. Compare a normal clear with levels 5 and 15. Check musical balance, butterfly landings and frame pacing with all six colours. Use Kas’s feedback to choose the next pass.
