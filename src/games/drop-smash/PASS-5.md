# Drop & Smash · Pass 5 realism plan

**Status** — Local implementation complete. Quest 3 measurements remain open. The focused courtyard and broken-piece fixes are the starting point. Keep this file as a checklist. For each step, record the change, tests, any device feedback and the next unchecked step in the game handover.

## What success looks like

Follow one partly filled paint bottle from release to rest. The shoulder clips a stair, a crack starts at the strike and a curved section breaks away. Paint flows through the opening in the direction it was already moving. A second impact breaks the remaining shell. Paint reaches the next stair before a mark appears there. The last sounds come from the last moving pieces.

Kas reports flawless frame pacing on Quest 3 during Pass 4 play. That is a good reason to try higher fidelity. There is no measured spare CPU or GPU time yet. Keep a repeatable baseline and test each addition independently. Preserve the tactile controls, 31/69 framing, side containment, working slosh, cola rocket, all eight props, rinse and re-entry.

## Ordered implementation

### 1. Brittle glass and impact timing · 30% of effort

- [x] **1A.** In `dynamics.js` and `objects.js`, remove the elastic squash from glass and porcelain on ordinary contacts and breaks. Previously a full-energy glass impact can compress its height by 67% while the removed body remains visible for 33 ms. Retain latex recoil. Break the rigid shell on the contact tick, emit one burst and avoid stepping or recycling a newly spawned piece twice in the same tick.
- [x] **1B.** Compute closing speed at the contact on both bodies using pre-step linear and angular velocity, the world centre of mass and the contact normal. Use the normal component of `v + ω × (point − COM)`. Preserve protection against duplicate contact events, falling stacks and glancing rolls.
- [x] **1C.** Extend `remains.js` from two fixed wall patches to cached, complementary fracture patterns for neck, shoulder, belly and base. Preserve thickness, cap state and inherited point velocity. Keep connected glass on weak strikes and allow a heavy section to break again. Bound recursion and recycle settled debris first.

**Check** gentle rebounds, spinning edge hits, progressive cracks, full drops, secondary impacts and a six-bottle wave. Ensure one cap per cola, one bead release per jar, no generic pucks, no rigid squash, no delayed intact shell and no lane escapes.

### 2. Liquid release and splash direction · 25%

- [x] **2A.** Carry the opening, contact normal, incoming motion, current slosh and remaining volume into the burst. A side hit should fan out from the opening. Reserve tall jets for suitable flat impacts and punctures. Emit the first mark when the liquid actually reaches a surface.
- [x] **2B.** Add a pooled, deforming sheet between the bulk liquid and detached droplets. Stretch the edge into fingers, tear the sheet and hand off to the existing opaque drops and GPU spray. Let water spread thinly, paint form thick ribbons and cola break into aerated spray.
- [x] **2C.** Track a finite spill amount through sheet, drops and deposits. Keep tiny glitter and mist cosmetic. Prevent duplicate deposits and make secondary splashes respect individual tread heights.

**Check** the previous sideways 5 m/s jug strike that instantly marked the tread about 45 cm below the rail. Require a visible flight interval, no automatic vertical column and no mark before contact. Compare equal-height drops at 67% and 86% fill.

### 3. Two-way slosh · 15%

- [x] Retain the existing profile volume table and free surface. Give each body fill-dependent mass and inertia without changing shared templates. Start with a damped internal moving mass, apply bounded reaction impulses and avoid adding energy or counting liquid mass twice.
- [x] Tune resistance, settling and a thin residual wet film separately for each liquid. Feed the reacted motion into the breach logic.

**Check** matched bottles, tilted holds, inversion, edge hesitation, stair rolling and long settling. Compare angular response and spill amount. Free-fall acceleration should remain equal.

### 4. Rolling and collision shape · 5%

- [x] Improve the two-cylinder approximation around the heel, shoulder, neck and lip. Tune friction and restitution by material. Use the contact velocity from 1B. Keep the 120 Hz Havok clock for the first comparison.

**Check** seeded six-bottle paint and cola waves, final landing count, break depths, stuck bodies and rail hits. Preserve unassisted stair motion and both launch lanes.

### 5. Paint accumulation · 10%

- [x] Give each tread a bounded wet surface. Merge overlapping deposits, transfer excess over the lip and form hanging drips. Add pigment pickup on rolling bottles, material-specific drainage and local wet reflections. Trial wet friction only after the dry baseline is stable.

