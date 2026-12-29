# Adding a game by hand (no AI needed)

The wall is plug and play. `src/games/index.js` finds every folder in
`src/games/` that has an `index.js`, so adding a game is just adding its folder.

## What the game folder needs
- `src/games/<game>/index.js`: light metadata (`id`, `title`, `color`, `order`,
  `icon`, optional `preview`, `tool`, `room`) and `load: () => import('./game.js')`.
- `src/games/<game>/game.js`: the game itself, plus any files only it uses (models, sounds).
- `id` and `order` must not clash with another game. `order` sets the portal's place;
  the next free one is after the highest `order` in the other `index.js` files.
- It may import only from `@iwsdk/core`, `three/...`, its own folder,
  `../kit.js` and `../preview-kit.js`. Never from another game's folder.
- Optional: `board: 'carnival'` gives the game a stall in Carnival Games instead of a portal on
  the main wall. The stall is made from the game's own `title`, `color` and `preview`. Nothing else in the folder changes, except that it cannot use `tool`. The main
  wall holds 25 games for now (normally 20) and Carnival 20 rides; `order` only has to be unique on its own wall.
- Optional, to open smoothly: the wall builds a game (calls `create`) hidden
  right after its portal is pressed, then sends its shaders and textures to the
  GPU a little at a time (`src/play/prewarm.js`) during the launch animation; the
  game shows at the pop once warm (the lifted box charges up, showing the
  warm-up progress, if it needs a moment; at most 3 s from the press). So `create` must not start sounds or
  timers that should wait for the game to appear; start those in the first
  `update`. `tool` (the reactor tool taken) is read when the game asks for it.
  A game that loads pieces later (models, pictures) can return `get ready()`
  (false while loading) and `warmMaterials` (materials it only puts on screen
  later, such as pieces made while playing).

## Steps on GitHub's website (from a computer)
1. Unzip the game. You want the folder named after the game (for example `my-game`)
   with `index.js` and `game.js` inside.
2. Open https://github.com/kazkdp/playwall/tree/main/src/games
3. Press **Add file > Upload files** and drag the whole game folder onto the page.
   Check the list shows paths like `my-game/game.js`. (Single files can be up to 25 MB.)
4. Under "Commit changes" pick **Create a new branch** and name it `claude/add-<game>`
   (for example `claude/add-my-game`). Press **Propose changes**, then **Create pull request**.
5. Wait. The "Build and publish PlayWall" check installs, runs every test and builds the
   site. If it passes, the auto-merge workflow merges it into main and publishes
   https://kazkdp.github.io/playwall/ a minute or two later.
   It only does this for a branch that starts with `claude/`, opened by kazkdp,
   not a draft, and without the `hold` label.
6. If the check fails, open the pull request, press **Details** on the red check to see
   the error, and hand it to an AI to fix. Main is not touched until it passes.

To remove a game, open its folder on GitHub, delete its files on a `claude/` branch
the same way, and open a pull request.
