@AGENTS.md

## Antigravity-only rule: main wall is off limits (Kas, 2026-12-06)
- **Claude is the main developer of PlayWall and owns the main wall / hub.**
- **For all Antigravity agents:** games are made individually, and the main wall is **strictly off limits**. This applies to everything in this project.
- **You can add a game to the main wall — that's it.** Adding a game means adding its folder in `src/games/<game>/` (auto-discovered by `src/games/index.js`).
- Keep all work strictly inside the game's own folder (`src/games/<game>/`, plus its own tests and handoff notes in `docs/`). Never edit `src/index.js`, `iwsdk.config.json`, `src/wall/`, `src/play/`, `src/games/index.js`, or other games unless Kas explicitly asks.
