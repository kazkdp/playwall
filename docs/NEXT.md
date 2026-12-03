# PlayWall handoff

Live Quest URL: https://kazkdp.github.io/playwall/ (Quest Browser, look for **PlayWall · Wall 01**). There is no other test build.

Lead agent: Claude (from 2026-12-03). Earlier rebuild work was done with ChatGPT/Codex.

## Current state
- Wall 01 only (0.5.0, direct manipulation): pinch any frame edge and drag to move (wall keeps its angle while held, then turns once to face the viewer on release); pinch a yellow corner and drag to resize with the opposite corner fixed; press **Set Wall** in the middle to lock; hold **Hold to Edit** for five seconds to unlock. Three TOUCH pads appear when locked. Buttons have a visible push (cap sinks ~2 cm) and a short synthesized click.
- Official IWSDK project structure (0.4.0): `iwsdk.config.json` holds XR and world settings, `src/index.js` creates the World and registers systems, `src/components.js` lists components. The wall is `WallSystem` (`src/wall/wall-system.js`); each wall button is an entity with a `WallControl` component plus IWSDK `OneHandGrabbable` or `PokeInteractable` and `RayInteractable`. Wall entities are persistent so future game levels do not remove them. `src/wall/wall-anchor.js` saves the spatial anchor; `src/wall/placement-math.js` holds size limits and Face Me.
- Adding a game (planned): its own components and systems, registered from `src/index.js`, creating non-persistent entities and cleaning up on exit. The wall system stays untouched.
- Tests: `npm test` (unit tests for anchor storage and placement maths) and `npm run build`. CI runs both on pull requests and on main; only main deploys to GitHub Pages.
- Local emulator check: `npm run dev:runtime` (plain Vite, https) and open the page in Chromium; `@iwsdk/vite-plugin-dev` injects IWER on localhost as `window.IWER_DEVICE`, and `window.__wallPreview()` reports wall state. Both exist only in dev builds. `npm run dev` starts Meta's managed browser and MCP tools; in the Claude cloud container its Chromium download is blocked by the network policy, so use plain Vite plus the preinstalled Chromium there. This is not a headset test.

## Known issues
- Physical anchor persistence ("Wall Saved" and reopen) is unverified on Quest.
- `WallSystem` still keeps most wall logic in one ported function (unchanged from the headset-tested 0.3.x code). Split it further only alongside real changes.
- The SDK loads default hand models from cdn.jsdelivr.net at runtime.

## Next task
Wait for Kas's direction. Proposed: ECS restructure of the wall on a branch, then the first game hosted from the wall. Older proof-of-concept games are in https://github.com/kazkdp/vrtest (reference only, do not modify).
