# Galloping Goats

A Carnival ride (`board: 'carnival'`), order 195. Dev: `__open('carnival')`, then `__open('galloping-goats')`.
The first forward palm roll starts a 75-second heat. Furthest at the bell wins.
Bulbs fill across the header. A ball already rolling at the bell still counts.
The next roll during the celebration starts a new heat immediately.
If untouched, the next course sets up after 3.5 seconds and waits for a roll.

## Carnival integration
- `index.js` registers the booth. `game.js` attaches its scene at prewarm and owns teardown.
- `challenge.js` combines the mechanics without scene or audio dependencies. It exposes state, update and cancel.
- A future host may pass `carnival` to `create`. Its optional synchronous `loadPrizes(gameId)` returns earned IDs.
- `onResult(result)` fires once per finish with gameId, round, seconds, place, prize, fresh, shots, hits and collection.
- Places 1–3 earn gold, silver and bronze goat rosettes respectively. Other finishes report a null prize.
- The default adapter saves only earned IDs to `playwall.galloping-goats.prizes.v1` in local storage.
- If storage is unavailable the shelf still works until exit. Prizes never affect play or unlock content.

## Mechanics and art
- `layout.js` samples head, floor and furniture once. Coordinates are wall-local with +z into the room.
- The deck uses +x right and s uphill along -z before scaling. The valley uses the rounded 0x80 mask at room.glassZ.
- `alley.js` and `rolling.js` share targets. PlaySystem's IWSDK palm or grip drives a push without select.
- A custom 240 Hz sphere solver handles rims, rails, multiple balls and return. PlayWall disables Havok.
- `race.js` steps at 120 Hz and pauses after 0.55 s tracking loss or 8 s idle. Ties favor the earlier final hit.
- `goats.js` animates 22 joints per goat. `landscape.js` rotates meadow, orchard and snowy village.
- `craft.js` batches props. `festival.js` owns the ribbon and confetti. `prizes.js` animates the shelf, lights and bell.
- `audio.js` supplies synthesized positional voices from first update. PlaySystem disposes attached maps and meshes.
  The booth stops audio, cancels hand contact, frees instance buffers and restores the portal.

## Prize pickup
- Only an awarded rosette pops into reach. Pinch with either hand or squeeze a controller to examine it.
- `pickup.js` uses a temporary IWSDK OneHandGrabbable in world space. Release, tracking loss or replay returns the prize to its slot.
- Unclaimed prizes remain available until the next roll. No extra interaction is required for replay.

## Verification
- IWER with a seeded podium finish verified right-hand grab, movement, release, shelf return and Home. Rotation and loss were separately unit tested.
- `node --test src/games/galloping-goats/goats.test.js` passed 16 tests. Two targeted registration checks and `npm run build` passed.
- Chromium exercised the result sequence, local prize recovery and immediate replay.
- IWER with accelerated game time ran a 75-second heat using both hands. 34 of 37 rolls hit, gold was earned, the next push replayed and Home returned to the hub with no frame errors.

## Quest 3 checks still needed
1. Check reach and actual hand tracking for a gentle roll, especially on the smallest wall.
2. Check stereo visibility of the prizes, shot feedback, pacing and audio in the room.
3. Profile 72 Hz and 90 Hz through the finish and repeated entry and exit.
