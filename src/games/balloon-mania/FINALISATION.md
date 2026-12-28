# Balloon Mania

- **Game and folder** — Balloon Mania, `src/games/balloon-mania`
- **Status and stage** — Quest check · Stage 7 verification
- **Last updated and revision** — 2026-12-28, one magnetic ring on adcb635
- **Last working Quest build** — Kas tested the earlier three-round game. Exact headset revision unconfirmed.
- **Next actions** — Check ring reach, comfort and frame budget on Quest 3. Record the build and verdict.

## 1. Current experience

Pop twelve, rescue ten and clear a room full of one hundred balloons. Keep the quick contact sound, the natural pull on a string with either hand or both and the automatic replay. Kas found the return unclear and the animals too close to the wall. The earlier review reproduced lost clock time with hands out of view, a 2 cm release scoring in one frame, simultaneous taps skipping gold and an 11.14 s wait at four remaining. Kas found that the first two rescues worked but later attempts could stall. One magnetic ring now takes either or both strings into a 3D meadow behind the wall.

## 2. Progression and replay

| Decision | Current behaviour | Recommendation | Agreed for release |
|---|---|---|---|
| First visit | Open from the wall. “Pop ’em!” and twelve moving targets invite touch. | Keep the first snap immediate. | Yes |
| Objective | Clear each round at the player's pace. | Keep times optional to beat. | Yes |
| Structure | Pop, catch, pop. Repeat automatically. | Keep one action per stage. | Yes |
| Content | Three rounds with 122 targets. No time limit. | Preserve short transitions and avoid extra modes. | Yes |
| Progression | Clear the room, then see time and best. Rescue fills the meadow as you go. | Keep the progression visible through the toys. | Yes |
| Difficulty | Few targets first, strings at different heights, then a crowd. | Offer reachable passes and a gentle finish. | Yes |
| Variation | Changing paths, any rescue order, rare surprises. | Keep surprises out of the teaching round. | Yes |
| Success and failure | No loss condition. Misses and dropped strings remain playable. | Keep recovery free of penalties. | Yes |
| Rewards | Snap, click, animal arriving in the meadow, gold, best time. | No inventory. | Yes |
| Ending | Six-second summary then a new opener. | Leave via the existing wall control at any time. | Yes |
| Replayability | Fresh flight paths and surprise positions. | Preserve the loop. | Yes |
| Return visit | Completed stage bests stay on the device. A new session begins with twelve. | Keep earlier timing formats archived. | Local bests agreed. New timing format is an implementation choice. |
| Longevity | Repeat for the feel and personal bests. | No additional progression. | Yes |

### Player experience

| Moment | Intended experience | Evidence |
|---|---|---|
| First 30 seconds | Touch a passing balloon, hear the pop and see the count fall. Fast players may reach rescue. | Automated sequence. Unaided discovery pending. |
| First 10 minutes | Play at a comfortable pace, learn the shared ring and see the finale. Replays are optional. | Loop tested. Actual child session length unknown. |
| Tenth visit | Revisit the same three actions with different paths and local bests. | Save and variation tests. Long-term appeal unmeasured. |

### Content map

| Activity | Entry and goal | Skill or variation | Completion and recovery | Next | Tested |
|---|---|---|---|---|---|
| Pop ’em! | 1.15 s intro, touch 12 | Palm or fingertip | Misses return. 3 s result. | Rescue | Automated |
| Balloon Rescue | 1.15 s intro, bring 10 home | Grip a string in one or both hands, or bring two strings to the same ring | Drops drift again. Ten friends stay in the meadow through the 3 s result. | Mania | Automated |
| Balloon Mania! | 2 s build-up, touch 100 | Four little confetti bursts, two or three deflations, one last gold | One touch per balloon. Six-second summary. | Opener | Automated |

The small opener teaches the touch, ten distinct animals gather beside the ring and the final hundred deliver the crowd. No further unlocks or retry screens.

## 3. Agreed design

Kas simplified the return after testing the earlier matching rings on Quest. Keep the natural two-hand string feel and the single-action rounds. Hands are primary. SDK controller input remains a fallback. Show only the string cue. A body grip still helps. No physical wall contact or timed release should be necessary.

