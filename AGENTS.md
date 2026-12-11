# PlayWall development instructions

Read docs/PLAYWALL.md, docs/NEXT.md and docs/SDK.md before work.
Ignore `graveyard/` (retired games): don't read, search, fix or reuse anything there unless Kas names it.
To plug in a finished game folder by hand, follow docs/ADD-A-GAME.md. To show a deep 3D world behind the wall (a "depth window"), read docs/DEPTH-WINDOW.md.

## Who may change what (Kas, 2026-12-06) — applies to every AI agent
Claude is the project lead and owns the core wall. Every other agent (Antigravity/Gemini, ChatGPT/Codex, Google AI Studio or any other) may only build individual games and plug them into the wall:
- Allowed: a game's own folder `src/games/<game>/` (found automatically by `src/games/index.js`), plus that game's own tests and handoff notes.
- Not allowed without asking Kas first: the core wall, meaning `src/index.js`, `src/wall/`, `src/play/` (hub, portals, launch, pull ring), `src/games/index.js`, the shared `src/games/kit.js` and `src/games/preview-kit.js`, `src/components.js`, `iwsdk.config.json`, `package.json`, `.github/workflows/`, these agent rule files, and other games' folders.
- If a game needs a core change, ask Kas and describe it; do not make it yourself.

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

## Games and merging (2026-12-04)
- One folder per game in `src/games/<game>/`: `index.js` (light metadata loaded at startup: id, title, color, order, icon, preview, tool, room, and `load: () => import('./game.js')`), `game.js` (the game, loaded only when its portal opens or a hand reaches for it), plus any files only that game uses. Folders are found automatically (`import.meta.glob` in `src/games/index.js`); portals follow `order`. Adding a game = adding a folder; removing one = deleting its folder. Shared code: `src/games/kit.js`, `src/games/preview-kit.js`. A game never imports from another game's folder (`tests/game-folders.test.js` checks this); move a helper to the shared files when a second game needs it.
- Merging: `.github/workflows/auto-merge.yml` squash-merges a PR from a `claude/*` branch of this repo, opened by kazkdp, into main once its CI run passes, then publishes main to Pages. Agents open the PR and stop; do not call the merge API. Mark a PR draft or label it `hold` to keep it open.
