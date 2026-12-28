# Banana Hoist

## Integration
- One room pod, id `banana-hoist`, order 203. Illustrated portal art lives in `index.js` (climbing monkey on braided rope + 3 vertical ropes in preview). Game code, waterfall painting and five audio files load on launch.
- A Carnival ride (`board: 'carnival'`), so it takes no main wall portal. Dev: `__open('carnival')`, then `__open('banana-hoist')`.
- `game.js` owns creation, updates, prewarm readiness and cleanup. PlaySystem frees attached geometry/materials.

## Interaction
- Pull the AR braided rope with fists, pinches or controller triggers, alternating both hands hand-over-hand. A 3.3 cm advance arms the three starting lights. Each gold band gives 2.35 s of boost after 16.5 cm of pull travel.
- `rope.js` uses PlaySystem's tracked palm/curl (`0.42` acquire / `0.22` hold hysteresis) and grip/select. Each hand tracks a low-water mark (`c.low`), taking the per-frame max downward step across both hands so overlapping hand-over-hand transfers bite immediately with zero dead-zone while simultaneous two-hand pulls cannot double-count. Discontinuity jumps and dropped frames (`dt > 0.12`) reject stale baselines.
- Grips use stage metres. The AR rope hangs ~6.5–8.5 cm left of centre (`rig.x`) in the sightline gap between the left and middle climbers, `top` up to `eye.y + 0.05` (with +12 cm upper grab headroom), `bottom` 72 cm below `top` (floor-safe), `z` 41 cm forward of eye. Pulley refits between strokes and retreats on a forward lean. Tracking loss on both hands suspends active racing.
- `race.js` integrates in steps of at most 1/120 s. **Zero idle auto-climb:** Pip only climbs when you pull (with a brief smooth carry between alternating hands, coming to a clean pause when you stop). Opponent motors stay independent. First crossing freezes order with substep times.
- Winner hops off its rope, catches the banana bunch and swings on a vine. Tap the miniature's key to wind it. Release any held rope, then grab again to reset.

## Presentation
- **No baskets:** Three vertical braided climbing ropes hang from the gantry pulleys on symmetrical lanes (`[0, -0.28, 0.28]` — Pip middle, Skipper left, Sunny right, `ropeZ = trackZ + 0.58 * size`). Braids scroll downward with canyon ascent and flex gently where monkeys grip.
- `monkeys.js` uses 16-bone rigs (`bones: 16`, joints `14`/`15` for articulated climbing legs on racers; joint `14` remains the wind-up key for the miniature). Monkeys hug beside their ropes (`hugX = peek * 0.26 * size`) with hands/feet gripping the rope and heads peeking cleanly past it. Limb climb phase advances strictly from `r.s` so Pip freezes cleanly when you stop pulling.
- `art.js`, `jungle.js`, `cues.js`, `finale.js`, `samples.js`, `music.js` keep the wooden gantry, 3-light countdown, gold boost bands, banana vine finale, stereo lane calls (`[0, -0.5, 0.5]`), and positional winch/rope audio.

## Verification
- Passed 11/11 tests in `node --test tests/banana-hoist.test.js` (hand-over-hand zero-dead-zone handoff, no simultaneous double-counting, forgiving curl/high reach, zero idle auto-climb pause, 36 seated/standing clearance cases, boosts, rhythm, rival independence, replay) and all 31 `tests/game-folders.test.js` checks.
- Production build (`npm run build`) passed cleanly.
- Headless Chrome + IWSDK dev/IWER Quest 3 session verified `banana-hoist` launch, live hand tracking, zero page/frame errors, clean exit via `__home()`, and two visual captures in `/tmp/` confirming 3 climbing ropes, zero baskets, natural monkey head-shoulder alignment, and unobstructed sightlines to all 3 climbers.
- **Physical Quest 3 test still needed** for hand-over-hand grip feel, seated/standing reach, stereo depth comfort, winner vine swing clearance, and sustained 72–90 Hz.
