# Adding a game by hand (no AI needed)

The wall is plug and play. `src/games/index.js` finds every folder in
`src/games/` that has an `index.js`, so adding a game is just adding its folder.

## What the game folder needs
- `src/games/<game>/index.js`: light metadata (`id`, `title`, `color`, `order`,
  `icon`, optional `preview`, `leak`, `tool`, `room`) and `load: () => import('./game.js')`.
- `src/games/<game>/game.js`: the game itself, plus any files only it uses (models, sounds).
- `id` and `order` must not clash with another game. `order` sets the portal's place;
  the next free one is after the highest `order` in the other `index.js` files.
- `leak` kinds must be ones listed in `src/play/escapee-art.js`
  (plane, paper, hotair, butterflies, comet, fireflies).
- It may import only from `@iwsdk/core`, `three/...`, its own folder,
  `../kit.js` and `../preview-kit.js`. Never from another game's folder.

## Steps on GitHub's website (from a computer)
1. Unzip the game. You want the folder named after the game (for example `seal-volleyball`)
   with `index.js` and `game.js` inside.
2. Open https://github.com/kazkdp/playwall/tree/main/src/games
3. Press **Add file > Upload files** and drag the whole game folder onto the page.
   Check the list shows paths like `seal-volleyball/game.js`. (Single files can be up to 25 MB.)
4. Under "Commit changes" pick **Create a new branch** and name it `claude/add-<game>`
   (for example `claude/add-seal`). Press **Propose changes**, then **Create pull request**.
5. Wait. The "Build and publish PlayWall" check installs, runs every test and builds the
   site. If it passes, the auto-merge workflow merges it into main and publishes
   https://kazkdp.github.io/playwall/ a minute or two later.
   It only does this for a branch that starts with `claude/`, opened by kazkdp,
   not a draft, and without the `hold` label.
6. If the check fails, open the pull request, press **Details** on the red check to see
   the error, and hand it to an AI to fix. Main is not touched until it passes.

To remove a game, open its folder on GitHub, delete its files on a `claude/` branch
the same way, and open a pull request.
