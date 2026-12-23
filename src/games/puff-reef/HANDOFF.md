# Puff Reef

Puff Reef is a self-contained 75-second carnival challenge at order 192, a Carnival ride (`board: 'carnival'`). Same yellow puffer portal and home ring. One continuous reef. One pump for play and an optional prize pickup.

## How to play

- Press the bellows to start. Press deeper to rise, lift to sink, and hold near the turquoise ring for level swimming. Follow the first two trails over the coral and under the arch.
- A pearl counts when Pip swallows. A bump interrupts the bite and guides him clear. At zero, swimming stops and a pearl already on its way into his mouth can finish. A held press never auto-replays. Lift and press again for an immediate new round.
- Earn the bronze Coral Star at 5 pearls, silver Moon Shell at 14 and gold Royal Pip at 24. Prizes are cumulative. Checkmarks show the saved collection. Lit sockets show this round’s wins on the result board.
- The highest pin won this round spins out of its socket, including on repeat wins. Pinch nearby or use controller grip to inspect the front and turn it over for the score. Release to float it back. Replay stays locked while held and takes a fresh pump stroke.
- Both forks offer a wide route or a tight side with four bonus pearls. A big puff scatters the butterflyfish. A small fish parts the little school. Release just before a narrow slot to shrink while still rising.

## Integration

- `index.js` is the light wall entry. `game.js` implements the room lifecycle. The bellows, pipe, mount and winning pin extend into the room. `sea.js` masks the underwater group at `room.glassZ` with stencil 0x80. No camera, lighting or render-loop changes.
- `round.js` exports the timer, prize definitions, `pins(score)`, `round(span,best)` and `playRound(state,dt,pressure,emit)`. The rules and `dive.js` simulation have no renderer or SDK dependencies. The phases are `ready`, `swim` and `prize`. A zero clock with a pending bite settles for at most 280 ms.
- Standalone saves only the high score under `playwall.puff-reef.best.v1` in local storage, with an in-session fallback. The future host can pass `carnival: { best, onRoundEnd }` in the create context to bypass local storage. One frozen result per completed round contains `gameId`, `seconds`, `score`, `best`, `record`, `prizes` and `newPrizes`. Prize IDs use the `puff-reef/` prefix.
- `dive.js` owns input, physics, bites and collisions. One unit is the lesser of height, width / 1.36 and 1.05 m. Positive Y is up. Replays rotate four middle courses and the three wildlife visits at 5, 30 and 55 seconds. Twilight runs from 43 through 61 seconds.
- The fixed pad sits 18 cm right, 47 cm below the eyes and 49.9 cm forward by default. Narrow walls limit lateral offset for home-ring clearance. Travel is 12 cm with a 10.3 mm neutral band. IWSDK poke is binary, so displacement uses PlaySystem’s palm centre or grip. Losing tracking mid-press holds 160 ms before pausing the timer and swim.
- `marquee.js` paints the signs on changes. `pins.js` builds the enamel prizes. `puffer.js`, `pump.js` and `encounters.js` animate the interaction. `paint.js`, `garden.js`, `sea.js`, `wildlife.js`, `sparkle.js` and the original local `lagoon.webp` build the aquarium.
- `flight.js` aims the 11 cm pin 40.5 cm forward and 22.5 cm below eye height, left of the pump. `pickup.js` shares the winning mesh geometry outside the window mask and follows a separate IWSDK OneHandGrabbable target. Tracking loss returns it to hover. Replay and exit release the grab and dispose the entity.
- `music.js` uses the kit’s shared audio bus. Disposal stops local voices and releases unbound geometry and shader textures. PlaySystem frees attached geometry, materials and maps.

## Verification

- All 26 Puff Reef tests passed, including prize reach, replay lock, timing, pin boundaries, replay, final bite, physics, both forks and reaching Gold with one scripted filtered palm on four courses at 72 and 90 Hz. All 349 project tests passed. Production build passed with Rollup annotation, SDK sourcemap and large chunk warnings.
- IWER Quest 3 profile with seeded finishes at 5 and 24 tested left hand pinch and right controller grip, move, rotate, release, regrab, hand disconnect, return to hover, replay cleanup and home while held. No page exceptions.
- Earlier IWER Quest 3 profile with accelerated dev time passed left palm start and neutral, disconnect pause, right palm resume, held finish, lift and replay, sideways viewer, hub, reopen with best retained, controller start and return. Launch and home used the dev hooks. No page exceptions.
- Desktop Chromium WebGL sampled 34 views on each of five walls across ready, swim and prize. No misses or spills at 850 portal sample points. The host callback returned one result for each scripted round, including a frozen mid-bite tracking pause, opposite palm resume and replay. All 3,330 tracked audio sources ended. No WebGL errors or tracked textures or geometries remained.
- Physical Quest 3 verification remains pending. Check pin reach, pinch alignment, reverse lettering, sign legibility, press and lift, stereo edges, sound balance and the 72–90 Hz target with PlayWall’s existing `?perf=1` report. Desktop counts do not establish headset frame rate.
