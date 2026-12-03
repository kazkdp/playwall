# Start here — current handoff

Date: 2026-12-03. Continue IWSDK, build and learn. Unity only for concrete blockers.

## Baseline
- Web: https://kazkdp.github.io/playwall/ ; legacy https://github.com/kazkdp/vrtest unchanged.
- v0.2 build/deploy passed, IWSDK 1.2.0. Owner reports it works; exact individual gesture/physical test results not recorded.
- v0.3 prototype adds lock, hidden setup controls, deliberate five-second unlock, wall-local persistent XR anchor and fail-closed restoration. CI and headset validation pending at commit. No playable games yet.
- Use official SDK systems first; see docs/SDK.md. Local Codex/emulator optional, not a prerequisite.

## Next
- Owner reports v0.3.3 controls no longer respond. v0.3.4 restores exact v0.3.2 input, hit targets and control geometry, with only Lock/Unlock relocated near centre and above floor. Root cause of v0.3.3 real-device failure not established. New visual design/Face me deferred; verify movement and lock before reintroducing individually. If already locked by restored anchor, hold Unlock or explicitly forget saved wall from launch page. Do not automatically discard saved wall.
- v0.3.3: owner requested accessible Lock and more intentional controls. Replace spheres with flat labelled controls and yellow corner brackets, centre toolbar and keep it above floor even when wall is low, add Face me (upright yaw only) and label existing physical snap Align wall. Test floor-level locking and alignment; anchor persistence still unverified. No change to established input pipeline.
- Owner clarified v0.2 and v0.3.1 both failed physical movement; launch page was off-center and browser experience confusing. v0.3.2 adds SDK input manager polling, trackedSources fallback with direct joint pinch, larger hit targets, closer initial wall and centered launch with immersive offer. Owner confirmed v0.3.2 movement works on Quest.
- Owner reported unable to move/place wall on v0.3. Found definite variable-shadowing bug in onStart: interaction mode (direct/ray) hid setup/locked state. v0.3.1 fixes it and adds integration-style tests for actual setup handler using fake XR frames. Physical verification still required; no confirmed root cause beyond the code defect.
1. Adult headset test v0.3: position, resize, lock, attempt accidental move; hold Unlock for five seconds. Re-lock, exit and re-enter, verify saved position and dimensions. Try sleep/wake and adult handover; report saved/session-only/restore status and any drift. Clear saved wall using desktop launch button if needed. Never silently reposition a saved wall.
2. Fix actual issues. Add SDK poke-based game selector and one satisfying wall game; expand gradually.
3. Portable GLB art, shared effects, PWA and optional paid unlocks later.

## Constraints
One continuous MR session. Wall is home/source of every game; hands first, adult setup, locked player mode, passthrough default, fun first and accessible by design. No unrelated games or mandatory grind. Read AGENTS.md, docs/PLAYWALL.md, docs/SDK.md, docs/DEVELOPMENT.md. Record actual test results, not guesses.
