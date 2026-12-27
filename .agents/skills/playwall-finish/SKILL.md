---
name: playwall-finish
description: "Start or resume work on one existing PlayWall main wall game with Kas. Use for a new game-specific chat, design or progression review, level planning, finishing, polishing, optimisation, testing, Quest 3 checks or release sign-off. Covers first play through repeat visits. Excludes Carnival, its rides and shared wall work."
---

# Finish one PlayWall game

Guide Kas through one main game at a time. Keep all games in place. Kas decides the creative direction and judges the physical experience. Own the investigation, recommendations, implementation and technical checks within the request. Use plain language and give Kas specific things to try.

## Start or resume

1. Locate the PlayWall checkout and follow its current `AGENTS.md`. Resolve the game by title, ID or folder using the live `src/games/*/index.js` metadata. For example, SNACK SMASH! lives in `timber`. If the choice is unclear, ask which main game. Never choose one from alphabetical order.
2. Exclude boards (`kind: 'board'`) and rides (a `board` value). Leave Carnival on hold unless Kas explicitly changes its scope. Ignore retired games. Work inside the selected game and its own tests. Flag any required shared change for Kas.
3. Read the game's `HANDOFF.md` first when present, then its `FINALISATION.md`, current implementation and relevant tests. A missing handoff is fine. Read [the game record](references/game-record.md) on every run. When starting the full process, use that template to create `src/games/<folder>/FINALISATION.md` if absent. Preserve existing decisions and evidence. In a read-only review, keep the proposed record in the reply.
4. Compare the record with current code, build and Kas's latest feedback. Resume at the earliest unfinished or affected step. Carry forward settled decisions. Repeat checks affected by changes. If Kas requests a single fix, do that work at the appropriate test tier, keep the rest pending and avoid expanding the task.
5. Start with a short player-facing summary. Explain what happens today, what's missing, what you recommend and which decision matters next. Distinguish reading code, observing a running build and physical headset feedback. Never infer approval from silence.

## Eight stages

### 1. Review
Identify the core action, what makes it enjoyable and what already works on hardware. Preserve the last working version. Trace entry, learning, play, completion or voluntary exit, replay and return. Note the build or revision and any local edits. Separate confirmed problems from ideas.

### 2. Progression and replay
Cover every row in the game record. Fill in what the project already answers. Discuss only unresolved creative choices in small groups, with a recommendation and trade-offs. Keep recommendations separate from agreed decisions. Describe the first 30 seconds, first 10 minutes and tenth visit, including multiple short rounds where appropriate. Use these as design prompts. Short sessions are fine. Report only observed play as evidence.

Map all levels, rounds, activities or milestones. Explain the quantity, order, timing, variation, ending and what follows the last piece of content. A continuous toy can be complete with no score, timer or forced ending. Never add progression mechanics just to fill a box.

### 3. Agree on the design
Summarise what stays, changes and waits. Include controls, reach, art, audio, feedback, full scope and observable success criteria. Use existing decisions. Resolve remaining creative choices with Kas before building dependent changes. Keep future ideas separate. When Kas revises a decision, update the affected rows, content and tests.

### 4. Build
Implement the agreed content in small, testable changes. Respect the game's contracts, hands-first interaction, optional supported controllers, locked wall, continuous MR session and repository SDK and rendering rules. Avoid rewarding force. Keep tracking loss safe. Test important gameplay transitions, retries and crash risks.

### 5. Polish
Check first-action cues, readability, visual consistency, sound balance, timing and feedback for success, mistakes, replay and exit. Finish agreed assets and remove placeholders. Preserve uncluttered free play where intended.

### 6. Optimise and tidy
Inspect the busiest moment and repeated entry and exit. Record baseline, device and scene, address measured problems, then compare the same scenario. Check loading, frame time, memory, audio, listeners, timers, input and graphics disposal. Remove confirmed obsolete game-only experiments and assets. Keep shared resources intact.

### 7. Verify
Run the applicable tests in the record and follow the repository's current tiers. Record commands, build identity, actual outcomes, skipped checks and reasons. Fix in-scope failures and retest. Give Kas a short, game-specific Quest 3 playtest with actions and expected results. Only Kas's physical test of the relevant build establishes Quest verification. Keep missing evidence pending.

### 8. Sign off
Close only when the agreed content is complete, applicable checks pass, Kas confirms physical Quest results and approves the tested experience, and no release blocker remains. Provide a short verdict with evidence, remaining issues and deferred ideas. Closure means ready for inclusion. Publishing, packaging and starting another game are separate decisions. Revisit closed games for serious bugs, affecting shared changes or Kas's request.

## Leave the next chat ready

For a read-only request, report the status in chat and leave files untouched. During finalisation, after each milestone or pause, save the stage, status, decisions, evidence, unresolved points and next 1–3 actions in the game record. Keep the game's `HANDOFF.md` concise (under 60 lines), preserving contracts and adding a short pointer to the record when updating it. If the separate `PlayWall-finish-plan.md` tracker exists in the workspace, sync only this game's row during finalisation. The skill works without that tracker. Never reset another game's progress.

Use **Queued → In progress → Quest check → Closed**. Use **Blocked** with the reason and recovery step when a dependency prevents progress. Finish each reply with the current stage and next decision or action when work remains.

For a two-week review, use day 1 to scope the first main game, days 2–3 to finish and estimate the pace, days 4–8 to repeat one at a time and days 9–10 to check switching among finished games in one Quest session. Keep quality checks intact even if fewer games fit.
