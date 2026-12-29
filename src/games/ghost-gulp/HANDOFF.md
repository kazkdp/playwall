# GHOST GULP

## Contract
- Room game ghost-gulp, order 201. index.js provides the portal and game.js creates the lazy game.
- Use metres relative to room.glassZ with +Z into the room. The fixed estate uses entry-time shear, stencil 0x80 and per-eye sightline clipping.
- Squeeze is the only input. vacuum.js consumes PlaySystem hand curl, pinch or controller trigger. A tracked hand keeps the gun throughout the finale.
- Preserve a friendly, wordless game with no menus, alarms, failure screen or physical grab targets.

## Round
- round.js runs attract → opening → play → finale. One Pip demonstrates the mitten indefinitely. Its free catch starts the short opening.
- Play lasts 120 tracked seconds. Losing the hand freezes play. The house dial shows time remaining and the last ten seconds tick softly.
- Five reusable actors use the former second-hunt cadence. cast.js deals twelve rooms without replacement. A sealed bottle changes the set, light, arrangement and incoming cast without interrupting a pull.
- flight.js and haunts.js handle the forward fallback, scanned movement, perches and wall knocks. Refresh optional SDK surfaces every 1.5 seconds. Never persist scans.
- antics.js handles gags and chains of up to two rescuers. suction.js handles recoil, jams and capture. Steady acquisition requires .35 s at contact ≥ .28; steer() must not push away a ghost with g.beam > 0, or a still hand catches nothing. Each visitor can bolt once and dodge once.
- Streaks at 3, 5, 7 and 9 and sweeping aim power the vortex. The only score is sealed bottles.
- juice.js owns CAPACITY (20), ordered units, carry and instanced liquid. The impeller shows tank fill. Big ghosts take 1.7 times the effort.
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
- Full suite passed 666/666. Production build passed with Zod annotation, IWSDK sourcemap and chunk-size warnings.
- Ghost Gulp tests passed 34/34. Ten simulated scanned rooms with theft disabled averaged 5.0 bottles slow and 10.4 fast. The slow runs recorded 366 escapes over 515 catches. Capacity remains 20.
- Headless Chromium WebGL using a staged full shelf, thief, transfer and vortex peaked at 36 draws and 97,608 triangles per eye with full particle pools. Five create/dispose cycles returned to zero game geometries, textures and tracked audio connections.
- The IWSDK IWER Quest 3 profile supplied controller poses and trigger states to the pod in isolation. Trigger suction, staged timeout, held-trigger lockout, release and replay passed. Claude opened it from the hub and went home twice in IWER with no page or frame errors. Bare hands still need hardware.

## Remaining on Quest 3
1. Check portal entry, both hands, controller rumble, tracking recovery, opening gesture and replay.
2. Check stereo readability, arc comfort, small and large walls, scanned-room movement and positional cork cues behind the player.
3. Profile sustained frame rate, heat, memory and audio balance over repeated rounds.
