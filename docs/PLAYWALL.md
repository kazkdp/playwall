# Super Simple Games — PlayWall
Working product specification / decision log (2026-12-03). Read before designing or implementing the next PlayWall. This describes the new product, not requirements to retrofit the legacy experiments.

## Agreed direction
- Fun first. Entertainment for everyone; accessible by design, not a therapy or disability-specific product. Simple controls must not mean shallow gameplay. Rich animations, satisfying feedback, variety and thoughtful levels are encouraged.
- Focus exclusively on PlayWall for now. Tabletop and independent room-scale games are deferred. Super Simple Games and PlayWall are working names.
- One continuous mixed-reality (AR/passthrough) experience. The wall is the home, game selector, stage and origin of every game. The player never leaves the application or learns another menu system. Switch freely between games with clear, consistent direct-touch controls. No prerequisite games, mandatory grinding, crafting, inventories or complicated progression systems.
- Hand tracking first; core play must work without controllers. Controllers may be optional. Adult configures position, orientation, dimensions and play space, locks wall, then hands headset to player. Wall cannot move in player mode. Adult chooses placement with regard to player abilities and surroundings; passthrough stays visible by default, and avoid rewarding forceful strikes. A deliberate ~5-second hold to unlock setup is a proposal, not a finalized lock design.
- Games may live on the surface, protrude from it, or extend into the room. They must originate from the wall naturally and return seamlessly to it. Example: Fluffkin Catch inspired by First Encounters; bubble tool appears from wall, creatures emerge from its portals, gameplay ends and returns to wall. Controller-free interaction must be supported.
- Existing vrtest HTML games are proofs of concept and reference material, not production games to preserve feature-for-feature. Leave them working. Build a new shared framework rather than duplicate code.
- Preferred next prototype: Meta Immersive Web SDK (IWSDK), Three.js and WebXR; validate on Quest before committing to a full migration. Native packaging/store release deferred. Target Meta's supported ages/accounts and applicable platform requirements.
- Collaboration: user leads design and real-headset playtesting; assistant researches, programs and iterates; challenge assumptions rather than agree for approval. Record decisions and blockers. Do not claim physical headset tests were run when they were not.

## Proposed first milestone: Wall foundation, no full games yet
1. New isolated IWSDK project, immersive-ar with hand tracking and scene understanding, one shared XR session.
2. Wall entity with independent width and height in metres, position, orientation, and adult-selectable offset. Move, rotate, corner-resize keeping opposite corner fixed; optional snap to detected wall; free placement fallback if plane data unavailable.
3. Lock state disables all manipulation, hides setup controls, reveals game menu. Distinct deliberate unlock, no accidental moves.
4. Prototype stable spatial anchor, persistence where runtime supports it, saved dimensions/settings; test headset handover, sleep, recenter and reload. If tracking or restoration fails, suspend play and require safe repositioning rather than silently relocate wall.
5. Shared fingertip touch handling; feedback, debounce, tolerances; optional controllers. Test reach, touch, lighting, hand tracking and performance on Quest.
6. Minimal two experiences (one touch tile and one portal/object extending into room) demonstrating menu -> game -> menu without ending XR session. Dispose game-owned objects, sounds, timers and input handlers on exit; wall and settings survive.
7. Only after foundation passes physical testing, decide visual style, polish and individual game designs.

## Open decisions and constraints
- Exact wall visuals, hexagonal styling, default dimensions, layout, menu icon design, setup gestures, persistence across accounts and final unlock duration are not yet agreed.
- SDK spatial features depend on device/browser/runtime permissions; no guarantee of anchor recovery or handover until measured.
- Existing code uses direct WebXR plane detection and a Three.js Group named anchor, not a persistent XRAnchor; wall dimensions stored in localStorage. Reuse the interaction ideas, not necessarily the implementation.
- GitHub Pages can host a built web app; new SDK uses a package/build workflow rather than single standalone HTML files. Preserve the existing published demos while developing separately.

## Setup usability refinement (v0.3.3)
Primary setup controls must be labelled, visually purposeful and accessible even if the wall is placed near the floor. Lock is centred; toolbar is raised if necessary without moving the wall. Wall remains upright during placement, Align wall optionally snaps to detected vertical geometry, and Face me changes yaw only. Keep manual placement available. Final visual style remains open.