- Touches must count once, including the two-handed finish. Gold stays available until touched after its first half-second.
- A free animal should travel, rebound with clearance and revisit reach. Bring either gripping hand towards the centre ring. The string pulls in, the animal follows and a click confirms entry. A loose end or release alone scores nothing.
- Keep timing and play together, skip hidden sessions and pause both after 1.25 s without tracking. Save new bests under v3. Preserve older keys intact.
- Keep headset headroom at or above 10% at the active refresh rate. Physical confirmation is open.

## 4–6. Implementation, polish and optimisation

- [x] Keep the wide launch, protected gold, last-eight steering, timing and finale variations. SDK hand samples let each hand grip a different point on a flexible line or a different animal.
- [x] Use one glowing ring and a recessed meadow. The prompts say “Grab the string!” and “Bring it to the ring”. Two animals can enter together on separate paths. They settle to either side, leaving the centre clear.
- [x] Reuse the existing balloon and particle pools and cap positional audio at six voices. The 0.45 s zip follows the pull to the ring. The 0.88 s hiss follows the occasional deflation.

## 7. Verification

### One magnetic ring on 2026-12-28

The old hand lock waited for tracking to report an open grip after each delivery. Both hands could stay locked if the player kept their fingers curled. The lock now expires after 0.35 s and opening the hand clears it sooner. Slow approaches count once the grip moves 3.5 cm closer since pickup or tracking recovery. The field extends 44 cm in front of the board. Idle hands and loose animals cannot deliver.

- All 35 Balloon Mania tests passed, including simultaneous returns at three board sizes, slow approaches at 72, 90 and 120 Hz, tracking recovery, stationary jitter and ten catches with fingers still curled between attempts.
- IWER in system Chromium on `npm run dev:runtime` completed 112 pops and ten rescues in five pairs and returned to the menu. Both hands held at 62 cm, then moved to 30 cm from the wall. The first pair began returning on the same frame. Optional CDN hand and controller models failed certificate checks. Tracked input worked.
- Offscreen WebGL checks from the front and side showed all ten animals behind the frame. The ten free animals and scene used six calls and 48,558 triangles, up from three and 37,316 for the flat board. With all ten in the meadow the scene used four calls and 31,166 triangles. The 100-balloon view stayed at four calls and 26,928 triangles.
- Compared with a096c73 in desktop Chromium at 72 Hz simulation steps, seed 44. Median JS update over 13 alternating 600-frame samples went from 0.1143 to 0.1245 ms in rescue and 0.0613 to 0.0562 ms in the finale. Sample ranges overlap. This excludes drawing, GPU and compositor costs.
- On adcb635 with main at 1893bbc, `npm test` passed all 635 tests with none skipped. `npm run build` succeeded with warnings about dependencies and chunk size. `git diff --check origin/main` passed. Physical Quest 3 testing is pending.

### Earlier flat meadow measurements

- [x] Compared eb3a541 with the new code on Linux headless Chromium, identical seed 44, 72 Hz simulated steps. After eight seconds the same 100-balloon view cost four calls and 26,928 triangles in both builds. Ten free animals went from five calls and 47,278 triangles to three and 37,316. Median JS update over 13 alternating 600-frame samples went from 0.0473 to 0.0447 ms for the flood and 0.0648 to 0.0575 ms for rescue. These small differences are within desktop timing variability. They exclude GPU and compositor cost.
- [x] Eight opening-round mount and disposal cycles in Chromium each returned scene children, tracked geometries, textures and shader programs to zero. JS heap and Quest memory remain unmeasured.

### Wider launch and stronger attraction on 2026-12-27

Kas found the magnet too weak and the animals crowded together. The active ring now responds up to 42 cm from the board instead of 24 cm. Lateral reach rises from 14 to 24 cm where space allows. Adjacent ring centres remain excluded. The hand still needs 4 cm of recent approach. The ten animals depart in different directions from two rows at alternating speeds. Shorter visits leave more room to roam.

