# PlayWall handoff

Live Quest URL: https://kazkdp.github.io/playwall/ (Quest Browser, look for **PlayWall · Wall 01**). There is no other test build.

Lead agent: Claude (from 2026-12-03). Earlier rebuild work was done with ChatGPT/Codex.

## Current state
- Wall 01 only: pinch the green handle to move; tap Width/Height/Turn/Face Me; tap **Set Wall** to lock; hold **Hold to Edit** for five seconds to unlock. Three TOUCH pads appear when locked.
- All app code is in `src/main.js`, using IWSDK `OneHandGrabbable`, `PokeInteractable` and `RayInteractable`. `src/wall/wall-anchor.js` saves the wall's spatial anchor; `src/wall/placement-math.js` holds size limits and Face Me.
- Tests: `npm test` (unit tests for anchor storage and placement maths) and `npm run build`. CI runs both on pull requests and on main; only main deploys to GitHub Pages.
- Local emulator check: `npm run dev`, open `/?iwer=1` in Chromium; `window.__wallDevice` (IWER device) and `window.__wallPreview()` (wall state) exist only in dev builds. This is not a headset test.

## Known issues
- Physical anchor persistence ("Wall Saved" and reopen) is unverified on Quest.
- `src/main.js` is one large function. Planned: move it to IWSDK's official project structure (`iwsdk.config.json`, `@iwsdk/vite-plugin-dev`, components and systems) without changing behaviour, so each game can be its own module.
- The SDK loads default hand models from cdn.jsdelivr.net at runtime.

## Next task
Wait for Kas's direction. Proposed: ECS restructure of the wall on a branch, then the first game hosted from the wall. Older proof-of-concept games are in https://github.com/kazkdp/vrtest (reference only, do not modify).
