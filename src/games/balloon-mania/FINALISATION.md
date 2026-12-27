# Balloon Mania

- **Game and folder** — Balloon Mania, `src/games/balloon-mania`
- **Status and stage** — Quest check · Stage 7 verification
- **Last updated and revision** — 2026-12-27, game code 729934c based on 2960b71
- **Last working Quest build** — Kas tested the earlier three-round game. Exact headset revision unconfirmed.
- **Next actions** — Test the rings, comfort and frame budget on Quest 3. Record the build and Kas’s verdict.

## 1. Current experience

Pop twelve, rescue ten and clear a room full of one hundred balloons. Keep the quick contact sound, the natural pull on a string with either hand or both and the automatic replay. Kas found the return unclear and the animals too close to the wall. The earlier review reproduced lost clock time with hands out of view, a 2 cm release scoring in one frame, simultaneous taps skipping gold and an 11.14 s wait at four remaining. The agreed direction is a flat meadow with a visible socket for every string.

## 2. Progression and replay

| Decision | Current behaviour | Recommendation | Agreed for release |
|---|---|---|---|
| First visit | Open from the wall. “Pop ’em!” and twelve moving targets invite touch. | Keep the first snap immediate. | Yes |
| Objective | Clear each round at the player's pace. | Keep times optional to beat. | Yes |
| Structure | Pop, catch, pop. Repeat automatically. | Keep one action per stage. | Yes |
| Content | Three rounds with 122 targets. No time limit. | Preserve short transitions and avoid extra modes. | Yes |
| Progression | Clear the room, then see time and best. Rescue fills the meadow as you go. | Keep the progression visible through the toys. | Yes |
| Difficulty | Few targets first, strings at different heights, then a crowd. | Offer reachable passes and a gentle finish. | Yes |
| Variation | Changing paths, any plug order, rare surprises. | Keep surprises out of the teaching round. | Yes |
| Success and failure | No loss condition. Misses and dropped strings remain playable. | Keep recovery free of penalties. | Yes |
| Rewards | Snap, click, pinned animal, gold, best time. | No inventory. | Yes |
| Ending | Six-second summary then a new opener. | Leave via the existing wall control at any time. | Yes |
| Replayability | Fresh flight paths and surprise positions. | Preserve the loop. | Yes |
| Return visit | Completed stage bests stay on the device. A new session begins with twelve. | Keep earlier timing formats archived. | Local bests agreed. New timing format is an implementation choice. |
| Longevity | Repeat for the feel and personal bests. | No additional progression. | Yes |

### Player experience

| Moment | Intended experience | Evidence |
|---|---|---|
| First 30 seconds | Touch a passing balloon, hear the pop and see the count fall. Fast players may reach rescue. | Automated sequence. Unaided discovery pending. |
| First 10 minutes | Play at a comfortable pace, learn the rings and see the finale. Replays are optional. | Loop tested. Actual child session length unknown. |
| Tenth visit | Revisit the same three actions with different paths and local bests. | Save and variation tests. Long-term appeal unmeasured. |

### Content map

| Activity | Entry and goal | Skill or variation | Completion and recovery | Next | Tested |
|---|---|---|---|---|---|
| Pop ’em! | 1.15 s intro, touch 12 | Palm or fingertip | Misses return. 3 s result. | Rescue | Automated |
| Balloon Rescue | 1.15 s intro, plug in 10 | Grip any string, share or swap hands, aim for any open ring | Drops drift again. Ten friends stay on the board through the 3 s result. | Mania | Automated |
| Balloon Mania! | 2 s build-up, touch 100 | Four little confetti bursts, two or three deflations, one last gold | One touch per balloon. Six-second summary. | Opener | Automated |

The small opener teaches the touch, ten distinct animals fill two rows and the final hundred deliver the crowd. No further unlocks or retry screens.

## 3. Agreed design

Kas requested these changes on 2026-12-27 in response to the earlier Quest build. Keep the natural two-hand string feel and the single-action rounds. Hands are primary. SDK controller input remains a fallback. Show only the string cue. A body grip still helps. No physical wall contact or timed release should be necessary.

- Touches must count once, including the two-handed finish. Gold stays available until touched after its first half-second.
- A free animal should travel, rebound with clearance and revisit reach. A held loop snaps into a vacant ring, clicks and remains connected. Dropping away from a ring scores nothing.
- Keep timing and play together, skip hidden sessions and pause both after 1.25 s without tracking. Save new bests under v3. Preserve older keys intact.
- Keep headset headroom at or above 10% at the active refresh rate. Physical confirmation is open.

## 4–6. Implementation, polish and optimisation

- [x] Implemented timing, plug-in rescue, protected gold, last-eight steering, wider roaming and finale variations. The game uses SDK hand samples because separate grips can hold different positions on a flexible line. A rigid object grab cannot express that interaction.
- [x] Replaced the recessed meadow and duplicate animal batch with painted scenery and shared ring coordinates. The first prompt reads “Grab the string!” and “Plug it into a ring”. The second reads “Plug it in!” and “Aim for an open ring”. One WebGL inspection showed ten clear silhouettes with attached strings. Headset legibility remains pending.
- [x] Reused the existing particle pool, balloon batches and six-voice positional audio limit. A 0.26 s zip leads into the ring click. A deflation lasts 0.88 s and the hiss follows it.
- [x] Compared eb3a541 with the new code on Linux headless Chromium, identical seed 44, 72 Hz simulated steps. After eight seconds the same 100-balloon view cost four calls and 26,928 triangles in both builds. Ten free animals went from five calls and 47,278 triangles to three and 37,316. Median JS update over 13 alternating 600-frame samples went from 0.0473 to 0.0447 ms for the flood and 0.0648 to 0.0575 ms for rescue. These small differences are within desktop timing variability. They exclude GPU and compositor cost.
- [x] Eight opening-round mount and disposal cycles in Chromium each returned scene children, tracked geometries, textures and shader programs to zero. JS heap and Quest memory remain unmeasured.

## 7. Verification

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
2. Try a high string seated, hold it in both hands and transfer it. Drop it away from the board. It should drift again. Aim at a free ring and move forward gently without opening the hand or touching a physical wall. Listen for the click and check the loop stays attached. Try the last open ring and check that real walls leave space around flying animals.
3. Clear the hundred. Look for a few little showers and two or three flying deflations. Try hitting the final pair together. Gold should still have its own moment. Check fast pop volume and whether the last balloons come within comfortable reach.
4. Check the small and large wall layouts. Let the game replay, leave during rescue, switch to another game and back. Expect a fresh opener, saved bests and no leftover sound or models.
5. Use `?perf=1` for launch and `?balloonStats=1` for cadence and JS diagnostics on exit. Measure CPU and GPU during the flood on the headset. For 10% reserve, target at most 12.5 ms at 72 Hz or 10 ms at 90 Hz. Record the refresh rate, timings, date and tested revision.

**Hardware evidence** — Kas reported smooth play at 70 balloons and natural two-handed strings in earlier builds. The return was unclear and the animals stayed too near the wall. No physical results yet for this revision.

## 8. Sign-off

- [x] Agreed gameplay and progression implemented.
- [x] Automated release checks passed. Handoff updated. No separate tracker found.
- [ ] Verify physical reach, comfort, switching and frame budget.
- [ ] Record Kas’s approval of the tested Quest build.

**Verdict** — Quest check, game code 729934c, 2026-12-27. No known software blocker from the checks above. No additional game modes planned. Next action is the physical check before closing.
