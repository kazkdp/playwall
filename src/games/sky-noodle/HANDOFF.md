# Sky Noodle · ChatGPT competition entry 2 · Quest 3
[PlayWall](https://kazkdp.github.io/playwall/) · [Live build ID](https://kazkdp.github.io/playwall/version.json) · [Original flight baseline](https://github.com/kazkdp/playwall/commit/29441c9).
One flight model and one fixed track. Kas found the two assists hard to tell apart and wanted to keep the help. The comparison button, URL selector, second flight state and separate assist implementations are retired.
- Ribbon Run uses `ribbon-run-1` for times, splits and ghost. Preserve the old `test-track-1` records. Kas dislikes pinch to reposition. This circuit pass deliberately leaves all hand input and hints as in `b795468`.

## Creative direction and history
- The goal is for a child to fly Pip with one hand and no instructions. Free flight should stay fun for minutes without a single hoop.
- Pip is a baby sky dragon with mint scales, cream belly, gold horns, coral mane, whiskers and paddling feet. Keep his expressions and flowing silhouette central. `concept.png` is design art.
- `211f74e` began with befriending Pip, guiding him through hoops and growing into a celebration. Kas found the approach and retreat confusing and the wall targets hard to interpret.
- `9646b04` tried a fingertip butterfly, AR trails and hand-drawn courses. The rings still felt flat. Those mechanics were retired.
- `d7a3e98` established the breakthrough. The hand acts as a remote, flying Pip through real 3D openings behind the wall and out into the room. The camera stays fixed.
- `5787312` softened sensitivity. Flight Lab `7921014` compared Direct, Silk and Glide. Kas preferred Direct’s precision and Silk’s steadiness. Glide was too difficult.
- `b6c0915` combined those controls and widened the course. `a4bdff2` removed islands, temples and ambient clutter, fixed distance-dependent scaling and added dimensional gates.
- Current priority is the feel of steering and breaking through a ring. Keep the clean field, fixed course, no menus, no penalties and no automatic speed boost.

## Relative flight
- Lift either hand with space to push and pull. A controller grip works too. First tracked position sets neutral. Move the whole hand to steer and stop to hover.
- Push through the first two and sweep left level. Bring Pip out high across the room. Dive down the right, bank around the deepest ring and pull through the lower left. Make one shorter dive over the top and swing across the room to the winged finish.
- Starting from the room end gives untimed reverse practice. Aim for gold. Teal previews one turn ahead. Hide foreground previews on sky exits and at the fork. Either face scores when the head crosses the opening. A miss costs nothing.
- Pip grows longer with each hit. The benchmark uses one fixed sky and ends with a celebration and a sneeze. Free flight extends beyond the wall and around the shoulders.
- Pinch for at least 0.16 s or hold the trigger. Move the hand 3.8 cm before the circle fills to see cyan pause bars. Pip waits until release, which sets a fresh neutral. A still 0.85 s hold recalls Pip without losing the current target.
- With an open hand, pause then drop it briskly to rest. Lift and settle for 0.12 s to set neutral. Wait through the lift after prolonged tracking loss too. A fast straight dive of 12 cm or more from a hover can look like resting. Gentle descents and banks steer until the hand gets very low.
- To switch hands, pause the steering hand and raise or sweep the other. Both can stay visible. If tracking drops for more than 80 ms Pip hovers. After 0.32 s another source can take over.

## Ribbon Run · ribbon-run-1
- 18 gates and five window crossings. Sky 1–4, room 5–6, sky 7–11, room 12–13, sky 14–16, room 17–18. First crossing of 1 starts the stopwatch. The winged checkered finish holds the result for 3.2 s before the next run. A missed gate stays active.
- Cyan stopwatch shows raw seconds. Next to it, the cyan crown shows fastest raw time, briefly replaced at each split by a signed difference from that lap. Green means ahead. Time keeps running through recovery, tracking loss and recall. The cyan ghost follows that fastest lap, up to 60 s.
- Gold shows net time and its own crown record. Save 0.5 s per bullseye, 0.2 per bead and 1.5 for ruby. Net floors at 0.1 s. Finish for one star, ≤45 s net for two and ≤25 s for three. Flame counts consecutive three-star finishes. Two grow the antlers. Final star counts lifetime stars. Last result stays until the next start.
- Three five-note star runs on 4–5, 8–9 and 17–18. Gate 9 drifts in its plane. At 10 choose the broad gold turn or take the smaller ruby inside. Cross the open half or central cut-out at 11. Leave the route fixed for Quest comparisons. Any change to geometry or bonuses needs a fresh record key.

## Ring assist
- `assist.js` reads recent unassisted hand commands. Predict a committed crossing up to 0.52 s ahead, accounting for drift and vane at expected contact. Practice freezes both. No gaze steering or adaptive difficulty.
- Gently correct a graze just inside the rim, in the ring plane. Start with at most 15% of the radius or 29 mm. Allow a little extra for depth errors on tilted sky gates and early banks toward the next gate. Keep clean lines, wide misses and the choice at 10.
- Fade back on stop, reversal, exit or hit. Reset prediction on tracking gaps, clutch, recall or a moved room gate. Keep the raw aim, hand reference, speed limits, bore, vane and scoring independent of the assist.

## Flight decisions
- Kas liked the opening push and chime. Preserve the 3.5 gain, dotted hand thread, 0.32 s return pulse and 0.38 s approach cues. Keep the old wire, aim dot and route lines off. Only a head crossing inside the 0.928 bore scores. Tail sparks are separate.
- `cb2d148` discarded fast pushes and slowed long AR returns. `c8ed18f` removed travelBrake. After 50 cm pilot depth, taper gain and projection. An uninterrupted push from the same reference settles at the same point regardless of speed. A 26.7 cm push in 0.5 s can take another 0.14 s to settle.
- Kas had trouble descending on both sides. Slide the blocked vertical reference even at the lip. Below neutral ease in extra reach after 2 cm. A resting spare hand must move to take over. After a viewer overpull the glass comes before old neutral. Keep reach assistance beyond that point. Reacquiring far behind centres over 16 cm.
- Beyond 0.67 m pilot depth in the room, a forward reversal folds the distant reach back into view over the first 16 cm. Account for unfinished outward travel on a brisk reversal. Preserve the reference at the pane. Never slide neutral against the viewer mid-recovery. Pinch recall uses the same 0.85 s hold and returns faster around a shoulder.
- Kas found close steering awkward with his hand tucked in. On acquisition at or beyond the pane in the sky, shorten the room pull only if it would leave under 23 cm of forward reach. Fix the curve until reacquisition and invert it at physical stops. Standard reach and initial push stay intact.
- Ignore brief curls during a smooth sweep. Bridge up to 80 ms toward the last confirmed aim without crossing a ring or pane. A new pose or source rebases. `98e4259` enabled a deliberate hand offer when the pilot rests. SDK palms are plain coordinates.

## Implementation boundaries and file map
- Read root `AGENTS.md`. Edit only `src/games/sky-noodle/` and `tests/sky-noodle.test.js`. Leave shared wall code, other games and graveyard alone. Keep this handover under 60 lines.
- `index.js` keeps id `sky-noodle`, room mode, order 182 and lazy `game.js`. IWSDK 1.2.0. Stage units are metres, +Z toward the player, glass at `room.glassZ`.
- `steering.js` handles palm/grip choice, One Euro filtering, neutral, reach and reversals. `flight.js` caps deep sweeps before projection and manual room depth speed at 1.95 m/s after projection. It owns recall, scoring, emotion and laps.
- `tracks.js` defines the circuit and modifiers. `courses.js` owns projection, airspace, rings and the cubic arcs for stars and the brief relay spark. These cues never steer. The deep turn is 1.75 m behind the pane. Room gates stay in stage coordinates.
- `race.js` observes flight and handles clocks, bonuses, splits and stars. `progress.js` saves records and 10 Hz course-relative Pip positions locally under `playwall.sky-noodle.v1`. No hand data or network calls.
- `room.js` routes the return and guards the viewer at 37 cm. Scanned furniture boxes are approximate. PlayWall supplies fallback bounds.
- `hud.js` shows the initial flight hint, then caches the numeric bezel and draws instanced finish stars. `gate.js` draws rims, vane and halos in two draws. `trails.js`, `thread.js` and `magic.js` share the spark batch.
- `pip.js` and `ribbon.js` animate the face, limbs and 64-link spine. `wind.js` and `paint.js` follow the body. `sky.js` uses stencil 0x80. `sculpt.js` clips per eye. `song.js` uses the SDK listener. Game disconnects audio and PlaySystem disposes the scene tree.

## Verification and next three tasks
- 70 game tests passed. Continuous hand paths completed 72 simulated laps on both branches. Checked clearance in 675 configurations and ran a browser WebGL and audio lap. Flight controls unchanged since the last IWER run. Quest feel and frame rate need Kas.
- Run `node --test tests/sky-noodle.test.js` for game changes. Follow AGENTS tiers. Input changes require IWER. Before main run `npm test` and `npm run build`.
1. On Quest 3 try a flowing lap without pausing at each gate. Check the pull after 4, the choice at 10, the vane and the winged finish. Target 90 FPS, minimum 72.
2. Compare raw times on the same branch. Very fast clean laps can hit the 0.1 s net floor. Watch whether the stars and the relay make depth changes easier to read.
3. Leave flight controls, including the disliked pinch gesture, for a separate pass. Defer world building and personality.
