# PlayWall handoff

Live Quest URL: https://kazkdp.github.io/playwall/ (Quest Browser). There is no other test build.

Lead agent: Claude (from 2026-12-03). Earlier rebuild work was done with ChatGPT/Codex.

## Current state
- 0.6.1: the locked wall shows a flat, faint honeycomb pattern with three raised game hexes (glowing rim, icon, cap sinks when pressed) for **Balloon Pop**, **Splat Attack** and **Brick Breaker**. Kas confirmed all three work on Quest (0.6.0). Pressing a game hex ripples the honeycomb away and the game fills the wall. During a game a home hex sits just below the middle of the wall, outside the play area; holding it for one second (an orange ring fills) ripples the honeycomb back. No menus, scores, timers or fail states.
- Setup (0.5.x, direct manipulation): pinch any frame edge and drag to move (wall keeps its angle while held, then turns once to face the viewer on release); pinch a yellow corner and drag to resize with the opposite corner fixed; press **Set Wall** in the middle to lock; hold the small **Edit** button beside the wall's bottom-right corner for five seconds to unlock (hidden during games). Unlocking ends any game. Buttons have a visible push and a short synthesized click.
- Game code: `src/play/play-system.js` (PlaySystem, priority 1) owns the honeycomb, the running game and the home hex. It reads the `Wall` component (`src/wall/wall-state.js`), which WallSystem publishes on the panel entity (width, height, locked, active; PlaySystem sets only `playing`). `src/wall/hex-layout.js` lays out the honeycomb for any wall size. Games live in `src/games/` (one file each plus `kit.js` with sound synth, particles, ripples and textures) and are listed in `src/games/index.js`. A game exports `{id, title, color, icon(g,w,h), create({PW,PH,group,fx})}`; `create` builds everything inside `group` (wall-local metres, origin at the wall centre) and returns `{update(dt,t,touches), state}`. PlaySystem frees the group when the game ends. Touches are fingertips from the SDK's `player.indexTipSpaces`, converted to wall coordinates (`d` = distance out from the wall face).
- Official IWSDK project structure (0.4.0): `iwsdk.config.json` holds XR and world settings, `src/index.js` creates the World and registers systems, `src/components.js` lists components. The wall is `WallSystem` (`src/wall/wall-system.js`); each wall button is an entity with a `WallControl` component plus IWSDK `OneHandGrabbable` or `PokeInteractable` and `RayInteractable`. Wall entities are persistent so future game levels do not remove them. `src/wall/wall-anchor.js` saves the spatial anchor; `src/wall/placement-math.js` holds size limits, frame moves, corner resizes and turning to face the viewer.
- Adding a game: add a file in `src/games/`, list it in `src/games/index.js`; the honeycomb picks a hex for it. WallSystem stays untouched.
- Tests: `npm test` (unit tests for anchor storage, placement maths and honeycomb layout) and `npm run build`. CI runs both on pull requests and on main; only main deploys to GitHub Pages.
- Local emulator check: `npm run dev:runtime` (plain Vite, https) and open the page in Chromium; `@iwsdk/vite-plugin-dev` injects IWER on localhost as `window.IWER_DEVICE`, and `window.__wallPreview()` reports wall state, `window.__play()` the honeycomb and game state, `window.__playTarget()` the first thing to hit in the running game. Both exist only in dev builds. `npm run dev` starts Meta's managed browser and MCP tools; in the Claude cloud container its Chromium download is blocked by the network policy, so use plain Vite plus the preinstalled Chromium there. This is not a headset test.

## Known issues
- Physical anchor persistence ("Wall Saved" and reopen) is unverified on Quest.
- `WallSystem` still keeps most wall logic in one closure in `init()`. Split it further only alongside real changes.
- The SDK loads default hand models from cdn.jsdelivr.net at runtime.
- Game tuning (touch reach ~6–16 cm from the wall face, speeds, sizes) are first guesses ported from vrtest; Kas will tune each game individually.
- The new home and Edit positions (0.6.1) are unverified on Quest.
- Game art is procedural (canvas textures and simple meshes), as in vrtest. The scene now has soft lighting (IBLGradient + HemisphereLight in `public/scenes/wall.iwsdk.scene.json`).

## Next task
Kas tests the new home hex and Edit button. Next games: Kas is choosing between more quick vrtest action games (Meteor Shower, Reaction Lights, Throw!, Window Wipe), the Mochi catcher, or the puzzle games; see docs/PLAYWALL.md. vrtest (https://github.com/kazkdp/vrtest) is reference only, do not modify.
