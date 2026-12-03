# PlayWall development instructions

Read docs/PLAYWALL.md and docs/DEVELOPMENT.md before work.

- One continuous MR session. The wall is the home, selector, stage and origin of every experience. Do not navigate away to play or switch games.
- Fun first, accessible by design. Hands first, optional controllers, large understandable interactions, no mandatory grind or complex meta-game.
- Adult sets placement, width, height, orientation and space. Locked wall cannot move. Passthrough is the default. Do not reward force. Keep setup out of player navigation. Treat tracking loss and uncertain placement conservatively.
- Use Meta IWSDK and its supported Three.js runtime; avoid duplicate engines, duplicated interaction logic, and custom XR session managers unless justified.
- Keep wall ownership separate from game ownership; each game cleans up its own assets, listeners, timers and audio. No reload when switching games.
- Build foundation before full games. Keep changes small and testable; use branches for risky changes. Never overwrite legacy vrtest experiments.
- Run tests and build; report actual results. Physical Quest validation belongs to the user. Do not mark a feature done on headset until verified. Record decisions, issues and next steps in docs/DEVELOPMENT.md.
- No private family information, analytics, secrets, unnecessary network calls or unapproved licensing changes. No production release or store packaging without agreement.
