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
