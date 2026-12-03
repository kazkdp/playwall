# Start here — current handoff

2026-12-03. Owner requested SDK-first interaction correction after repeated failures. Keep IWSDK 1.2.0; no Unity migration.

- Existing wall: https://kazkdp.github.io/playwall/ (v0.3.4 restored v0.3.2 interaction + moved Lock; physical retest pending).
- New isolated demo: https://kazkdp.github.io/playwall/interaction-lab/ (after publication). Uses actual IWSDK grab/poke components; does not load wall setup code or access saved anchors.
- Owner previously confirmed movement on v0.3.2, v0.3.3 failed. Exact cause of latter unconfirmed; mock tests missed real input behavior.
- Browser CI: sdk-browser.yml runs Chromium and Meta IWER with actual SDK World. This test is experimental until its run passes. Physical headset testing remains separate.

## Next
1. Check CI and fix real SDK runtime test failures; record exact outcomes. Adult headset test lab: green near pinch move, blue upright turn, purple distance pinch, yellow fingertip press. Verify release and no accidental movement.
2. Use validated SDK components in wall setup on development branch; implement only custom wall geometry constraints, explicit lock and anchor lifecycle. Keep old wall available until physically verified. Separate visual design from interaction geometry; do not run two competing grab handlers.
3. Reintroduce labelled handles and accessible raised Lock; test lock, restoration and tracking loss. Then build game selector and first game.

Read AGENTS.md, docs/PLAYWALL.md, docs/SDK.md, docs/DEVELOPMENT.md. Use Meta docs and examples. No private data or production store release.
