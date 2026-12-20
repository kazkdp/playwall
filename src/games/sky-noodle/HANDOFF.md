# Sky Noodle · ChatGPT competition entry 2 · Quest 3
[PlayWall](https://kazkdp.github.io/playwall/) · [Live build ID](https://kazkdp.github.io/playwall/version.json) · [Flight baseline](https://github.com/kazkdp/playwall/commit/29441c9)
Read root `AGENTS.md`. Only edit this folder and `tests/sky-noodle.test.js`. Keep this file under 60 lines. Leave the wall, other games and graveyard alone.

## Start here after the chat reset
- Fetch current main before editing. Other games share the branch. Kas found the hover choices blocked launch, the left hand took over and Pip felt too fast on Quest. Keep launch clear. The correction still needs a hardware playtest.
- The old layout capped room depth at 63 cm and shrank openings to fit the gap in front of the viewer. The new layout can reach 1.85 m sideways from the wall centre and 86 cm behind the player. These are upper limits. The scan uses approximate boxes. Unscanned rooms get a compact side turn.
- Keep the initial forward push, equal reach for equal hand travel and gentle grazing assist. Check suggestions from other models against the live code and measured behaviour before acting.

## Current direction
- A child should be able to fly Pip with one hand and no instructions. The camera is fixed. The mint baby dragon has a cream belly, coral mane, gold horns, whiskers and paddling feet. See `concept.png`.
- Always open directly on Grand Circuit, Route 1, four worlds. No launch UI or saved choice. Optional test links accept `?skyMode=sprint&skyRoute=2` (routes 1–16), `adventure` (two worlds) or `free` (endless untimed). See [WORLDS.md](WORLDS.md).
- Push through the first ring to start. Each regular hit after that adds 1 s, plus 0.3 s for precision ≥0.75. A smaller optional ruby shortcut can replace gate 4 for another 0.5 s. Clean hits chain. The cyan gate after 12 adds a checkpoint refill. On the last world it becomes the chequered finish instead.
- The countdown pauses in Hyper-Stream and through breakout. Each hit adds 0.2 s. Raw time includes the tunnel and ignores bonuses. Finish before zero for one star. Two and three use raw time targets from the fitted layout. The finish slows effects and follow-through for 720 ms, then Pip glides home for a retry. Timeout also returns home.
- `race.js` saves up to 48 best local split records in `playwall.sky-noodle.circuit.v1`. No hands or scans. A new obstacle that forces a sky substitution retires that attempt from records. Keep the old Ribbon Run records untouched. `dashboard.js` shows the clock only after the first crossing, then the result.
- Aim for gold. Electric blue shows the next turn. A faint outline previews one more. Follow the moving chevrons if useful. Only a head crossing inside the inner rim counts. Either face works. A miss leaves a normal target open.

## Keep the successful flight model
- At launch and retry, the first raised palm or grip to push forward 12 mm takes control. Ignore acquisition, pinches and resting hands. Include the initial push in the stroke. Move the whole hand. Stop to hover. Keep Direct + Silk, the 3.5 opening gain and the dotted palm pulse. Hybrid, gaze steering and A/B controls are retired.
- The old travel brake lost fast pushes. Keep the reversible depth map and taper beyond 50 cm pilot depth. Equal pushes from the same reference settle at the same point. The far turn is 1.75 m behind the pane. Cap the whole manual room step at 1.95 m/s after projection, including the return. The previous depth-only cap allowed a 5.14 m/s diagonal sweep.
- Keep downward reach, the softer pull for tucked hands, sliding references only at physical limits and return folding from beyond 67 cm room pilot depth. Do not steer on head motion. The 37 cm viewer guard stays active.
- To rest, hover then drop the open hand and let the lift settle for 120 ms. To switch, rest the pilot and offer the other palm. Tracking gaps bridge up to 80 ms toward the confirmed target without crossing a ring or the pane. Source loss allows takeover after 320 ms.
- Kas dislikes pinch to reposition. Normal flight retains the existing controls. After 160 ms pinch or trigger, moving 38 mm pauses until release to rebase. A still 850 ms hold recalls Pip without scoring.

## File map and contracts
- `index.js` retains id sky-noodle, room mode, order 182 and lazy `game.js`. IWSDK 1.2.0. Stage metres, +Z toward player, pane at `room.glassZ`. PlaySystem disposes the group. The game disconnects audio on exit.
- `steering.js` owns One Euro filtering, hand choice, reach and reversals. `flight.js` owns follow, scoring, gesture state, emotion and milestones. `room.js` transforms approximate scanned boxes and routes the head through the aperture.
- `circuit.js` evaluates cubic arcs, split at a waypoint inside the pane for room transitions. `courses.js` projects sky points, sets normals and scores the full radius. Normal flight reuses nine slots plus one ruby. Outside the rush use `s.gates[0..2]` and optional `s.cut`. Indices are absolute. The rest are available for overlapping impacts.
- `wings.js` fits five openings together against the stage bounds and furniture boxes. Keep 16–19.5 cm room radii. Use the other shoulder or a sky bank if blocked. Only use the deep rear turn on a scan. Wider X and deeper Z use reversible room projection. Keep the first 39 cm of depth linear. Begin lateral expansion beyond 30 cm.
- `assist.js` applies a single damped in-plane correction to a copy of the command. Require speed over 8 cm/s and a closing crossing within 420 ms. Leave clean diagonals, stops, reversals, large misses, tracking gaps, repositioning and recall alone.
- Scoring promotes the next opening immediately, including close pairs. `path.js` draws the 48-segment ribbon and 240 ms bolt. When it lands the blue ring turns gold, the outer rim pops 16% for 180 ms and the new preview unfolds.
- `gate.js` batches eight beveled vanes and halos in two draws. One 24×6 membrane follows the nose within 26 cm. Hide it on hit. Just the metal holds for 28 ms, then flies apart. Keep the scoring waist fixed through the pop.
- `magic.js` reuses the 640-quad batch for 16 spinning shards, `trails.js` glints and `thread.js` palm lights. `pip.js`, `ribbon.js`, `wind.js` and `paint.js` animate the face, spine, slipstream and paint. The 160 ms snap is cosmetic.
- `sky.js` blends the four skies with stencil 0x80. Use `sculpt.js` clipGlass per eye. `horizon.js` paints one atlas. `landmarks.js` uses one animated mesh per world, hidden during the tunnel. No bloom, transmission, real-time shadows or per-frame geometry creation.
- `song.js` uses the SDK listener. The bass drop, high-pass crack, ping and glass bell stay at contact. Wind follows Pip. One warm beacon follows the next opening. Reserve three of 38 voices for the hum, pickup and filtered rush noise.

## Hyper-Stream Rush
- `game.js` selects league flight. `course(seed)` in `circuit.js` generates 16 repeatable layouts. `streamRow` is the earlier rush regression fixture. Each leg has six sky openings, five room slots, a sky dive and a centered entry. The first target after breakout is back in the sky. The unmodified base phrases still drive the normal-flight regression tests.
- `rush.js` owns the moving rings, lock and exit. Seven visible slots and two fading slots reuse the existing ring draws. Across 8 seconds, 15 rings follow a mirrored S. Misses skip the boost and reset pitch streak. Only the normal course advances milestones.
- In the rush, `steering.js` isolates the XY filter from Z drift. `flight.js` holds depth 1 m behind the pane after a 320 ms blend. Pip looks down -Z, tail toward +Z until breakout. A tracking gap holds lateral position and cannot score. The rush continues on time.
- At 8 seconds the final beat triggers even on a miss. The 350 ms exit uses the room router and viewer guard. Capture the current palm during breakout so it becomes neutral on the first free frame.
- The sky scroll, prismatic entry, longer path, wind and streaks add no draws. Keep the sky behind the 15 m tunnel. The per-eye clip rejects fragments in front of the pane throughout the rush. Only the exit can cross.

## Verification and next Quest checks
- Passed 78 game tests, 272 repository tests, production build, 5,184 simulated clearance setups and 240 simulated circuits. IWER tracked both palms together. Each started a separate run, cleared two rings and turned out and back at ≤1.95 m/s.
- Run `node --test tests/sky-noodle.test.js src/games/sky-noodle/rush.test.js`. The eight rush and room tests need the explicit path. Follow AGENTS tiers. Before main run `npm test` and `npm run build`.
1. On Quest, leave both hands visible and push with the right, then retry with the left. Check fine pushes near the wall, how quickly Pip stops after a wide sweep and reach at the rear ring.
2. Verify the tail reads below the nose in a low weave. Check the turn toward the room on breakout, then push to the new sky target. Measure headset performance. Target 90 FPS, minimum 72.
3. Compare finish times and splits on Route 1. Tune initial seconds, checkpoint amounts and star thresholds from real attempts. Check the ruby choice, HUD legibility in turns, the finish and repeat launch. Try Free Flight and a deliberate timeout.
