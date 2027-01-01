# IWSDK reference and working agreement

Last checked 2026-12-27. A map to the official SDK and the few places PlayWall does its own thing. Check the installed types and docs before relying on it.

## Version
@iwsdk/core 1.3.0 (pinned, with super-three 0.185.0), plus @iwsdk/cli and @iwsdk/vite-plugin-dev 1.3.0 (upgraded from 1.2.0 on 2026-12-27; notes below that name 1.2.0 were checked on that version). package-lock.json is committed and CI uses `npm ci`. Upgrade deliberately: read the release notes, bump the matching packages together, run tests, build and an emulator check, then ask Kas to test on Quest. Check the current release with `npm view @iwsdk/core dist-tags --json`.

Trimmed from the build: `iwsdkDev({ bundle: { exclude: ['spatialUI'] } })` in vite.config.js leaves out the SDK's floating panels (PanelUI/UIKitML, 172 KB gzipped at startup), which nothing uses. To use panels, remove it from `exclude`. Never exclude `audio`, even though nothing uses its `AudioSource` component: the SDK audio system creates the `AudioListener` on `player.head` that games play positional sound through.

## Official references
- Docs, guides, API and examples: https://iwsdk.dev/ and https://developers.meta.com/vr/documentation/iwsdk/guides/overview/
- Source: https://github.com/meta/immersive-web-sdk
- AI workflows and MCP tools: https://iwsdk.dev/ai/getting-started.html, https://iwsdk.dev/ai/mcp-tools.html
- Meta agent skills: https://github.com/meta-quest/agentic-tools (hz-iwsdk-webxr; hz-store-pwa only when packaging)
- Agent guidance shipped with the installed SDK: node_modules/@iwsdk/core/dist/agent-guidance

