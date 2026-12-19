# Sky Noodle · ChatGPT competition entry 2 · Quest 3
[PlayWall](https://kazkdp.github.io/playwall/) · [Live build ID](https://kazkdp.github.io/playwall/version.json) · [Flight baseline](https://github.com/kazkdp/playwall/commit/29441c9)
Read root `AGENTS.md`. Only edit this folder and `tests/sky-noodle.test.js`. Keep this file under 60 lines. Leave the wall, other games and graveyard alone.

## Current direction
- A child should be able to fly Pip with one hand and no instructions. The camera is fixed. The mint baby dragon has a cream belly, coral mane, gold horns, whiskers and paddling feet. See `concept.png`.
- Kas wants to judge the pleasure of flying and breaking rings in isolation. The timed 18-ring Ribbon Run is in Git at `893d60f`. Existing local records are untouched. No clock, pickups, branches, result screen, penalty, menu or automatic thrust.
- Push through two rings, sweep left level, climb into a high returning bank, burst out on the right, draw a figure eight in the room, dive back and skim the window. Free flight still works around the shoulders.
- Aim for gold. Electric blue shows the next turn. A faint outline previews one more. Follow the moving chevrons if useful. Only a head crossing inside the inner rim counts. Either face works. A miss leaves the target open.
- Every 12 hits changes the sky and music and triggers a celebration and sneeze. Flight never pauses. Ten linked maneuvers form two deterministic 36-ring arrangements, then repeat for comparable playtests.

## Keep the successful flight model
- Either palm or a controller grip sets neutral on acquisition. Move the whole hand. Stop to hover. Keep Direct + Silk, the 3.5 opening gain and the dotted palm pulse. Hybrid, gaze steering and A/B controls are retired.
- The old travel brake lost fast pushes. Keep the reversible depth map and taper beyond 50 cm pilot depth. Equal pushes from the same reference settle at the same point. The far turn is 1.75 m behind the pane. Room depth speed caps at 1.95 m/s.
- Keep downward reach, the softer pull for tucked hands, sliding references only at physical limits and return folding from beyond 67 cm room pilot depth. Do not steer on head motion. The 37 cm viewer guard stays active.
- To rest, hover then drop the open hand and let the lift settle for 120 ms. To switch, rest the pilot and offer the other palm. Tracking gaps bridge up to 80 ms toward the confirmed target without crossing a ring or the pane. Source loss allows takeover after 320 ms.
- Kas dislikes pinch to reposition. This pass intentionally leaves the gesture and hand filters unchanged. After 160 ms pinch or trigger, moving 38 mm pauses until release to rebase. A still 850 ms hold recalls Pip without scoring.

## File map and contracts
- `index.js` retains id sky-noodle, room mode, order 182 and lazy `game.js`. IWSDK 1.2.0. Stage metres, +Z toward player, pane at `room.glassZ`. PlaySystem disposes the group. The game disconnects audio on exit.
- `steering.js` owns One Euro filtering, hand choice, reach and reversals. `flight.js` owns follow, scoring, gesture state, emotion and milestones. `room.js` transforms approximate scanned boxes and routes the head through the aperture.
- `circuit.js` links tagged phrases and evaluates cubic arcs using shared gate tangents. `courses.js` projects sky points, fits room gates, sets normals and scores the full radius. It reuses nine slots. Only `s.gates[0..2]` are live. Indices are absolute. The rest are available for overlapping impacts.
- `assist.js` applies a single damped in-plane correction to a copy of the command. Require speed over 8 cm/s and a closing crossing within 420 ms. Leave clean diagonals, stops, reversals, large misses, tracking gaps, repositioning and recall alone.
- Scoring promotes the next opening immediately, including close pairs. `path.js` draws the 48-segment ribbon and 240 ms bolt. When it lands the blue ring turns gold, the outer rim pops 16% for 180 ms and the new preview unfolds.
- `gate.js` batches eight beveled vanes and halos in two draws. One 24×6 membrane follows the nose within 26 cm. Hide it on hit. Just the metal holds for 28 ms, then flies apart. Keep the scoring waist fixed through the pop.
- `magic.js` reuses the 640-quad batch for 16 spinning shards, `trails.js` glints and `thread.js` palm lights. `pip.js`, `ribbon.js`, `wind.js` and `paint.js` animate the face, spine, slipstream and paint. The 160 ms snap is cosmetic.
- `sky.js` blends the four skies with stencil 0x80. Use `sculpt.js` clipGlass per eye. Added draws are the path and membrane only. No bloom, transmission, real-time shadows or per-frame geometry creation.
- `song.js` uses the SDK listener. The bass drop, high-pass crack, ping and glass bell stay at contact. Wind follows Pip. One warm beacon follows the next opening. Reserve two of 38 voices for the hum and pickup.

## Verification and next Quest checks
- Passed 61 game tests, 263 repository tests and production build. Geometry sweep passed 225 setups. 36 continuous simulated strokes each cleared 73 rings at 72 or 90 Hz. Offscreen WebGL and audio smoke covered launch, break and disposal. Hand input unchanged. No new IWER run or hardware claim.
- Follow AGENTS test tiers. Run `node --test tests/sky-noodle.test.js` for game changes and clearance checks for geometry. Before main run `npm test` and `npm run build`.
1. Try a single forward push and level left sweep, then a fast pair. Check if the blue destination stays obvious behind the shatter and the membrane stays clear.
2. Fly the right breakout, room figure eight, dive and weave. Compare centre passes, grazes, clean misses and a reverse recovery. Check room clearance and whether the next hum helps.
3. Continue beyond 24 rings. Listen for clipping or fatigue, check that the sneeze leaves steering intact, then exit and re-enter. Target 90 FPS, minimum 72. Defer new gestures and world building.
