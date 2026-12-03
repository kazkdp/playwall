# PlayWall

A hand-first mixed-reality wall for Meta Quest, built with Meta Immersive Web SDK.

**Open the main wall in Quest Browser: https://kazkdp.github.io/playwall/**

Pinch the green handle to move the wall. Tap width, height and turn controls to adjust it, then tap **Set Wall** to lock it. Hold **Hold to Edit** for five seconds to change it again. When Quest Browser can save the wall’s spatial anchor, the app shows **Wall Saved**; otherwise the lock is for that session only.

Adult setup in clear space. Do not touch a physical wall.

## Development

Start with [AGENTS.md](AGENTS.md) and the [current handoff](docs/NEXT.md). Run `npm ci`, `npm test` and `npm run build`. `npm run dev` starts the IWSDK dev server with the IWER emulator. The [development log](docs/DEVELOPMENT.md) records release decisions.
