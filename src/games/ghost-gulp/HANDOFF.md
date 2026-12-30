# GHOST GULP

## Contract
- Room game ghost-gulp, order 201. index.js provides the portal and game.js creates the lazy game.
- Use metres relative to room.glassZ with +Z into the room. The fixed estate uses entry-time shear, stencil 0x80 and per-eye sightline clipping.
- Squeeze is the only input. vacuum.js consumes PlaySystem hand curl, pinch or controller trigger. A tracked hand keeps the gun throughout the finale.
- Kas 2026-12-29: this is the game where you go AFTER the ghosts, not stand in one place. Running is fine (passthrough), so ghosts are quick.
- Preserve a friendly, wordless game with no menus, alarms, failure screen or physical grab targets.

## Round
- round.js runs attract → opening → play → finale. One Pip demonstrates the mitten indefinitely. Its free catch starts the short opening.
- nights.js is the game (Kas agreed 2026-12-30: "every bottle buys time, every night brings a new ghost"). The clock starts at 60 s, holds 70 and runs on tracked time. Each bottle adds 30, 24, 17, 12, 9... s by night. Three bottles end a night: the clock rests 2.4 s, the bottles leave, the house changes and ghosts get 4% quicker. Night 2 adds the creeper, night 3 the splitter, later nights both.
- tricks.js: Shush (creeper) moves only outside the player's view (field.look), stands still with mittens over its eyes when seen, and sips 2 juice from the tank if it reaches the player. Keep it a tickle, never a scare. Gobble (splitter) bursts into three Nibbles when worn out; room() keeps two of the five actors free for them.
- cast.js deals twelve rooms without replacement, one per night. The clock reaching zero waits for a full load in the air or a gulp under way, which can save the round.
- chase.js is the heart of it. REACH is 1.1 m from the nozzle (thief 1.5). Ghosts hang about away from the player, notice at wary() (about 1.75 m, less in small rooms, .82 m asleep), gasp, run (1.4-2.4 m/s), then puff for 1.7 s, slow and catchable. Spots on top of tall furniture are avoided.
- .14 s of contact hooks a ghost. It then surges sideways and away on a shrinking tether. Following with the gun wears it out (FIGHT seconds by juice); .5 s off target or letting go snaps it free with 60% of the progress kept. Moving harder gives no bonus. One fight at a time, more during a vortex.
- outline.js keeps ghosts inside the scanned floor polygon under the player (Kas 2026-12-30: walls are a boundary for them too). The play-space box alone is square to the PlayWall and spans every scanned room. Without a floor scan only that box applies.
- flight.js moves everything and keeps ghosts off the face, in the room and above furniture. haunts.js does wall knocks. Refresh optional SDK surfaces every 1.5 seconds. Never persist scans. Without a scan the area is small, so it needs less walking.
- antics.js handles gags and chains of up to two rescuers, towed behind the hooked ghost. suction.js handles contact, tension and the gulp.
- Catches within 9 s make a streak. Streaks at 3, 5, 7 and 9 and sweeping aim power the vortex. The only score is sealed bottles.
- juice.js owns CAPACITY (12, about six ghosts), ordered units, carry and instanced liquid. The impeller shows tank fill.
- bottles.js owns three places, a .9 s independent transfer and the best run in bottles (playwall_ghost_gulp_run).
- shelf.js renders three round flasks with the caught ghosts floating in the juice, the string of eight moons (a third per bottle, gold ring = best run) and the transfer stream, whose curve clears the head by .385 m.
- thief.js uses a masked Rascal, from 30 s, with two bottles on the shelf on night 1 and one later. At most one bottle is lost per night. Eight seconds of unopposed tugging release up to three visitors.
- Finale: the remaining bottles open, the moons ring once per night, then a tracked release and fresh squeeze replay after at least four seconds.

## Rendering and cleanup
- estate.js, theatre.js and sky.js build the mansion. craft.js batches shapes. spirits.js shares body geometry and effects.js pools trails and bursts.
- audio.js uses the SDK listener, six positional emitters, pooled gains and single-use sources. sounds.js builds the instruments and score.js schedules the room arrangements. Leave the shared context open.
- Dispose the pod and then use PlaySystem's disposeGame(group) for attached resources. Only shared body variants need separate geometry disposal.
- The working boss version is commit 4ceb688 on branch codex/ghost-gulp-bottles. Keep that branch: main gets a squash.

## Verification before hardware
- Simulated walking players, 4.5 x 3.3 m room, rounds of about 4 to 5 minutes: child reaches night 5, slow 6, average 8, quick 9. Standing still ends in night 1. Real players will get less far. Tune BONUS first.
- Staged renders peaked at 30 draws and about 86,000 triangles per eye.
- The IWSDK IWER Quest 3 profile supplied controller poses and trigger states to the pod in isolation. Trigger suction, staged timeout, held-trigger lockout, release and replay passed. Claude opened it from the hub and went home twice in IWER with no page or frame errors. Bare hands still need hardware.

## Remaining on Quest 3
1. Does losing make you want another go? Which night do people reach, is the clock stressful (BONUS), are the tricks understood without help?
2. Check portal entry, both hands, controller rumble, tracking recovery, opening gesture and replay.
3. Check stereo readability, arc comfort, small and large walls, scanned-room movement and positional cork cues behind the player.
4. Profile sustained frame rate, heat, memory and audio balance over repeated rounds.
