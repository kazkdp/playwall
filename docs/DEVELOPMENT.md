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

## 0.9.0 — floating pod cluster, Stage 1 (branch, waiting for Kas)
- Kas rejected 0.8.0 on Quest: a white blob; home below the floor (wall placed low); Edit tucked into the corner. Kas asked for a plan before building and shared a reference picture and a design discussion with another agent. Agreed direction: the wall floats in the air (no real wall assumed), an organic cluster of different-sized hex pods that come forward (window, drawer and tool pods), empty slots as glowing outlines, home in the cluster, Edit as a small button top right, depth from IBL + darker interiors rather than shadow maps.
- Built: `clusterLayout` (hand-designed slots on a flat-top hex grid, centred and scaled to the wall, 0.06–0.17 m slot radius), `pods.js` (window pod = rounded extruded hex ring with bevelled front, vertex-colour interior shading, back picture with vignette, glow line, invisible SDK press volume at the opening; outline; home pod with hold ring), `previews.js` (one tiny diorama per game), PlaySystem rewritten around pods (ripple away, the pod's picture grows to fill the wall, home pod moves into the play area), Edit above the top-right corner, scene lighting `IBLTexture` room 0.8 + HemisphereLight 0.8 + DirectionalLight 1.4 without shadows. Removed `shelf.js` and the old grid layout.
- Why custom: pods, previews and the layout are app content built from SDK/three.js primitives; there is no SDK component for them. Presses still use PokeInteractable/RayInteractable.
- Checks: 23/23 unit tests (layout inside the wall on five sizes including the limits, no overlaps, size limits, home in the play area), build passes. IWER emulator (hand, index tip pinned): lock; cluster with 7 pods, 4 outlines and home rendered; outline touch counted 1 boop; each of the 7 pods started its game and holding home in the play area returned to the cluster; no page errors. Screenshots from the front, the side and close up show the depth. Not a headset test.
- Follow-up the same day (Kas's refined spec): added the glowing wall outline; replaced the in-cluster home pod with a home tab docked outside the right edge (min 0.85 m above the floor, slides out when a hand is within 20 cm, 1 s hold kept so bumps never exit, no Restart because games are endless); Edit became a cream pencil button. Checks: 23/23 unit tests (tab outside the play area and above the floor limit for four wall heights), build passes, IWER: tab hidden on the hub, tucked during Balloon Pop, slid out (out = 1.00) when the fingertip came near, the hold ring filled and returned home; all 7 games start and return; no page errors. Not a headset test.

## 0.10.0 — sharper rendering, window opening, pull-ring
- Kas on Quest (0.9): everything works and the pod shell is right; wants a better launch animation and better render quality; adopted another AI's pull-ring idea for home (pure eject, no Restart).
- Rendering: `renderer.xr.setFramebufferScaleFactor(1.4)` and `setFoveation(0.3)` before the session (IWSDK creates the renderer with antialias and multiview; it has no config for these). Sharper canvas textures (pod backs 1024 px, backdrops 2048 px, anisotropy 8), more bevel/curve segments, MeshPhysicalMaterial sheen on pods.
- Opening and closing: stencil window (custom because the SDK has no reveal component; uses plain three.js material stencil state, no custom shaders, so DepthOccludable is unaffected). The game is created at the start of the opening and every material in its group is stencil-tested until the window covers the wall.
- Pull-ring: OneHandGrabbable proxy at the socket (same pattern as the wall frame handles); PlaySystem reads its position while Grabbed and poses the visible ring and cord; past 12 cm it goes home; must be released before it can fire again.
- Checks: 23/23 unit tests (ring stays outside the right edge and between 0.85 and 1.4 m for five wall heights), build passes. IWER: window grows from the centre pod and reveals Balloon Pop, rim fades at the wall edge; pinching the ring proxy gave Grabbed, pulling raised pull to 0.08 then fired at 0.12 and returned to the cluster; for all 7 games: open from the pod, ring pull, back to the cluster; no page errors. Clip recorded with `__timeScale`. Not a headset test.

## 0.10.1 — pull-ring: longer pull, bigger ring, easier grab
- Kas on Quest (0.10.0): the pull should be twice as long, the ring a bit bigger, and grabbing it much easier. Kas also asked for a backup point before trying a new wall idea: branch `claude/backup-pod-cluster-0.10.0` at 5e9a12f (the proxy refuses tag pushes and the tags API, so a branch is the backup).
- Changes: `PULL_GO` .12 → .24, `PULL_MAX` .16 → .30, tick every 4 cm (`PULL_TICK`); ring torus .032/.011 → .04/.0135, knob, cord and socket scaled to match, socket moved to 4.5 cm outside the right edge; grab proxy radius .05 → .15 (`GRAB_R`), because the SDK's grab sphere is a fixed 7 cm at the hand; game input ignores hands within 22 cm of the ring (`RING_KEEP`, was 14 cm).
- Checks: 23/23 unit tests, build passes. IWER (hand, index tip pinned, pinch): 0.10.0 grabbed the ring from 0 and 6 cm away but not from 10 cm; 0.10.1 grabs from 0, 10 and 14 cm, not from 18 cm. Pulled 13 cm stays in the game (pull 0.13); pulled 27 cm goes home; released at 15 cm the ring springs back and the game continues; no page errors. Not a headset test.

## 0.11.0 — glass wall: reactor, neon portals, depth behind the glass (merged 2026-12-04, Quest test pending)
- Kas (2026-12-04, with four reference pictures for mood only): the pod graphics weren't as good as hoped; the glass outline of the wall is the best part (crisp, straight lines). Wanted: depth behind the glass, a large hex reactor in the middle opening hex portals into another dimension, hexes as simple elegant neon tubes or glass wire like vrtest's Hex Power, crispness over colour; the reactor is also a placeholder for future how-to-play animations. Backup of the pod wall first: branch `claude/backup-pod-cluster-0.10.0`.
- Built: `src/play/glass-wall.js` (glass pane, dimension, sparks, reactor tunnel, portals, conduits, empty slots; wall outline and pull-ring moved here unchanged), `glassLayout` in `src/wall/hex-layout.js`, PlaySystem rewritten around portals (`buildHub`, `drawHub`, iris `k`, launch/return timelines). `src/play/pods.js` removed. Stencil plan in docs/SDK.md.
- Found in the emulator: the dimension (stencil "not 0") showed outside the wall where the growing game window reached past the glass; fixed by giving the window value 64 and testing the dimension on the low four bits only.
- Checks: 26/26 unit tests (hub inside the wall on six sizes including the limits, no overlaps, reactor biggest and centred, conduits miss other hexes, hub turns on a tall wall, size cap), build passes. IWER: lock shows 7 portals, 5 empty slots and the reactor; all 7 games open from their portals and return with the ring pull; touching an empty slot and the reactor counted boops; no page errors. Screenshots from the front, the left, reactor and portal close-ups, and a clip (walk past for parallax, open Balloon Pop, pull home). One clip frame was captured blank white by the emulator at the moment a game is created (heavy canvas work in one frame); dropped from the clip; watch for a hitch there on Quest. Not a headset test.

## 0.12.0 — glass wall round 1: eye level, seamless conduits, energy wave, light glass
- Kas on Quest (2026-12-04 12:29): 0.11 works and is much better. Asked for: depth that adapts to eye level on a large wall (bottom portals needed crouching), light glass instead of dark, complete conduit paths instead of "arrows", and a slower select where an energy wave travels from the core into the chosen portal. Concept locked: talk first before changes. Kas said "go" on the round-1 plan (12:33).
- Eye level: a shear about the glass plane (`lean`, `shearMatrix` in PlaySystem) applied to each portal's world group and the reactor tunnel, from `player.head` in wall space. Kept slope s / (1 + |s| / 0.4), eye distance clamped to 25 cm, slope to 3. Masks and tubes stay put. Custom on purpose: the SDK has no off-axis portal.
- Conduits are continuous strips edge to edge (`conduit`); `chargePath` builds each game's energy path (lines along its conduit chain, arcs round portals it passes, a wrap round its own tube) with per-vertex distance so the wave can fill, drain or pulse. One draw call per path; vertex alphas update only while it is visible.
- Glass tones `dark`/`smoke`/`clear` with shade bands and hex-shaped smoked rims (first try with round soft halos looked smudgy and was replaced). Stencil refs changed: glass 1, reactor 2, portals 3+, window 64; the dimension tests the low five bits (`BEHIND = 0x1f`).
- Layout takes any number of games (16 slots); wires chain round blocking hexes. Room-game hook (`room: true`).
- Checks: 27/27 unit tests (13 layout tests rewritten for slots, wires and counts 1-16), build passes. IWER: all 7 games open from their portals and go home with the ring (waiting for each phase), a game flagged as a room game in dev opens with the glass faded and only its portal open and returns to the hub, empty slot and reactor boops, no page errors. Screenshots of the three tones over a simulated room (a CSS background behind the transparent canvas; not real passthrough), eye-level on/off pairs from 60 cm above and 55 cm below, launch frames and a clip. Not a headset test.
- Kas picked light smoked glass from the screenshots (decision card, 2026-12-04 13:13); `GLASS_TONE = 'smoke'`, merged live.
## Ported vrtest games: Fluffkin Catch, Hex Power (2026-12-04)
- Kas: port all old vrtest games except the Gemini one, skip ones that aren't worth it; Fluffkin is a must. Kas's final list after review: port Fluffkin Catch, Hex Power (plus three games removed later, see below); skip Magic Paint, Power Path, Piano Arcade, Simon Wall, Colour Call, Join the Stars, Shape Sorter, Bubble Pop, Riftlings.
- Approach: game logic and procedural art only; vrtest's per-file "Play Lab kit" (hands, grab, buttons, room scan) is replaced by the PlayWall game contract. Meta dropped: sticker book, catcher levels, settings, timers, scores, goal bars, stars. vrtest is untouched.
- Hex Power uses `src/games/hexkit.js` (board, touch, sockets, backdrop, reactor without text, sounds). `legacyStage` reuses the old coordinates via a rotated, scaled group. three r185's `vColor` is a vec4: the instanced emissive patch uses `vColor.rgb`.
- Custom code (reason): Fluffkin bubble aim works from the `hands` grip points and select state, because game modules have no ECS entities (same as Throw!). Head pose for Fluffkin comes from the camera passed to `onBeforeRender`.
- Checks: 26/26 unit tests, build passes. IWER: Fluffkin holes open, creatures land on the floor in front of the wall, real pinch shots caught 2 of 4, filling the jar ran the party and reset twice. Hex Power: 8 pokes docked 8/10. Ring pull returns home from every game. Not a headset test.

## 0.12.1 — fixes from Kas's Quest test of 0.12
- Kas (Quest, 13:41): launching Fluffkin left the little preview Fluffkin floating in the portal over the game; up close and looking down, the smoked glass fill slid back and showed a second edge; the tall layout is fine. Kas also asked for honest thoughts on the launch feeling layered and fake and the reactor's empty middle (proposal sent separately, no change yet).
- Fixes: PlaySystem hides the chosen portal's preview toys (`inside`) once a room game is created and shows them again when it ends (and on unlock). glassPane puts the smoke tint on a pane-shaped sheet at the glass (stencil = glass only, renderOrder 2) instead of the 1 m plane; the 1 m dark plane is now width/height + 10 m.
- Checks: 27/27 unit tests, build. IWER: Fluffkin opens with no preview toy left in its portal and goes home with the ring; steep look down from 22 cm shows a single glass edge; no page errors. Not a headset test. Save point: branch `claude/backup-before-0.12.1`.

## 0.16.1 — glove v2: bigger, better designed, the wall's look
- Why: Kas on Quest (2026-12-04 19:36): the glove that comes out of the wall "needs to be a little bit bigger and a little better designed with the same theme in mind".
- What (src/play/tools.js): the toy glove rebuilt at ~17 cm (fabric sheen, curled two-segment fingers with glowing tips, rolled cream cuff with rings in the game's colour, a little reactor on the back of the hand: dark hex plate, neon hex, glass dome, beating core) and scaled to the reactor in `toolWell`. Worn glove: stronger game colour, puffier, cuff swell with a neon band, glowing fingertips from the SDK model's skin weights (bones `*-phalanx-distal` and `*-tip`), rim light, and the little reactor on the `middle-finger-metacarpal` bone. The glove's geometry is a new BufferGeometry sharing the SDK's attribute buffers plus our own `tipW`; on removal only `tipW` is freed (shared attributes are detached first, so the SDK hand's buffers stay).
- Emulator with the real hand model: the SDK loads `generic-hand/{left,right}.glb` from cdn.jsdelivr.net (blocked here). Fetch `@webxr-input-profiles/assets` from the npm registry into /tmp (not the repo) and serve the two files with Playwright `page.route(/generic-hand\/(left|right)\.glb/, ...)`. Then `visualAdapters.hand[side].visual.model` exists in IWER and the glove can be looked at. Found: WebXR joint frames hold in the model (-z to the fingertips, +y out of the back of the hand; the proximal joint sits at (0, 0, -0.062) in the metacarpal's frame).
- Checks: 27/27 unit tests, build. IWER with the real hand: the toy shows in the core and floats out; reaching in puts the glove on the right hand (tip weights on 245 of 1360 vertices, little reactor on the bone 2.25 cm above the joint, on the glove's surface), the game opens, `hands` marks the glove; going home removes the glove mesh and the little reactor; tool.cjs flow without a hand model still passes (no glove, game starts), Balloon Pop still launches straight away; no page errors. Not a headset test. Save point: branch `claude/backup-before-0.16.1`.

## 0.16.0 — reactor tool well: reach in for your tool
- Why: Kas (2026-12-04 19:08) asked whether the empty reactor could hand out each game's tool: select the game, the first half of the launch runs, the tool appears in the core, you physically put your hand in and it becomes the tool (a glove for Fluffkin, a net for a future butterfly game), pulling out starts the game, and the tool goes when the game ends. Claude found it feasible and recommended starting with Fluffkin's glove; Kas: "do it".
- What: `tool` on a game definition; PlaySystem `toolWell` (hold the launch at 0.95 s, show the tool in `reactor.screen`, reach-in test, float-out fallback at 7 s, auto at 16 s), `equip`, `toolOut`, `updateWorn`; `src/play/tools.js` (`toolModel`, `wearGlove`). `create()` gets `tool`, hands entries get `tool`. Fluffkin: `tool: 'glove'` (the Fluffkin thread agreed via the coordinator).
- Custom on purpose: IWSDK 1.2.0 has no tool or hand-skinning system. The glove only adds a mesh next to the SDK's hand mesh (shared skeleton and geometry, own material); it never changes the SDK's own.
- Checks: 27/27 unit tests, build. IWER: Fluffkin's launch holds with the glove in the core; a fingertip near the core lifts it; reaching through the glass puts it on the right hand (`worn`), pulling out opens the game, `hands` marks the right hand `tool: 'glove'`; going home takes it off; with no reach it floats out after 7 s and a touch puts it on; Balloon Pop (no tool) still launches straight away; no page errors. The SDK hand model loads from cdn.jsdelivr.net, blocked here, so the glove itself was checked only on a stand-in skinned mesh (0.16.1 serves the model locally instead). Not a headset test. Save point: branch `claude/backup-before-0.16`.

## 0.15.0 — more leaks: whizzers, sooner and more often
- Why: Kas on Quest (2026-12-04 17:51): the 0.14 launch works, but leaks every 18-35 s meant nothing happened while you were at the wall; the paper planes looked best and things like them should whiz out and fly off behind you; some can float.
- What: leaks.js handles several leaks at once (`count`, `floaters`, `list`; `update` returns a list of events). Whizzers fly a cubic Bezier from their portal past the player (beside or over the head) to behind them and shrink away; floaters as before. Every leak is tinted in its world's colour. play-system: first leak after 1.2 s, then every 2.5-5.5 s, up to 5 out, one floater, paper-plane flocks; the leak pulse runs at double speed.
- Checks: 27/27 unit tests, build. IWER: first leak 1.65 s after the hub opened; over 25 s paper planes, an aeroplane and fireflies came out, up to 2 at once (the emulator runs slowly); whizzers never closer than 0.54 m to the eye and reached 2.84 m from the wall (eye at 1.1 m); every kind forced on demand came out and ended (whizzers vanish, floaters go home); a touched comet pops; starting a game with 2 out cleared them and the game opened; the next leak came 1.8 s after coming home; no page errors. Not a headset test. Save point: branch `claude/backup-before-0.15`.

## 0.14.0 — living wall, part 2: the launch as a physical event
- Why: Kas on Quest (2026-12-04 13:41) found the 0.12 launch "layered and fake... not fluid or colourful or interesting enough" and wants the wall to feel alive with the games connected. Plan agreed with Kas before 0.13; "go for the next" at 14:24.
- What: one continuous launch of ~2 s (press dip and game colour, heartbeat and energy down the conduits, every other world pulled into the chosen one, the portal lifting out of the glass as a glowing hex box, then the game unfolding across the wall as a honeycomb of hinged hex tiles); the return reverses it. Hovered portals glow in their colour and their world rises to meet the finger. New in glass-wall.js: `liftFrame`, `honeycomb`; portal tubes are coloured through their materials so they can tint. play-system.js: `animateLaunch`, `animateReturn`, `unfold`, `toPlaying`, `toMenu`; the growing hex window is gone.
- Stencil: the honeycomb's tile masks write WINDOW_REF only on the glass (Less test on the low five bits), and the tile rims only draw where the stencil is non-zero, so nothing spills past the wall's rounded edge. The lifted portal's mask draws after the tiles so the box stays in front of the game while it is out.
- Checks: 27/27 unit tests, build. IWER: all 12 games launch (press to playing ~2.1 s) and come home (~1.8 s), every portal back in its exact place afterwards; Fluffkin (room game) launches and returns; light-glass ghost hexes fixed; the first rim version lit the whole honeycomb at once (a white grid over the game), now a thin band at the wavefront; no page errors. Not a headset test. Save point: branch `claude/backup-before-0.14`.

## 0.13.0 — living wall, part 1: leaks, heartbeat, smaller reactor
- Kas on Quest (13:41): the launch feels "layered and fake", not fluid or colourful; the wall should feel like a live, breathing thing with interconnected games; the big empty reactor is "meh"; idea: tiny things leaking out of the other dimension into the room (aeroplane, hot-air balloon, butterflies). Claude agreed the launch is a flat, serial, monochrome screen transition and proposed: leaks tied to each game, a physical launch, a smaller beating reactor, spatial sound and touch ripples. Kas chose "Leaks first" (13:51).
- Built: `src/play/leaks.js` (procedural toys, steering flight in a room box from the wall size, floor height and eye, touch reactions with a cooldown, quiet synth voices through three PositionalAudio on the SDK AudioListener); PlaySystem `updateLeaks` (schedule, delivery pulse, recall on launch, stop when a wall game covers the wall), `ripple`/`drawRipples` (neon hex ripples), heartbeat in `drawHub`, glass touch ripples in `boop`; `chargePath` tint; REACTOR size 1.25.
- Custom on purpose: the SDK has no flying ambient props; its AudioSource needs audio files, so the toys use synthesised WebAudio nodes on the SDK's own listener.
- Checks: 27/27 unit tests, build. IWER: every toy comes out (aeroplane, hot-air balloon, butterflies, comet, paper plane, fireflies), flies, reacts to a fingertip and goes home; a butterfly that perched once kept re-perching on a still finger (fixed with a 2 s cooldown); starting a game with a leak out calls it home and the game opens; going home works; a touch on bare glass makes one ripple; no page errors. Not a headset test. Save point: branch `claude/backup-before-0.13`.

## Fluffkin rebuild, step 1 — mochi creature and push-to-blow
- Audit (no code): Fluffkin already used the SDK's hands, hand models and select state through PlaySystem. Hand-rolled and worth swapping: the shoulder-ray aim (SDK `raySpaces`), the head read through `onBeforeRender` (`player.head`, later). Worth adding later: scene understanding (real floor and furniture), depth occlusion, positional audio with sound files. Kept custom: creature behaviour, bubble flight and catch sweep (scripted floaty motion beats Havok here), shaders, particles.
- Kas (2026-12-04): new look: squat mochi, big eyes, soot-sprite arms that are long and expressive, tiny stubby feet; fun and mischief, not "calm". A pinch is hard for some children and the dotted aim line feels wrong; bubbles stay the catch mechanic; controllers are fine.
- Built: `fluffkin-model.js` rewritten (see NEXT.md). `fluffkin.js`: push-to-blow for hands, trigger for controllers along the SDK ray, aim assist for pushes, wave/beg/cheeky/flail/cling poses wired to the creature states, creatures free their arm geometry when removed. `play-system.js` (agreed with the wall thread via the coordinator): `hands` entries gain `hand` and `dir`, additive only.
- Custom on purpose: the push gesture (the SDK has no gesture for it; it is hand velocity along the shoulder-to-hand line, > 0.7 m/s, re-armed when the hand slows); arms as curves rewritten each frame (no bones or model files, four draw calls per creature).
- Checks: unit tests and build pass. IWER (hands): locked the wall, opened Fluffkin, creatures came out and played; holding a hand up then pushing 30 cm in 0.18 s sent a bubble that caught a Fluffkin; a slow 12 cm move sent none. IWER (controllers): `hand: false`, `dir` (0, 0, -1); a trigger tap and hold sent bubbles. Close-up emulator views checked by Claude for the look (eyes, lids, wink, arms); no page errors. Not a headset test.

## Fluffkin rebuild, step 2 — creature design, energy orbs, portal, furniture
- Kas on Quest (14:31): the eyes look like they're popping out, the creatures read more like balls than creatures (the main concern), the arms should be blacker, and the shot has no feel and gets lost in the room (suggested: a distinct round energy blast that turns into a bubble on hit). Kas asked for a long list, built end to end, while away.
- Built: see NEXT.md (step 2). Custom on purpose: orb flight and the catch sweep (scripted, not Havok, for predictable, generous catches); the creature model and its curve-built arms (no model files); the push gesture.
- SDK used: scene understanding for furniture (`sceneUnderstanding` feature, XRMesh), PositionalAudio on the SDK listener, `player.head`, controller haptics through the SDK input source.
- Checks: 27/27 unit tests and build pass. IWER (hands): the room portal is used (Fluffkins pour from it, 5 voices attached); aimed palm pushes at idle Fluffkins caught 3 of 4 targets; a slow move fired nothing. IWER (controller): a trigger tap sent an orb. Furniture: IWER has no room meshes (`furniture()` returned [] without errors); with a fake table (45 cm) and sofa (42 cm) injected, up to 4 Fluffkins were on them at once, and 'wall art' was ignored. Close-up views checked by Claude for the look. No page errors. Not a headset test.

## Fluffkin palm orbs — open palm makes orbs, grab and throw, fist then burst
- Kas (18:04, after step 2 worked on Quest): off hand held out flat makes an unlimited, colour-changing energy ball that stays there; grab it with the other hand and throw it; also fist then burst. Built as described in NEXT.md.
- Custom on purpose: IWSDK 1.2.0 has pinch, poke and microgestures but no fist, open-palm or throw gesture, so `src/play/hand-shape.js` reads finger curl and palm direction from the joint matrices the SDK hand adapter already fills each frame (`XRHandVisualAdapter.jointTransforms`, grip-relative). The throw uses the grip speed PlaySystem already measures. Orbs stay scripted (no Havok), as before.
- Checks: 27/27 unit tests and build pass. IWER hand poses: open palm up curl 0 / normal up; palm down normal down; fist curl 1; 'grip' 0.41. In the game: palm up made a palm orb; the other hand closing on it took it and the palm grew a new one within 0.8 s; a fast forward swing then open threw it (1 shot); a still open fizzled (no shot); a 1.7 s fist then open burst three orbs, and one caught a Fluffkin. No page errors. Not a headset test.

## Fluffkin round 3 — wiggle spray, bubble gun, small Fluffkins in crowds
- Kas on Quest (18:25): grabbing the orb off the other palm is not fun (removed). Wiggling fingers fired (by accident: pinches and fist bursts) and was fun, so it is now a proper spray. The charging hum sounded off. Asked for smaller Fluffkins with same-size hands so there can be many, no piles when they land, holding hands and running together, climbing the wall, and a pulsing reactor bubble gun over the controller.
- Built: see NEXT.md (round 3). Custom: wiggle detection from the joint curls (no SDK gesture); the gun is simple shapes (no model files, nothing to license). PlaySystem change is additive: games may set `hidesControllers`; PlaySystem hides the SDK controller model's child meshes (not the model, so the tracking check still sees it) and restores them on endGame.
- Checks: 27/27 unit tests and build pass. IWER: still open hand 0 shots; 2 s of alternating finger wiggle 20 shots; a 1.6 s fist then open exactly 3 (no stray spray); controller shows the gun (SDK model hidden), trigger charge reaches full and fires; 24 Fluffkins out at once; up to 4 holding hands; climbers on the glass; no page errors. Not a headset test.


## Tug-o-War step 1 — the rope pull
- Kas picked Tug-o-War in the ideas thread; the design (project file game-ideas/tug-o-war-design.md) says to build the rope pull first and let Kas feel it on Quest before anything else. Built as described in NEXT.md. Uses the game's own portal (the random-portal question is open). No PlaySystem or wall changes; registered in `src/games/index.js` with a preview.
- Custom on purpose: IWSDK 1.2.0 physics has no joints or rope (checked `@iwsdk/core/dist/physics`), so the rope is a verlet chain; grabbing uses PlaySystem's `hands` (select state) and `shape.curl` for fists.
- Checks: unit tests and build pass. IWER (hands, `fist`/`open` poses pinned at the grip): launched from its portal; the knot floated at 1.30 m above the floor, 47 cm out; a fist on the knot grabbed it; ten alternating 30 cm strokes, each hand grabbing the rope where the other had started, gave 0.17-0.25 m of progress per stroke; the floor pile grew to 1.2 m; the pop came on the 10th stroke and a new rope emerged 3.6 s later. No page errors. Not a headset test.

## Fluffkin round 4 — two-minute round with a count, energy catch, straight shots
- Kas on Quest (19:03, small room, no room setup): Fluffkins bunched near the wall and never went behind it or round the play space; the wiggle kept firing after stopping, fired a lot, and homed in like a magnet, so everything was caught in seconds; a power-up charge sometimes appeared by the head (remove all hand power-ups); the bubble catch didn't suit the spray, so turn them into floating energy particles that go into the jar, tiny inside; the game reset too soon (jar full at 18). Rule change: counts and timers are fine; asked for a count and a 2-minute timer, First Encounters style.
- Built: see NEXT.md (round 4). The best count is kept in localStorage on the headset only (no network). Bubble shader and bubble code removed.
- Checks: 27/27 unit tests and build pass. IWER: wiggle 12 shots in 2 s, 2 in the first 0.4 s after stopping, then none; a held fist shows nothing and fires nothing; a catch made 14 motes, the count went up at once and a mini landed in the jar ~2 s later; idle Fluffkins spread round the player, one behind the wall; with the clock set to 2 s the round ended, 15 Fluffkins went home within 3 s, the jar kept its catch; an orb into the jar started a new round (2:00, count 0, jar emptied). No page errors. Not a headset test.

## Fluffkin and the reactor glove
- The wall's tool well (PR 24) puts a glove on the hand that takes the tool. In Fluffkin that hand's wiggle spray is a little stronger (brighter fizz, more sparks, ~20% more and slightly bigger orbs); both hands still shoot. Checks: 27/27 tests and build pass; IWER: the game starts through the tool well, `tool` reaches create() ({kind:'glove', side}), the gloved hand entry carries `tool: 'glove'`, wiggle 13 shots in 2 s, round end and replay unchanged, no page errors. Not a headset test.

## Fluffkin round 5 — streaks, splitting big ones, better hits, slow start
- Kas (19:36): liked combo streaks and the rare big one that splits; the hit animation should be better (First Encounters as reference); start slow and bring more out later; the glove is the wall thread's (passed on). Asked whether they should still be called Fluffkins (decision card posted).
- Checks: 27/27 tests and build pass. IWER: 0 out at start, 3 after 6 s; three quick catches made a x3 streak (count 3), which ended after 3.5 s; a forced big one split into three (4 -> 7 out); no page errors. Not a headset test.

## Renamed to Flumpkins
- Kas chose "Flumpkins" (19:56). Title is now Flumpkin Catch; comments say Flumpkin. File names, function names, the game id `fluff` and the best-count key are unchanged on purpose.
## Tug-o-War round 2 — the other side pulls back
- Kas on Quest (19:26) after step 1: rope too thin (a string), let-go point stuck in the air, should poke out of the portal like the pull-string and drop when let go; slow the rope when the other side pulls; colours and creatures; two-handed pulling must not hit a limit. Kas asked to build the rest of the mechanics.
- Resistance: the rope follows a fraction of the hand (control/display ratio below 1, the known pseudo-haptic weight trick) and visibly slides through the fist, plus telegraphed short yanks; no force feedback exists for hands. Custom because IWSDK 1.2.0 has no rope or joints.
- Stencil: the creature inside uses the portal's own stencil value (`PORTAL_REF(index of the game)`, read-only import from glass-wall.js), so nothing in the play system changed. fluffkin-model.js gained an additive `grip` option (both mittens on one point).
- Checks: 27/27 unit tests, build. IWER hands run as in NEXT.md: rounds, yanks, pop, tumble, dizzy, helpers and party all ran; no page errors. Not a headset test.

## Tug-o-War retired
- Kas (21:10, after testing round 2 on Quest): not fun, retire it. Removed `src/games/tug.js` and its entry in `src/games/index.js`; the other portals move up one slot. The additive `grip` option in fluffkin-model.js stays (unused, harmless). Save point: branch `claude/backup-before-retire-tug`.

## Little Garden, Hex Crush and Hex Match removed
- Kas (21:15): remove them and every remnant. Deleted `garden.js`, `hexcrush.js`, `hexmatch.js` and their entries in `src/games/index.js` (their previews lived in their own files); removed `hexkit.js` helpers only they used (VIBE colours, note scale, flip/boom/chord/note sounds, neon backdrop, instanced hexes, rainbow frame, small maths helpers). Hex Power is unchanged. Save point: branch `claude/backup-before-remove-hex-garden`. Nine games remain.

## Throw! round 1 — hold and throw on the SDK
- Kas (21:34): no glove, a coloured ball with a little glow; holding and throwing must feel like part of the hand, the aim felt off; use the SDK for the fundamentals. Later: origami paper targets that take the ball's colour and splash, a hard hit bursts the ball, misses bounce.
- Found in IWSDK 1.2.0: Havok physics (bundled), `PhysicsSystem` holds SDK-grabbed bodies kinematically and releases them with a 50 ms smoothed, 10 m/s capped hand velocity. Its grab only works on pinch/squeeze inside a 7 cm sphere and its release runs only for its own `Grabbed` (GrabSystem strips a hand-added `Grabbed`), so the hold is ours and the release uses the same estimator, then `PhysicsManipulation` sets the velocity. No contact events, so hits are tested in the game.
- Built as described in NEXT.md. Also fixed `recall` in leaks.js: a whizzer still in its `out` phase had no path, so a game started at that moment threw in `bezier` every frame and the launch never finished (seen in the emulator).
- Checks: 27/27 unit tests and build pass (Havok WASM and the physics worker are in dist). IWER (hands, grip pinned, `open`/`fist` poses): a ball appeared on each open hand; fist gripped it (curl 1); a slow open kept it; fast swings with an open at the end threw it: 4 of 4 aimed throws hit in the first run (2 hard hits burst, 2 bounced), in a second run 2 of 4 (the misses were 14 cm low, gravity); 3 throws at empty wall bounced off the wall, fell, bounced on the floor and rolled; rolling balls faded. No page errors. Not a headset test.

## Throw! round 2 — origami, paint, room planes, the round
- Kas (21:53): finish the game with everything discussed (ball from the reactor without a glove, origami targets that take the ball's colour and splash, hard hits burst, misses bounce, paper planes, 2-minute round with a count) plus anything else worth trying. Built as described in NEXT.md.
- Custom on purpose: origami toys are procedural (a few flat-shaded triangles each; no asset files or licences); paper falling is scripted flutter, not physics (rigid bodies fall like stones); room planes are scripted paths. Additive wall changes: `ballToy` and `tool: 'ball'` in tools.js; `equip` only puts a glove on for `tool: 'glove'`.
- Checks: 27/27 unit tests and build pass. IWER (hands): the game opened after the ball tool (auto-equip); 5 aimed throws hit 4-5 toys (misses were on moving toys), +1 each, toys painted, fell and faded, new toys unfolded; a room plane hit for +3 (one run; in a second run the test's throw at it didn't release); round end ran the finale (all toys and the plane painted and fell); a ball on the wall afterwards started a new round (count 0, 2:00 running, paint cleared). Close-up emulator views checked by Claude for the look (crane, frog, boat, plane read as origami; frog redone once). No page errors. Not a headset test.

## Games boxed up, auto-merge (2026-12-04)
- Kas (22:21) agreed: one self-contained folder per game, game code loaded lazily, and no more merge step for Kas. Built as described in NEXT.md; no behaviour change intended.
- Why lazy: the wall starts with only the light metadata and previews; each game.js is its own chunk. Loading starts as a hand comes near a portal, so it is normally ready before the pop (1 s after the press).
- Auto-merge decision: Claude's own merge calls are stopped by the session's safety check, so Kas had to confirm every merge although the standing rule is "when done and checked, just merge". A `workflow_run` workflow merges instead, only for same-repo `claude/*` branches by kazkdp, at the exact commit CI passed, skipping drafts and `hold`. GitHub's built-in auto-merge was not used: it needs a branch protection rule plus someone enabling it per PR, which is again a merge call.

## Flumpkins get the Kiln-Sprite look (2026-12-05)
- Kas made a new creature with another AI (Meshy 7.5, browser-optimised): `kiln_body.glb` (armless stone body, empty eye sockets, white cracks and crystals) and `kiln_hand.glb` (one three-fingered pebble hand). Swapped in for the procedural gummy Flumpkin; game behaviour unchanged. Save point: branch `claude/backup-before-kiln-sprite` (main b52f572).
- Loaded through the SDK's `AssetManager.loadGLTF` (no custom loader). The model module (`fluffkin-model.js`) keeps its API (`makeFluffkin`, `animateFluffkin`, moods, `hold`/`grip`/`climb`/`cling`...), so game.js did not change. Creatures made before the model has loaded get their stone parts when it arrives; if loading fails they become plain pebbles so the game still runs.
- Glow: `tools/kiln-glow-mask.py` baked the pure-white crack/crystal pixels into an `emissiveTexture` and darkened them in the albedo; at runtime `emissive` = the creature's colour. Each active creature has its own clone of its colour's material (same shader program, so no extra compiles) so its cracks breathe, brighten when happy or cheeky and flash when startled. Jar minis share one material per colour.
- LOD: `tools/kiln-lods.mjs` (glTF-Transform + meshoptimizer) added two simplified copies of the body to the GLB: `mid` (3.5k tris, a `THREE.LOD` level past 0.9 m) and `lite` (1.5k, the jar minis). File 843 kB body + 80 kB hand.
- Eyes: dark wet-glossy spheres (roughness 0.05) seated in the sockets; a small glowing ring in the creature's colour per eye turns to look; blink/squint by squashing both eyes. No mouth (the model has none). Hands: Rayman-style floating hands (the hand model mirrored for the left), sprung to the same poses as the old mitten arms (rest at the side with a bob, cheer, wave, beg, hands to cheeks, climb/cling palms on the glass, holding a buddy's hand), turned per pose and tipped by their own lag.
- Scale: model 2 r tall (12.4 cm at the normal r = 6.2 cm), hands 3.9 cm (x1.3 of the model) and a little bigger on the small ones.
- Draw calls: 6 per creature (body, eyes, 2 irises, 2 hands), 2 per jar mini.

## Kiln-Sprite round 2 (Kas on Quest, 2026-12-05 10:59)
- Kas: hands much closer to the body with a tiny gap and less sticking out; the eyes looked wrong (no glow in the eyes); the body glow can be much stronger; some should pulse.
- Hands: model x1.0 (was x1.3), resting palm-in against the body's widest part with a 5 mm-ish gap (`SIDE`, from the measured half-width), every pose pulled in towards the body.
- Eyes: the glowing iris rings are gone. Dark glossy beads with stone eyelids (two caps, one draw call each, replacing the rings) that blink (sometimes twice), squint when happy, one lid down when cheeky, open wide when startled or flying, lift on the side it looks towards.
- Glow: the baked mask now has a soft halo round each crack (`tools/kiln-glow-mask.py`), and emissiveIntensity is ~3 (was 1.5; no tone mapping, so the halo saturates into thick bright cracks). About 40% of Flumpkins have a heartbeat pulse (double beat), the rest breathe; happy, cheeky, startled and flying blaze brighter.

## Flumpkin round 3: emotions, energy jar, chips, chain reaction (Kas, 2026-12-05 11:17)
- Kas: "implement all" of the pitched ideas; no dust (AR), but tiny glowing stone chips in the creature's colour ("energy stuck inside a rock creature").
- Energy jar (replaces the tiny Flumpkins in the jar): the last mote of a catch is a big bright ball in the creature's colour; it lands in the jar as a swirling ball (white-hot core + additive halo, two instanced meshes, max 40). A glow sprite inside the jar grows and takes on the colours caught. Round end: the balls shoot out one by one and burst as fireworks (replaces the confetti). `api.balls`, `api.lantern`.
- Stone chips: two instanced meshes (glowing in the creature's colour / plain stone), tumble, one bounce on the floor, shrink away. On a hit (crack), on the pop (big burst), on hard landings, and a few sparks when one dodges or jumps away.
- Peekaboo: an orb flying close makes ~60% of idle ones cover their eyes; one hand slides aside now and then to peek (`opts.peek`).
- Notice you: within ~55 cm of your hand or controller the cracks brighten (`opts.near`), it turns to your hand and tilts its head (`opts.tilt`); a dozer wakes up with a start.
- Fidgets: 22% of landings become a 2.5-4 s rest with a clap (soft clap sound), a head scratch, or (far from you) a doze: lids shut, slow nod, dim glow. Any orb nearby ends it.
- Chain reaction: catching a heartbeat pulser sends a ring shockwave; Flumpkins within 55 cm are dazed for 2-3 s (sway, droopy hands, half lids, flickering glow, stars round the head) and stand still, easy to catch.
- Not done: hiding behind real furniture. In passthrough a Flumpkin "behind" a sofa still draws on top of it unless the SDK's depth occlusion is on (`DepthSensingSystem` + `DepthOccludable`, depth-sensing session feature). That touches the whole app and every creature would need its own ECS entity, so it is a separate step with its own save point.

## Flumpkin round 4: energy collector, 60 s round, bigger Flumpkins, steadier hand aim (Kas, 2026-12-05 12:57)
- Energy collector (`src/games/fluffkin/energy-collector.js`) replaces the jar and its energy balls. A dark stone hex plinth with a glowing ring, a glass tube (r 3.8 cm, 30 cm, x1.35 on the wall) with marks at 25/50/75%, and a stone cap. Inside, liquid light (one ShaderMaterial: a gradient in the level's colours, swirling bands, rising bubbles, a wobbling bright surface) springs up as each catch's motes pour in. Each point is 5% (a normal catch 5%, a golden one 15%, +5% on a x5 streak). At 100% it overcharges: a flash, a cheer, "100%!", a level light on the plinth, and the tube fills again in the next level's colours. The board shows the energy % (the score) and the best (localStorage key `playwall.fluffkin.energy`). Round-end fireworks use the level colours. About 10 draw calls.
- Round: 60 s (was 2 min; reading of Kas's "reduce the countdown massively at the start" = the round timer). The rush is the last 12 s. Waves: 3-6 per wave every 6-3 s, 7 in the rush; at most 5-12 on the floor (14 in the rush).
- Size: every Flumpkin is the old big one's size (r 0.143, limb 1.1). The big variant and its split are removed. Spacing (SEP 0.36, buddy gap 0.27) and the hit radius (1.1 x r) follow.
- Hand firing (Kas: shots "land all over the place"): aim is the SDK's own pointing ray for the hand (`hands[i].dir`, the same ray as the system pointer), smoothed so wiggling fingers can't shake it; the palm's facing no longer steers. Shots leave a knot of light 8 cm in front of the hand in a tight stream (spread 0.012, two lanes a finger apart that close up on the aim line), 1.2x faster and with a third of the gravity. A ring marks the Flumpkin the stream will reach (the controller guide's predicted path, no dotted line); it only shows and never steers. Controllers unchanged.
- Emulator-checked only (no errors, collector fills and resets, orbs fly flat). Save point: branch `claude/backup-before-flumpkin-round4`.

## 2026-12-05 — Throw! round 3A: fundamentals
- Kas on Quest (13:42): ball not on the palm after putting the game down and coming back (sometimes near the head); both palms always full so a fallen ball can't be picked up; doesn't like the bounce: bounce on the floor, splat on any other surface; the splash must be very satisfying. Agreed with Kas and the coordinator to work in rounds A-D (see NEXT.md).
- SDK audit of Throw!: matches the IWSDK 1.2.0 physics guidance (agent-guidance iwsdk-physics); no code mismatches. Fixed an outdated path in SDK.md.
- Cause of the palm bug (most likely): the game read the wall's world transform once at start; a re-anchor after the headset sleeps moves the wall. Fixed by checking every frame (`syncFrame`). Physical confirmation pending.
- Checks: unit tests, build, IWER (see NEXT.md). Not a headset test.

## Flumpkin: the Kiln Core collector and a one-motion catch (Kas, 2026-12-05 13:38)
- Kas: the collector felt like "a see-through second-hand thought"; it is the centrepiece, so it must look beautiful. The catch felt disjointed ("circular things come around them, then they disperse"); wanted: hit, disperse into energy, energy flows into the tube.
- Kiln Core (`energy-collector.js`, rewritten): in the Flumpkins' own style. Two-tier carved hex stone plinth (LatheGeometry, flat shaded) with a glowing seam; stone collars hold thick glass (fresnel rims tinted in the level colour, env reflections, two highlights); liquid light inside (level gradient, twisting streaks, bubbles, a bright core, a band under the surface) with a swirling surface disc; three carved stone ribs (none straight in front) whose glowing inlays fill with the liquid, notches at 25/50/75%, a pulse runs up them as energy arrives; a ring of light rides the level; five stone chips orbit; a stone crown with a swirling intake vortex and a floating crystal with its own ring. All stone uses one MeshStandardMaterial with a procedural Voronoi crack glow (onBeforeCompile, masked so only some edges crack) that brightens as it fills. Gems in the plinth light one per 100%; a shockwave ring runs out from the base on each new level. About 17 small draw calls.
- Catch (`updateCapture`, `spawnMotes`, `updateMotes`): no ring flashes anywhere (hit, pulser shockwave, level-up). Hit = a compact punch of light where the orb struck; a 0.06 s freeze; 0.38 s charge (it lifts 7 cm, shivers harder, swells 16%, cracks blaze and go white-hot via `opts.charge` in the model, stone flakes pop off); then the shell bursts into chips and 24 motes (30 golden) pour out as one ribbon (shared bend, staggered starts) that accelerates into the intake vortex. Each mote brings its share of the catch's %, so the liquid rises as the ribbon lands; the last, biggest mote plops.
- Emulator-checked only. Save point: branch `claude/backup-before-flumpkin-collector` (main f3ea749).

## Mushroom Flumpkins and swappable characters (Kas, 2026-12-05 14:06)
- Kas's second Meshy model: an 18 cm mushroom (a stem with eye sockets under a wide cap, white gills underneath), one mesh, 8.5k triangles, 1024 px WebP maps. Everything else in the game stays the same.
- `fluffkin-model.js` now has `CHARACTERS` (kiln, mushroom): model URLs, height, eye socket and eyeball size, body half-width and hand height where hands rest, eyelid colour, and an optional `cap` the hands keep out of (`keepOut`: raised hands go over the cap, others round its rim). The mushroom has no hands of its own, so it uses the Kiln pebble hand in a plain mushroom colour that doesn't glow. Default is `mushroom`; `?flumpkin=kiln` on the page URL brings back the Kiln-Sprite. A new character = GLBs in `models/` (run `tools/kiln-glow-mask.py` and `tools/kiln-lods.mjs`) + one entry.
- Glow: `tools/kiln-glow-mask.py in out underside` bakes the white pixels into the emissive mask only on faces pointing down (the gills), so white UV padding along seams elsewhere stays dark. `models/mushroom_body.glb` = mask + mid (3k) and lite (1.5k) LODs, 994 kB.
- Eyes measured from the mesh: sockets at y 6.9 cm, x +-2.15 cm, 1.5 cm across; eyeballs r 7.8 mm; mushroom-coloured eyelids.
- Emulator-checked only. Save point: branch `claude/backup-before-flumpkin-mushroom` (main c33c007).
## 2026-12-05 — Throw! round 3B: paper wall, tears, facing
- Kas: toys should face their way like the wall's leaks; things can come from behind the wall; the wall looks plain white on Quest; idea: origami tears out of the white paper.
- Built: white paper wall, tear.js (tear open, toy climbs out, tear closes to a scar so later paint stays visible; a first version kept the dark holes open and they hid the paint and covered most of the wall), toy shadows, room planes tear out and back in. Bug: Object3D.lookAt takes world coordinates; the room planes passed wall coordinates.
- Checks: unit tests, build, IWER (see NEXT.md). Not a headset test.

## 2026-12-05 — Throw! round 3C: streaks, special balls, paper dragon, cheeky toys
- Kas picked all pitched ideas; round C = 1-4. Built as above (NEXT.md). Design choices: streaks are time-based so misses never punish; specials are free gifts (no fail); the dragon just goes home if not finished.
- Found on the way: a physics body on a scaled Object3D keeps the unscaled collider (the SDK warns); the giant ball uses its own geometry instead.
- Checks: unit tests, build, IWER (see NEXT.md). Not a headset test.

## 2026-12-05 — Throw! fixes from Kas's Quest test
- Wall bounce: with IWSDK physics in a worker and interpolated poses, a fast ball's bounce off a static box happens between two rendered frames, so a game-side "arrived at the wall" test misses it. Removed the wall collider; the game detects the plane crossing and steps back along the velocity to the touch point.
- Balls on both palms; pick-up removed. Release velocity: least-squares fit over 70 ms windows (custom; the SDK's estimator is a 50 ms exponential average for its own grabs).
- Checks: unit tests, build, IWER. Not a headset test.

## 2026-12-05 — Throw! round 4: everything flies
- Kas on Quest: wall toys are boring; redesign so origami bursts out and flies round the room; paper planes are the best design; formations. Built flyers.js (waves: plane, V, fish school, crane pair, butterflies), aim assist towards flyers, specials adapted to the air. Removed wall toys and the wall dragon.
- Open: wall look (decision card), paint the real room (round D).
- Checks: unit tests, build, IWER (see NEXT.md). Not a headset test.


## Soot-Ember flame Flumpkins (Kas, 2026-12-05 15:35)
- Kas's third Meshy model: an 18 cm charcoal flame-drop, armless, empty eye sockets, 21 white vent slits (belly, sides, crest), 7.9k triangles. Kas shared design advice from Gemini as a guideline; what was used and why:
  - Slit glow: baked offline (not a runtime canvas pass, so no load-time cost): `tools/kiln-glow-mask.py in out tris` masks only triangles whose middle texel is white, so the white UV padding stays dark. Per-colour materials and per-creature clones as before (same shader program). The glow churns (`flicker`: two fast sines on the emissive intensity).
  - Light leaking from the slits (`creature-fx.js`): one merged mesh of 21 soft elliptical beams (slit centre, outward normal, long axis and size measured from the mesh, in `FLAME_SLITS`), additive, fresnel edge fade x axial falloff x a moving ripple; beam length and brightness follow the creature's glow, flash and speed (so they flare while charging before a burst). Geometry shared; one draw call per creature.
  - Crest flame: one quad that turns to face you round the creature's up axis, with two licking tongues (procedural, additive), one draw call per creature.
  - Eyes: the shared glossy bead eyes and eyelids (sockets at y 8.2 cm, x +-2.45 cm, 1.7 cm across). Calibration lives in the `flame` entry of `CHARACTERS` and in `FLAME_SLITS`/`FLAME_CREST`.
  - Not used: per-slit cone counts beyond one merged mesh, dynamic lights, bloom (none of them suit Quest with ~14 creatures).
- Additive shaders now write alpha = brightness (beams, crest, collector vortex and surface, level-up wave). With alpha 1 their dark parts drew as black shapes over passthrough (the WebXR layer is alpha-blended over the room).
- Floating hands in plain charcoal. Default character is now `flame`; `?flumpkin=mushroom` or `?flumpkin=kiln` for the others.
- Emulator-checked only. Save point: branch `claude/backup-before-flumpkin-flame` (main 40dcecc).
## 2026-12-05 — Throw! sketchbook wall
- Kas picked "Both: book, then portal" (decision card, 15:36). book.js: pencil (3D, built from cylinders and cones) draws the toy's outline on a small canvas plane in the unclipped group, colour wash, pop-up hinge at its bottom edge; faint sketch baked into the wall canvas. Formations use a tear with a swirl (portal). Flyers return as drawings.
- Custom on purpose: drawing is canvas strokes and a few meshes; nothing in the SDK covers it.
- Next: paint the real room (round D).

## 2026-12-05 — Throw! 3D toys and the hit
- Kas 15:47: the board origami had empty sides (fish); make toys that work in 3D; focus on the contact and the fall; less clutter; only normal, big and rainbow balls; one hand. paper3d.js (closed folded bodies, vertex-colour paint spread), flyers.js hit/fall/land states with a floor splat, game.js ball bursts on contact, specials giant/rainbow, ball on the right hand. origami.js removed.

## Flame Flumpkins: the fire within (Kas, 2026-12-05 18:54)
- Kas liked the flame Flumpkins; wanted them much brighter from within ("powerful energy contained in these little creatures"), 25% smaller, and asked about the eyes (fire coming out of them instead?).
- Size: C_R 0.143 -> 0.107 (SEP 0.27, buddy gap 0.2). Applies to every character.
- Eyes (`eyeGlow` on the flame entry): no dark eyeballs; the sockets hold the fire (`eyeFireMaterial` in creature-fx.js: white-hot where you look straight in, the creature's colour round the rim, churning). The lids sit 0.45 further back so the glow shows, and still blink, squint and shut for moods. Two more beams pour light out of the sockets (`FLAME_EYES`, merged into the slit beams).
- Brighter: slit emissive x1.5 (`glowMul`), beams brighter and 25% longer (strength 0.75 + glow x0.17, length 0.8 + glow x0.11), and an additive aura sprite behind each body in its colour (the body hides the middle, so it reads as light spilling round its edges). One more draw call per creature.
- Emulator-checked only. Save point: branch `claude/backup-before-flumpkin-inner-fire` (main 2d78821).

## Flame Flumpkins on fire + Energy Crystal collector (Kas, 2026-12-05 19:34 / 19:37)
- Kas: only the crest looked like fire; make the whole creature fire (think Calcifer), soft and lifelike rather than rigid; bring the eyes back (fire or white, not black); use Kas's Energy Crystal GLB (35 cm, empty) as the collector with a fluid fill. 19:37: the flame model never had hands; remove them.
- Creature (flame entry flags `noHands`, `fire`, `eyeStyle: 'white'`): no hands; `makeFireShell` (creature-fx.js) = the mid LOD drawn again as additive flame, pushed out along normals, licking upwards, brightest at the silhouette, tinted white-hot to the creature colour; `softBody` patches the body material (onBeforeCompile, one shared program via customProgramCacheKey): a small surface wobble, a jelly lean that trails its velocity and springs back (shared with the shell), and a rim glow in its colour. Eyes: big white glowing eyes (`eyeWhiteMaterial`) with dark pupils that follow `lookAt` or wander; lids sit .25 back. The aura sprite and `eyeFireMaterial` were removed. Draw calls per creature: body, shell, beams, crest, eyes, 2 pupils, 2 lids.
- Collector: `models/energy_crystal.glb` made from Kas's GLB with `tools/crystal-split.py` (base vs crystal nodes, prints the radius profile) and `tools/kiln-glow-mask.py ... tris`. energy-collector.js: the crystal is drawn back then front faces with one shader: below a sloshing surface it is liquid energy (level colours, swirling flow, sparkles, bright band under the surface), above it clear glass tinted with the next level. An additive surface disc rides the level with ripple rings. Each mote that arrives drops from the tip, falls and splashes (slosh, flash, ripple). Level-up wave and spill-over past 100% kept.
- SDK: nothing in IWSDK 1.2.0 does soft bodies or fire; these are material/shader work on the SDK's three.js runtime (GLBs still through AssetManager).
- Emulator-checked only; Quest test pending. Save point: branch `claude/backup-before-flumpkin-crystal` (main 85806d8).

## Flumpkins are StarSoots (Kas, 2026-12-05 20:10)
- Kas: the three 3D-model creatures (Kiln, mushroom, flame) didn't work; remove them all and use a pure three.js creature Kas had Gemini write (StarSoot: a furry soot sprite hugging a glowing konpeito star). Keep the Energy Crystal collector. At most about 16 at once.
- `src/games/fluffkin/star-soot.js` = Kas's StarSoot.js. Changed only: import from `@iwsdk/core`; it also returns `state`, `bodyPivot`, `squashRig`; its shared cache is per pool (`pool` option) because the wall stencils the portal preview's materials to its portal, which hid every game StarSoot that shared them. Gemini's preview.html was not added (no extra test pages).
- `fluffkin-model.js` is now an adapter with the old kit API (makeFluffkin / animateFluffkin; f.root, f.col, f.cy, f.mood, f.squash/squashV map onto StarSoot's spring). Moods: happy = StarSoot tickle; oh/air/flail = wide eyes, small pupils; sleepy/doze = lids; pulsers' stars beat. Arm poses for wave, beg, clap, scratch, peekaboo, flail, climb/cling, holding a buddy's hand. Fur shells 12/6/3 by distance from the head (`kit.viewer`). frustumCulled is off on StarSoot parts (the XR frustum test dropped them in IWER).
- Catch: StarSoot's own pop (0.54 s swell with arms flung, then soot puffs + sparkles); game CHARGE_T 0.54 to match; the star is hidden at the pop and the game's motes carry the energy to the crystal; the creature is removed 1.1 s after the pop. Stone chip bursts at the catch removed.
- C_R 0.092 (StarSoot's own 18 cm). MAX_FLUMPKINS 16 in the rush (was 14).
- Removed: creature-fx.js, kiln/mushroom/flame GLBs, tools/kiln-lods.mjs, the `?flumpkin=` switch. Kept: energy_crystal.glb, tools/kiln-glow-mask.py and tools/crystal-split.py (crystal pipeline).
- Emulator-checked only (creature poses, catch, crystal). Save point: branch `claude/backup-before-flumpkin-starsoot` (main 53f56be).

## StarSoot round 2 (Kas, 2026-12-05 20:42)
- Kas on Quest: "so much better". Asked: lose the star (did nothing), eyes bulged out (should be set in, like a soot sprite), a ring (orange/blue) appeared round a Flumpkin when aiming or about to shoot, 30% smaller.
- Star hidden (starMesh.visible false, state.starDetached true so no belly glow); idle arms now hang loose at the sides and swing back when it moves. Pulsers have no visual any more (their catch still dazes neighbours).
- Eyes: star-soot.js eye domes flattened (z 0.44 -> 0.2), centres moved onto the core surface (+4 mm), fur around the eyes trimmed to 50% height instead of 18%, so they sit flush in the fur.
- The ring was the aim guide's target mark (`g.mark`, coloured with the creature's colour): never shown now; hands no longer run the guide at all; controller dots still colour when they will catch.
- C_R 0.092 -> 0.064 (StarSoot scale 0.7); hit radius keeps its 7 cm minimum.
- Emulator-checked only. Save point: branch `claude/backup-before-flumpkin-soot2`.

## Flumpkin Catch: final design and cleanup (Kas, 2026-12-05 21:17)
- Kas: "This is our final design." Creatures stay StarSoots. A future creature will be built in three.js, never a GLB: `CREATURES` in fluffkin-model.js (`?flumpkin=<name>`) documents the interface a new creature module must provide.
- Cleanup: the GLB creature code was already gone (PR 53); the glow-mask tool is renamed `tools/glow-mask.py` (now only for the Energy Crystal), stale stone/crack comments in game.js now describe the soot sprites, NEXT.md's Flumpkin history is condensed to one current entry, SDK.md's glTF row lists only the crystal. All Flumpkin feature and backup branches on GitHub are deleted (one-shot workflow on a draft PR, closed unmerged, as on 2026-12-05 for PR 35).
- The history sections above (Kiln, mushroom, flame) are kept as a record only.

## 2026-12-05 — Throw! Open-Sheet Origami Sketchbook, 10 Creatures, Long Ribbon Dragon, Zero Bounce
- Kas: remove ball bouncing, drop the live pencil and dark portal, remove the GLB fish (open-sheet pure-code folded paper reads far better in white than closed GLB volumes), keep creatures flying until coloured, hit → colour takeover + knockback + fly back onto their varied-size sketchbook outlines in colour, handwritten `got / total` + generous 3:00 timer on the page itself, turn to the next page when complete, and build all 10 open-sheet origami creatures including the multi-section Hero Long Ribbon Dragon.
- Built:
  - `src/games/throw/paper-roster.js`: 10 procedural zero-thickness `DoubleSide` `flatShading` origami species (Plane, Butterfly, Crane, Manta Ray, Bat, Dragonfly, Pleated-Cone Jellyfish, Pterodactyl, Spinning Shuriken, Hero Long Ribbon Dragon = horned head + 28 hollow V-chevron segments) rendered via 11 `InstancedMesh` pools with baked cool crease-AO vertex colors, procedural cardstock grain bump map, GPU vertex-shader animation, and radial paint-wash `onBeforeCompile` shader.
  - `src/games/throw/sketchbook.js`: layered open-sketchbook canvas (paper base + missed-ball splats underneath + varied-size creature outlines/watercolour fills + handwritten `p. N`, `got / total`, and `3:00` corner), 3D paper peel-off cutouts, and 3D gutter page-flip animation.
  - `src/games/throw/flyers.js` & `game.js` & `splash.js`: distinct flight behaviors per species, 4-section cascading colour hits on the Long Ribbon Dragon, smooth segment-by-segment slither back into the sketchbook, no static floor physics box (balls burst into `floorSplash` with zero bouncing). Removed `book.js`, `tear.js`, `paper3d.js`, and `models/origami_fish.glb`.
- Checks: 40/40 unit tests (`tests/throw-roster.test.js` added), production build passes, IWER emulator verified Page 1 (all 8 creatures + 28 dragon chevrons), zero-bounce floor splat, wall splat, hit/paint-wash/knockback/return-to-outline, 4-section dragon hits, auto-flip to Page 2 & Page 3, and clean `__home()` disposal with 0 errors. Physical Quest test pending.


## 2026-12-05 repo cleanup (Kas: everything works, one rollback point, remove clutter)
- One save point: branch `claude/backup-2026-12-05` = main eb46bd9 (after Gemini's Throw! sketchbook, PR 59). Tests and build pass on it.
- Deleted (one-shot workflow on draft PR 60, closed unmerged): the 6 old save points (backup-before-game-folders, -throw-feel, -throw-round2, -throw-round3, backup-glass-0.11.0, backup-pod-cluster-0.10.0), 9 merged Throw! branches incl. Gemini's `claude/throw-origami-sketchbook`, and 2 stale branches of closed PRs 35 and 37.
- Files: Gemini's PR 59 had already removed the superseded Throw! files (book.js, tear.js, paper3d.js, origami_fish.glb); no duplicates found. Every file under src/ is imported; tools/*.py are the documented Energy Crystal pipeline; GEMINI.md just points to AGENTS.md; src/components.js is the IWSDK project-structure component list. Removed only the unused `COLLECTOR` export in energy-collector.js.

## 2026-12-06 — Throw! Chase, Honest Throw, SDK Depth/Audio & Patterned Origami Batch
- Kas: throw felt poor because aim-assist was doing all the work; creatures hovered too close instead of exploring room depth so you chase them; wanted multi-size schools/flocks swimming together, big hit & return gratification, procedural patterns so finished sketchbook art isn't flat single-colour silhouettes, SDK tech where it helps, removal of unnecessary bloat, and NO messy room-surface paint splatting.
- Built:
  - **Throw fix & Havok removal (`src/games/throw/game.js`, `iwsdk.config.json`):** Turned `world.features.physics` off (Havok WASM was only integrating gravity for non-bouncing spheres with no contact callbacks). Replaced with lightweight ballistic integration + swept segment hit-testing and a 3D paint-droplet flight trail (`splash.trailDrop`). Separated tracked hands from controllers: tracked hands ignore sticky WebXR pinch (`h.active`), sample raw palm center (`s.palm`) over a 44 ms recency-weighted window, and fire release on finger-opening velocity (`peakCurl - curl > 0.16 && openRate > 1.5`). Aim-assist reduced to an 8.5° graze cone capped at <= 10% turn.
  - **Duo-tone procedural patterns (`paper-roster.js`, `sketchbook.js`):** Added `accentColorFor` and per-species `origamiPattern` in the 3D fragment shader (locked to pre-flap `vOrigPos`) plus matching clipped 2D watercolour markings (`drawSpeciesMarkings`) on returned sketchbook slots.
  - **Multi-size schools, deep-room roaming & touch-to-peel (`flyers.js`, `sketchbook.js`):** Spreads spawn multi-size schools (e.g. `1.32x` mother manta + `0.74x` + `0.58x` younglings; `1.28x` lead crane + wingmates) in paced waves, or immediately when poked on the sketchbook (`slotAt`/`peelSlot`). Flocks roam deep across the room (`z` up to `2.85 m`, flanking beside/behind the player and skimming over real `XRMesh` tables/couches), juke away from near-miss throws, and cast 1-draw-call instanced floor contact shadows (`shadowMesh`).
  - **SDK Depth Occlusion & Spatial Audio (`src/index.js`, `paper-roster.js`, `flyers.js`):** Registered `DepthSensingSystem` with optional `depthSensing` (`gpu-optimized`, `float32`, `required: false`) and `DepthOccludable` (`HardOcclusion`, overriding `vOcclusionViewDepth = -mvPosition.z` so instanced animated origami uses true per-instance view depth), plus a 5-voice `PositionalAudio` pool on `player.head`'s `AudioListener`.
  - **Hit & return show (`splash.js`, `flyers.js`):** Added `splash.airSplash` (3D shockwave ring + 28-droplet crown), 100 ms hit-stop swell, acrobatic knockback tumble, and corkscrew spiral return shedding paint droplets into an ink-ripple page stamp.
  - **Follow-up same day (Kas: empty hands, glass capsule loader, fingertip throw, colour matching, floor-to-ceiling altitudes, grand splatters):**
    - `src/play/hand-shape.js`: added `tip` (thumb-index midpoint), `pinch`, and `wrist` in wall coords.
    - `src/games/throw/capsule.js` + `game.js`: See-Through Glass Paint Capsule emerges from the wall onto the off-hand wrist/side with 5 bobbing balls (Pink, Cyan, Gold + Rainbow/Giant). Pinching/closing near it plucks a ball that vanishes inside the closed hand (leaving a tiny fingertip colour dot) and reappears flying off `shape.tip` on release.
    - `sketchbook.js`, `paper-roster.js`, `flyers.js`: thin matching colour outlines on the book + hairline wingtip trim on white origami; wrong-colour hits puff harmlessly (`wrongPuff`), right colour / Rainbow triggers 3 opaque `0.56–0.88 m` mid-air gouache splat decals + 38 velocity-stretched globs (`splash.airSplash`); Mantas skim the floor (`8–34 cm`), Jellyfish/Bats span floor-to-ceiling, Pterodactyls/Cranes/Dragon soar near the ceiling, and flocks repel (`1.65 m`) so they never cluster.
- Checks: 41/41 unit tests, production build passes. IWER emulator: verified empty hands by default, 5-slot glass capsule, pluck -> vanish-in-hand -> reappear-at-fingertips throw (`4.98 m/s`), floor-skimming Mantas (`-1.28 m`) vs. high Dragon (`-0.21 m`), wrong-colour ignore vs. right-colour grand gouache capture (`splashBusyAfterRight: 83`), and clean `__home()` disposal with 0 errors. Physical Quest test pending.
## 2026-12-06 — 0.17.0 the wall alive and breaking, round 1
- Kas (11:14): the opening isn't wild, the escapees look dated (no shadows, the 1999 balloon), the wall never feels unstable; exit should feel like reality folding. Claude pitched 9 options; Kas approved round 1 = 1 escapee art, 2 SDK shadows, 4 pressure, 5 knocks, 7 stampede; round 2 = 6 break-outs, 8 black-hole exit. CC0 model packs not used: Kenney/Quaternius/Poly Pizza are blocked from the container and code-made toys stay 1-3 draw calls each.
- SDK check: IWSDK 1.2 ships `ContactShadow` and `ShadowCatcher` (environment/ground-shadows, GroundShadowSystem registered by default). ContactShadow used for floor and glass blobs (its `size` is a vector: write it via `getVectorView`, `setValue` throws). Entities disposed with `{disposeResources: false}` so the SDK's shared blob plane is never disposed. ShadowCatcher not used (needs shadow maps).
- Custom on purpose: cracks, knocks and faces (no glass effects in the SDK).
- Quest WebXR cannot distort the passthrough image, so the round 2 exit will fold only what we draw.

## 2026-12-06 — 0.17.1 round 2: break-outs and the black-hole exit
- Shards: one InstancedMesh pool (64), MeshStandardMaterial lit by the SDK scene IBL. Black hole: three additive/dark planes, depthTest off, drawn over the game.
- The exit swirls the game's top-level objects (object level, CPU) rather than patching game materials, because recompiling shaders at exit time would hitch on Quest. The game no longer runs during the return, so moving its objects is safe; it is disposed right after.
- Found in the emulator: the old fold-back showed the honeycomb tile edges as dark hex lines over the room; the vortex hides them and wall games now skip the fold.

## 0.18.0 — 2026-12-06 the contained storm
- Kas compared the wall with Meta's First Encounters (a living scene: fire, smoke, things breaking through) and asked for a constant "contained storm" as the wall's resting state, after clearing out old experiments. Built as one module (storm.js) of cheap layers that combine: veins, beams, GPU particles, smoke, hum, surges; plus rifts and dissolving in leaks.js.
- Why custom: IWSDK 1.2 has no particle, volumetric light or glass-distortion system. Real screen-space heat haze (refraction) needs the rendered frame as a texture, which is expensive in Quest multiview; the "shifting" is done with flowing veins, the sliding sheen and pressure waves instead.
- Lesson: on AR passthrough, additive shaders must output a small alpha (the light's strength), never 1, or the compositor draws black over the room.

## 0.19.0 — 2026-12-06 hub redesign, milestone 1
- Kas's spec (14:04): clear passthrough glass, stepped multicolour portals, no static lines or selection cracks, a Bezier orb stream from the tapped portal to the core for item-launch games, core and border lerp to the game's accent. Milestone 2 (Portal Unfold + Spill-Out / Vacuum Collapse) follows.
- Decisions: veins kept but surge-only; shards kept; the hidden chargePath wiring still times heartbeats and leaks; rings are a fixed recess (not sheared by the eye-level lean) so they read as physical depth.
- Files: glass-wall.js (glassPane, portal steps, reactor setTint), play-system.js, storm.js, new orb-stream.js.
- Checks: 40/40 tests, build, IWER (see NEXT.md). Quest test pending.

## 0.20.0 — 2026-12-06 Portal Unfold, Spill-Out, Vacuum Collapse (milestone 2)
- Loop morph + stencil fan replace the honeycomb; vacuum collapse replaces the black-hole exit (plan defaults told to Kas). Shared helpers in kit.js; games opt in via `origin` in create(). Wired: Brick Breaker (instant start), Throw! (item launch). Roll out to the other games after Kas feels it on Quest.
- Gotcha: a game that sets a piece's scale or position every frame must skip it while `userData.spilling` is true (Brick Breaker's grow does).

## 2026-12-06 — 0.21.0 Easter Egg encounters
- Kas's 10-encounter spec: one encounter per hub visit (my reading of "per session": each time the kids are back at the wall choosing), weighted by rarity, on top of the ordinary escapees. `?egg=<id>` forces one for Quest testing.
- Files: src/play/encounters/{index,kit,sea,sky,toys}.js; escapee-art.js now exports its model helpers. PlaySystem: `eggs` (createEncounters), `newVisit()` in toMenu, update in updateLeaks.
- Gotcha: Object3D.lookAt takes world coordinates; encounters live in wall coordinates, so face things with Matrix4.lookAt on wall-local points.

## 2026-12-06 — 0.22.0 encounter showcase, clean-up
- Kas saw mostly paper planes on Quest. Showcase mode cycles all ten encounters; ordinary escapees thinned and paused during encounters; knocking faces and cracks removed. Decide later (with Kas) how rare encounters should be: flip `SHOWCASE` and tune weights.

## 2026-12-06 — Potion Pour (`src/games/potions/`)
- Built bare-hand Quest 3 AR apothecary pouring mini-game (`room: true`, `order: 95`, no depth-mask occlusion portal).
- SDK usage: `OneHandGrabbable` (`11 cm` grab sphere, ray pointers denied automatically by `GrabSystem`) with single-bottle lockout (`OneHandGrabbable` removed from non-held bottles while one is held) and `200 ms` release grace buffer; `PokeInteractable` on the bottom-corner **Undo** and **Reset** buttons.
- Custom on purpose: GLSL gravity-aligned stacked slosh liquid shader (`renderOrder = 1`, `depthWrite = true`, `DoubleSide` meniscus with `!gl_FrontFacing`) + Fresnel glass shader (`renderOrder = 2`, `depthWrite = false`, no transmission pass) + parabolic `TubeGeometry` pour stream shader + Web Audio pitch-rising pour synth.
- Checks: unit tests (`tests/potions-levels.test.js` verifies progression and BFS solvability for levels 1–15), production `vite build`, and IWER emulator (Chromium SwiftShader): wall locked, `potions` portal launched to `playing` with 0 shader/page/console errors, `__home()` returned cleanly to `menu`. Physical Quest 3 validation pending.

## 2026-12-06 — Potion Pour v2 overhaul (`src/games/potions/`)
- Kas feedback on v1: backdrop too small/plain, bottles too small/stubby, interior liquid looked bad, grabbing/pouring needed SDK study and polish.
- Root-cause fixes:
  1. **True 3D Plane-Clipped Meniscus Disc (`liquid-shader.js`):** Replaced v1's `!gl_FrontFacing` back-wall hack (which drew the hollow inside back wall of the flask) with a dedicated polar Meniscus Disc mesh aligned to `uLocalUp` and clipped in bottle-local space to the exact `LatheGeometry` cavity profile (`cavityRadius(y)`), paired with `FrontSide` volumetric jewel-toned liquid wall and two-pass `BackSide` + `FrontSide` crystal glass (with studio softbox streaks, thick base, brass collar, and etched 25/50/75/100% graduation marks; no `transmission`).
  2. **Tall Heroic ~25 cm Tubes (`liquid-shader.js`, `shelf.js`):** Redesigned into `25 cm` tall (`6.8 cm` wide) straight-walled alchemist tubes so all 4 layers are bold `4 cm` bands.
  3. **Full-Wall Apothecary Cabinet (`shelf.js`):** Expanded across the full floating wall canvas (`PW × PH`) with painted celestial arch backdrop, rotating 3D brass astrolabe, two flickering hanging brass lanterns with real `PointLight`s, decorative upper curio ledges, floating golden dust motes, level gem crest, smooth continuous curved walnut-and-brass shelf plank, and glowing coasters.
  4. **Decoupled SDK `OneHandGrabbable` Proxies & Pour Stream (`game.js`, `liquid-shader.js`):** Followed PlayWall's `makeRing()` pattern (invisible `OneHandGrabbable` `CapsuleGeometry` proxy entities separated from visible bottles), fixing the v1 rotated-frame lip-assist bug, adding hover glow/lift, smart `65 ms` open-hand vs `200 ms` tracking-dropout grace, gentle spout aiming, zero-allocation `NormalBlending` pour stream (mutating `posAttr.array` directly — caught via IWER screenshot!), pooled `InstancedMesh` particles, and reactive potion bounce `PointLight`.
- Checks: 49/49 unit tests, production `vite build`, and IWER visual screenshot verification (Level 1, Mid-Pour stream + tilted gravity liquid + meniscus ripple, Level 6, Level 11, clean `__home()`) with `0` shader/page/console errors. Physical Quest 3 retest pending.

## 2026-12-07 — Potion Pour v3 (`src/games/potions/`)
- Kas feedback on v2: some caps missing (first completed bottle had cap, others missing), background overlaid as a separate layer instead of using PlayWall's wall itself, liquid looked opaque/mercury-like, and fluid levels could look false from steep angles.
- Root-cause fixes:
  1. **Wall-integrated backdrop (`index.js`, `shelf.js`):** Dropped `room: true` so PlayWall unfolds the painted apothecary alcove directly across the actual `PW × PH` wall plane (`group`), while 3D shelf ledges, lanterns, curios, bottles, and floating completed bottles live in unclipped `stageRoot` (same split as `Throw!`).
  2. **Translucent optical water + IWSDK HDR IBL PBR glass (`liquid-shader.js`, `game.js`):** Replaced opaque `alpha = 1.0` Fresnel liquid ("mercury") with strict 5-pass transparent rendering: Back glass (`1`), Beer-Lambert translucent liquid back wall with far-depth bubbles (`2`), matched-wave 3D water meniscus (`3`), Beer-Lambert liquid front wall with caustics & near-depth bubbles (`4`), and `MeshPhysicalMaterial` front glass (`5`, `clearcoat: 1.0`, `ior: 1.52`, `transmission: 0`) sampling IWSDK's native room IBL + warm lantern `PointLight`s.
  3. **Consistent fluid-level readability (`shelf.js`, `liquid-shader.js`):** Straight uniform `4.0 cm/unit` cylinder, 360° wrap-around frosted glass graduation rings at 25/50/75/100%, and eye-height adaptive shelf placement reading PlayWall's `head` pose.
  4. **Missing caps bugfix (`game.js`, `liquid-shader.js`):** Fixed `celebrating` returning early before `animateCorkPop()` ran on the final completed bottle(s), added a `0.50 s` cork-pop beat before the toast, fixed opposite wave sign between liquid wall & meniscus disc, and clamped `hCut` inside the cavity.
- Checks: 49/49 unit tests, production `vite build`, IWER visual screenshots verified (Level 1, Mid-Pour, Solved Celebration with corks on all completed bottles, Level 6, clean Vacuum Collapse `__home()`) with `0` errors. Physical Quest 3 retest pending.

## 2026-12-07 — Sand Carve (`src/games/sandcarve/`)
- Kas's game made with Gemini in Google AI Studio from a backup of the workspace, handed over as a zip (game folder + `tests/sandcarve.test.js`). Copied as-is; it only imports the shared `kit.js` / `preview-kit.js` helpers, which still match on main. Changed `leak: 'firefly'` to `'fireflies'`.
- The game manages its own IWSDK entities (an unclipped room group, optional DepthOccludable group, PokeInteractable buttons) and disposes them on exit; checked in IWER.
- Tests 61/61, build OK, IWER open/home clean. Quest test pending.
- Fix pass (Kas Quest feedback): removed the jar; marbles count when they leave the chute and spill onto the floor; level advance fixed (jar was clamped above the flight path on low walls). Depth occlusion stays off until Kas approves enabling depth sensing in the wall config.
- Reach zone (Kas chose "game fits itself to the player" over changing wall setup): sand board placed from the player's eye height (eye - 0.75 m to eye + 0.10 m), min aspect 0.50 so short boards stay wide. Pure layout maths in `layout.js` with unit tests.
- Step 1 of Kas's level plan: buttons removed, auto-restart only when the quota is unreachable (never on idle), 20 curated levels each with a stored solution path that the tests play on three board shapes. Step 2 (new objects) waits for Kas to pick which go first.

## 2026-12-07 — Potion Pour v4: two-hand pour, stepped rack, throwing (`src/games/potions/`)
- Kas wanted it to stop feeling like a flat phone game; picked: one bottle per hand, tilt sets the speed, bottles at different heights and depths, throw finished potions into a cauldron or at the wall. Keep the dark backdrop (it's there so the liquids glow), so everything stays in front of the wall.
- SDK: `GrabSystem` routes a separate grab pointer per hand (`multiPointers.left/right`), so two `OneHandGrabbable` proxies can be held at once; the old lockout was game code. Throwing is custom (SDK has no throw/velocity on release); physics stays off (no collision callbacks in 1.2.0), flights are ballistic with plane/cauldron checks like Throw!.
- Pure maths (rack layout, pour rate, release velocity, aim help) in `layout.js` with unit tests.

## 2026-12-07 — play space from the room scan (`src/wall/play-space.js`)
- Kas saw an invisible "force field" across the room at the wall's plane in every game. Causes: games assumed the wall sits on a real wall. Throw! splatted balls on an endless z = 0 sheet (any x/y); flyers were kept z >= 0.26 m and walkers 1.3-3.2 m in front; escaping toys were boxed between the wall and the player.
- Kas's rule: the adult places the wall near the edge of the room so the whole room is in play, but never flat on a real wall (children tap and slap it). Kas picked "automatic by room scan".
- `play-space.js` reads the SDK's XRPlane entities (SceneUnderstandingSystem) into wall coordinates. A parallel real wall within 1.5 m behind the glass, or no scan at all, = `front` (as before). Otherwise `around`: the whole scanned room, 25 cm inside its walls. Pure maths, unit tested. `?space=around|front` forces a mode.
- PlaySystem passes `space()` to every game's `create()` (cached, refreshed once a second). Games opt in; old games ignore it.
- Wall setup: a line at the bottom says "NEAR THE ROOM'S EDGE · NOT ON A REAL WALL"; it turns orange ("TOO CLOSE TO THE REAL WALL · PULL IT OUT") when the scan sees a real wall < 50 cm behind. Advice only; Set Wall still works.
- Throw!: balls only splat on the wall's own pane; past its edges they fly on and burst on the scanned real walls (or land on the floor). Behind a free-standing wall, a ball bursts on the back of the pane. In `around`, flocks pick waypoints all round the player, heroes loop round the player (only if the room fits a loop that passes outside the pane's edges), walkers prowl round the player and keep 45 cm off the glass; movers steer round the pane's side edges instead of through it.
- Escaping toys (leaks.js) in `around` may fly up to 1.2 m behind the wall and 1.6 m past its sides, going round the pane's edges.
- IWER: `?space=around` 43% of flyer samples behind the wall, 0 inside the pane; `front` min z 0.26 (unchanged); a ball thrown past the right edge flies on behind the wall in both. Tests 71/71, build OK. Quest test pending (needs Quest room setup for real planes).
- Simple objects pass (Kas left the choice to Claude): buried gems (reward digging), bouncy pads, paint bars. Picked from the dig-and-roll genre's simplest ideas; no new hazards. Max one extra object per level besides gems.


## 2026-12-07 — set wall holds still
- Issue (Kas, Quest): the locked wall shifted about 5 cm and settled back after looking away and back, or when pulling a hand out of it (Throw!, Sand Carve).
- Cause: `wall-system.js` set the wall to its spatial anchor's pose every frame. Quest refines anchors continuously, so the pose wobbles briefly; games that re-lay out on wall moves (`syncFrame` in Throw! and Sand Carve) made it obvious.
- Decision: the wall holds still once set. It follows the anchor only for a change over 12 cm / 5° lasting 1.2 s, and snaps once after a reference-space reset or a tracking gap over 1 s (`shouldFollow`, `HOLD` in `wall-anchor.js`). Tune `HOLD` if a real re-localisation is ever missed.
- Checks: 100/100 unit tests, build, IWER lock + head move (no anchors in IWER). Quest test pending.

## 2026-12-07 — Potion Pour: grand finale replaces throwing
- Kas tried v4 and rejected the cauldron and throwing. Level end is now a show (ring of finished potions spins, clinks, bursts into colour across the dark wall) followed straight away by the next level. Two-hand pour, tilt speed and the stepped rack stay.
- Gem slots (Kas's twist on "catch the gems"): pluck a freed gem with the SDK grab and slot it into the wall beside the sand. Forgiving by design: magnet snap near a slot, floats back if dropped.
- Cave behind the sand (idea 3): a recessed diorama seen through dug channels. Masked with a game-owned stencil bit (0x80, write mask 0x80) so it never leaks past the board and never collides with the wall's low bits (GLASS/portal refs) or WINDOW_REF 64; it yields while the core unfold window clips the game. Unlit materials except the creature and crystals (scene lights).


## 2026-12-07 — Potion Pour: SDK polish (hand punch, 3D sound, ContactShadow), high pours, room tint, mystery layers
- Real hands in front of game content without depth sensing: clone the SDK hand visual's SkinnedMesh with a NoBlending transparent-black material after the scene (renderOrder 998, before the SDK outline at 999). Anything that should hide a hand behind it must write depth (Potion's liquid front pass now does). Reusable by other games if Kas likes it.
- SDK `AudioSource` is file-based; synthesized sounds go through three `PositionalAudio.setNodeSource` on the SDK listener (as Flumpkin/Sand Carve). `ContactShadow` (GroundShadowSystem, registered by default) is used on separate nodes moved under held objects.

## 2026-12-07 — wall vanishing, freezing and flicker
- Kas (Quest): wall vanished when the controller was put down (2 of 3), flickered and tried to move in a game, and got stuck after closing a game.
- Decisions: frame guard (`src/frame-guard.js`) so a thrown error can't end the XR frame loop; games that throw go home. A reset never hides the wall for good (apply the reset transform, or ask to place again). A locked wall holds still when its anchor is briefly untracked or the session is visible-blurred. Hidden wall controls drop their SDK interaction components. See NEXT.md for checks.

## 2026-12-07 — games fail to start after a deploy
- Kas: picking repeats and nothing starts, random games; sometimes the wall does not come back. Not reproducible in IWER (hand models served locally, real pokes, pull ring).
- Cause: a page from before a Pages deploy loads game chunks that the deploy deleted. Decision: keep 3 days of earlier builds' assets in each deploy (pages.yml, actions/cache) and reload a stale page on Enter (src/version.js, version.json). Never reload inside an XR session.

## 2026-12-07 — Beat Smash (new game)
- Built from Kas's spec as one game folder `src/games/beatsmash/` (index.js, game.js, audio.js, songs.js, layout.js) plus `tests/beatsmash.test.js`. No core file changed; the folder is found by `src/games/index.js`.
- Differences from the spec, because of the repo: the spec's `group` vs `free` containers do not exist here; a wall game gets one `group` in wall coordinates that is unclipped while playing (like Potion Pour and Throw!), so blocks fly into the room from it. The jukebox orbs are on the left edge, since the home pull-ring sits on the right edge and hands near it belong to it. The floor is `space().floorY` (play-space.js, from the SDK room scan) rather than reading `SceneUnderstandingSystem` directly. Hands are the play system's `hands[i]` (SDK grip spaces, `shape.palm/wrist/normal` from the SDK hand joints); the glove is drawn at the palm, or at the grip for controllers.
- Custom on purpose: Web Audio synth and scheduler (no audio files; the SDK's AudioSource plays files only), swept segment-sphere hits and ballistic shards (no physics engine, per the spec and `physics: false`).
- Checks: 130/130 unit tests, `vite build`, IWER (Chromium SwiftShader): open, smash (dev probe and the emulator controllers sitting in the lanes), misses with hands away (12 missed in 9 s, no errors), song switch to all three, held stream, home. Physical Quest test pending.

## 2026-12-07 — Brick Breaker and Window Wipe retired
- Kas asked to remove both games and their leftovers. Deleted `src/games/bricks/` and `src/games/wipe/`; README and PLAYWALL.md no longer list games by name. No test or core file referenced them. The aeroplane escapee stays in core art, unused for now. Save point `claude/backup-before-retire-bricks-wipe`.

## 2026-12-07 — Flumpkin Catch: grab them and put them in a bird cage
- Kas: "I don't like the way it currently plays. Make them 20% bigger, 10 - 15 of them come out, the player needs to grab them by hand and then put them in a bird cage or something like that, then the game is done. Remove all the features we no longer need. Make sure they stay on top of furniture, and more animated hands, especially when they are caught."
- Built as in NEXT.md. SDK: grab is IWSDK `OneHandGrabbable` + `Grabbed`/`GrabSystem.forceRelease` on invisible proxies (Potion Pour pattern); the proxy follows a free Flumpkin, a held Flumpkin follows its proxy. Custom on purpose: the drop after release (SDK has no release velocity for its own grabs; hand velocity is smoothed from proxy motion) and the furniture logic (the SDK gives boxes from room setup; standing on tops and keeping out of boxes is game arithmetic).
- The cage is a bird cage on a stand, not a jar (Kas removed the jar/lantern jar earlier).
- Kas's standing rules kept: StarSoot unchanged, three.js only, no GLB (the crystal GLB is gone, so the game has no model files now), flat set-in eyes, no rings round creatures.

## 2026-12-08 — Fruit Slice (new game, `src/games/slice/`)
- Kas's spec (relayed 2026-12-07): bare-hand slicing, fruits rising from the floor to chest height, 3 hearts, pufferfish to bonk not slice, Rainbow Melon, Frost Berry, Play Again melon, procedural audio, strict Quest budget. Built in the game folder only (plus `tests/slice.test.js` and these docs).
- Repo over spec: floorY comes from the wall pose (local-floor), not a SceneUnderstanding call; order 115 (Beat Smash took 110).
- Decisions: missed fruit cost nothing (only the fish costs a heart: kind, no harsh fail state); the pufferfish was chosen over the bee (Throw! already has a bumblebee); custom swept-segment hits instead of SDK grab/poke (a swipe moves several cm a frame and needs no grab); instanced blob shadows instead of per-fruit ContactShadow (draw-call budget). Splat colours come from the drop colour; additive pools fade by darkening.
- Next: Kas's Quest test. Tunables at the top of `logic.js` (SLICE_SPEED, G_FRUIT, HANG_K, PERSONAL, CALM_T) and `game.js` (SLOW_T, RAINBOW_HOVER).
- Polish round 2 (2026-12-08): spatial audio through PositionalAudio on the SDK listener (SDK AudioSource only plays files), reach glow, cut flash, controller rumble. Shadows stay one instanced blob mesh (see above).
- Round 3 (2026-12-08, Kas picked from a research pitch): buzz (blade hum, 3-layer cut, hit-stop, slash mark), weighty textured fruit (maps generated from the atlas, rind lip, glowing flesh, 3D seeds, drips, mass), streak multiplier, critical cuts, Grumpy Storm Cloud instead of the pufferfish. Decision: no bananas or other borrowed signature mechanics. Frame budget: all new effects are InstancedMesh pools; the maps are half-atlas canvases made once.

## 2026-12-08 Flumpkin Catch: easy grab, paws on both hands
- Kas: grabbing too hard; gloves should be on both hands; make the glove fun.
- Decision: custom grab instead of SDK `OneHandGrabbable`. The SDK grab needs a pinch/squeeze inside its fixed 7 cm grab sphere, which kids miss on small moving creatures. The game reads the play system's hand shape (curl, pinch, palm, normal) and uses a 19 cm fist reach, a palm-up 32 cm hop-in and a two-hand scoop. Same reason as Throw!'s custom hold.
- Glove tools (`glove`, `paw`) are worn on both hands by the play system. Only Flumpkin Catch uses one.
- Kas picked "Home to the Soot World" for the wall (decision 09:58): next round turns the wall into a deep soot-sprite world that Flumpkins are returned to, replacing the cage.


## 2026-12-08 — Beat Smash retired
- Kas: not fun. Deleted `src/games/beatsmash/` and its test. Still in Git history (PR 109).

## 2026-12-08 Flumpkin Catch: Soot World behind the glass
- Kas: the cage beside an empty wall wasted the wall; picked "Home to the Soot World" on the decision card.
- Built `soot-world.js`; the cage is gone. Custom stencil window (the SDK has no portal component; same technique as the wall's portals in `src/play/glass-wall.js`). The game draws its own mask over the wall during play, which also hides its portal's little preview world (the neon hex stays).
- Dwellers are real StarSoots from a separate pool so their shared materials can carry the stencil without hiding the Flumpkins out in the room.
- Next ideas if Kas wants more: Flumpkins peeking out of windows, the world reacting to taps on the glass, per-house details.


## Beat Flow (2026-12-08, new game)
- Kas's spec: a Synth Riders-style ribbon dance game for bare hands. Built in `src/games/beatflow/` only (no core files touched): `logic.js` (pure maths), `patterns.js` (8 phrases + song), `audio.js` (groove engine), `ribbons.js`, `rails.js`, `fx.js`, `stage.js`, `game.js`, `index.js`; tests in `tests/beatflow.test.js`.
- Decisions (not yet confirmed by Kas): a song is ~2 minutes then a clap-to-replay ball (timers allowed; short rounds against arm fatigue); every phrase rests the arms and the middle of the song is a Chill Wave; a miss halves the streak instead of resetting it; touching a beam never costs anything; drums accept either hand (colour suggests which); words on the board are SCORE / STREAK / BEST as the spec asked.
- Custom on purpose: riding a moving curve, swept slap tests and a beat clock are not SDK grab/poke interactions; Havok is off in this app. Sound uses three PositionalAudio on the SDK AudioListener (AudioSource only plays files).
- Results: see docs/NEXT.md. Not a headset test.

## 2026-12-09 Beat Flow round 3 (review items + royalty-free music)
- Music licence: CC0 only, so files can sit in this public repo and be served from Pages with no credit or terms to track. OpenGameArt was added to the cloud environment's allowed hosts (Kas approved) to fetch them. Tempo was confirmed from the audio (onset comb fit matched the pack's stated BPMs to 0.01). Key estimated from chroma (Lost Utopia is E Phrygian-ish, so its bells use E minor).
- A produced song builds its own drops, so file tracks skip our riser and crash except into Floor Drops; the Floor Drop is a 380 Hz low-pass on the song (Kas's "melody strips to bassline and kick").
- Glowing hands reuse the SDK hand mesh (same skeleton) rather than a custom hand; controllers keep their orbs.

## 2026-12-09 Beat Flow: lock-on
- Cause of "hands don't reach the waves": rails ended at the meeting shell 0.58 m from the eye (near full arm reach) and capture only looked at the rail point at the hand's depth. Now rails continue in to the hands and capture uses the nearest point on the drawn rail. Lock-on is shown with a ring, flash, collar, chime and per-beat haptics, without new UI.

## 2026-12-08 Beat Flow round 2 (Kas: tunnel + Floor Drop)
- Kas picked "Build round 2 as pitched": tunnel with depth, Floor Drop -> Launch Pad, no gold rails, 3 new tracks, better graphics. Round 3 ideas (arrows, spirals, pose walls, drum walls, star card) wait for his Quest test.
- Hit Line 1.3 m from the wall (Kas said ~1.5 m; 1.3 keeps it inside small rooms). Lanes follow the head (where you stand), not feet tracking, which Quest doesn't have. The hop/stomp is read from head vertical speed and is optional: standing in the lane always scores.
- Things crossing from the tunnel into the room can't use the stencil (they must show in the room too), so `windowClip()` discards fragments behind the glass unless the eye ray to them passes through the wall rectangle. The static tunnel uses the DEPTH-WINDOW stencil recipe.
- One track per song, rotating on replay, so each round sounds different.
- Bug found in IWER: the Launch Pad had no lane, a NaN position reached a PositionalAudio and threw inside the renderer, which stopped the frame loop. Pads now carry `lane: 0` and positions default to 0.

## 2026-12-08 Flumpkin Catch: endless rounds and personalities (Kas's spec)
- Kas: "the same game repeating". Built Kas's 5-part spec: 3-round cycles (5/7/8 + The Big One), Eager/Dasher/Floater/Big, capped sneak-outs, bead progress (no text), 5 persistent Soot World unlocks.
- Spec said `baseEyeY`; there is none, so the Floater cap uses the live head height in wall space (head.y + 0.2 m max).
- Sneak-out giggle uses the shared synth, not a PositionalAudio (the world Flumpkins have no voice bus); the house flicker shows where.
- The Big One's two-hand lift is custom (same reason as the rest of the grab: SDK grab is one-hand pinch in a 7 cm sphere; IWSDK TwoHandsGrabbable starts from a one-hand pinch, follows the first hand and scales with the second, so it cannot demand both palms).
## 2026-12-08 Flumpkin Catch: soot twister + dangle hold
- Kas: Flumpkins jumping out of their own free will made no sense; asked for an event in their world (twister/tornado) that blows them out, after which home is safe. Built as a point-cloud twister (two Points layers, no new textures) so it stays cheap in the stencil window.
- Kas: held in the paw glove, a Flumpkin looked like it sat inside the hand. Chose to keep the gloves and change the hold: fist = it dangles below, holding your fingers; palm = it sits on top. Removing the gloves stays the fallback if it still reads wrong on Quest.

## 2026-12-08 Portals: touch only
Kas: kids wandering at the wall started games by accident with Quest's far pointer (ray + pinch). Decision: hub portals use only `PokeInteractable`; `RayInteractable` removed from them. Setup controls and the in-game pull-ring keep ray input. No game code changed. Next: Kas checks on Quest that a far pinch does nothing and a touch still starts a game.

## 2026-12-08 — Flumpkin Catch: "let us back in"
- Kas: twister should vanish once all are out, a couple should bang on the wall to show they want back (no text/tags), close the hole after they're out (it looked like the only way home), no eyes on the gloves.
- Twister never left (gone dwellers kept state `leap`): fixed. Room games get `room.setPortal(open)`; Flumpkin Catch shuts its portal after the first twister and brings The Big One out through the glass. New `bang` behaviour on the glass (2 at round start, 1 more after 25 s with nobody home). Paw eyes removed from `tools.js`.


## 2026-12-08 Repo tidy-up
- Kas: "all games are working, tidy your house". Restore point: tag `pre-cleanup-2026-12-08` on main 91f824b (made by the one-shot branch-cleanup workflow, as the proxy refuses tag pushes).
- Deleted on GitHub: all `claude/backup-*` save points (incl. `claude/backup-2026-12-05`) and every feature branch whose PR was merged. Kept: main, branches with open PRs, and the branch of a thread still working.
- Deleted files: `src/games/throw/assets/origami_heroes_batch1.zip` and `origami_walkers_batch2.zip` (byte-identical copies of the hero GLBs already in that folder), `assets/.gitkeep`, and `tools/crystal-split.py` + `tools/glow-mask.py` (the Energy Crystal they built was removed with the Flumpkin rework). Retired games' folders were already gone; no source file imports anything missing.

## 2026-12-09 Seal Volleyball and Floor is Lava retired
- Kas retired both games for good ("a failed project"). Deleted `src/games/seal-volleyball/` (incl. the 14 MB seal.glb), `src/games/lava/` and `tests/lava.test.js`, plus doc references. Save point: branch `claude/backup-before-retire-seal-lava` (main 68b020f). Do not rebuild.

## 2026-12-09 Beach Catch (new game)
- Kas's brief: a catch-and-pass toy for young and autistic children, zero UI. Built `src/games/beach-catch/` around the art Antigravity committed (8 WebPs, 6 GLBs). Details in docs/NEXT.md.
- Main's CI was red from that asset-only folder (no index.js); PR 148 made `tests/game-folders.test.js` skip folders with no .js files.
- Decisions: stencil bit 0x80 (hub uses the low bits and 0x40); the ball never swaps worlds, a ray clip in its shader hides it behind the wall outside the opening; GLB parts get a small lit ShaderMaterial (fixed sun + ball bounce) instead of relying on scene lights; no DepthOccludable, transmission, Havok, bloom or shadow maps.
- Tests: 156/156, build passes. IWER emulator: game flow checked with dev hooks (IWER has no tracked hands here). Not a headset test. Save point `claude/backup-before-beach-catch` (main 039ff43).


## 2026-12-09 Slingshot Smash (new game, Havok for this game only)
- Kas's decision: plug in the other AI's Havok game as it is, Havok ONLY for this game, lazily, never app-wide.
- Found: with `features.physics: false` the IWSDK build replaces `@babylonjs/havok` with a throwing stub (dev and IWER still work, so it only fails on Pages). Fix: `lazyHavok` resolver in `vite.config.js` points the alias back at the real package; config stays physics false; the game registers PhysicsSystem itself and unregisters it on dispose. Any other game that wants Havok would get it the same way, but only with Kas's approval.
- Details and checks in docs/NEXT.md.

## 2026-12-09 Beach Catch round 2
- Kas's Quest test: hands upside down, dive sank into the sand, the frame looked fake, lantern string didn't match the hut, wanted moving water, the companion missed most hits, hits should lift so they don't look like they'll clip the edge, and a pass counter that restarts on a drop. All done; details in docs/NEXT.md. 172/172 tests, build, IWER flow check. Not a headset test.


## 2026-12-09 Beach Catch round 3
- Decision: no Havok/SDK grab for the ball. IWSDK grab has no release velocity, and passes must be steered so the companion nearly always returns them. Custom kinematics stay (documented in game.js).
- Natural passes: the child's direction and speed are kept; only the wall crossing is clamped and the speed scaled (closest to 1x) until a catchable point exists. The last catchable point is used, so harder hits go deeper. Short balls bounce on the sand first.
- New play: toss up from a hold, one-hand scoop of a floor ball, kick/header/keepy-ups, robot at 0.7 scale facing the ball before contact.
- Water: painted wave animation removed; 3D swash mesh on the back of the sand with per-wave noise, set waves and wet sand.
- Known: kick/header contact points are estimated from the part pivots; check on Quest that the ball meets the foot/head (the last-0.3 s magnet hides small gaps).

## 2026-12-09 Beach Catch round 4
- Far sand edge: the sand is a transparent material drawn after the painted bay so its back can fade with a ragged edge; keep render orders bay 1 < sand 1.5 < swash 1.6 < cliffs 2.
- cove_l1_bay.webp regenerated at 2048x1152 from the original (Lanczos 2x, unsharp mask, alpha feather 5 px, colour bled under transparent pixels, saved with exact=True so WebP keeps that colour).
- Start/idle variety and the new hit/newBest sounds live in game.js / audio.js; picks never repeat twice in a row.

## 2026-12-09 Beach Catch round 5
- Fumbles reuse the normal planner (ball.by = 'companion' during the scramble so the pass isn't counted twice); `fumbling` marks the save for the phew.
- countPass returns 'best' for a new best run; holdAndLob turns that into the dance.
- Copycat and wave-back read only the head pose and palm velocities from the play system; no new input code.
- Sunset is one shared uniform (`light.uDusk`) plus the light colours; no extra draw calls.
## 2026-12-09 Slingshot Smash sky world
- Pure 3D sky instead of painted cylinder shells (figure-ground clutter behind the blocks). Pure layout maths (cloud/islet placement, aiming-lane width, island profile, rock builder) lives in world-config.js so node tests check it; world-diorama.js only builds meshes.
- Far props stay out of the aiming lane: `laneHalfWidth(z)` projects the fortress (|x| <= 0.85) from a viewer 1.5 m in front of the wall.
- No side piers: shots and debris tumble off every edge. `pierColliders` is now empty (game.js still loops over it).
- Sky env map: PMREMGenerator.fromScene on an unstencilled copy of the sky (same program), size 64, rebuilt on world swap; listeners swap the texture before the old target is disposed. Applied to the island + crystalMat (room and portal clones, in game.js). Brass not changed on purpose.

## 2026-12-09 Beach Catch round 6
- The magnet feel on a toss came from judging the release on one frame's hand velocity: a lift that ended with a forward flick read as a throw and was steered into the robot's hands. Release now uses the peak velocity over 80 ms, and upward wins.
- Bounce catches removed: Kas: catching on the rebound "is not on". Short passes are lifted the minimum needed instead.
- The "cliff" look: the painted sea sat far below the sand's back edge. A 3D sea plane at sand level now meets the sand along `lipDepth(x)` (JS and GLSL copies in environment.js must stay the same).
- The portal mask is still a square rect inside the rounded hub outline; matching the rounded corners would be a core wall change.

## 2026-12-09 Beach Catch round 7
- "Ball magically goes to his feet": the last-0.3 s pull covered for a companion that hadn't arrived. Now reachability decides run / dash / dive up front, so the pull only closes a few cm.
- Mask rounded in the game itself (environment.js), copying the hub's corner rule rather than importing core code.
- Sand height now includes side dune banks; anything placed with `sandHeight` outside the play zone sits on the dunes.

## 2026-12-09 Slingshot Smash meadow world
- Pivot from the pure-3D sky (same day) to Beach Catch's painted backdrop + 3D foreground, because that worked in Beach Catch. Art packs live in src/games/slingshot/assets/worlds/<pack>/ (sky_backdrop, ground_seamless, tex_wood(+_normal), tex_stone(+_normal)); worlds in world-config.js are colour grades that name a pack.
- The meadow has a real static collider now (the deep drop is gone): landing logic in game.js (meadowT) replaces the old fall-below-3.2 m rule.
- Material.clone() does not copy onBeforeCompile; game.js copies it onto the portal clones.

## 2026-12-09 Slingshot Smash framing pass
- **Slingshot Smash framing pass (Kas 2026-12-09 21:55 + 22:08 Quest feedback on PR 160).** Black triangle on the arch top: one flat-top triangle in `natural_stone_arch.glb` is wound downwards, so it was back-face culled and showed as a hole; `repairFlatTop` (world-config.js) re-winds flat-top triangles and lifts sideways top normals at load (shadow planes were not the cause). Heights now come from the player and the room once at open (`frameWorld`): meadow = the real room floor (roomFloorY), deckY = sling rest height (clampRailHeight of the head) - 0.14 m, capped so a 0.6 m tower stays inside the window from the eye and never below the old -0.42 PH, and never lower than floor + 0.88 (arch height, not stretched). A grassy knoll (merged into the meadow mesh, same grass shader, vertex-colour shade) lifts the arch feet from the floor to deckY - 0.88, with a static collider; the archway stays open. Painted backdrop: full 360 degree cylinder, MirroredRepeat every 180 degrees (even repeat count, no seam), centred on the real eye, vertical span squeezed (1.05 rad) so the painted blue sky reaches into the window, hill line aimed at 45% of the window height (angle clamped to -0.30..-0.02 rad; a tall adult close to a small wall gets about 49-59%). Meadow 36 m+ wide from z +0.4, no haze side fade; it hands over to the painting's colour between frame.blendNear/Far. Life: drifting cloud shadows + clearer sunlit wind bands on the meadow shader (same breeze), pollen drifts with the breeze, 4 small gliding birds far over the hills in the existing birds InstancedMesh. No fences/bushes/3D foliage (Kas: they clash with the watercolour). Draw calls for world + arch unchanged (dome, wrap, meadow+knoll, motes, birds, arch). Checks: 179/179 tests (framing, wrap, arch repair), build; IWER: opens, triangle gone, no side cutoff when leaning, 5 worlds, a shot broke blocks, `__home()` disposes, no frame errors; 228 renderer calls for the whole app. Quest test pending. Save point `claude/backup-before-slingshot-framing`.

## 2026-12-10 Slingshot Smash painted layers
- **Slingshot Smash painted layers (Kas 2026-12-10, 3 new Nano Banana layers).** The 360 mirrored wrap of the old 16:9 `sky_backdrop.webp` (stretched + squeezed, which made the mountains flat) is gone and the file removed. Back to the Beach Catch recipe: `sky.webp` (opaque), `mountains.webp`, `hills.webp` (alpha, white fringes cleaned), 3072x768 WebP each, on open 200-degree arcs around the eye at their natural 4:1 aspect (vertical span = 2 x 100 deg / 4), radii 18 / 16 / 14 m, drawn back to front, so they slide against each other when you lean. All layers share one framing: the horizon row (25% up) sits at frame.horizonAngle (aimed at 45% of the window). The 3D meadow takes the composite of the 3 layers along the view ray and is fully painted by 12 m (before the hills layer). Dome zenith/mid = the top of sky.webp so the sky continues above the painting; worlds still tint everything by their grade. Gliding birds moved to 9-12 m (in front of the hills). +2 draw calls (3 layers instead of 1). Checks: 179/179 tests, build; IWER: art loads, layers visible, shot breaks blocks, `__home()` disposes, no frame errors. Quest test pending. Save point `claude/backup-before-slingshot-layers`.

## 2026-12-10 Slingshot Smash vibrant NB3 layers
- **Slingshot Smash vibrant NB3 layers (Kas 2026-12-10 10:24; the 4:1 set looked washed out).** New gouache art in assets/worlds/meadow/: `L0_sky.webp` (opaque), `L1_mountains_hills.webp`, `L2_flanking_trees.webp` (2048x1152 RGBA, black fringes decontaminated) and a new `ground_seamless.webp` for the 3D meadow + knoll. Layers are data in world-config.js `LAYERS` (file, radius, widen): open 164-degree arcs at natural 16:9 aspect around the eye, radii 19 / 14.5 / 12 m, trees widened 6.5%, drawn back to front. Shared horizon row 40% up (valley floor meets the mountains) placed at frame.horizonAngle; the meadow composites all 3 layers along the view ray and is fully painted by 11 m. Dome zenith/mid = top of L0. Swapping art = replace the files (same names, 16:9 framing). Gliders at 8-10 m. Checks: 179/179 tests, build; IWER: art loads, clouds/mountains/trees visible, horizon mid-window, shot breaks blocks, `__home()` disposes, no frame errors. Quest test pending. Save point `claude/backup-before-slingshot-nb3`.

## 2026-12-10 Slingshot Smash backdrop fitted to the window
- **Slingshot Smash backdrop fitted to the window (Kas 2026-12-10 10:35: "mountains are flat").** Cause: PR 162/163 spread each 16:9 picture over a 164-degree arc (92 deg tall), but the window only covers about 70 x 45 deg from the eye, so the mountains showed at about half the size they have in the picture. Beach Catch instead fits its shells to the window as the player sees it. Now the same: `frameWorld` returns the window angles (`win`), and `paintingArc(horizonAngle, horizonV, win)` makes the picture span the window width x1.3 (max 1.25 rad half-angle) and clear the window top, keeping 16:9 (about 91 x 51 deg for a 1.1 x 0.66 m wall at 0.8 m). Sky layer widened 1.35 (plain sky, so leaning doesn't find its edge), trees 1.065. Checks: 179/179 tests, build; IWER: mountains and flanking trees fill the window, shot breaks blocks, `__home()` disposes, no frame errors.

## 2026-12-10 Wall steady while a game opens
- Kas's Quest video: reaching into a portal and pulling the hand back, the wall came forward with the head and snapped back. Stills showed the wall art stuck in the view for several frames at the pop, then jumping. Emulator profile: one 4.3 s frame at the pop, almost all shader compile/link (`setProgram` > `getProgramInfoLog`) plus texture uploads, because the game's lights also force every wall material to recompile. Not the anchor hold (centre never changed in the trace).
- Decision: prewarm instead of changing games. `src/play/prewarm.js` builds the hidden game a few milliseconds per frame (custom: three's compileAsync compiles everything in one frame and never resolves without KHR_parallel_shader_compile; the SDK has no prewarm). The launch holds before the pop until warm, at most 3 s. Games may add `ready` and `warmMaterials` (docs/ADD-A-GAME.md). Wall games are now created at LIFT_AT (0.5 s) instead of 0.95 s.
- Tests: 183/183, build OK. IWER: all 14 games open/play/home with no frame errors. Quest test pending.

## 2026-12-10 Wall back to basics
- Kas still saw the slide after PR 165 and asked to keep the wall basic. Decision card: "Strip to basics". Removed escapees/stampede, Easter Eggs, shards, storm, portal tension, game `leak` fields, and the eye-level lean (content behind the glass now has true parallax). All in Git history before this change.
- Measured in IWER: hub draw calls about the same (portals dominate), triangles ~146k reported for both eyes. Not a headset test.

## 2026-12-10 Slingshot Smash 360 panorama
- **Slingshot Smash 360 panorama test (Kas 2026-12-10 12:04, ChatGPT brief used as a guide: "let's try this").** The window-fitted painted layers (L0_sky / L1_mountains_hills / L2_flanking_trees, `LAYERS`, `paintingArc`, the gradient dome) are gone. The world behind the fortress is now ONE equirectangular 360 panorama (`assets/sky360/woodland.webp`, Kas's ChatGPT "Enchanted Woodland Valley", 1774x887) on a stencilled inward sphere that is re-centred on the eye every frame (`setEye` from game.js), so it is infinitely far: it turns with the head, never slides when you lean and is identical in both eyes. Lookup by view direction in the shader (u = atan(x, -z), v = asin(y); picture centre straight through the window, horizon at eye level), no mipmaps (no seam line; Quest magnifies it anyway), wrapS repeat. Data-driven: `ENVIRONMENTS` in world-config.js (id, sky file, yaw, intensity, ground on/off, groundTexture/groundColor, blend near/far); each world has `env` (all 5 = woodland; the world grades still tint, Sky Meadow is untinted). A new world = a 2:1 WebP in assets/sky360/ + one config line. Mode A (default, `ground: false`): only the panorama, plus the 3D knoll the arch stands on (the meadow mesh's draw range is cut to the knoll); the meadow collider stays. Mode B (`?ground=1` or `ground: true`): the full 3D meadow, fading into the panorama's own colour along the view ray between blend.near and blend.far (5-16 m). Dev overrides in the URL (`?ground=1&yaw=0.1&bright=1.1&blend=5,16`) and `__slingshot.env({...})`. PMREM env for the blocks is now rendered from the panorama (+ ground disc in Mode B). Draw calls: one fewer than before (sphere instead of dome + 3 arcs = -3, total world 4). Checks: 181/181 tests (new 360-environment test), build; IWER: panorama loads, Mode A and Mode B render, 5 worlds switch, a shot broke blocks, `__home()` disposes, no frame errors (216 renderer calls for the whole app). Known: the image is only 1774x887 (about 5 px per degree; Quest 3 shows about 20), so it will look soft, and its left/right edges don't match perfectly (seam is behind the player). Quest test pending. Save point `claude/backup-before-slingshot-360`.
- Why: Kas's Quest tests kept showing flat mountains and "trees on the floor" with window-fitted 16:9 layers. Painted NEAR things (trees, foreground grass) can't survive stereo and head motion; a true 360 at infinity behaves like a real far view, and swapping worlds becomes one image. Mode B exists in case the painted ground looks wrong under the floating arch.

## 2026-12-10 Slingshot Smash far-only layers (360 dropped)
- **Slingshot Smash: 360 panorama dropped, far-only painted layers (Kas 2026-12-10 12:33).** Kas tested PR 167 on Quest: both modes were "the worst so far": the 360 picture read as a fuzzy sphere far away with no clear detail (1774x887 = about 5 px/deg), Mode A felt like floating. Back to the PR 164 window-fitted layers (game folder + test restored from `claude/backup-before-slingshot-360`; `assets/sky360/` removed), WITHOUT the painted flanking-trees layer `L2_flanking_trees` (painted near trees looked flat / "on the floor"). Now: L0 sky (19 m) + L1 far mountains and hills (14.5 m), fitted to the window, 3D meadow + knoll in front, fully painted by 11 m. One fewer draw call. Rule: painted art must be FAR things only; anything near is real 3D. Checks: 180/180 tests, build; IWER: sky, mountains and meadow show, shot breaks blocks, `__home()` disposes, no frame errors. Quest test pending.

## 2026-12-10 Wall refresh (static wall, no launch hold)
- Kas: "the wall does not stay static"; wants no unnecessary processes and no slower game starts. Decision: the wall's content never moves except during the launch/return animation the person triggers. Removed shake/jelly/tremble/hover rise/press dip, the prewarm hold, and dead per-frame work (hidden charge paths, conduits, lean). Prewarm now only runs in the background.
- Honest note: some swim of virtual content against passthrough is normal on Quest (rendering vs camera latency, most visible up close and when frames drop). If Kas still sees it after this, measure fps with OVR Metrics Tool before more code changes.
- Tests 179/179, build OK, IWER all 14 games open/play/home. Quest test pending.

## 2026-12-10 Build games at the press
- Kas: the drag depends on the game (Slingshot most, Splat none) and in tool games happens as the hand leaves the reactor. Cause: the frame that builds/first draws a game is long; during it Quest's reprojection only corrects rotation, so content follows head translation. Decision: build every game hidden at the press, warm it during the launch, hold the charging box at the pop until warm (cap 3 s from press). Kas asked for an animation while loading, so this hold is wanted (unlike the earlier still pause).

## 2026-12-10 Hyperjump charge
- Kas wanted the Slingshot wait at the pop to be a cool loading animation that doesn't slow light games. Decision: a progress-driven charge on the lifted box (edge fill + hex ring), hyperspace streaks inside the portal, sparks + rising ticks while holding, pop when full. Built only from existing neon materials plus one shader compiled at hub build, so the animation itself adds no loading. Pop sounds moved to the real pop moment.

