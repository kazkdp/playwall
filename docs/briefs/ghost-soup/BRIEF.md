# GHOST SOUP: the job

Written by Claude for ChatGPT, 2026-12-30, for Kas. Do the whole job in one go. Think hard
before you write code, and take your time. Do not stop to ask questions: where this brief is
silent, choose what feels best in the hand and write it down in your report.

Files in this folder:
- `BRIEF.md`: this file. It wins where anything else disagrees, except `AGENTS.md`.
- `soup.js`: the rules of the game, already tested. Start from it.
- `simulate.mjs`: the simulated players that tested it. Run `node simulate.mjs medium`.

## 1. What we are making

Ghost Gulp (`src/games/ghost-gulp/`) has lovely ghosts and a lovely vacuum gun, but the game is
not fun: each suck is over in a second, and the score hangs on a wall behind the player. We keep
the ghosts and the gun and replace the game.

**Ghost Soup.** Glowing, see-through soup pours out of the haunted house and covers the real
floor, ankle deep. Three ghosts swim under it like friendly sharks: a gliding bump and two eyes.
Squeeze, and the gun slurps the soup away in wide, clean paths. Ghosts cannot cross clean floor,
so the player cuts the soup into smaller and smaller puddles. The ghosts leak more soup to win
the floor back. When a puddle is too small to dive in, its ghosts panic, and one huge gulp
swallows everyone in it.

**This is a feel test.** Kas plays it on a Quest 3. If he is not grinning within two minutes,
the game is retired. The slurp must feel amazing: spend your effort there first, on the ghosts
second and on everything else last.

## 2. Rules you may not break

1. The only input is squeezing the hand, or the trigger. No other gesture, button, menu or text.
2. The gun stays on the hand the whole time. It never disappears while the hand is tracked.
3. No score, timer, bottles, moons, nights, thief, best run or saved data.
4. Nobody can lose. No alarms, no scares, no failure screen.
5. Faster or harder movement earns nothing extra.
6. The soup is always see-through (opacity 0.6 at most in its thickest part), so the player can
   see the real floor and anything lying on it.
7. No soup and no ghost ever leaves the safe floor (section 4).
8. Follow `AGENTS.md`, including the Quest bans: no real-time shadows, no transmission, no
   bloom, stencil bit `0x80` only.
9. Change only `src/games/ghost-gulp/` and `tests/ghost-gulp.test.js`. Keep the id
   `ghost-gulp`, the title, the order and the portal in `index.js`. If you think something
   outside is needed, do not change it. Say so in the report.

## 3. How a round goes

| Phase | What happens | Ends when |
|---|---|---|
| `attract` | Soup falls from the house's front door to the real floor and spreads out over about 3 s. Ghosts swim and play. One bobs up in view and shows the squeeze with its mitten, as in today's attract phase. Nobody leaks. Squeezing already slurps. | First fresh squeeze after the flood has settled |
| `play` | The rules in `soup.js`. | All three ghosts are caught |
| `gulped` | The leftover soup rushes across the floor into the gun in about 1.2 s, even if the hand opens. The gun shakes, with three pairs of eyes in its tank. | About 2.5 s |
| `home` | The gun burps. The ghosts shoot out laughing in an arc to the front door, wave and go in. The arc never passes within 0.4 m of the head. | About 3 s, then `attract` |

- A hand that was already closed does not count as a fresh squeeze.
- If tracking is lost, the gun is off. The round waits: no leaking and no swimming away.
- There is no practice round.

## 4. The safe floor (Kas's complaint: ghosts go where he cannot follow)

Work out the playable floor when a flood starts, then freeze it until the next flood. A cell is
open only if it passes every test that has data:

1. **Box:** inside `playfield()` from `space()`, at least 0.30 m in front of the glass.
2. **Real walls:** inside the scanned floor polygon (`outline.js`), 0.15 m in from its edge.
3. **Quest boundary:** inside it, 0.15 m in from its edge. New work:
   - The SDK already asks for `bounded-floor`, so no core change is needed. Call
     `world.session.requestReferenceSpace('bounded-floor')` once and catch the refusal.
   - Read `boundsGeometry` again at each flood. Place it with
     `world.xrFrame.getPose(boundedSpace, world.xrReferenceSpace)`, then into glass space with
     the same inverse matrix as the scanned planes.
   - Quest has been reported to return an empty list at first, or a small wrong square. Use the
     boundary only if it has at least 3 finite points, contains the player and leaves at least
     2.5 m² of floor. Otherwise ignore it and use the other tests.
4. **Furniture:** outside the footprint of every scanned table, desk, couch, sofa, bed, shelf,
   cabinet and counter (`room.furniture()`), plus 0.08 m.
5. **No slivers:** a disc of 0.16 m radius must fit.

Then keep only the connected piece nearest the player, and at most 10 m² of it (drop the cells
furthest from the player). With no scan and no boundary, use 2.4 m wide by 2.0 m deep in front
of the house. If less than 1.5 m² survives, use that same default, still cut by the furniture
and by any floor polygon.

