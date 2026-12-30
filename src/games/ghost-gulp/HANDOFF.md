# GHOST GULP

## Contract
- Room game ghost-gulp, order 201. index.js provides the portal and game.js creates the lazy game.
- Use metres relative to room.glassZ with +Z into the room. The fixed estate uses entry-time shear, stencil 0x80 and per-eye sightline clipping.
- Squeeze is the only input. vacuum.js consumes PlaySystem hand curl, pinch or controller trigger. A tracked hand keeps the gun throughout the finale.
- Kas 2026-12-29: this is the game where you go AFTER the ghosts, not stand in one place. Running is fine (passthrough), so ghosts are quick.
- Preserve a friendly, wordless game with no menus, alarms, failure screen or physical grab targets.

## Round
- round.js runs attract → opening → play → finale. One Pip demonstrates the mitten indefinitely. Its free catch starts the short opening.
- Play lasts 120 tracked seconds. Losing the hand freezes play. The house dial shows time remaining and the last ten seconds tick softly.
- Five reusable actors use the former second-hunt cadence. cast.js deals twelve rooms without replacement. A sealed bottle changes the set, light, arrangement and incoming cast without interrupting a pull.
- chase.js is the heart of it. REACH is 1.1 m from the nozzle (thief 1.5). Ghosts hang about away from the player, notice at wary() (about 1.75 m, less in small rooms, .82 m asleep), gasp, run (1.4-2.4 m/s), then puff for 1.7 s, slow and catchable. Spots on top of tall furniture are avoided.
- .14 s of contact hooks a ghost. It then surges sideways and away on a shrinking tether. Following with the gun wears it out (FIGHT seconds by juice); .5 s off target or letting go snaps it free with 60% of the progress kept. Moving harder gives no bonus. One fight at a time, more during a vortex.
- outline.js keeps ghosts inside the scanned floor polygon under the player (Kas 2026-12-30: walls are a boundary for them too). The play-space box alone is square to the PlayWall and spans every scanned room. Without a floor scan only that box applies.
- flight.js moves everything and keeps ghosts off the face, in the room and above furniture. haunts.js does wall knocks. Refresh optional SDK surfaces every 1.5 seconds. Never persist scans. Without a scan the area is small, so it needs less walking.
- antics.js handles gags and chains of up to two rescuers, towed behind the hooked ghost. suction.js handles contact, tension and the gulp.
- Catches within 9 s make a streak. Streaks at 3, 5, 7 and 9 and sweeping aim power the vortex. The only score is sealed bottles.
- juice.js owns CAPACITY (12, about six ghosts), ordered units, carry and instanced liquid. The impeller shows tank fill.
- bottles.js owns ten places, a .9 s independent transfer, gold wrap and best score. Only the final score is saved under playwall_ghost_gulp_best, with session fallback.
- shelf.js renders the rack, cork animation and the head-relative transfer. The curve keeps a .385 m centreline clearance for a .021 m maximum radius.
- thief.js uses a masked Rascal in one of the five slots. It can appear from 30 s with two bottles. Eight seconds of unopposed tugging release up to three visitors into available slots. The next fill repairs the gap.
- A gulp under way when time runs out still counts. The finale settles the current flight, pours the unscored remainder, counts all seals by ear and sends ghosts home. Replay needs a tracked release and fresh squeeze after celebration and at least four seconds.

## Rendering and cleanup
- estate.js, theatre.js and sky.js build the mansion. craft.js batches shapes. spirits.js shares body geometry and effects.js pools trails and bursts.
- audio.js uses the SDK listener, six positional emitters, pooled gains and single-use sources. sounds.js builds the instruments and score.js schedules the room arrangements. Leave the shared context open.
- Dispose the pod and then use PlaySystem's disposeGame(group) for attached resources. Only shared body variants need separate geometry disposal.
- The working boss version is commit 4ceb688 on branch codex/ghost-gulp-bottles. Keep that branch: main gets a squash.

## Verification before hardware
- Simulated walking players, scanned 4.5 x 3.3 m room: child 28 catches/4 bottles, average 46/8, fast 66/11, standing still 1 catch. Only about 9% of ghost time is within 1 m of the player (was 97%). Holding the gun still loses about 70% of fights, following wins them.
- Headless Chromium WebGL using a staged full shelf, thief, transfer and vortex peaked at 36 draws and 97,608 triangles per eye with full particle pools. Five create/dispose cycles returned to zero game geometries, textures and tracked audio connections.
- The IWSDK IWER Quest 3 profile supplied controller poses and trigger states to the pod in isolation. Trigger suction, staged timeout, held-trigger lockout, release and replay passed. Claude opened it from the hub and went home twice in IWER with no page or frame errors. Bare hands still need hardware.

## Remaining on Quest 3
1. Is the chase fun: ghost speed, reach, strength of the tug, bottles per round (FIGHT, pace, REACH, CAPACITY)?
2. Check portal entry, both hands, controller rumble, tracking recovery, opening gesture and replay.
3. Check stereo readability, arc comfort, small and large walls, scanned-room movement and positional cork cues behind the player.
4. Profile sustained frame rate, heat, memory and audio balance over repeated rounds.
