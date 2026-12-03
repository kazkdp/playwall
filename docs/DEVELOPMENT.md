# Development log

## 2026-12-03 — v0.1.0
Initial repository scaffold. Meta IWSDK core with the Three.js alias recommended by Meta, Vite, modular source, Node tests and GitHub Actions Pages deployment. Use the SDK World to own rendering and XR session lifecycle. The starter requests immersive AR with optional hand tracking, planes, meshes and anchors. Requesting features does not prove support. SDK scene understanding is enabled with wireframes off. This is a fixed diagnostic wall, not final art or a usable play surface. Placement in this version is a fixed tracking-space pose, not a spatial anchor. Do not touch the wall or hand this prototype to a child.

### Verification checklist (pending)
- GitHub Actions: install, tests, build, deploy.
- Desktop: page loads; preview shows test wall; no fatal errors.
- Adult Quest test in a clear area: open published URL, tap Enter mixed reality, accept prompts; passthrough visible, stationary test wall visible ahead, hand tracking visible if supported. Observe only; no physical contact.
- Exit via headset system UI; confirm preview recovers. Re-enter; check status.
- Report headset/browser version, errors, whether passthrough and wall appeared. If wall is not visible or positioned inconveniently, exit rather than walk towards it.

### Next milestones
0.2: adult wall placement, move/rotate/resize, optional plane snap and fallback.
0.3: lock, unlock, spatial anchor and persistence/handover tests.
0.4: fingertip interactions and optional controllers.
0.5: design language.
0.6: one-session navigation and transitions.
0.7+: first two real games and wall-originating room experience.

No physical tests completed. The legacy repository remains unchanged by this initialization.

## v0.2.0-dev — adult wall setup (development branch)
- v0.1 CI install, three unit tests and build passed; original deployment failed (Pages disabled), deployment retry succeeded after owner enabled Pages. Quest launch unverified.
- Add upright wall placed relative to first valid headset pose, green Move, blue Rotate, four yellow corner resize handles and optional purple Snap. Direct hand pinch or target-ray select uses native WebXR events within the SDK session; this is a small placement-specific adapter, not a second XR runtime.
- Opposite corner remains fixed during resize; provisional width 0.6–2.8 m and height 0.4–1.8 m. Snap selects a nearby detected vertical plane whose polygon contains the projected centre, with provisional 0.15 m offset; free placement remains available. Red snap means no suitable plane. Offset, handles and limits are not final.
- No persistent anchor, locked state, full controller UX or games. Do not hand to a child. Adult physical testing needed. Tracking-space reset hides wall; exit and re-enter to set up again.
- CI runs on development pushes; only main deploys. Keep v0.1 published until v0.2 build is checked and ready for adult testing.
- Test: enter AR, pinch each handle (direct and ray), adjust independently, verify fixed corner, release, check rotation and free movement in clear space, snap with and without room permissions; confirm no jump on grip and no manipulation after release or tracking loss. Test session restart. Report failures before expanding scope.

### v0.2 adult-test publication (2026-12-03)
- Development CI run 47135726314 passed: npm install, all 9 unit tests and production build. No headset validation yet.
- Owner requested v0.2 on the same Quest URL; promote the tested development prototype to main for adult testing, not a production release.
- CI now prints resolved SDK and Three.js runtime versions; dependency declaration is @iwsdk/core ^1.0.0 and the Three.js alias super-three 0.185.0. Exact dependency locking remains future work.
- Main publishing and live runtime still need verification after this commit. The previous v0.1 baseline remains in Git history at 0329f329acee0bc3680eb7861d2595d89cc5fe79.

## 2026-12-03 — direction and agent handoff
- Main run 47157059685 passed (9 unit tests, production build, Pages deploy). Resolved IWSDK core 1.2.0 and super-three 0.185.0. Pin core 1.2.0; lockfile still to be generated locally.
- Owner chose to continue with IWSDK, build incrementally and reserve Unity for demonstrated blockers. No further engine evaluation before development.
- Added SDK-first rules, official reference map, local AI setup instructions and cross-agent handoff. No game code modified. No local agent tools installed yet. Next feature is wall lock/persistence after adult v0.2 feedback; see docs/NEXT.md.

## 2026-12-03 — v0.3 adult wall lock and anchor prototype
- Owner reports site works and requests next step; no detailed physical gesture test recorded. Keep IWSDK 1.2.0.
- Checked official SDK XRAnchor and SceneUnderstandingSystem source and scene-understanding guide. The SDK shared anchor auto-restores then creates a new origin anchor if restoration fails; no public native anchor pose/restore status for distinguishing that case. PlayWall requires fail-closed saved-wall recovery, so this one small adapter uses native WebXR createAnchor, requestPersistentHandle, restorePersistentAnchor via the SDK-owned frame/session/reference space. No second renderer/session and no duplicate SDK anchor component. Existing setup controls retained; SDK-first poke interaction is next.
- Lock hides move/rotate/resize/snap. Neutral five-second hold unlocks (provisional, not parental security). Session-only lock explicitly shown when persistence unsupported; physical saved record contains handle and dimensions, never raw tracking-origin position. Restore requires valid non-emulated pose; hide on tracking loss, block on restore timeout or unsafe reset. Explicit adult reset on launch page. Async generation guards prevent stale anchor results crossing sessions.
- Adult test only, no games; persistence support and physical stability are unverified. CI pending at commit. No local Codex or emulator needed to publish. See docs/NEXT.md for test steps.

