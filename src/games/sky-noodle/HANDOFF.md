# Sky Noodle · ChatGPT competition entry 2 · Quest 3
[PlayWall](https://kazkdp.github.io/playwall/) · [Live build ID](https://kazkdp.github.io/playwall/version.json) · [Flight baseline](https://github.com/kazkdp/playwall/commit/29441c9)
Read root `AGENTS.md`. Only edit this folder and `tests/sky-noodle.test.js`. Keep this file under 60 lines. Leave the wall, other games and graveyard alone.

## Current direction
- A child should be able to fly Pip with one hand and no instructions. The camera is fixed. The mint baby dragon has a cream belly, coral mane, gold horns, whiskers and paddling feet. See `concept.png`.
- Kas wants to judge the pleasure of flying and breaking rings in isolation. The timed 18-ring Ribbon Run is in Git at `893d60f`. Existing local records are untouched. No visible clock, pickups, branches, result screen, penalty or menu. Only the tunnel breakout moves Pip automatically into the room.
- Push through two rings, sweep left level, climb into a high returning bank, burst out on the right, draw a figure eight in the room, dive back and skim the window. Free flight still works around the shoulders.
- Aim for gold. Electric blue shows the next turn. A faint outline previews one more. Follow the moving chevrons if useful. Only a head crossing inside the inner rim counts. Either face works. A miss leaves a normal target open.
- Every 12 regular hits change the sky and music and reveal a cyan-white entry gate. Flight never pauses. Ten linked maneuvers form two deterministic 36-ring arrangements, then repeat for comparable playtests.

## Keep the successful flight model
- Either palm or a controller grip sets neutral on acquisition. Move the whole hand. Stop to hover. Keep Direct + Silk, the 3.5 opening gain and the dotted palm pulse. Hybrid, gaze steering and A/B controls are retired.
- The old travel brake lost fast pushes. Keep the reversible depth map and taper beyond 50 cm pilot depth. Equal pushes from the same reference settle at the same point. The far turn is 1.75 m behind the pane. Room depth speed caps at 1.95 m/s.
- Keep downward reach, the softer pull for tucked hands, sliding references only at physical limits and return folding from beyond 67 cm room pilot depth. Do not steer on head motion. The 37 cm viewer guard stays active.
- To rest, hover then drop the open hand and let the lift settle for 120 ms. To switch, rest the pilot and offer the other palm. Tracking gaps bridge up to 80 ms toward the confirmed target without crossing a ring or the pane. Source loss allows takeover after 320 ms.
- Kas dislikes pinch to reposition. Normal flight retains the existing controls. After 160 ms pinch or trigger, moving 38 mm pauses until release to rebase. A still 850 ms hold recalls Pip without scoring.

## File map and contracts
- `index.js` retains id sky-noodle, room mode, order 182 and lazy `game.js`. IWSDK 1.2.0. Stage metres, +Z toward player, pane at `room.glassZ`. PlaySystem disposes the group. The game disconnects audio on exit.
- `steering.js` owns One Euro filtering, hand choice, reach and reversals. `flight.js` owns follow, scoring, gesture state, emotion and milestones. `room.js` transforms approximate scanned boxes and routes the head through the aperture.
- `circuit.js` links tagged phrases and evaluates cubic arcs using shared gate tangents. `courses.js` projects sky points, fits room gates, sets normals and scores the full radius. Normal flight reuses nine slots. Only `s.gates[0..2]` are live outside the rush. Indices are absolute. The rest are available for overlapping impacts.
- `assist.js` applies a single damped in-plane correction to a copy of the command. Require speed over 8 cm/s and a closing crossing within 420 ms. Leave clean diagonals, stops, reversals, large misses, tracking gaps, repositioning and recall alone.
- Scoring promotes the next opening immediately, including close pairs. `path.js` draws the 48-segment ribbon and 240 ms bolt. When it lands the blue ring turns gold, the outer rim pops 16% for 180 ms and the new preview unfolds.
- `gate.js` batches eight beveled vanes and halos in two draws. One 24×6 membrane follows the nose within 26 cm. Hide it on hit. Just the metal holds for 28 ms, then flies apart. Keep the scoring waist fixed through the pop.
- `magic.js` reuses the 640-quad batch for 16 spinning shards, `trails.js` glints and `thread.js` palm lights. `pip.js`, `ribbon.js`, `wind.js` and `paint.js` animate the face, spine, slipstream and paint. The 160 ms snap is cosmetic.
- `sky.js` blends the four skies with stencil 0x80. Use `sculpt.js` clipGlass per eye. Added draws are the path and membrane only. No bloom, transmission, real-time shadows or per-frame geometry creation.
- `song.js` uses the SDK listener. The bass drop, high-pass crack, ping and glass bell stay at contact. Wind follows Pip. One warm beacon follows the next opening. Reserve three of 38 voices for the hum, pickup and filtered rush noise.

## Hyper-Stream Rush
- `game.js` selects `streamRow` in `circuit.js`. Each leg has 12 regular rings and a centered sky entry. The next leg starts with a lateral room target. The unmodified base phrases still drive the normal-flight regression tests.
- `rush.js` owns the moving rings, lock and exit. Seven visible slots and two fading slots reuse the existing ring draws. Across 8 seconds, 15 rings follow a mirrored S. Misses skip the boost and reset pitch streak. Only the normal course advances milestones.
- In the rush, `steering.js` isolates the XY filter from Z drift. `flight.js` holds depth 1 m behind the pane after a 320 ms blend. A tracking gap holds lateral position and cannot score. The rush continues on time.
- At 8 seconds the final beat triggers even on a miss. The 350 ms exit uses the room router and viewer guard. Capture the current palm during breakout so it becomes neutral on the first free frame.
- The sky scroll, prismatic entry, longer path, wind and streaks add no draws. Keep the sky behind the 15 m tunnel. The per-eye clip rejects fragments in front of the pane throughout the rush. Only the exit can cross.

## Verification and next Quest checks
- Passed 65 game tests, 263 repository tests, production build and 225 clearance setups. IWER right palm cleared all 15 tunnel rings with one portal crossing, no measured depth drift and clean exit. Offscreen WebGL counted 26 draws at entry and mid-rush. No headset claim.
- Run `node --test tests/sky-noodle.test.js src/games/sky-noodle/rush.test.js`. The four rush tests stay in this folder per scope and need the explicit path. Follow AGENTS tiers. Before main run `npm test` and `npm run build`.
1. Check on Quest that the entry reads distinctly and the weave stays easy with the palm at a comfortable depth. Try missing a ring and recovering.
2. Keep moving the hand in Z during breakout, then stop and check neutral. Try the first room turn and a second rush. Check viewer clearance.
3. Listen for the rising chimes, roar and final bass, check motion comfort and measure headset performance. Target 90 FPS, minimum 72.
