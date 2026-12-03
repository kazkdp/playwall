# PlayWall — Super Simple Games

A hand-first mixed-reality arcade for Meta Quest. One wall, one application, many games.

**Status: v0.2.0-dev — adult wall placement prototype.** Pinch or aim/select Move, Rotate, yellow corner handles or Snap. No production games, persistent anchors or lock yet. Not ready for child play.

- [Product specification](docs/PLAYWALL.md)
- [Development rules](AGENTS.md)
- [SDK references and AI setup](docs/SDK.md)
- [Current handoff / next task](docs/NEXT.md)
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

Desktop shows a noninteractive wall preview. Adult headset testing is required for setup controls. On a supported headset select Enter mixed reality. A fresh session is needed on reload; game switching will not require a new session once implemented. WebXR requires HTTPS or localhost and a user gesture.

## Publishing

In GitHub Settings → Pages, select GitHub Actions as the source. The Pages workflow builds on pushes to main and supports manual dispatch. Intended URL: https://kazkdp.github.io/playwall/ (not live until a successful deployment). Pull requests build but do not publish. Use development branches for experiments; promote only tested commits to main. The first committed build is a development baseline, not a stable release.

No analytics, external accounts or private family details. No license decision has been made.

## SDK interaction lab
[Open the separate SDK interaction lab](https://kazkdp.github.io/playwall/interaction-lab/) after deployment. Existing wall remains at the original URL. Local runtime test: npm install; npx playwright install chromium; npm run test:browser. See docs/NEXT.md for status.
