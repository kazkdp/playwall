# PlayWall development instructions

Read docs/PLAYWALL.md, docs/NEXT.md and docs/SDK.md before work.

- One continuous MR session. The wall is the home, selector, stage and origin of every experience. Do not navigate away to play or switch games.
- Fun first, accessible by design. Hands first, optional controllers, large understandable interactions, no mandatory grind or complex meta-game.
- Adult sets placement, width, height, orientation and space. Locked wall cannot move. Passthrough is the default. Do not reward force. Keep setup out of player navigation. Treat tracking loss and uncertain placement conservatively.
- Use Meta IWSDK and its supported Three.js runtime; avoid duplicate engines, duplicated interaction logic, and custom XR session managers unless justified.
- Keep wall ownership separate from game ownership; each game cleans up its own assets, listeners, timers and audio. No reload when switching games.
- Keep changes small and testable; use branches for risky changes. Never overwrite legacy vrtest experiments.
- Run tests and build; report actual results. Physical Quest validation belongs to the user. Do not mark a feature done on headset until verified. Record decisions, issues and next steps in docs/DEVELOPMENT.md.
- No private family information, analytics, secrets, unnecessary network calls or unapproved licensing changes. No production release or store packaging without agreement.

## SDK-first rule (2026-12-03)
- Read docs/SDK.md and docs/NEXT.md before any feature work. For every XR capability, check the installed SDK version, its actual public API/types, official docs and examples, and relevant Meta agent skill before writing custom infrastructure. Use the SDK's ECS, input, poke/grab, scene understanding, anchors, physics, depth, asset and audio systems where appropriate. Record a short reason if custom code is necessary.
- IWSDK 1.2.0 is the verified baseline; update deliberately after reviewing release notes, resolving matching package versions and running regression checks. Do not blindly follow older or main-branch-only examples.
- Local agents: enable the official IWSDK reference/MCP workflow and Meta skills as described in docs/SDK.md. Do not claim they are installed or available in a GitHub-only chat.
- Build small playable improvements. No repeated engine feasibility studies or arbitrary migration gates. Unity remains an alternative if a concrete, important IWSDK limitation cannot reasonably be resolved.
- Keep docs/NEXT.md current on every meaningful change: what changed, exact test outcomes, known bugs, next task. Keep AGENTS.md canonical across agent tools. Never include personal data or secrets.

## Interaction development rule
- Preserve the last physically working version. Use actual IWSDK ECS grab/poke components before writing new input logic. Keep visual meshes separate from application state and SDK interaction targets. Do not call mocked-frame tests runtime verification. Check interaction changes in the IWER emulator (dev server from `@iwsdk/vite-plugin-dev`) and record actual pass/fail, and never claim physical success without owner test. Separate SDK interaction from wall constraints. Do not publish an experimental replacement over the current wall before owner confirms it.

## Main wall is off limits for game work (Kas, 2026-12-06 — applies to everything)
- **Games are made individually; the main wall is off limits.** All work on a game must stay strictly inside that game's own folder (`src/games/<game>/`, plus its own tests and handoff notes in `docs/`).
- **You can add a game to the main wall — that's it.** Adding a game means adding its folder `src/games/<game>/` (auto-discovered by `src/games/index.js`). Never edit the main wall or hub (`src/index.js`, `iwsdk.config.json`, `src/wall/`, `src/play/`, `src/games/index.js`, or other games) while creating, updating, or fixing a game unless Kas explicitly asks for a main-wall change.

## Games and merging (2026-12-04)
- One folder per game in `src/games/<game>/`: `index.js` (light metadata loaded at startup: id, title, color, order, icon, preview, leak, tool, room, and `load: () => import('./game.js')`), `game.js` (the game, loaded only when its portal opens or a hand reaches for it), plus any files only that game uses. Folders are found automatically (`import.meta.glob` in `src/games/index.js`); portals follow `order`. Adding a game = adding a folder; removing one = deleting its folder. Shared code: `src/games/kit.js`, `src/games/preview-kit.js`. A game never imports from another game's folder (`tests/game-folders.test.js` checks this); move a helper to the shared files only if Kas approves or a second game genuinely needs it without touching the main wall.
- Merging: `.github/workflows/auto-merge.yml` squash-merges a PR from a `claude/*` branch of this repo, opened by kazkdp, into main once its CI run passes, then publishes main to Pages. Agents open the PR and stop; do not call the merge API. Mark a PR draft or label it `hold` to keep it open.
