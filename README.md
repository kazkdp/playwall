# PlayWall

A hand-first mixed-reality wall for Meta Quest, built with Meta Immersive Web SDK.

**Open the main wall in Quest Browser: https://kazkdp.github.io/playwall/**

Pinch any edge of the frame and drag to move the wall; it stays straight while you hold it and turns to face you when you let go. Pinch a yellow corner and drag to resize it. Press **Set Wall** in the middle to lock it. Hold **Hold to Edit** for five seconds to change it again. When Quest Browser can save the wall’s spatial anchor, the app shows **Wall Saved**; otherwise the lock is for that session only.

Once the wall is set, it becomes a honeycomb. Press a glowing hex to play Balloon Pop, Splat Attack or Brick Breaker on the wall. Hold the small home hex in the bottom-right corner for a second to go back.

Adult setup in clear space. Do not touch a physical wall.

## Development

Start with [AGENTS.md](AGENTS.md) and the [current handoff](docs/NEXT.md). Run `npm ci`, `npm test` and `npm run build`. `npm run dev` starts the IWSDK dev server with the IWER emulator. The [development log](docs/DEVELOPMENT.md) records release decisions.
