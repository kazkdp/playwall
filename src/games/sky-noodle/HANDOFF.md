# Sky Noodle · ChatGPT competition entry 2 · Quest 3
[PlayWall](https://kazkdp.github.io/playwall/) · [Live build ID](https://kazkdp.github.io/playwall/version.json) · [Previous flight baseline](https://github.com/kazkdp/playwall/commit/5504332).
The new stops, room return, left turn and ring cues need Quest confirmation. Check the deployed revision before comparing builds.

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
- Briefly pinch or hold the trigger to reposition the hand. Hold 0.85 s to recall Pip and reset neutral without losing the current target.
- To switch hands, pause the steering hand and raise or sweep the other. Both can stay visible. Tracking loss makes Pip hover. After 0.32 s another source can take over.

## Latest playtest and fixes
- Kas liked the opening push and sound. In the build with the gold wire, Pip felt faster, returning was difficult and the wire was confusing.
- `317f593` removed the rendered aim star, beads and route lines. Keep `s.aim` for movement. The gold target pulses after a pause or miss.
- `thread.js` uses the existing spark batch for spaced gold dots from the active palm or grip to the head. They fade at rest. Hits send a 0.32 s pulse back. Keep the aim dot and route lines off.
- A hit lights the actual contact point. Eight rim sections curl away along the crossing direction. A gold wave and three wind ribbons follow the body. No camera kick.
- `s.approach` projects up to 0.38 s of flight against the actual opening. Glints meet towards the next ring, Pip stretches and a soft note rises into the original chime. A real tail crossing adds a flick and spark without scoring.
- Keep 3.5 base gain near the pane. Room depth stays linear for typical launch distances. The outer curve only applies if needed to reach distant room rings. Deep sky sensitivity tapers after 62 cm of pilot travel.
- Wide sweeps no longer override depth. A straight pull stays in front. Push from either side to re-enter. A blocked path from behind detours around the shoulder.
- Past the first two rings, cap deep sweeps at 0.82 pilot m/s and allow 1.22 on a straight return. `travelBrake` discards excess motion at a stop. A quick stroke can end shallower than a steady one. Preserve full reach on deliberate pushes.
- The first few centimetres of reversal keep normal gain even after pulling past the face guard. After tracking returns far out in the room, a roughly 16 cm push sheds the old offset.
- Kas could only steer left-handed. The first tracked hand stayed locked while visible. `98e4259` lets a deliberate offer take over when the current hand rests, rebasing without a jump.
- The switch uses filtered movement to tolerate tremor. Active steering, a pinch and recall retain priority. PlayWall palm samples are plain coordinates, so call vector methods on owned vectors.

## Implementation boundaries and file map
- Read root `AGENTS.md`. Edit only `src/games/sky-noodle/` and `tests/sky-noodle.test.js`. Leave shared wall code, other games and graveyard alone. Keep this handover under 60 lines.
- `index.js` keeps id `sky-noodle`, room mode, order 182 and lazy `game.js`. IWSDK 1.2.0. Stage units are metres, +Z toward the player, glass at `room.glassZ`.
- `steering.js` handles palm/grip choice, One Euro filtering, neutral, reach and reversals. `flight.js` caps deep sweeps before projection and room depth speed after projection. It owns recall, scoring, emotion and laps.
- `courses.js` maps pilot and stage space along the frozen launch sight line. The sky reaches 2.74 m behind glass. Keep room gates fixed in stage coordinates and use `space.pilotDepth` for depth limits.
- `room.js` routes returns through the opening and guards the viewer at 37 cm. Furniture avoidance uses approximate scanned boxes. PlayWall supplies fallback bounds.
- `gate.js` instances solid rims and halos in two draws. The waist shares the scoring radius. `trails.js` handles the crossing and recall. `magic.js` batches sparks.
- `pip.js` and `ribbon.js` animate the face, limbs and 64-link spine. Size stays fixed per wall. `wind.js` shares the spine frame and gold pulse. `paint.js` draws the tail trail.
- `sky.js` uses stencil 0x80. `sculpt.js` clips per eye. No postprocessing bloom. `song.js` uses the SDK listener. Game disconnects audio and PlaySystem disposes the scene tree.

## Verification and next three tasks
- 39 game tests passed including both lap directions and clearance. Straight launch samples through ring two matched `5504332` at 72 and 90 Hz. Offscreen WebGL checked the approach. No Quest hardware performance data.
- Quest 3 IWER passed the opening pair, deep sweep, side re-entry, tracking loss behind the viewer, short recovery push, recall, viewer stop, right → left → right switching and rings 3–4 after recall.
- Run `node --test tests/sky-noodle.test.js` for game changes. Follow AGENTS testing tiers. Input changes require IWER. Before main run `npm test` and `npm run build`.
1. Check the opening push, level left turn and climb with each hand, then switch hands. Judge the glints and rising note before a hit, the dotted pulse and the tail finishing a crossing.
2. Compare a fast stop with an immediate reversal. Try a long pull then a small push, re-entry beyond either edge and the dotted return pulse in passthrough. Check actual frame times against 90 FPS, minimum goal 72.
3. Tune only issues Kas reproduces. Once flight feels intuitive, discuss changing course patterns between crossings, character reactions, celebrations and optional skies. These are future ideas. Get feedback before bringing scenery or levels back.
