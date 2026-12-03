# Start here — current handoff

Date: 2026-12-03
Decision: continue with Meta IWSDK; Unity is a fallback only if a real blocker emerges. Build and learn, rather than spend weeks on assessments.

## Current baseline
- Legacy experiments: https://github.com/kazkdp/vrtest (do not alter).
- This repo: https://github.com/kazkdp/playwall
- Quest test URL: https://kazkdp.github.io/playwall/
- v0.2.0-dev published; run 47157059685 passed 9 tests, build and deploy. IWSDK 1.2.0 / super-three 0.185.0. No recorded physical acceptance test.
- Provisional adjustable wall with Move, Rotate, four corner handles and optional Snap. No locked player mode, persistent anchor, or actual games yet.

## Next
1. Configure official local IWSDK tooling, using docs/SDK.md. No need to install Unity.
2. Adult test v0.2 on Quest: enter MR, pinch/ray move, rotate, resize and snap; report any issue. Fix actual problems and reuse SDK systems.
3. Build v0.3: lock setup, hide handles, deliberate unlock; implement anchor persistence and recovery with the SDK. Adult tests for sleep/handover and restoration.
4. Add simple permanent game menu and one satisfying interactive game; then improve and expand.
5. Use portable GLB assets and shared effects as needed; packaged PWA and optional one-time unlocks later, subject to Meta requirements.

## Product constraints
One continuous application. Wall is home and source of all experiences. Hand tracking first. Adult placement, locked player mode, passthrough default. Fun first, accessible by design. Every included game can originate from the wall and return seamlessly. No unrelated games, mandatory grind, or separate launchers.

## Working pattern
Read AGENTS.md, docs/PLAYWALL.md, docs/SDK.md, then this file and docs/DEVELOPMENT.md. Check branch/commit and tests. Make a small feature, test it, document what actually works, publish an adult-test build if appropriate. Keep main as the published baseline; development branches for risky changes. Never claim physical testing without evidence. Keep this handoff brief and updated.
