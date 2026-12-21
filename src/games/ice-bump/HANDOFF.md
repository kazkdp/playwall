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
- `push.js` tracks both SDK palms, index fingertips and controller grips. The first one moving forward at the blue bird's feet or back controls the stroke. Push 4.6–24 cm without pausing or grabbing, then stop, lift or withdraw. A straight 16 cm stroke reaches the fish on clear standard ice. Speed adds no power.
- Blue waddles in, faces the fish and kicks its feet. Moving chevrons mark the push zone and aim dots appear on contact. Red plans during a 0.66 s dive from its bench and launches automatically. Only blue enters the ready phase.
- `match.js` alternates starters after each six-shot round. All bodies stay in play. An exact tie shares the celebration. Progress lasts for the current visit.
- Standard Alpine curling is the default. Optional URL parameters can be combined without changing the hub. Use `?iceWorld=aurora` for the observatory or `?iceWorld=dawn` for the balloon festival. Use `?iceMode=banks`, `?iceMode=mill` or `?iceMode=fast` for curved sides, rotating bumpers or lower friction.

## Checks

- Run `node --test src/games/ice-bump/ice-bump.test.js` from the repository root. All 19 tests passed, including direct pushes, accidental input, red dives and 2,400 seeded shots across all four ice configurations. These tests are outside the repository's top-level test glob.
- All 317 repository tests and the production build passed. Rollup warned about Zod comments and the shared application bundle size.
- IWER with headless Chromium played a six-shot round using continuous pushes with a left fingertip, right palm and controller. The closest bird won, red dived straight into each shot and opened the automatic rematch. Returning home reported no frame errors. Non-input phases used the dev time scale.
- Browser geometry checks sampled finite transforms and buffer capacity at 0.6 × 0.4, 1.1 × 0.66 and 2.8 × 1.8 m. The initial default tree had 20 visible drawables and 134,550 triangles before culling. Headset frame rate remains unmeasured.

## Physical Quest 3 checks

1. Check reach and palm registration at adult and child wall heights, gentle releases, occluded hands and reacquisition.
2. Check stereo edges, button visibility, reflections, spatial sound, controller buzz and returning with the physical pull ring.
3. Profile thermal frame pacing at 72 and 90 Hz through repeated launches, multi-bird hits and rematches. No headset result is claimed.