The soup sits on the real floor: use the scanned floor plane's height when it is within 0.10 m
of `space().floorY`, otherwise `floorY`, plus 5 mm.

## 5. The rules

`soup.js` holds them. Copy it into the game folder as `soup.js` and build on it. The numbers in
`TUNE` are tested together, so keep them unless your own simulation shows a problem, and report
any change. What matters:

- **The suction spot** is where the nozzle's line meets the floor. If the line points too high
  or lands too far away, put the spot 1.1 m across the floor in the direction the gun points.
  The player never has to aim exactly. Hold the last direction if the gun points straight down.
- **Soup is jelly.** It never flows back into a clean path by itself. Only leaking ghosts refill.
- **Ghosts in deep soup cannot be caught.** They dive when the spot comes near and slip away
  underneath. Do not weaken this: my first version let them be caught anywhere, and simulated
  players finished the whole game in 3 seconds by pointing at ghosts.
- **Cornered** means the puddle is under 0.55 m². The ghosts can't dive, so they show themselves,
  and 0.45 s of suction catches one. Everyone in the same puddle comes along.
- **A ghost on dry floor** slides back to soup within 0.4 m, or flops there until it is caught.
- **Leaking never beats the player:** at most 60% of what they have been clearing lately, and it
  fades over time. My earlier version had a fixed rate, and slow players could never win.

Performance: relabel puddles 10 times a second, not every frame. Allocate nothing per frame in
the finished version (the reference still makes small objects and arrays, so pool them).

## 6. How the slurp must feel

This is the heart of the job.

- **The bite.** Soup starts moving within 50 ms of the squeeze. The surface dimples, stretches up
  towards the nozzle and gives way with a wobble.
- **The rope.** A thick, glossy rope of soup runs from the spot to the nozzle, wide at the floor
  and narrow at the gun, with lumps travelling up it. Its thickness follows the amount `slurp()`
  returns. On dry floor it thins to a few drops, then only the air swirl from `effects.js`.
- **The edge.** Clean paths have a rounded, bright jelly lip that jiggles for about 0.4 s after
  the spot passes. No stair steps from the 8 cm grid may show: filter the depth and draw the edge
  at the `WET` level in the shader.
- **The clean floor.** It is simply the real floor. For half a second it sparkles faintly.
- **The gun.** The tank fills with the share of the floor that is clean. The gun swells a little
  while it swallows and leans into thick soup.
- **The sound.** A wet, bubbling slurp that follows the amount taken in loudness and pitch. As
  soup runs out it turns into the gurgle of a straw at the bottom of a glass. This is the joke
  and the reward, so make it good. On dry floor only soft air. No harsh or sudden loud sounds.
- **The rumble.** Soft and lumpy, following the amount. Nothing on dry floor.
- **The big gulp.** The gun jams for a blink, the cheeks of the ghosts squash at the rim, then
  they pop in one after another, 0.18 s apart, each a note higher. Three together get a deep,
  happy belch, a ring of droplets and the strongest rumble. Reuse the reel animation in
  `suction.js` and `spirits.js`.

## 7. How the soup and ghosts must look

- **Soup:** one mesh over the grid, displaced in the vertex shader and coloured in the fragment
  shader from one small depth texture. About 0.10 m thick in the middle, rounded to nothing at
  the edge. Teal and violet with slow swirls of the three ghosts' colours, soft highlights, a
  brighter rim and a few lazy bubbles. It should look good enough to eat, not like fog or slime.
- **The fall:** a lazy curtain of the same soup from the front door to the floor during the
  flood, then a few drips.
- **Swimming:** the soup bulges over the ghost and leaves a V-shaped wake. Two eyes and the top
  of the head peek out and look around, often at the player.
- **Diving:** eyes shut, down it goes, and only a fast, low bump remains. Always leave the bump:
  the player must be able to follow it.
- **Leaking:** the ghost giggles and the rim near it swells and creeps outwards.
- **Cornered:** they pop up, hug each other, shiver and look for a way out. Funny, never sad.
- **Flopping:** like a fish on a carpet, looking embarrassed.
- **The three ghosts** are Pip, Pudding and Rascal, all in `cast.js`.

Budget per eye: at most 45 draw calls and 100,000 triangles for the whole game, and one
see-through layer of soup over any pixel, apart from the rope and the fall.

## 8. Keep, change, delete

- **Keep:** `vacuum.js`, `spirits.js`, `craft.js`, `math.js`, `outline.js`, `sky.js`, `theatre.js`,
  `sounds.js`, `index.js`, and the twelve ordinary ghosts in `cast.js`.
