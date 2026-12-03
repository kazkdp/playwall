# PlayWall — Super Simple Games

A hand-first mixed-reality arcade for Meta Quest. One wall, one application, many games.

**Status: v0.1.0 — IWSDK launch and wall-rendering smoke test.** No production games, spatial anchors or placement controls yet. Not ready for child play.

- [Product specification](docs/PLAYWALL.md)
- [Development rules](AGENTS.md)
- [Development log and headset test plan](docs/DEVELOPMENT.md)
- [Legacy experiments](https://github.com/kazkdp/vrtest)
- [Meta IWSDK](https://github.com/meta/immersive-web-sdk)

## Development

Node.js 22.12+ (22 LTS), npm.

```sh
npm install
npm run dev
npm test
npm run build
npm run preview
```

Desktop shows a simple noninteractive wall preview. On a supported headset select Enter mixed reality. A fresh session is needed on reload; game switching will not require a new session once implemented. WebXR requires HTTPS or localhost and a user gesture.

## Publishing

In GitHub Settings → Pages, select GitHub Actions as the source. The Pages workflow builds on pushes to main and supports manual dispatch. Intended URL: https://kazkdp.github.io/playwall/ (not live until a successful deployment). Pull requests build but do not publish. Use development branches for experiments; promote only tested commits to main. The first committed build is a development baseline, not a stable release.

No analytics, external accounts or private family details. No license decision has been made.