**Check** repeated spills, wash during a drip, no flicker or cross-divider colour transfer, and bounded memory during repeated rinse cycles.

### 6. Recorded sound · 10%

- [x] Keep the 12 verified CC0 clips and synth fallback. Prioritise real bottle rolling, neck snaps, thick glass, settling shards, internal slosh and heavy drips. Accept only verified CC0 or public-domain additions. Record the original file, creator, licence evidence and edits in `sfx/SOURCES.md`.
- [x] Time the crack, secondary impacts and liquid landing to the actual events. Vary takes and pitch with material and fill. Check the stereo source positions against the flared court and limit voices during waves.

**Check** cold entry, offline fallback, one isolated drop, six simultaneous breaks, quiet late skitters and exit during loading.

### 7. Performance and release · 5% plus checks throughout

- [x] Compare cold and warmed runs with both lanes loaded, three jars, a cluster burst, cola thrust and repeated rinses. Keep measurements local. See the separate hardware checklist below for refresh, frame intervals, GPU and thermal checks.
- [x] Compare one change at a time. Retain opaque particles, pooled arrays, instancing, eye shrink and adaptive trimming of secondary effects. Revert costly experiments that do not visibly improve a single drop.

90 Hz gives 11.11 ms per display interval. The 14 ms fallback is an adaptation threshold. Desktop timings cannot establish Quest capacity. These are optional experiment ranges, never simultaneous defaults.

| System | Current | Trial |
| --- | ---: | ---: |
| Havok bodies | 60 | 90–120 |
| Havok / sphere simulation | 120 / 180 Hz | Keep |
| Marbles | 1,000 | Keep |
| Droplets | 432 | 900–1,200 |
| Micro flakes | 840 | 1,400–1,800 |
| GPU spray | 1,920 | 3,500–4,500 |
| Extra instanced curved shards | 0 | 300–500 |
| Dynamic liquid sheets | 16 | 12–20 |
| Positional voices | 24 | 32 |

## Local measurements

Run `node src/games/drop-smash/benchmark.mjs 90` and repeat in a new process with `72`.
One cold six-second sequence and three warm repeats include three jar loads (648 beads), opposing paint and cola waves, balloons, nails, a rocket and rinse. The timer covers simulation and instance preparation. It excludes initialization, rendering, audio and the XR compositor. Rates are simulated. Overruns count CPU samples above one nominal interval. They do not measure dropped frames.

| Revision | Simulated Hz | Cold p95/p99 ms | Cold overruns | Warm p95/p99 ms | Warm overruns | Longest observed Node GC ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline cdd1b75 | 90 | 7.29 / 10.12 | 4/540 | 3.82 / 5.01 | 0/1620 | 5.08 |
| Pass 5 | 90 | 8.42 / 11.27 | 7/540 | 5.12 / 6.94 | 0/1620 | 5.25 |
| Baseline cdd1b75 | 72 | 8.74 / 13.35 | 3/432 | 4.44 / 5.66 | 1/1296 | 3.33 |
| Pass 5 | 72 | 10.56 / 15.14 | 8/432 | 5.84 / 8.16 | 3/1296 | 4.25 |

A separate repeat with the checked-in runner returned warm 5.07/6.70 ms at 90 Hz (one overrun) and 5.25/7.38 at 72 Hz (zero). Cold overruns were four and five respectively. A forced 40% detail run at simulated 90 Hz measured warm p95/p99 of 5.11/7.66 ms with 3/1620 overruns. This did not establish a CPU speedup. Host load and GC vary. Keep the body and particle caps unchanged.

- [ ] On Quest 3, compare sustained 72 and 90 Hz sessions. Inspect the pod’s `state.performance` for reported Hz, active sample count, late count (>1.25 intervals), p95/p99 interval and pod CPU update times. The last 900 active frames are local to this session and reset on rate change. Check GPU, GC, cold sound and shader stalls and thermal behaviour with device tools. No headset results yet.

## Working agreement

Read `AGENTS.md` and `HANDOFF.md`. Keep changes in this game and `tests/drop-smash.test.js`. Preserve the private lazy Havok world, stencil bit 0x80, SDK interactions and the rack and ring clearances. Run focused tests after each step, the build for milestones and the full suite plus build before a main push. Keep commits small and independently reviewable. Distinguish simulated checks from headset observations.
