# Sky Noodle · ChatGPT competition entry 2 · Quest 3
[PlayWall](https://kazkdp.github.io/playwall/) · [Live build ID](https://kazkdp.github.io/playwall/version.json) · [Previous flight baseline](https://github.com/kazkdp/playwall/commit/cb2d148).
The new depth curve, full room return, hand grace and pane cue need Quest confirmation. Check the deployed revision before comparing builds.

## Creative direction and history
- The goal is for a child to fly Pip with one hand and no instructions. Free flight should stay fun for minutes without a single hoop.
- Pip is a baby sky dragon with mint scales, cream belly, gold horns, coral mane, whiskers and paddling feet. Keep his expressions and flowing silhouette central. `concept.png` is design art.
- `211f74e` began with befriending Pip, guiding him through hoops and growing into a celebration. Kas found the approach and retreat confusing and the wall targets hard to interpret.
- `9646b04` tried a fingertip butterfly, AR trails and hand-drawn courses. The rings still felt flat. Those mechanics were retired.
- `d7a3e98` established the breakthrough. The hand acts as a remote, flying Pip through real 3D openings behind the wall and out into the room. The camera stays fixed.
- `5787312` softened sensitivity. Flight Lab `7921014` compared Direct, Silk and Glide. Kas preferred Direct’s precision and Silk’s steadiness. Glide was too difficult.
- `b6c0915` combined those controls and widened the course. `a4bdff2` removed islands, temples and ambient clutter, fixed distance-dependent scaling and added dimensional gates.
- Current priority is the feel of steering and breaking through a ring. Keep the clean test field, one course, no menus, no penalties and no automatic speed boost.

## Flight controls
- Lift either hand with space to push and pull. A controller grip works too. First tracked position sets neutral. Move the whole hand to steer and stop to hover.
- Push through the first two, sweep left at the same height while still pushing a little, then climb across the sky. Pull out to the right and bank left through the room. Two starters, six deep gates, four room gates.
- Starting from the room end reverses the lap. Aim for gold. Teal previews upcoming turns. Either face scores when the head crosses the opening. A miss costs nothing.
- Pip grows longer with each hit. A lap brings a celebration, a sneeze and variations in music and tail effects. Free flight extends beyond the wall and around the shoulders.
- Pinch for at least 0.16 s or hold the trigger to reposition the hand. Hold 0.85 s to recall Pip and reset neutral without losing the current target.
- To switch hands, pause the steering hand and raise or sweep the other. Both can stay visible. If tracking drops for more than 80 ms Pip hovers. After 0.32 s another source can take over.

## Latest playtest and fixes
- Kas liked the opening push and sound. In the build with the gold wire, Pip felt faster, returning was difficult and the wire was confusing.
- `317f593` removed the rendered aim star, beads and route lines. Keep `s.aim` for movement. The gold target pulses after a pause or miss.
- `thread.js` uses the existing spark batch for spaced gold dots from the active palm or grip to the head. They fade at rest. Hits send a 0.32 s pulse back. Keep the aim dot and route lines off.
- A hit lights the actual contact point. Eight rim sections curl away along the crossing direction. A gold wave and three wind ribbons follow the body. No camera kick.
- `s.approach` projects up to 0.38 s to the ring plane. Fade the prediction across the rim. Glints meet towards the next ring, Pip stretches and the note starts on pitch and rises into the original chime. Only a head crossing inside the 0.928 bore scores. A tail crossing adds a flick and sparks.
- A real pane crossing makes a broken ripple and a directional breath. The 16 mm band and 0.28 s cooldown keep launch and hovering quiet. No cue on recall.
- `cb2d148` kept the launch and improved the first turn. Its `travelBrake` cut off fast pushes early and slowed the middle of long AR returns. Retired it. A movement cap only limits speed. Never discard the destination to brake.
- Preserve 3.5 gain at the pane. Past 50 cm of pilot depth, taper hand gain and ease off depth projection. The first two rings retain their original motion. Keep rings 3–4 level and bank rings 4–5 for clearance. Deep follow cap rises from 1.54 to 1.83 pilot m/s.
- The same push from the same reference settles in the same place. A very fast full push (26.7 cm in 0.5 s) can take about 0.14 s to catch up. A wide sweep cannot pull Pip out of the sky.
- At a room wall, sky limit or straight pull into the viewer guard, slide the blocked axis. After an overpull, the new neutral is where the return crosses the glass. Start reach assistance beyond that point. Reacquiring far behind still centres over about 16 cm. Never rebase mid-detour around the shoulder.
- Keep steering on a continuous palm sweep through curls under 160 ms. Ignore abrupt closing poses. Bridge up to 80 ms of missing samples toward the last confirmed aim only, without crossing the active gate or pane. A different pose, hand or sustained loss must rebase. Controller triggers are immediate.
- Kas could only steer left-handed. The first tracked hand stayed locked while visible. `98e4259` lets a deliberate offer take over when the current hand rests, rebasing without a jump.
- The switch uses filtered movement to tolerate tremor. Active steering, a pinch and recall retain priority. PlayWall palm samples are plain coordinates, so call vector methods on owned vectors.

## Implementation boundaries and file map
- Read root `AGENTS.md`. Edit only `src/games/sky-noodle/` and `tests/sky-noodle.test.js`. Leave shared wall code, other games and graveyard alone. Keep this handover under 60 lines.
- `index.js` keeps id `sky-noodle`, room mode, order 182 and lazy `game.js`. IWSDK 1.2.0. Stage units are metres, +Z toward the player, glass at `room.glassZ`.
- `steering.js` handles palm/grip choice, One Euro filtering, neutral, reach and reversals. `flight.js` caps deep sweeps before projection and room depth speed after projection. It owns recall, scoring, emotion and laps.
- `courses.js` maps pilot and stage space along the frozen launch sight line. The far ring is 1.75 m behind glass, formerly 2.74 m. Keep room gates fixed in stage coordinates and use `space.pilotDepth` for depth limits.
- `room.js` routes returns through the opening and guards the viewer at 37 cm. Furniture avoidance uses approximate scanned boxes. PlayWall supplies fallback bounds.
- `gate.js` instances solid rims and halos in two draws. The waist shares the scoring radius. `trails.js` handles the crossing and recall. `magic.js` batches sparks.
- `pip.js` and `ribbon.js` animate the face, limbs and 64-link spine. Size stays fixed per wall. `wind.js` shares the spine frame and gold pulse. `paint.js` draws the tail trail.
- `sky.js` uses stencil 0x80. `sculpt.js` clips per eye. No postprocessing bloom. `song.js` uses the SDK listener. Game disconnects audio and PlaySystem disposes the scene tree.

## Verification and next three tasks
- 46 game tests passed. Launch through ring two matched `cb2d148` frame for frame at 72 and 90 Hz. A 20 cm push in 0.5, 0.75 or 1.25 s settled 1.15 m behind glass and a 17 cm left sweep reached ring 4. Sampled 75 clearance configurations. No Quest hardware performance data.
- Quest 3 IWER passed the opening pair, deep sweep, side re-entry, tracking loss behind the viewer, shoulder recovery, recall, full return through glass from the viewer guard, right → left → right switching, rings 3–4 after recall and a short curl during a 20 cm push. Checked the ripple in offscreen WebGL.
- The same 20 cm push with and without a curl matched at each reference. After pinch recall the new filtered neutral differed by about 3 mm, shifting the endpoint 2–3 cm compared with fresh launch.
- Run `node --test tests/sky-noodle.test.js` for game changes. Follow AGENTS testing tiers. Input changes require IWER. Before main run `npm test` and `npm run build`.
1. Check the opening push, level left turn and climb with each hand, then switch hands. Judge the glints and rising note before a hit, the dotted pulse and the tail finishing a crossing.
2. Compare quick and gentle pushes of equal length. Pull up to the viewer stop, then push all the way through the pane. Check shoulder recovery, the ripple, breath and fingertip jitter. Check actual frame times against 90 FPS, minimum goal 72.
3. Tune only issues Kas reproduces. Once flight feels intuitive, discuss changing course patterns between crossings, character reactions, celebrations and optional skies. These are future ideas. Get feedback before bringing scenery or levels back.
