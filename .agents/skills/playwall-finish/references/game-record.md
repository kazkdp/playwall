# Game finalisation record

- **Game and folder** —
- **Status and stage** —
- **Last updated and revision** —
- **Last working Quest build** —
- **Next 1–3 actions** —

Use “Open” for undecided items and “N/A” with a reason for deliberate omissions. Record whether evidence comes from code, a running build, automated tests, emulation or Kas's Quest 3 playtest. Record actual results only.

## 1. Current experience

- What the player does and why it is enjoyable —
- What works and must be preserved —
- Observed gaps, blockers and reproduction steps —
- Recommendation and next creative decision —

## 2. Progression and replay

| Decision | What happens now | Recommendation | Agreed for release |
|---|---|---|---|
| First visit — What starts play? How does the player discover the first action and see it worked? | | | |
| Objective — What matters to the player? Can they choose their own goals? | | | |
| Structure — Levels, rounds, endless challenge, free play or a mix? What repeats? | | | |
| Content — How many levels, worlds, rounds, modes or activities? How long per turn and full session? | | | |
| Progression — What advances play? What changes, unlocks or becomes visible? | | | |
| Difficulty — What teaches the next skill? How does challenge change? How can a struggling player continue? | | | |
| Variation — What stays familiar? What rotates, changes randomly or responds to the player's choices? | | | |
| Success and failure — Can someone win, lose or get stuck? What happens on a mistake or retry? | | | |
| Rewards — What feedback or accomplishment makes play satisfying? Is anything collected? | | | |
| Ending — How does a turn finish? What happens after the last level? Where can someone stop comfortably? | | | |
| Replayability — What invites another turn? What changes immediately on replay? | | | |
| Return visit — What survives leaving halfway, reopening or starting tomorrow? How does a new player start fresh? | | | |
| Longevity — Once everything has been seen, what remains enjoyable or complete? | | | |

### Player experience

| Moment | What the player sees, understands and does | Evidence or check needed |
|---|---|---|
| First 30 seconds | | |
| First 10 minutes | | |
| Tenth visit | | |

### Content map

Add a row per authored level or activity. For endless or generated play, describe each phase, variation rule, limit and repeat behaviour. For free play, cover discoveries and reset. Record totals and the reason for that scope.

| Level or activity | Entry and goal | New skill, choice or variation | Success, retry or stopping point | What follows | Tested |
|---|---|---|---|---|---|
| | | | | | |

## 3. Agreed design

- Keep, change and leave for later —
- Controls, supported inputs, reach and comfort —
- Artwork, sound, feedback and accessibility —
- Content count, session length and end behaviour —
- Observable conditions for acceptance —
- Kas's decisions, date and outstanding questions —

## 4–6. Implementation, polish and optimisation

- [ ] Build the agreed content and transitions, including recovery and replay.
- [ ] Finish visual and audio feedback, remove placeholders and check readability.
- [ ] Remove obsolete game-only assets and code. Check loading and cleanup after repeated visits.
- [ ] Compare the same busy scene before and after optimisation. Record device, build, frame time, memory observations and any remaining limits.

## 7. Verification

For each applicable row record the build, expected behaviour, actual result and evidence. Use **Pending**, **Pass**, **Fail** or **N/A with reason**. A missing test stays pending.

| Scenario | Expected | Observed and build | Result |
|---|---|---|---|
| Fresh entry through the portal and unaided first action | | | Pending |
| Every mapped level or activity, progression, difficulty and any rewards | | | Pending |
| Mistake, recovery, retry and any loss condition | | | Pending |
| Final level, end of round, voluntary stop or extended endless play | | | Pending |
| Immediate replay, repeat rules and variation after exhausting content | | | Pending |
| Leave midway, reopen, start a fresh session and verify saves or reset | | | Pending |
| Switch to another game and back without reload, stale input or lingering sound | | | Pending |
| Reach, readability, comfortable controls and safe tracking loss across supported wall sizes | | | Pending |
| Busiest scene, repeated visits and resource cleanup | | | Pending |

### Development evidence

Follow the current PlayWall AGENTS.md tiers. Keep the actual command and outcome for each run.

- Small tweak — only the active game's tests.
- Gameplay or visual milestone — active game tests and `npm run build`. Check clearance only for geometry or track changes. Run IWER only for changed XR interactions. Respect repository limits on internal screenshots.
- Opening a PR or pushing to main — full `npm test` and `npm run build`. Respect the repository's IWER rule.
- Locate tests in the game folder and its matching files under `tests/`. If missing, record the gap. Cover relevant gameplay behaviour during implementation. Mocked frames and emulator results cannot establish physical performance.

### Quest 3 check for Kas

Tailor these steps to real interactions and expected outcomes. Record the tested build and date.

1. Enter through the actual portal. Try the first action without instructions.
2. Try each supported input. Check reach, stereo comfort, legibility, audio and tracking loss and recovery.
3. Try an easy and a demanding moment. Check refresh rate and observed performance in the busiest scene with `?perf=1`.
4. Finish or stop, replay immediately, leave halfway, switch games and return. Check variation, reset, saved progress and cleanup.

- **Kas's hardware results and requested changes** —

## 8. Sign-off

- [ ] All design decisions resolved and agreed content complete.
- [ ] Required checks passed on the relevant revision. No blockers remain.
- [ ] Kas has physically tested and approved the identified Quest build.
- [ ] Handoff and available tracker reflect the result.

- **Verdict, build and date** —
- **Remaining issues and deferred ideas** —
- **Next action or reason to reopen** —
