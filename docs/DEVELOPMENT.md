# Development log

Newest last. Record decisions, actual test results and open issues. Never claim a headset result Kas has not reported.

## Before 0.4 (summary)
Versions 0.1 to 0.3.4 and Wall 01 were built with ChatGPT/Codex on raw WebXR inside the SDK World: a fixed test wall, then move/rotate/resize handles, snap to detected walls, lock with a five-second hold to unlock, and a saved spatial anchor. Several real-headset input failures led to a custom pinch fallback and then to the SDK grab/poke components. Lessons that still apply: a locked wall must fail closed (hide, never relocate) when tracking or anchor restore fails; prefer SDK interaction components over custom input; and verify on Quest, not only in the emulator. The full log and code are in Git history before commit 6361ca4.

## 2026-12-03 — cleanup and new lead agent
- Claude audited the repository and is now the lead agent. Wall 01 on main passed an IWER emulator check (move, Width +, Set Wall) before and after this cleanup; not a headset test.
- Owner asked to remove the extra test setups. Removed the interaction lab page, its Playwright/IWER browser test and workflow, and code no longer used by the live wall (setup-wall.js, create-wall.js, setup-input.js, config.js, style.css and their tests). Kept anchor storage and placement maths tests. All remain in Git history.
- Added package-lock.json; CI uses npm ci and runs only for main and pull requests.
- No change to src/main.js or wall behaviour. Old branches `development` and `dot/quest-wall-preview` are proposed for deletion once the owner agrees.

## 0.4.0 — official IWSDK project structure (merged to main with owner approval)
- Owner approved moving the wall onto Meta's structure with no visible change. Added iwsdk.config.json, an empty native scene, src/index.js, src/components.js, a WallControl component and WallSystem (ported from src/main.js unchanged in behaviour). Added @iwsdk/vite-plugin-dev and @iwsdk/cli 1.2.0; removed the hand-wired `?iwer` hook and iwer dependency, as the plugin injects IWER in development.
- Checks: 7/7 unit tests, production build (13 MB, was 42 MB; no emulator or dev probe in output). IWER emulator run of old main vs this branch gave identical results for move, Width +, Turn +, Set Wall and Touch 2; screenshots match apart from IWER's dev overlay. Production page loads without errors. Not a headset test.
- Not adopted without owner approval: @meta-quest/metavr (usage data) and @iwsdk/reference.

## 0.5.0 — direct-manipulation wall setup (merged; owner confirmed it works on Quest)
- Owner asked for fewer buttons: drag the frame itself and its corners, like a desktop window, with a central push button to lock. Removed Pinch to Move, Width/Height, Turn and Face Me buttons.
- Four frame edges and four yellow corners are IWSDK OneHandGrabbable + RayInteractable entities. WallSystem reads the held handle's position: an edge drag keeps the held point under the hand and turns the wall upright to face the viewer (dragFrame); a corner drag resizes in the wall's original frame with the opposite corner fixed (resizeFromCorner, restored from 0.3.x). One handle at a time; a handle must be seen released once before it can be grabbed. Locked wall ignores all handles.
- Buttons are a fixed invisible PokeInteractable volume with a visible cap that sinks ~2 cm while Pressed, so the SDK hit area never moves. Short WebAudio click as feedback (no audio files, no network).
- Checks: 14/14 unit tests, build passes. IWER emulator: top-edge drag moved the wall (0,1.36,-.79)→(.26,1.46,-.79) and turned it to face the viewer (yaw -0.32); bottom-right corner drag resized 1.10×0.66 → 1.29×0.76; Set Wall locked; Touch 1 cap pushed fully in while pressed and sprang back, one touch counted; dragging after lock did not move the wall; no page errors. Not a headset test.

## 0.5.1 — wall stays straight while dragging
- Owner on Quest: 0.5.0 works, but while holding an edge and looking/moving away the wall turned, so it had to be straightened again. Owner sees no need for an angled wall.
- Frame drag is now a pure move (moveFrame keeps the yaw from grab start). On release of an edge the wall turns once, upright, to face the viewer. Corner resize unchanged. The wall never tilts or rolls; it is always upright.
- Checks: 14/14 unit tests, build passes. IWER: yaw stayed 0 throughout an edge drag even with the head moved 0.4 m sideways, then faced the viewer on release (-0.31); corner resize, lock, push and locked-drag results unchanged. Not a headset test.
- Screenshots: WebXR pages cannot capture passthrough, so an in-app screenshot would only show the virtual wall on black. Use Quest's own capture for issue reports.

