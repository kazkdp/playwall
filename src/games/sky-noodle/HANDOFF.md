# Sky Noodle · ChatGPT competition entry 2 · Quest 3
[PlayWall](https://kazkdp.github.io/playwall/) · [Steering baseline](https://github.com/kazkdp/playwall/actions/runs/50387237693) · `98e4259`.
Start with Kas’s Quest feedback on the restored hand connection. Visibility, hand switching and frame times still need hardware confirmation.

## Creative direction and history
- The goal is for a child to fly Pip with one hand and no instructions. Free flight should stay fun for minutes without a single hoop.
- Pip is a baby sky dragon with mint scales, cream belly, gold horns, coral mane, whiskers and paddling feet. Keep his expressions and flowing silhouette central. `concept.png` is design art.
- `211f74e` began with befriending Pip, guiding him through hoops and growing into a celebration. Kas found the approach and retreat confusing and the wall targets hard to interpret.
- `9646b04` tried a fingertip butterfly, AR trails and hand-drawn courses. The rings still felt flat. Those mechanics were retired.
- `d7a3e98` established the breakthrough. The hand acts as a remote, flying Pip through real 3D openings behind the wall and out into the room. The camera stays fixed.
- `5787312` softened sensitivity. Flight Lab `7921014` compared Direct, Silk and Glide. Kas preferred Direct’s precision and Silk’s steadiness. Glide was too difficult.
- `b6c0915` combined those controls and widened the course. `a4bdff2` removed islands, temples and ambient clutter, fixed distance-dependent scaling and added dimensional gates.
- Current priority is the feel of steering and breaking through a ring. Keep the clean test field, one course, no menus, no penalties and no automatic speed boost.

## How the live build plays
- Lift either hand with space to push and pull. A controller grip works too. First tracked position sets neutral. Move the whole hand to steer and stop to hover.
- Push through the first two, climb left, sweep across the sky, pull out to the right and bank left through the room. Three starters, five deep gates, four room gates.
- Starting from the room end reverses the lap. Aim for gold. Teal previews upcoming turns. Either face scores when the head crosses the opening. A miss costs nothing.
- Pip grows longer with each hit. A lap brings a celebration, a sneeze and variations in music and tail effects. Free flight extends beyond the wall and around the shoulders.
- Briefly pinch or hold the trigger to reposition the hand. Hold 0.85 s to recall Pip and reset neutral without losing the current target.
- To switch hands, pause the steering hand and raise or sweep the other. Both can stay visible. Tracking loss makes Pip hover. After 0.32 s another source can take over.

## Latest playtest and fixes
- Kas liked the VR push/pull speed and sound. Room movement felt different. A glowing dot raced ahead during fast sweeps. The path was redundant once the next ring turned gold.
- `317f593` removed the rendered aim star, beads and route lines. Keep `s.aim` for movement. The gold target pulses after a pause or miss. Existing audio stayed unchanged.
- `thread.js` restores only the translucent gold connection from the active palm or grip to Pip’s head. Motion brightens it, rest softens it and hits send a pulse back over 0.32 s. Keep the aim dot and route lines off.
- A hit lights the actual contact point. Eight rim sections curl away along the crossing direction. A gold wave and three wind ribbons follow the body. No camera kick.
- Push and pull share 3.5 base gain and a mirrored depth curve through the outer room ring. Projection continues across the glass and eases near the viewer and at wide reach.
- In simulated hands, 7.4 cm of push or pull moved Pip 24.7 cm each way. Physical clearance and limited reach intentionally constrain extremes. Preserve the VR response.
- Kas could only steer left-handed. The first tracked hand stayed locked while visible. `98e4259` lets a deliberate offer take over when the current hand rests, rebasing without a jump.
- The switch uses filtered movement to tolerate tremor. Active steering, a pinch and recall retain priority. PlayWall palm samples are plain coordinates, so call vector methods on owned vectors.

## Implementation boundaries and file map
- Read root `AGENTS.md`. Edit only `src/games/sky-noodle/` and `tests/sky-noodle.test.js`. Leave shared wall code, other games and graveyard alone. Keep this handover under 60 lines.
- `index.js` keeps id `sky-noodle`, room mode, order 182 and lazy `game.js`. IWSDK 1.2.0. Stage units are metres, +Z toward the player, glass at `room.glassZ`.
- `steering.js` handles palm/grip choice, One Euro filtering, neutral and reach. `flight.js` caps pilot speed before projection and handles recall, scoring, emotion and lap state.
- `courses.js` maps pilot and stage space along the frozen launch sight line. The sky reaches 2.74 m behind glass. Keep room gates fixed in stage coordinates and use `pilotDepth` for depth limits.
- `room.js` routes returns through the opening and guards the viewer at 37 cm. Furniture avoidance uses approximate scanned boxes. PlayWall supplies fallback bounds.
- `gate.js` instances solid rims and halos in two draws. The waist shares the scoring radius. `trails.js` handles the crossing and recall. `magic.js` batches sparks.
- `pip.js` and `ribbon.js` animate the face, limbs and 64-link spine. Size stays fixed per wall. `wind.js` shares the spine frame and gold pulse. `paint.js` draws the tail trail.
- `sky.js` uses stencil 0x80. `sculpt.js` clips per eye. No postprocessing bloom. `song.js` uses the SDK listener. Game disconnects audio and PlaySystem disposes the scene tree.

## Verification and next three tasks
- At `98e4259` all 30 Sky Noodle tests and 232 total repo tests passed. Production build and Pages deployment succeeded. Scripted WebGL laps verified thread attachment, 24 return pulses, fading, loss and reconnection.
- IWER passed a hand lap, re-entry, tracking loss, free flight, recall, right → left → right with both hands visible, controller steering and exit. These are emulator results.
- Run `node --test tests/sky-noodle.test.js` for game changes. Follow AGENTS testing tiers. Input changes require IWER. Before main run `npm test` and `npm run build`.
1. Verify on Quest with each hand alone, then both visible. Start left, lift right while left rests, then reverse. Check for accidental switches, jumps, missed pushes and surprise scoring.
2. Compare equal pushes and pulls, rapid reversals at the glass and wide room turns. Check the thread at rest and in motion, especially the returning pulse in passthrough. Watch for a dot ahead of Pip or a line to a ring. Measure actual frame times against 90 FPS, minimum goal 72.
3. Tune only issues Kas reproduces. Once flight feels intuitive, discuss changing course patterns between crossings, character reactions, celebrations and optional skies. These are future ideas. Get feedback before bringing scenery or levels back.