- **Change:** `game.js`, `round.js`, `effects.js`, `suction.js`, `audio.js`, `score.js`, `juice.js`,
  `flight.js` and `estate.js` (take the clock's ring of lights off the house).
- **Delete once nothing uses them:** `nights.js`, `tricks.js`, `thief.js`, `bottles.js`, `shelf.js`,
  `chase.js`, `haunts.js`, `antics.js`, the creeper, splitter and small-ghost costumes, the masked
  thief, and their sounds and tests. Leave no dead code. Git keeps the old version.
- Do not import `docs/briefs/` from the game.

## 9. Checklist

Work in this order. Make one commit per job, with the tests green each time. Put this list in
your report with a tick or a reason beside every line.

**Job 1: the floor**
- [ ] The safe floor uses all five tests in section 4 and is frozen during a round
- [ ] A missing, empty, tiny or misplaced Quest boundary is ignored without an error
- [ ] Works with no scan, an L-shaped room, a turned room and a table in the middle

**Job 2: the rules**
- [ ] `soup.js` is in the game and allocates nothing per frame
- [ ] `round.js` runs `attract`, `play`, `gulped`, `home` and round again
- [ ] The suction spot comes from the real nozzle in `vacuum.js`, clamped as in section 5
- [ ] Lost tracking pauses the round, and a closed hand does not start one

**Job 3: the slurp**
- [ ] Bite, rope, jelly edge, sparkle, tank, sound and rumble as in section 6
- [ ] The straw gurgle plays as a puddle runs out, and dry floor is quiet
- [ ] No grid steps are visible at the edges

**Job 4: the soup and the ghosts**
- [ ] The fall, the flood, the swirls and the see-through limit
- [ ] Swim, dive, leak, cornered and flop all read at a glance from standing height
- [ ] The bump stays visible while a ghost dives

**Job 5: the big gulp and home**
- [ ] Everyone in the puddle comes along, with a bigger show for three
- [ ] Leftover soup rushes in, the gun burps, the ghosts fly home, and the next flood starts

**Job 6: clean up**
- [ ] Everything in the delete list is gone, with no unused exports, events, sounds or uniforms
- [ ] Leaving the game frees every geometry, texture, material, sound and listener
- [ ] `HANDOFF.md` is rewritten for this game, under 60 lines

**Job 7: prove it**
- [ ] Every test in section 10 passes, with the real numbers in the report

## 10. Tests

Last time a unit test passed while the gun caught nothing in play. So the main tests must drive
**the real round with a real gun ray** from a player who stands, turns, walks and points, not only
the functions in `soup.js`.

**In `tests/ghost-gulp.test.js`:**
1. A ghost in a big puddle is not caught by 10 s of suction aimed straight at it.
2. A ghost never crosses clean floor, and clean floor stays clean when no ghost is calm.
3. Cutting a puddle under 0.55 m² corners its ghosts, and one catch takes all of them.
4. In every room of job 1, no soup and no ghost centre is ever outside the safe floor. Check
   every frame of full simulated rounds, with a boundary smaller than the room too.
5. Simulated walking players always finish. Someone who holds the gun still in a medium room
   does not.
6. Leaking stays at or below 60% of the recent clearing rate.
7. A gun pointing at the horizon or the ceiling still slurps at 1.1 m.
8. Tracking loss, a held squeeze, replay, and leaving in every phase, with no errors and no `NaN`.
9. Three full rounds in a row leave no growth in geometries, textures or sound nodes.

**Simulated rounds:** compare your real rounds with these times from the reference, as the usual
time of seven runs. Within half to double is fine. Outside that, find out why. "Trap" clears soup
and then goes for cornered ghosts. "Chase" always aims at a ghost.

| Room | Player | Trap | Chase |
|---|---|---:|---:|
| Medium, 3.0 x 2.6 m | very slow | 137 s | 35 s |
| Medium | child | 56 s | 21 s |
| Medium | average | 33 s | 20 s |
| Medium | quick | 27 s | 19 s |
| Medium | never walks | does not finish | does not finish |
| Big, 3.6 x 2.8 m | child | 80 s | 23 s |
| Small, 2.0 x 1.8 m | child | 25 s | 14 s |

**Then:**
- [ ] `npm test`, all of it, once at the end. `npm run build`.
- [ ] The IWER emulator, because the interaction changed: open the game from the wall, squeeze,
      clear soup, catch a ghost, finish a round, start another, go home, open it again. No page
      errors and no entries in `window.__frameErrors`.
- [ ] A few internal screenshots in `/tmp/`: soup from standing height, a clean path close up, a
      swimming ghost, a cornered group. Look at them honestly and fix what looks cheap. Do not
      commit them.
- [ ] Draw calls and triangles per eye, and the time the rules take per frame.

Report failures as failures. Never write that something works on the Quest: only Kas can say that.

## 11. Handing over

- Branch `codex/ghost-soup`, from the latest `main`. Push it. No pull request, no merge.
- Report: the ticked checklist, the test numbers, any `TUNE` changes with the reason, choices you
  made where this brief was silent, and what only a real Quest can show.
- Finish with the three things you are least sure about. That is where I will look first.
