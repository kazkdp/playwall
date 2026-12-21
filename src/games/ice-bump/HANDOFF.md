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
- `push.js` accepts SDK palm, index fingertip and controller contact. A tracked palm supplies motion even when its fingertip touches first. Pinch/poke events alone cannot measure this open-hand stroke. A reach from outside starts counting at a settled contact or when sweeping through the middle of the bird's back.
- Blue arrows move from behind the feet to either side once a hand can move the bird. Nudges can pause and continue. After 5.5 cm forward the hand owns the shot, a note plays and aim dots appear. Stop for 150 ms, lift, pull back or reach 24 cm to release. A straight 16 cm stroke reaches the fish on clear standard ice. Speed adds no power.
- Brief tracking loss holds a committed shot for 160 ms. Real frame gaps over 300 ms require pose continuity. A jump on reacquisition or a gap over 750 ms cancels. Red still plans during a 0.66 s dive and launches automatically.
- `match.js` alternates starters after each six-shot round. All bodies stay in play. An exact tie shares the celebration. Progress lasts for the current visit.
- Standard Alpine curling is the default. Optional URL parameters can be combined without changing the hub. Use `?iceWorld=aurora` for the observatory or `?iceWorld=dawn` for the balloon festival. Use `?iceMode=banks`, `?iceMode=mill` or `?iceMode=fast` for curved sides, rotating bumpers or lower friction.

## Checks

- Run `node --test src/games/ice-bump/ice-bump.test.js` from the repository root. These 27 tests live outside the top-level test glob. They include reaching, pausing mid-stroke, noisy palm and fingertip contact, brisk withdrawal, tracking interruptions, red turns and 2,400 seeded shots across the ice variants.
- All 27 game tests, 327 repository tests and the production build passed. Rollup warned about Zod comments and shared bundle size. A separate synthetic sweep of 2,400 noisy two-part pushes at 72 and 90 Hz passed on small and full-size ice.
- IWER in headless Chromium played a six-shot round with a left fingertip, right palm and controller. Each reached in, rested, nudged 3.5 cm, paused, then continued to 16 cm. Checked release, nearest-bird award, automatic red opener and returning home without frame errors. Non-input phases used the dev time scale.
- Browser geometry checks sampled finite transforms and buffer capacity at 0.6 × 0.4, 1.1 × 0.66 and 2.8 × 1.8 m. The initial default tree had 20 visible drawables and 134,550 triangles before culling. Headset frame rate remains unmeasured.

## Physical Quest 3 checks

1. Test reaching without launching, a light push from each hand, naturally occluded fingertips and the feel of stopping to release at adult and child wall heights.
2. Check stereo edges, button visibility, reflections, spatial sound, controller buzz and returning with the physical pull ring.
3. Profile thermal frame pacing at 72 and 90 Hz through repeated launches, multi-bird hits and rematches. No headset result is claimed.
