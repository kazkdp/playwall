# Domino Gardens

Main-wall room game, id `domino-gardens`, order 230, slot 19 of 20 on base 6609255.
All code and tests live here. PlayWall owns the portal, return ring, session and scene cleanup.
No external assets, physics engine, new permissions or configuration changes.

## Play and lifecycle

- `index.js` paints the valley and animates six preview pieces and a ball. It imports no simulation.
- `game.js` uses the existing unclipped room group. Prewarming stays silent. `opened()` begins play.
- `round.js` runs tray, planting, bowling, cascade, pause and return. Watch `__play().state` in dev.
- Reach with either hand and close a fist, pinch or select. Open to drop or toss. Releasing every seed unlocks a gold ball once construction and graph validation finish.
- `interaction.js` reads PlaySystem's wall-local shape.palm, curl and select. The custom latch supports open-hand release and forgiving 13.5 cm acquisition beyond the SDK's fixed grab radius. One owner per item, 125 ms velocity history, 2.9 m/s cap, tracking loss returns the item.
- `settings.js` holds pitch, palette, limits and rotating decks. First tray has two or three seeds, then two to five depending on clear area.

## Space and construction

- Stage metres, +Z toward room, +Y up. Held and flying objects use stage Y. Tile Y is height above space().floorY.
- `scan.js` and `room.js` read SDK planes and transform world-space furniture AABBs with the inverse stage matrix. Test floor polygons, reserved wall strip, obstacle boxes and height before committing.
- Scan again at landings. Keep the current round's foundation and committed plots fixed. Missing scans use a conservative front patch. A scan cannot certify real-world safety.
- `planner.js` scores candidate footprints around the throw. Search yields between batches with a 1.25 ms target per update. Reserve the structure and connector together. Several builds may grow at once.
- Try alternate sizes, taps and bends, then a compact bloom or a coloured vertical extension on an existing tile. With no valid support the seed comes back.
- `structures.js` builds the spiral, stepped arch with underpass, pyramid, branching tree, purple helix with bell and marble, wall and seven-spoke fan. Local coordinates use one tile pitch. A bridge can straddle an existing path with a separate spur.
- Reciprocal edges, floor taps and rocker junctions make the network reversible. Breadth-first validation gates the ball. A swept ball test clips against oriented tiles. Gentle rolling assistance follows a release. A miss returns the ball.

## Cost and behaviour

- `cascade.js` schedules earliest arrivals once per strike with a heap. Only active tiles pivot or drop. Stacks have support edges and choreographed debris. Resting contacts and device transfers are approximations.
- `renderer.js` and `materials.js` use fixed instance pools, chamfered stock, procedural pips, a seed emblem atlas, contact patches and dirty matrix ranges. Cleanup streams spent pieces back into the portal.
- `audio.js` uses ten spatial voices on the SDK listener with limited click density. Exit stops sources and disconnects voices. The host's disposeGame frees the room group's GPU resources.
- `garden.test.js` checks stock separation, support, room transforms, 144 seeded gardens, crossovers, contact propagation, throws, tracking loss and repeated rounds.

## Verification on the development machine

- Base 6609255, IWSDK 1.3.0, super-three 0.185.0, Node 24.22.3. Production build passed with Vite's large-chunk advisory.
- All seven game tests passed, including six successive round cycles and an existing-path bridge with independent upper and lower impact starts.
- Final npm test passed 674/674 with no skips. An earlier concurrent run timed out in PEEK! emulation. The isolated full rerun passed.
- IWER via the dev plugin and system Chromium with accelerated PlayWall time. Visible main portal, left fist spiral, right helix, left pyramid, right golden ball. All 189 tiles settled, 49 moving at peak, four audio voices at peak. New tray, home, reopen, home. No frame errors.
- Offscreen Chromium, final five-structure visual check mid-cascade, 404 tiles, 8 garden calls and 39,264 triangles. Includes supports, marble, shade and portal accent. Excludes hand-held ball, hub and SDK. No Quest frame-rate claim.
- Node benchmark of 60 open-room gardens, 300 placements, seed 734. Up to 418 tiles and 128 moving. Two placements needed vertical extensions. Whole synchronous searches plus commit measured 1.65 ms median and 13.48 ms p95. Longest 169 ms. Gameplay slices the search, not the commit.
- Cascade setup measured 1.16 ms median and 9.57 ms p95. Active motion and pose calculation p95 was 0.020 ms across 41,184 simulated steps at 72 Hz. Excludes GPU, sound and matrix uploads. Desktop timing varied under load.

## Quest follow-up

1. Check seated and standing reach, pinch, open-fist release, controller select, tracking recovery, pull ring and whether the tray blocks the view.
2. Check floor contact, side views, known furniture and late scans. Existing structures stay put if furniture changes. Unknown obstacles cannot be ruled out.
3. Profile a five-seed garden on Quest, especially impact scheduling, rapid placements and recycling. Check spatial mix, volume, real hand visibility and comfort. Stacks use bounded authored falls, so debris may overlap.