- In a simulated 5 m square at 72 Hz, three seconds after launch, the group spanned 3.98 m across and 2.46 m in depth, up from 1.45 m and 0.97 m. Two animals were within 80 cm horizontally of the player, previously all ten. In four square rooms from 1.8 to 5 m, every string passed within 72 cm in 30 seconds. The head clearance stayed at least 45 cm.
- `node --test tests/balloon-mania.test.js` passed all 35 after updating two expectations for the wider reach. Tests include the new launch at 72, 90 and 120 Hz, relaxed grip, tracking recovery, stationary jitter and wrong pins.
- `npm run build` and `git diff --check` passed. IWER with `npm run dev:runtime` and system Chromium completed 112 pops and ten rescues, including a shared string. All ten stayed held at 57 cm and at an incorrect ring before the hand moved towards the matching ring at 36 cm. The game returned to the menu. Certificate errors affected optional CDN input models. Tracked hands worked.
- The first `npm test` run passed 616 of 617 while IWER was active. A separate PEEK! portal assertion failed. A standalone rerun passed all 617 with none skipped and no changes to PEEK!.
- Merged concurrent changes from main at f1a7b6c. The combined revision 2f0e064 passed all 621 tests and the production build. Balloon Mania code was unchanged.
- On Quest, check the first three seconds of the launch and try bringing the hand roughly 40 cm from the board. Confirm that an idle hand does not score and the animals remain comfortable to catch.

### Earlier magnetic rings on 2026-12-27

Kas found the precise ring touch too difficult on the headset. In f34064e each raised ring attracts its matching grip within 14 cm laterally and 12 cm in depth. The nearer pin owns overlap. Attachment requires inward movement and 4 cm of recent progress. Tracking loss resets progress. A softer grip works near the target, while opening the hand drops the animal. The rim grows and brightens and the loose string or loop bends towards it.

- **Pass** — `node --test tests/balloon-mania.test.js` passed 33 tests including stationary jitter at 72, 90 and 120 Hz, three board sizes and a relaxed grip 13 cm off centre at 23 cm from the board.
- **Pass** — `npm test` passed all 610 tests with none skipped. `npm run build` succeeded with dependency, source map and chunk size warnings. `git diff --check` passed.
- **Pass** — IWER on `npm run dev:runtime` with system Chromium completed 112 pops and ten rescues, then returned to the menu. Scripted hands shared one cord and tried both a distant position and a wrong ring on all ten before aiming at matching rings at 20.5 cm depth. Optional CDN hand and controller meshes failed certificate checks. Tracked input worked.
- **Pass in WebGL** — Three rescue draws with two magnets active. Instance counts fit the existing batches. The hundred-balloon scene used four draws.
- **Pending** — On Quest 3 check that holding still near a ring never attaches, that a gentle approach feels forgiving and that the frame budget remains comfortable.

### Earlier matching rings on 2026-12-27

Kas reported early attachment near the wall. The previous game accepted an aimed push from a distance, any free ring within a wide zone or a loose string end. This revision removes all three. Each loop matches one painted ring. During a hold, that ring gains a pulsing target in the existing animal batch. Either hand can enter it while holding the animal. Initial grabs and tracking recovery inside the target require moving out and back in.

The target is centred 12 cm in front of the board with 4 cm depth tolerance and a radius of at most 5.5 cm. The radius reduces on small boards. These are initial values to test with children seated and standing. A distant or oversized board may need repositioning by an adult.

- **Pass in simulation** — 30 game test cases run through an in-memory V8 harness with adapted module imports and assertions, including the full loop. A separate check compared all 100 animal and ring combinations at three sizes.
- **Pass on c247f92** — On 2026-12-27 the workspace recovered. `node --test tests/balloon-mania.test.js` passed 30 tests. `npm test` passed all 594 tests with none skipped. `npm run build` succeeded with annotation, source map and chunk size warnings. `git diff --check origin/main` passed.
- **Pass in IWER** — With `npm run dev:runtime` and system Chromium, scripted XR hands held one string at points 5 and 11. All ten animals stayed held at 32 cm from the board and at a wrong ring before attaching at the matching target. The three stages finished with 112 pops and ten rescues, then returned to the menu. Optional CDN hand and controller models failed certificate checks. Tracked input worked.
- **Pending** — Physical comfort, headset visuals, render cost and the Quest 3 frame budget on this revision.

### Previous verification on 729934c