## What PlayWall uses from the SDK
| Need | SDK piece |
|---|---|
| Project, world, XR session | `iwsdk.config.json`, `virtual:iwsdk-project`, `World.create`, `defineComponents`, `createSystem` (same layout as `npx @iwsdk/create@1.3.0 --target ar`) |
| Lighting | Native scene `public/scenes/wall.iwsdk.scene.json`: root `IBLTexture` (`room`, built in, no network) + HemisphereLight + one DirectionalLight without shadow maps (without lights MeshStandardMaterial renders black). `ContactShadow` exists for props later |
| Wall frame and corner dragging | OneHandGrabbable + RayInteractable, `Grabbed`/`Hovered` tags |
| Buttons and game hexes | PokeInteractable + RayInteractable, `Pressed`/`Hovered` tags |
| Fingertips in games | `this.player.indexTipSpaces.left/right`, gated by `this.input.xr.getPrimaryInputSource(side)` |
| Hands in games (pick up, throw, wipe) | `this.player.gripSpaces.left/right` and `this.input.xr.getSelectState(side)` (covers pinch and trigger) |
| Real furniture & room bounds | `world.features.sceneUnderstanding` + optional `meshDetection`/`planeDetection`: SDK `SceneUnderstandingSystem` makes `XRMesh` & `XRPlane` entities; PlaySystem.furniture() and Throw!'s `flyers.js` read bounded surfaces & ceiling height so creatures roam real room depth and skim over real tables/couches |
| Real hands over game content | Heartwood `hand-punch.js` (from Potion Pour, 2026-12-07): clone of the SDK hand SkinnedMesh, transparent-black NoBlending, renderOrder 998; no depth sensing needed |
| Depth occlusion | deferred (2026-12-06): `DepthSensingSystem` + `DepthOccludable` on Throw!'s instanced shaders + `MeshPhysicalMaterial.transmission` on the glass capsule froze Quest 3 on Throw! launch; removed until tested in isolation on headset |
| Sounds from a creature's position | three `PositionalAudio` on the SDK's `AudioListener` (on `player.head`), fed by synth nodes (Fluffkin, Throw! 5-voice spatial pool) |
| Controller rumble | `gamepad.hapticActuators[0].pulse` of the SDK's primary input source (`hands[i].buzz`) |
| Hand or controller, pointing ray | `source.hand` and `this.player.raySpaces.left/right` (passed to games as `hand` and `dir`) |
| Hand shape (fist, open palm, palm direction) | custom `src/play/hand-shape.js` over the SDK hand adapter's joint poses (`visualAdapters.hand[side].jointTransforms`); IWSDK has no fist/palm gesture. Passed to games as `hands[i].shape` |
| Hiding the controller model for a game's own tool | game sets `hidesControllers`; PlaySystem hides the children of the SDK controller adapter's `visual.model` (custom; IWSDK's `toggleVisual` would hide the model itself, which PlaySystem reads as tracking lost) |
| Emulator | `@iwsdk/vite-plugin-dev` injects IWER in dev only (`injectOnBuild: false`) |
| glTF models | `AssetManager.loadGLTF(url, key)` (the SDK's GLTFLoader with caching; WebP textures need no decoder). Creatures are NOT GLBs: Flumpkins are pure three.js (`star-soot.js`) and Throw! origami creatures are pure-code open-sheet `InstancedMesh` geometries (`paper-roster.js`, Kas's decision 2026-12-05) |

Physics: `world.features.physics: false` (2026-12-06). Throw! no longer bounces balls and IWSDK 1.2.0 exposes no collision callbacks, so spinning up the 2.1 MB Havok WASM worker just to apply gravity to 1-4 non-bouncing balls was unnecessary overhead; Throw! integrates ballistic arcs + swept segment hit-testing directly.

## Custom code, and why
- **Render resolution** (`src/index.js`): three.js `renderer.xr.setFramebufferScaleFactor(sharpness())` (1.4, from `src/testing.js`) and `setFoveation(edges())` (0.3; `?edges=1` tries the fewest dots at the edges of the view); IWSDK has no config option for them.
- **Tool well glove** (`wearGlove` in `src/play/tools.js`, 0.16): IWSDK draws a tracked hand as a skinned mesh (`AnimatedHand` in @iwsdk/xr-input, model loaded from the WebXR input profiles CDN). The glove is a clone of that skinned mesh on the same skeleton with its own MeshStandardMaterial (patched with `onBeforeCompile` to roll on along the SDK's `wristDist` attribute); the SDK's mesh and materials are untouched. The SDK has no tool or hand-skinning API. 0.16.1: the glove uses MeshPhysicalMaterial (sheen), its own BufferGeometry that shares the SDK's attribute buffers and adds a `tipW` attribute (fingertip weights from the model's skin weights), and a small badge parented to the SDK model's `middle-finger-metacarpal` bone (bones carry the WebXR joint frames: -z to the fingertip, +y out of the back of the hand).
- **Opening honeycomb** (`honeycomb` in `src/play/glass-wall.js`, 0.14; was a single growing hex window): instanced stencil masks (`world.render.stencil: true`) that the running game is drawn through while the tiles swing open. Material stencil state on a three `InstancedMesh`, no custom shaders; the SDK has no reveal or transition component.
- **Depth window** (Flumpkin Catch's Soot World, `src/games/fluffkin/soot-world.js`): a game's own wall-sized stencil mask (ref 128, renderOrder -90) and a real 3D world up to 5.4 m behind the glass. How-to for reuse: docs/DEPTH-WINDOW.md.
- **Glass wall portals** (`src/play/glass-wall.js`): the dimension behind the glass, the reactor tunnel and each portal's world are only drawn where a stencil mask at the glass plane wrote their value (glass 1, reactor 2, portals 3 and up, game window 64; the dimension tests the low five bits, `BEHIND = 0x1f`, so it never shows inside the game window). Eye level (0.12) is a shear matrix on the content behind each mask, from `player.head`; the SDK has no off-axis portal camera. Same material stencil state, no custom shaders. The SDK has no portal component.
- **Pull-ring**: an invisible `OneHandGrabbable` proxy; the play system turns how far it is pulled into the ring and cord pose and goes home past 24 cm. The SDK's grab pointer is a fixed 7 cm sphere at the hand (pmndrs `createGrabPointer` with no options, not configurable through IWSDK), so the proxy itself is made large (15 cm radius) to make grabbing easy.
- **Wall anchor** (`src/wall/wall-system.js`, `src/wall/wall-anchor.js`): native WebXR `createAnchor`, `requestPersistentHandle` and `restorePersistentAnchor` through the SDK's own session, frame and reference space. The SDK's shared XRAnchor quietly makes a new anchor if restoring fails, but a locked wall must never move by itself, so it fails closed instead. Revisit if the SDK adds an explicit restore status. Quest re-estimates anchors constantly, so the wall does not copy the anchor pose every frame: it holds still and only follows a large change that lasts 1.2 s, or snaps after a reset or tracking gap (`shouldFollow`). Hidden wall controls remove `RayInteractable`/`OneHandGrabbable`/`PokeInteractable` (the SDK releases grabs on disqualify, but leaves `Hovered`/`Pressed`, which the wall clears). `src/frame-guard.js` replaces `world.update` with the same per-system loop wrapped in try/catch, because one thrown error otherwise ends three.js's XR animation loop.
- **Flumpkin Catch grab** (`updateGrabbers` in `src/games/fluffkin/game.js`): custom, not `OneHandGrabbable`, for the same reason as Throw! (the SDK's fixed 7 cm grab sphere plus pinch is too fiddly for small moving creatures). Uses the play system's hand shape: fist within 19 cm, palm-up hop-in within 32 cm, two-hand scoop. Paw gloves clone the SDK hand SkinnedMesh on both hands (`wearGlove` in `src/play/tools.js`).
- **Throw! hold, ballistic throw & instanced patterned origami** (`src/games/throw/game.js`, `paper-roster.js`, `sketchbook.js`, `flyers.js`): hold & throw are custom because SDK `OneHandGrabbable` requires pinch/squeeze inside a 7 cm sphere and WebXR pinch hysteresis releases too late on open-hand throws; Throw! tracks raw palm center over a 44 ms weighted window and fires release on finger-opening velocity (`dCurl/dt`), integrating gravity + swept segment hits directly (no Havok WASM). Origami creatures are pure-code `InstancedMesh` open-sheet folded planes (11 pools + 1 instanced floor-shadow pool) using `onBeforeCompile` on `MeshStandardMaterial` for GPU wing animation, duo-tone procedural species patterns, radial paint-wash shading, and `DepthOccludable` (`HardOcclusion`).
- **Game touches** (`src/play/play-system.js`): the SDK's fingertip spaces converted to wall coordinates and hit-tested against game objects (balloons, bugs, the ball), which are free positions on the wall rather than entities.
- **Beat Flow rails, beat clock and slaps** (retired, `graveyard/beatflow/`): riding a moving curve at any depth, swept downward-slap tests and a beat clock locked to the Web Audio clock are not SDK grab/poke interactions (those are for static targets); rails are 8 slots in one pre-allocated BufferGeometry written in place.
- **Sound** (`src/games/kit.js`): a tiny WebAudio synth, so there are no audio files or network calls.

## Not installed (needs Kas's OK)
- `@meta-quest/metavr`: Meta SDK licence and it collects usage data. The dev plugin skips telemetry without it.
- `@iwsdk/reference`: large local corpus.

## Local agent setup (optional)
On a local machine: `npx iwsdk adapter sync --tools codex`, `npx iwsdk dev up --ai-mode agent`, `npx iwsdk dev status`. Check the CLI help first. In the Claude cloud container `npm run dev` cannot download its managed Chromium, so run plain Vite (`npm run dev:runtime`) and drive the preinstalled Chromium with Playwright; see docs/NEXT.md.
- **Leak sounds** (`src/play/leaks.js`, 0.13; removed 2026-12-10, pattern kept for reference): three `PositionalAudio` on the AudioListener the SDK's AudioSystem puts on `player.head`, fed by synthesised WebAudio nodes (`setNodeSource`), because `AudioSource` only plays files and the project has no audio assets.
