# Start here — current handoff

Date: 2026-12-03. Continue IWSDK, build and learn. Unity only for concrete blockers.

## Baseline
- Web: https://kazkdp.github.io/playwall/ ; legacy https://github.com/kazkdp/vrtest unchanged.
- v0.2 build/deploy passed, IWSDK 1.2.0. Owner reports it works; exact individual gesture/physical test results not recorded.
- v0.3 prototype adds lock, hidden setup controls, deliberate five-second unlock, wall-local persistent XR anchor and fail-closed restoration. CI and headset validation pending at commit. No playable games yet.
- Use official SDK systems first; see docs/SDK.md. Local Codex/emulator optional, not a prerequisite.

## Next
1. Adult headset test v0.3: position, resize, lock, attempt accidental move; hold Unlock for five seconds. Re-lock, exit and re-enter, verify saved position and dimensions. Try sleep/wake and adult handover; report saved/session-only/restore status and any drift. Clear saved wall using desktop launch button if needed. Never silently reposition a saved wall.
2. Fix actual issues. Add SDK poke-based game selector and one satisfying wall game; expand gradually.
3. Portable GLB art, shared effects, PWA and optional paid unlocks later.

## Constraints
One continuous MR session. Wall is home/source of every game; hands first, adult setup, locked player mode, passthrough default, fun first and accessible by design. No unrelated games or mandatory grind. Read AGENTS.md, docs/PLAYWALL.md, docs/SDK.md, docs/DEVELOPMENT.md. Record actual test results, not guesses.
