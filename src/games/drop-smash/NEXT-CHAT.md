Continue Drop & Smash in kazkdp/playwall. Read AGENTS.md, then src/games/drop-smash/HANDOFF.md and PASS-5.md. The focused courtyard and broken-piece fixes are the baseline. Preserve them and the working Pass 4 features.

Start implementing Pass 5 at the first unchecked item, initially 1A on brittle glass and ceramic break timing. Work through the plan one item at a time. For each item, inspect the existing code, implement the smallest complete change, test it, record the result and next step, then continue in order. Keep changes independently reviewable. If a check fails, diagnose it before advancing. Keep HANDOFF.md under 60 lines.

Keep edits inside src/games/drop-smash/ and tests/drop-smash.test.js. Preserve the rack, five tactile buttons, ring clearance, dual-engine containment, private Havok world and Quest rendering rules. Use only verified CC0 or public-domain sound additions. I experienced flawless frame pacing on Quest 3 in Pass 4. Use that as encouragement to experiment, measure the cost of each improvement and keep frame pacing smooth. Never claim headset verification from desktop results.

Run the game's tests after each step and follow the repo's milestone and release checks. Report what changed, what passed and what I should look for on Quest 3. Leave publishing to main for my explicit release instruction.
