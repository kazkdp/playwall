# Sky Noodle · ChatGPT competition entry 2 · Quest 3
[PlayWall](https://kazkdp.github.io/playwall/) · [Live build ID](https://kazkdp.github.io/playwall/version.json) · [Previous flight baseline](https://github.com/kazkdp/playwall/commit/c8ed18f).
The URL chooses the opening mode. [A Original](https://kazkdp.github.io/playwall/) uses the relative benchmark. [B Hybrid](https://kazkdp.github.io/playwall/?flight=hybrid) uses the two dives. Each course has its own times, splits and ghosts.
- The cyan A or amber B beside the clock always names the active controls. Touch and hold that badge for 0.6 s to change courses in the same session. Lower the hand afterward. Switching discards an unfinished lap and preserves records. Reopening follows the URL again.

## Creative direction and history
- The goal is for a child to fly Pip with one hand and no instructions. Free flight should stay fun for minutes without a single hoop.
- Pip is a baby sky dragon with mint scales, cream belly, gold horns, coral mane, whiskers and paddling feet. Keep his expressions and flowing silhouette central. `concept.png` is design art.
- `211f74e` began with befriending Pip, guiding him through hoops and growing into a celebration. Kas found the approach and retreat confusing and the wall targets hard to interpret.
- `9646b04` tried a fingertip butterfly, AR trails and hand-drawn courses. The rings still felt flat. Those mechanics were retired.
- `d7a3e98` established the breakthrough. The hand acts as a remote, flying Pip through real 3D openings behind the wall and out into the room. The camera stays fixed.
- `5787312` softened sensitivity. Flight Lab `7921014` compared Direct, Silk and Glide. Kas preferred Direct’s precision and Silk’s steadiness. Glide was too difficult.
- `b6c0915` combined those controls and widened the course. `a4bdff2` removed islands, temples and ambient clutter, fixed distance-dependent scaling and added dimensional gates.
- Current priority is the feel of steering and breaking through a ring. Keep the clean field, fixed courses, no menus, no penalties and no automatic speed boost.

## Default relative flight
- Lift either hand with space to push and pull. A controller grip works too. First tracked position sets neutral. Move the whole hand to steer and stop to hover.
- Push through the first two, sweep left at the same height while still pushing a little, then climb across the sky. Pull out to the right and bank left through the room. Two starters, six deep gates, four room gates.
- Starting from the room end gives untimed reverse practice. Aim for gold. Teal previews upcoming turns. Either face scores when the head crosses the opening. A miss costs nothing.
- Pip grows longer with each hit. The benchmark uses one fixed sky and ends with a celebration and a sneeze. Free flight extends beyond the wall and around the shoulders.
- Pinch for at least 0.16 s or hold the trigger to reposition the hand. Hold 0.85 s to recall Pip and reset neutral without losing the current target.
- To switch hands, pause the steering hand and raise or sweep the other. Both can stay visible. If tracking drops for more than 80 ms Pip hovers. After 0.32 s another source can take over.

## Fixed benchmark · test-track-1
- The same 12 main gates as `c8ed18f`. Ring 1 starts the stopwatch. Collect six stars between 3–4, climb to drifting 6, choose gold or the smaller ruby at 7. At 8 cross the open half or central cut-out. A blocked crossing leaves it active. Pull through 9 and gather five stars between 10–11. Ring 12 freezes the result for 3.2 s, then Pip glides home and takes a fresh reference.
- Cyan stopwatch shows raw seconds. Next to it, the cyan crown shows fastest raw time, briefly replaced at each split by a signed difference from that lap. Green means ahead. Time keeps running through recovery, tracking loss and recall. The cyan ghost follows that fastest lap, up to 60 s.
- Gold shows net time and its own crown record. Save 0.5 s per bullseye, 0.2 per bead and 1.5 for ruby. Net floors at 0.1 s. Finish for one star, ≤45 s net for two and ≤25 s for three. Flame counts consecutive three-star finishes. Two grow the antlers. Final star counts lifetime stars. Last result stays until the next start.
- Keep the route, modifiers and timing identical while testing controls. Use a new track ID for any future course change. Choose the same branch for comparable runs. Do not generate courses or add menus or scenery yet.

## Hybrid trial · hybrid-dives-1
- `game.js` reads `?flight=hybrid`. Start palm ~27 cm forward at chest height. `hybrid.js` perches Pip 7 cm above and 14 cm ahead of the palm. Push forward from rest to fly along the opening pair. Pull to come home. Pinch and trigger have no effect.
- Kas found B stuck near the palm unless he lunged. Measure extension from the launch eye so leaning cannot eat the push. Surge begins at 30 cm and reaches 2.69 m deep in another 18 cm or less near a close wall. A relaxed palm sets the sky aim on acquisition. Use the live eye for safety and keep wide sweeps in the room.
- Dive right through 1–5 (drift at 4), sweep across room 6–7, dive left through 8–10 (vane 8, ruby 9), pull through room 11–12. Only 1 starts. Separate records and ghosts. `thread.js` draws five palm motes or one translucent strip to the spine.
- Both modes use `assist.js` on projected rim grazes only. The damped correction stays in the gate plane and leaves the raw command intact. The physical crossing, bore and vane still decide every hit.

## Flight decisions
- Kas liked the opening push and chime. Preserve the 3.5 gain, dotted hand thread, 0.32 s return pulse and 0.38 s approach cues. Keep the old wire, aim dot and route lines off. Only a head crossing inside the 0.928 bore scores. Tail sparks are separate.
- `cb2d148` discarded fast pushes and slowed long AR returns. `c8ed18f` removed travelBrake. After 50 cm pilot depth, taper gain and projection. The same stroke from the same reference settles at the same point. A 26.7 cm push in 0.5 s can take another 0.14 s to settle.
- Kas had trouble descending on both sides. Slide the blocked vertical reference even at the lip. Below neutral ease in extra reach after 2 cm. A resting spare hand must move to take over. After a viewer overpull the glass comes before old neutral. Keep reach assistance beyond that point. Reacquiring far behind centres over 16 cm. Never rebase mid-detour around a shoulder.
- Ignore brief curls during a smooth sweep. Bridge up to 80 ms toward the last confirmed aim without crossing a ring or pane. A new pose or source rebases. `98e4259` enabled a deliberate hand offer when the pilot rests. SDK palms are plain coordinates.

## Implementation boundaries and file map
- Read root `AGENTS.md`. Edit only `src/games/sky-noodle/` and `tests/sky-noodle.test.js`. Leave shared wall code, other games and graveyard alone. Keep this handover under 60 lines.
- `index.js` keeps id `sky-noodle`, room mode, order 182 and lazy `game.js`. IWSDK 1.2.0. Stage units are metres, +Z toward the player, glass at `room.glassZ`.
- `steering.js` handles palm/grip choice, One Euro filtering, neutral, reach and reversals. `flight.js` caps deep sweeps before projection and room depth speed after projection. It owns recall, scoring, emotion and laps.
- `tracks.js` defines the benchmark and modifiers. `courses.js` owns launch projection, airspace and ring geometry. The far gate is 1.75 m deep by default and 2.41 m in hybrid. Keep room gates fixed in stage coordinates.
- `race.js` observes flight and handles clocks, bonuses, splits and stars. `progress.js` saves records and 10 Hz course-relative Pip positions locally under `playwall.sky-noodle.v1`. No hand data or network calls.
- `room.js` routes the return and guards the viewer at 37 cm. Scanned furniture boxes are approximate. PlayWall supplies fallback bounds.
- `trial.js` switches the flight state and waits for release plus 0.55 s before taking new input. `mode-button.js` uses a dedicated IWSDK PokeInteractable. A quick brush preserves steering. Keep rays off so a recall pinch cannot switch modes.
- `hud.js` briefly names the mode at launch or switch, then caches the numeric bezel and draws instanced finish stars. `gate.js` draws rims, vane and halos in two draws. `trails.js`, `thread.js` and `magic.js` share the spark batch.
- `pip.js` and `ribbon.js` animate the face, limbs and 64-link spine. `wind.js` and `paint.js` follow the body. `sky.js` uses stencil 0x80. `sculpt.js` clips per eye. `song.js` uses the SDK listener. Game disconnects audio and PlaySystem disposes the scene tree.

## Verification and next three tasks
- 64 game tests passed including low palms, a 6 cm lean, the full courses and shared rim assist. Original opening through ring 2 matched `bb461a7` at 72 and 90 Hz. IWER passed the Original high reversal and room descent, A → B, matched slow and fast Hybrid pushes, steering, return and a 12-ring Hybrid lap. New controls need Quest testing.
- Run `node --test tests/sky-noodle.test.js` for game changes. Follow AGENTS tiers. Input changes require IWER. Before main run `npm test` and `npm run build`.
1. On Quest 3, try A after a high lift and with the other hand resting. Check small corrections downwards in the room and sky. Keep the level opening. Check 90 FPS, minimum 72. Compare times within each course only.
2. In B, start close to the body. Push 15–20 cm slowly, stop and steer at depth, then pull back. Compare the same motion at speed. Check close returns at 6–7 and 11–12.
3. Keep both tracks fixed pending Kas’s playtest. Decide which control to pursue before adding onboarding, personality or scenery.