## v0.3.1 — placement regression fix
- Owner reports unable to move or place wall. v0.3 onStart destructured hit.mode as `mode`, shadowing outer setup/locked state. This rejected move/rotate/resize/snap and lock/unlock even after successful selection. Rename hit mode to interactionMode; retain same SDK-owned XR session and existing placement adapter.
- Add regression tests using actual installWallSetup and fake XR frames for direct pinch, ray movement, rotation, fixed corner resize, and lock blocking further movement. No emulator/physical test in this chat. CI pending. Owner should try green Move first, then corner/rotate/lock. Do not treat this as confirmed headset fix until tested.

## v0.3.2 — real headset interaction recovery and launch
- Owner clarified wall controls never worked in v0.2 either. Prior shadowing fix insufficient. Compared legacy power-wall.html (frame polling of pinch distance and centered launcher) with IWSDK XRInputManager source. SDK explicitly handles trackedSources as well as inputSources and gamepad-less select state. Setup now polls SDK primary select, controller buttons, native event state and tracked hand joints from current render frame, with near-pinch hysteresis only for placement handles. Avoid event-frame pose reads, deduplicate sources and require release after acquisition. This is not a replacement for SDK input; custom near-grab fallback is justified by real-device failures. Add tests for source dedup and pinch threshold. Keep persistence logic intact.
- Provisional closer initial distance 0.85 m (was 1.6), larger handles and hit area, cyan distance button. Centered full launch page, SDK offer once and manual button fallback; browser controls are owned by Quest OS. On-wall diagnostic reports tracking and selected target. Real headset and actual immersive entry unverified. No child testing.

## v0.3.3 — setup ergonomics
- Owner confirmed v0.3.2 wall movement works on physical Quest; lock previously underneath floor for low placement. No confirmed anchor persistence yet.
- Flat labelled controls replace spheres; yellow corner brackets, centred two-row toolbar with Lock in middle and lower row above floor. Minimum centre height .98m is provisional (not a restriction on wall placement). Hold to edit is also kept reachable. Existing grab pipeline preserved. Face me rotates upright toward viewer without translation; Align wall is existing detected-plane snap, 15cm standoff, explicit success/failure. No automatic repositioning or gravity snapping. Alignment requires suitable plane data; Face me is independent of it.
- Added low-wall lock and face-me regression cases; updated old tests to target actual handle positions. CI pending; adult physical test needed. Setup visuals are interim, not finalized art.

## v0.3.4 — restore known physical working setup
- Owner reported no movement on v0.3.3. Automated tests had passed; exact physical failure not established. Reverted setup controller and regression tests to physically confirmed v0.3.2 (ce6c784), preserving original meshes, selection, input polling, and placement math. Only reposition lock/unlock to x=.34m and at least 1m above floor; update layout on placement/anchor pose. Explicit locked-state hold instruction. No change to saved anchor data or hand polling. Defer visual redesign and Face me until verified separately. Added low-wall lock regression. CI pending; real Quest test required.

## SDK-first interaction lab — 2026-12-03
- Owner requested implementation of official SDK interaction patterns after repeated physical failures. Existing v0.3.4 wall source remains unchanged. Separate Vite entry interaction-lab/ contains OneHandGrabbable (move and constrained upright rotation), DistanceGrabbable and PokeInteractable/RayInteractable. Uses SDK Grabbed/Hovered/Pressed, no custom grab logic or storage. No SDK upgrade.
- Added experimental Chromium + official Meta IWER browser test, which drives actual WebXR hand poses and asserts SDK grab/tag and transform changes plus poke press. Dev-only IWER injection eliminated from production; browser CI separate from existing release pipeline so failure does not break existing wall. This is a runtime test, not physical hardware evidence. Initial CI outcomes pending. No local Codex required. Later integrate confirmed SDK path in wall, not before test evidence.

## Wall 01 — single main Quest build
- Owner explicitly requested one adjustable wall on the main URL. Promoted the preview's SDK pinch and poke setup to the root. Added manual turn controls alongside Face Me, and made Set Wall the lock action. Older prototypes remain in Git history and the SDK lab remains for internal diagnostics.
- Set Wall locks immediately. When WebXR supports anchors, the app uses the SDK-owned frame and optional native persistent handle with the existing validated storage format. Did not add another XR session or assume a missing anchor can safely relocate a locked wall. Physical Quest persistence remains unverified.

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