## 0.6.0 — hex honeycomb wall with three games
- Owner direction: the wall is a toybox of hexes with no menus; games must be fun first (not calm, not educational), with no games within games. Owner picked three quick Power Wall games from vrtest to launch with.
- Ported Balloon Pop, Splat Attack and Brick Breaker game code from vrtest power-wall.html (not its duplicated kit). Shared pieces kept in `src/games/kit.js`: WebAudio synth (no files, no network), particles, ripples, canvas textures. Removed the TOUCH pads.
- WallSystem now publishes a `Wall` component (width, height, locked, active). PlaySystem (priority 1) reads it and owns the honeycomb, game lifecycle and home hex, so wall ownership and game ownership stay separate. Game hexes and the home hex are IWSDK PokeInteractable + RayInteractable entities; games read fingertips from the SDK's `player.indexTipSpaces`. Custom code only converts those into wall coordinates and hit-tests them against game objects, which the SDK has no component for.
- Added soft scene lighting (IBLGradient + HemisphereLight) to the native scene; without it MeshStandardMaterial rendered black.
- Checks: 20/20 unit tests, build passes. IWER emulator: lock, then each game hex started its game (phase playing); following targets with a fingertip popped 3 balloons, splatted 4 bugs, and batted the ball once (bricks broken 2→4); holding the home hex returned to the honeycomb each time. Only errors: the SDK's hand/controller models from cdn.jsdelivr.net (blocked in the cloud container). Not a headset test.

## 0.6.1 — easier exit, no fake buttons, cleanup
- Kas on Quest: all three games work. But the home hex in the bottom-right corner was hard to reach, Hold to Edit sat in the middle below the wall, and the plain hexes on the game select wall looked like leftover buttons.
- The non-game hexes are now a flat, faint honeycomb pattern on the wall face, so only the game hexes look pressable. The home hex is game-hex size, sits just below the middle of the wall's bottom edge (outside the play area, so it never covers a game), and has a pulsing rim; hold for one second as before. Edit is a small button beside the wall's bottom-right corner, hidden while a game is on (PlaySystem sets `Wall.playing`).
- Cleanup of earlier leftovers: unused code in WallSystem (button flash, unused import, the old `play` control kind), outdated docs (SDK.md rewritten to what the app uses now; PLAYWALL.md rewritten as the current product spec; this log's pre-0.4 entries summarised).
- Checks: 21/21 unit tests, build passes. IWER emulator: Edit visible on the honeycomb and hidden in every game; each game started, responded to fingertip touches (3 pops, 4 splats, 1 bat) and the home hex below the wall returned to the honeycomb. Not a headset test.

## 0.7.0 — four more games and a flower of game hexes
- Kas picked four more quick vrtest action games: Meteor Shower, Reaction Lights, Throw! and Window Wipe. Ported their game code into `src/games/` (kit gained `neonBackdrop`, `cutout` and `fx.spark`). Text on the wall was dropped: Reaction Lights celebrates every 5 in a row with confetti instead of "N in a row!", and Window Wipe no longer names each picture.
- Games now also get `hands` (grip point + pinch/trigger from the SDK's `gripSpaces` and `getSelectState`): Throw! picks up a ball on a pinch away from the wall and throws it on release (balls fly in wall coordinates; the wall is always upright, so -y is down); Window Wipe wipes with fingertips and with the whole hand near the glass.
- Game hexes now cluster round the cell nearest the middle of the wall, so seven make a flower (`pickGameCells`).
- Checks: 21/21 unit tests (layout test now checks a 7-hex flower on four wall sizes), build passes. IWER emulator, each game started from its hex and returned home: Balloon Pop 3 pops, Splat Attack 4 splats, Brick Breaker 2 bats, Meteor Shower 3 smashed, Reaction Lights 2 hits, Throw! 2 throws and 2 target hits (pinch, swing, release), Window Wipe cleared the window (72%) and revealed the picture. No page errors. Not a headset test.

## 0.8.0 — the wall becomes a honeycomb shelf
- Kas agreed to a visual pass toward the toybox vision ("do it, then we fix"), and added: the wall is a dimensional portal; games come out of their hex, and games that don't use the wall make it fold into the props they need.
- New `src/play/shelf.js`: off-white extruded hex rings (rounded front edge) with pastel cubby backs, frosted shutters with a chunky handle on empty cubbies, and game cubbies with clear sliding glass, a toy token with the game icon, recessed rim glow and a dark portal fill. Shelf parts are InstancedMeshes (a handful of draw calls). Replaces the flat painted pattern.
- PlaySystem: opening a game slides the glass up, darkens the cubby, grows portal space from it to the whole wall and ripples the other cubbies away; home reverses it. Touching an empty cubby wobbles it with a soft pentatonic boop, from the SDK fingertip positions already read for games (no extra SDK targets, so empty cubbies never act as buttons). WallSystem hides its setup board when locked.
- Checks: 21/21 unit tests, build passes. IWER emulator (hand, index-tip pinned): Set Wall locked; shelf with 7 game cubbies and 5 empty ones rendered; touching an empty cubby counted 1 boop and the shutter wobbled; pressing the centre cubby went closing → portal → Balloon Pop playing; holding home returned to menu. No page errors. Not a headset test.
