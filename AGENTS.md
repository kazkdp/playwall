# PlayWall Agent Rules

Keep `AGENTS.md` canonical across all agent tools. Ignore `graveyard/` (retired games): never read, search, fix, or reuse anything there unless Kas explicitly names it.

## Fast Context Boot (Save Tokens)
- **Continuing an existing game:** If `src/games/<game>/HANDOFF.md` exists, read it first and start work—do NOT re-read `docs/PLAYWALL.md`, `docs/NEXT.md`, or `docs/SDK.md` unless adding a new XR/SDK capability or touching core systems.
- **Starting a new game or working on the core wall:** Read `docs/PLAYWALL.md`, `docs/NEXT.md`, and `docs/SDK.md` first. Use `docs/ADD-A-GAME.md` to plug in a game folder and `docs/DEPTH-WINDOW.md` for deep 3D worlds behind the wall.
- **Updating `HANDOFF.md`:** When asked to update `src/games/<game>/HANDOFF.md` before a commit or chat reset, keep it strictly under 60 lines (active files, locked coordinates/contracts, active worlds/assets, settled decisions, next 1–3 tasks).

## Who May Change What (Applies to Every AI Agent)
Claude is the project lead and owns the core wall. Every other agent (ChatGPT/Codex, Antigravity/Gemini, Google AI Studio, etc.) may only build individual games and plug them into the wall:
- **Allowed:** `src/games/<game>/`, that game's own tests, and `src/games/<game>/HANDOFF.md`.
- **Not allowed without asking Kas first:** `src/index.js`, `src/wall/`, `src/play/`, `src/games/index.js`, `src/games/kit.js`, `src/games/preview-kit.js`, `src/components.js`, `iwsdk.config.json`, `package.json`, `.github/workflows/`, agent rule files, core docs (`docs/`), and other games' folders. If a game needs a core change, ask Kas and describe it—do not make it yourself.
- **Core docs ownership:** Only Claude updates `docs/NEXT.md` (what changed, exact test outcomes, known bugs, next task) and `docs/DEVELOPMENT.md` (decisions, issues, next steps). Game-only agents record state in `src/games/<game>/HANDOFF.md`.

## Core Product & Architecture Rules
- **One continuous MR session:** The wall is the home, selector, stage, and origin of every experience. No reload or navigation away when switching games.
- **Fun first, accessible by design:** Hands first, optional controllers, large clear interactions, no mandatory grind or complex meta-game. Adult sets placement, width, height, orientation, and space; locked wall never moves; passthrough is default; **do not reward force**; keep setup out of player navigation; treat tracking loss and uncertain placement conservatively.
- **Game folder contract:** One folder per game in `src/games/<game>/` containing `index.js` (light startup metadata: `id`, `title`, `color`, `order`, `icon`, `preview`, `tool`, `room`, and `load: () => import('./game.js')`), lazy-loaded `game.js`, and game-only files. Auto-discovered via `import.meta.glob` (`order` sets portal sequence). Never import from another game's folder (`tests/game-folders.test.js` enforces this; Claude moves helpers to `kit.js`/`preview-kit.js` when a second game needs them). Never commit an asset-only folder inside `src/games/` without `index.js`.
- **Clean lifecycle & repo hygiene:** Each game cleans up its own assets, listeners, timers, and audio on exit. Never overwrite legacy `vrtest` experiments. When a world or mechanic inside a game is scrapped/pivoted, delete the unused code instead of keeping dead worlds in the folder (Git history preserves them).
- **Privacy & release safety:** No private family information, analytics, secrets, unnecessary network calls, unapproved licensing changes, or production/store packaging without agreement.

## SDK-First & Quest 3 Rendering Rules
- **IWSDK 1.3.0 baseline:** Use Meta IWSDK and its supported Three.js runtime (ECS, grab/poke, scene understanding, anchors, depth, assets, audio) before writing custom XR infrastructure; record a short reason if custom code is necessary. Check actual installed API/types before coding. Do not claim local MCP/Meta skills are available in a GitHub/cloud-only chat. Update IWSDK deliberately after release-note and regression review. No repeated engine feasibility studies or arbitrary migration gates (Unity remains a fallback only if a concrete IWSDK blocker cannot be resolved).
- **Quest 3 hard rendering bans:** Never use real-time shadow maps, `MeshPhysicalMaterial.transmission > 0`, `MinMaxSoftOcclusion`, `ShadowCatcher`, or post-processing bloom. Use stencil bit `0x80` (never `0x04`) for self-owned recessed portal masks. Load `.glb` assets via Vite static `?url` imports on the main thread (never Web Worker decoding).
- **Interaction discipline:** Preserve the last physically working version. Use IWSDK ECS grab/poke components before writing custom input logic. Keep visual meshes separate from application state and SDK interaction targets, and separate SDK interaction from wall constraints. Never call mocked-frame tests runtime verification, and never mark a feature verified on Quest until Kas tests it on hardware.

## Tiered Testing & Output Rules (Keep Quality High, Cut Token Waste)
- **Tier 1 (Small tweaks / GLB wiring / lighting):** Run ONLY the active game's unit tests. Do NOT run full repo tests, IWER emulator, or render captures.
- **Tier 2 (Visual or gameplay milestone):** Run the active game's unit tests + `npm run build`. Run clearance checks ONLY if track/geometry changed. Run the IWER emulator (`@iwsdk/vite-plugin-dev`) ONLY when XR hand/input interaction mechanics changed, and report actual pass/fail. For visual changes, take AT MOST 1–2 quick internal offscreen screenshots in `/tmp/` to inspect your own lighting, scale, and silhouettes—do not loop endlessly on renders.
- **Tier 3 (Pushing to `main` or opening a PR):** Run full `npm test` + `npm run build` and report actual pass/fail results (do NOT re-run IWER unless interactions changed).
- **The readout (Kas, 2027-01-01, permanent while PlayWall is being made):** `src/readout.js` shows frame rate, late frames, moving against still head, what slows it, draws, triangles, resolution and the last error above the play area in every game, so a Quest screenshot carries the numbers. Don't build another one per game. A game may add `debug: () => ({ place, note })` to what `create()` returns (the world or level, one short note). `?debug=0` hides it for one visit, `?sharp=1.2` tries another sharpness, `?edges=1` draws the edges of the view with the fewest dots. Before the store submission, set `TESTING` to `false` in `src/testing.js`: that is the only switch.
- **No cosmetic test bloat:** Write tests for gameplay loops, state transitions, clearances, and crash guards. Do NOT add unit tests for decorative polish (particles, petals, colours, ambient props).
- **No user preview packages:** NEVER generate standalone desktop `.html` previews, downloadable PlayWall `.zip` builds, or `.mp4` videos unless explicitly requested. *(Exception: Headless Blender production kit `.zip`s are allowed in `/tmp/` when requested—never commit `/tmp/` renders or kit `.zip`s to the repo.)*
- **Scope lock:** Complete ONLY the requested changes, then stop. Do not run open-ended polish loops unless asked.

## Git & Merging
- **Claude PRs:** `.github/workflows/auto-merge.yml` squash-merges PRs from `claude/*` branches opened by `kazkdp` into `main` once CI passes, then publishes Pages. Claude opens the PR and stops (do not call the merge API; mark draft or label `hold` to keep open). Do not publish an experimental replacement over the core wall before Kas confirms.
- **Game-only pushes:** Keep changes small and testable; use branches for risky experiments. Never push a broken build to `main`.
