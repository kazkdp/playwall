# Ice Bump

## Project integration

- `index.js` registers the room game at order 190. Only its icon, metadata and preview load with the hub.
- `game.js` owns one tree under the supplied group. The glass sits at `room.glassZ`. The game closes its small portal and supplies depth-tested trim so the lower edge disappears behind the ice.
- `art.js` writes stencil reference 0x80 at order −90. The rink and actors use complementary fragment tests at the glass. Only the far pass requires the stencil. The village stays inside the mask.
- `table.js`, `village.js`, `cast.js` and `tracks.js` generate all art locally. Static geometry is batched, articulated parts and tracks are instanced. PlayWall frees the tree. The game releases instance buffers and the ice shader texture.
- `sound.js` starts on first update and disconnects its sources and five spatial emitters on exit. The SDK listener accepts synthesised audio through Three PositionalAudio. The kit provides a stereo fallback.

## Match and input

- `rink.js` uses x across and s forward along local −Z. Start z is 0.465 m from the game origin. The ice fits the wall width and stays near eye height minus 0.61 m, clamped inside the opening. Fish s is 2.58.
- Physics runs at 120 Hz with swept contacts, tangential and normal impulses and constant drag. PlayWall disables SDK physics. `rival.js` tests legal shots on copies of the same board over several frames. Its precision improves until round seven.
- `push.js` reads one SDK palm or controller grip. A pinch grab or button poke cannot measure an open-hand stroke. Hold briefly behind the feet, push 4.6–24 cm and stop, lift or withdraw. A straight 16 cm stroke reaches the fish on clear standard ice. Speed adds no power.
- `match.js` alternates starters after each six-shot round. All bodies stay in play. An exact tie shares the celebration. Progress lasts for the current visit.
- Standard Alpine curling is the default. Optional URL parameters can be combined without changing the hub. Use `?iceWorld=aurora` for the observatory or `?iceWorld=dawn` for the balloon festival. Use `?iceMode=banks`, `?iceMode=mill` or `?iceMode=fast` for curved sides, rotating bumpers or lower friction.

## Checks

- Run `node --test src/games/ice-bump/ice-bump.test.js` from the repository root. The 15 tests include 2,400 seeded shots across all four ice configurations. They live in this folder and are outside the repository's top-level test glob.
- Production build passed. The lazy game chunk was about 38.5 kB minified. Rollup warned about Zod comments and the shared application bundle size.
- IWER with headless Chromium and the dev hooks opened the portal, played a six-shot match using both hands and a controller, including a wide bank gesture, awarded the closest bird, started red in the next round and returned home. The three optional configurations opened and closed without frame errors. Non-input phases used the dev time scale.
- Separate browser geometry checks sampled finite transforms, buffer capacity and stencil references at 0.6 × 0.4, 1.1 × 0.66 and 2.8 × 1.8 m. The initial default tree had 20 visible drawables and 132,702 triangles before culling. Headset frame rate remains unmeasured.

## Physical Quest 3 checks

1. Check reach and palm registration at adult and child wall heights, gentle releases, occluded hands and reacquisition.
2. Check stereo edges, button visibility, reflections, spatial sound, controller buzz and returning with the physical pull ring.
3. Profile thermal frame pacing at 72 and 90 Hz through repeated launches, multi-bird hits and rematches. No headset result is claimed.
