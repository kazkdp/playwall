# Sky Noodle · Quest 3
[PlayWall](https://kazkdp.github.io/playwall/) · [Live build ID](https://kazkdp.github.io/playwall/version.json) · [Flight baseline](https://github.com/kazkdp/playwall/commit/29441c9)
Read root `AGENTS.md`. Only edit this folder and `tests/sky-noodle.test.js`. Keep this file under 60 lines. Leave the wall, other games and graveyard alone.

## Mochi · main game
- The ordinary Sky Noodle portal always opens Mochi. No character switch or special URL. Kas prefers the shorter silhouette. Keep the hand flight, course, scoring point and ring help unchanged.
- mochi.js and mochi-finish.js draw the lavender hatchling with broad star-patterned wings. The ring crest folds the wings and feet into the gold slipstream. Seeds grow the little tail and horns. Check the silhouette and wing tuck on Quest.
- Both wings are double size. The rig beats for lift, glides on steady flight, banks into turns, gathers at a rim and rolls once on lap completion. Close to the eyes the outer fan folds at the wrist. All cues are cosmetic. Check wing clearance and the roll on Quest.
- index.js draws the lightweight wall portrait. Only game.js loads the 3D dragon.

## Round 3 · the hand is the engine (Claude, Kas 2026-12-27: "you leave your hands and it plays on auto mode")
- The old race stays inactive until Kas approves. Never bring back automatic forward flight or help for a still hand.
- `fly.js`: sideways and up/down places Mochi on the plane of the glass (gain 2.3). Forward/back is the throttle: push flies in, pull flies home, centred hovers. Centre slides at full reach (10.5 cm). Tune gain, dead, full, roomSpeed, skySpeed first.
- Hidden help, only while the hand is flying him: a nearly good line bends into the gold ring in the last .65 s (help .6, out to 2 radii), rings count 12% wider, seeds jump to him from 10 cm. A ring kicks speed (push .35), which has no effect when the throttle is centred.
- `loop.js`: ten rings a lap, six sky and four room, along the circle a hand draws (push in, sweep, pull out, sweep back). Four laps mirror or flip it, one per world. Passing a ring never blocks: any of the next three count. Rings, seeds and ribbon stream ahead. Three star seeds per leg show the line and play rising notes; a full trail chimes. Seeds grow his tail, then his horns.
- With both hands up, the moving hand takes over from one parked for .5 s (`handover`). Checked in IWER with an idle left hand.
- Kept from round 2: 120 ms settle, 250 ms tracking grace, release 36 cm below pickup or 95 cm below the eyes, hover and wave. The lap refits only while he waits and the player has moved 35 cm; he keeps his place.
- Quest check: hands still = nothing happens; push, sweep, pull home; low sweep; does turning back feel quick; is 3 m deep easy to judge.

## Previous Grand Circuit baseline (inactive)
### Historical notes
- A child should be able to fly Pip with one hand and no instructions. The camera is fixed. The mint baby dragon has a cream belly, coral mane, gold horns, whiskers and paddling feet. See `concept.png`.
- Always open directly on Grand Circuit, Route 1, four worlds. No launch UI or saved choice. Optional test links accept `?skyMode=sprint&skyRoute=2` (routes 1–16), `adventure` (two worlds) or `free` (endless untimed). See [WORLDS.md](WORLDS.md).
- Push through gold to start. Grand Circuit fits the clock to hand travel, sky distance, crossings and available rewards. Ordinary gates and straight entries pay 1 s. Each follow-on pays 0.2 s. From world two an optional ruby cut pays 2 s. Fly without stopping to build three-note runs. Centre hits add expression. Sprint and Adventure retain precision credits and raw time targets.
- The countdown pauses during Hyper-Stream and breakout. Each hit adds 0.2 s. In Grand Circuit a finish before zero earns one star, 18 s saved earns two and 42 s earns three. Raw records include the tunnel and ignore credits. Keep 720 ms finish slow motion, glide home and retry on the same fit.
- `race.js` saves up to 48 local split records in `playwall.sky-noodle.circuit.v2`. Old records are untouched. A late obstruction retires that attempt from records. No hands or scans are saved. `dashboard.js` shows time left, goals, splits and results. `award.js` draws one clipped time award by the departing hoop, a running total in the tunnel and a recap with no second credit.
- Keep one gold target and one blue preview in turns. On a straight show up to two blue previews, with immediate promotion to gold. Hide a conflicting preview or ruby in either eye. Only a real head crossing inside the opening counts. Both directions work. The fitted shoulder also determines the approach and return in the sky.

## Keep the successful flight model
- At launch and retry, the first raised palm or grip to push forward 12 mm takes control. Ignore acquisition, pinches and resting hands. Keep Direct + Silk. The live flightPace of 0.75 scales ordinary XYZ steering, speed limits, animation and tunnel motion. Hand tracking and race clocks use real time.
- Equal pushes from the same reference settle at the same point. Opening gain 2.625. Every world reaches 6 m at .97 pilot depth. Spare reach eases off beyond that gate. Limit actual manual travel after projection to 3.15 m/s in the sky and 1.4625 m/s in the room. Short reaches get extra travel near physical limits.
- Keep downward reach, the softer pull for tucked hands, sliding references only at physical limits and return folding from beyond 67 cm room pilot depth. Do not steer on head motion. The 37 cm viewer guard stays active.
- To rest, hover then drop the open hand and let the lift settle for 120 ms. To switch, rest the pilot and offer the other palm. Tracking gaps bridge up to 80 ms toward the confirmed target without crossing a ring or the pane. Source loss allows takeover after 320 ms.
- Kas dislikes pinch to reposition. Normal flight retains the existing controls. After 160 ms pinch or trigger, moving 38 mm pauses until release to rebase. A still 850 ms hold recalls Pip without scoring.

## File map and contracts
- `index.js` retains id sky-noodle, room mode, order 182 and lazy `game.js`. IWSDK 1.2.0. Stage metres, +Z toward player, pane at `room.glassZ`. PlaySystem disposes the group. The game disconnects audio on exit.
- `steering.js` owns One Euro filtering, hand choice, reach and reversals. `flight.js` owns follow, scoring, gesture state, emotion and milestones. `room.js` transforms approximate scanned boxes and routes the head through the aperture.
- `circuit.js` evaluates cubic arcs with a waypoint in the aperture. `courses.js` projects the sky, inverts the widened view, scores at full radius and checks angular clearance at ±34 mm. Render the same prefix of gates and path. Keep the clock above the window.
- The one-metre forward camera effect caused motion sickness on Quest. Keep the sky, landmarks, tracking and pane fixed during a dive. Pip reaches 6 m with 22 cm to follow through. Landmarks sit at 9 m.
- `wings.js` tries five, three then two openings on either side against the stage bounds and furniture boxes. Keep 16–19.5 cm room radii. Use the other shoulder or a sky bank if blocked. Only use the deep rear turn on a scan. Wider X and deeper Z use reversible room projection. Keep the first 39 cm of depth linear. The scan can fit a low shoulder turn in the first two worlds. Below the waist the side projection extends downward to keep the hand above the rest threshold.
- `assist.js` applies a single damped in-plane correction to a copy of the command. Require speed over 8 cm/s and a closing crossing within 420 ms. Leave clean diagonals, stops, reversals, large misses, tracking gaps, repositioning and recall alone.
- Scoring promotes the next opening immediately, including close pairs. `path.js` draws the 48-segment ribbon and 240 ms bolt. On bends the blue ring then turns gold, the outer rim pops 16% for 180 ms and the new preview unfolds.
- `gate.js` batches eight beveled vanes and halos in two draws. One 24×6 membrane follows the nose within 26 cm. Hide it on hit. Just the metal holds for 28 ms, then flies apart. Keep the scoring waist fixed through the pop.
- `magic.js` reuses the 640-quad batch for 16 spinning shards, `trails.js` glints and `thread.js` palm lights. The long dragon renderer has been retired. The 160 ms snap is cosmetic.
- `sky.js` blends the four skies with stencil 0x80. Use `sculpt.js` clipGlass per eye. `horizon.js` paints one atlas. `landmarks.js` uses one animated mesh per world, hidden during the tunnel. No bloom, transmission, real-time shadows or per-frame geometry creation.
- `song.js` uses the SDK listener. The bass drop, high-pass crack, ping and glass bell stay at contact. Wind follows Pip. One warm beacon follows the next opening. Reserve three of 38 voices for the hum, pickup and filtered rush noise.

## Hyper-Stream Rush
- `game.js` selects league flight. `course(seed)` in `circuit.js` generates 16 repeatable layouts. `streamRow` is the earlier rush regression fixture. Fit horizontal and vertical runs to the projected pane and use the actual shoulder count. Freeze numbering on launch. The HUD, splits and finish follow the generated legs. Only late scan closures fill retired slots in the sky. The first target after breakout is back in the sky. The unmodified base phrases still drive the normal-flight regression tests.
- `rush.js` owns the moving rings, lock and exit. Up to four visible slots and two fading slots reuse the existing draws. Across 10.67 s, 15 rings trace banked turns, starting and ending in the centre. Misses skip a boost. Only normal flight advances milestones.
- The rush isolates XY steering from palm depth. A 427 ms blend sets depth 1 m behind the pane. Pip looks down -Z, banks, and sends a swimming stroke from neck to plume even when the hand is still. A tracking gap holds lateral position and cannot score.
- A 467 ms exit carries Pip deeper to 1.38 m inside the sky, with the next gold ring over 2 m inside. Centre the current palm during exit. Keep this join through the Free Flight wrap. Never eject Pip into the room.
- The sky scroll, prismatic entry, path, wind and streaks add no draws. The per-eye clip rejects fragments in front of the pane throughout the rush and exit.