| Scenario | Expected | Observed on this change | Result |
|---|---|---|---|
| Fresh portal entry and unaided play | First touch is obvious | IWER launch and scripted hand succeeded. Unaided child discovery requires a person. | Pending |
| Three stages and rewards | 12, 10, 100, bests and gold | Automated full loop and simultaneous palms. Emulator reached the summary. | Pass |
| Mistakes and recovery | Short release away from ring drops, no false credit | 2 cm over one or five frames scored nothing. Tracking loss and regrip covered. No loss condition. | Pass |
| Finish and stop | Last touch and clean return to menu | IWER reached zero remaining and returned to menu. | Pass |
| Immediate replay and variation | Automatic opener and different surprises | Sequence test reset the game. Seeded tests covered both deflation counts. | Pass |
| Leave and reopen | Reset active game and keep completed bests | Automated storage round trip, blocked storage and eight fresh mounts. Mid-round physical re-entry untested. | Pending |
| Switch games and back | No stale input or sound | Disposal and menu return tested separately. Cross-game session pending. | Pending |
| Reach, tracking and comfort | Seated reach, visible rings, no wall contact | Three board sizes in simulation, two hands in IWER, one offscreen layout check. Stereo and real scan pending. | Pending |
| Busiest scene and cleanup | 10% frame budget in reserve | Desktop measurements above. Physical headset timing pending. | Pending |

### Development evidence

- `node --test tests/balloon-mania.test.js` passed all 29. During migration five old expectations for release, timing, margin and saves failed. They were replaced with checks of the new rules. A two-hand test initially aimed between widely spaced rings beyond snap range on the largest board. It now targets the individual rings there and a shared point on the smaller boards.
- In a 5 m square simulation at 72 Hz, average horizontal speed rose from 0.60 to 0.77 m/s over 29 s after launch. Samples with an animal centre within 30 cm of a wall fell from 4.5% to zero. All ten revisited seated reach in the separate scan test.
- At 60 cm stationary reach with at most one attempted tap every 18 frames, all eleven runs cleared. The longest gap in the last eight was 2.22 s across those runs. Seed 37 went from 11.14 s to 1.69 s.
- `npm run dev:runtime` with IWER and system Chromium passed the changed interactions. Scripted XR hands held string points 5 and 11 together, returned ten animals and finished with 112 pops. The optional CDN hand and controller meshes failed certificate checks. Hand data worked. This ran before the final change to source surprise choices from existing launch randomness, which left input unchanged.
- Chromium OfflineAudioContext rendered each cue and a six-pop burst. All tails settled, with a maximum measured peak of 0.273. Headset listening is pending.
- Release checks on game code 729934c passed. `npm test` passed 592 tests with none skipped. `npm run build` succeeded with dependency annotation, source map and bundle size warnings. `git diff --check` passed.

### Quest 3 check for Kas

1. Enter from the wall with hands only. Pop a few, briefly lower both hands, then keep them out of view for two seconds. Expect the longer gap to pause play and timing together.
2. Try a high string seated, hold it in both hands and transfer it. Drop it away from the board. It should drift again. Hold still near the ring, then move slowly towards it. Only the approach should trigger the pull. Listen for the click and watch the animal settle behind the board. Bring two different strings to the ring together. Keep fingers slightly curled and catch another pair. Check all ten rescues without touching a physical wall.
3. Clear the hundred. Look for a few little showers and two or three flying deflations. Try hitting the final pair together. Gold should still have its own moment. Check fast pop volume and whether the last balloons come within comfortable reach.
4. Check the small and large wall layouts. Let the game replay, leave during rescue, switch to another game and back. Expect a fresh opener, saved bests and no leftover sound or models.
5. Use `?perf=1` for launch and `?balloonStats=1` for cadence and JS diagnostics on exit. Measure CPU and GPU during paired rescues and the flood on the headset. For 10% reserve, target at most 12.5 ms at 72 Hz or 10 ms at 90 Hz. Record the refresh rate, timings, date and tested revision.

**Hardware evidence** — Kas reported smooth play at 70 balloons and natural two-handed strings in earlier builds. The return was unclear and the animals stayed too near the wall. No physical results yet for this revision.

## 8. Sign-off

- [x] Agreed gameplay and progression implemented.
- [x] Repeat the release checks for the shared ring. Handoff updated. No separate tracker found.
- [ ] Verify physical reach, comfort, switching and frame budget.
- [ ] Record Kas’s approval of the tested Quest build.

**Verdict** — The shared ring passed the automated and emulated checks. Physical Quest 3 verification and approval remain open.
