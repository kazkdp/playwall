# Graveyard

Retired PlayWall games. Nothing here is built, put on the wall, tested or run by CI
(the wall only finds games in `src/games/`, and tests only run `tests/*.test.js`).

**Agents: ignore this folder.** Don't read, search, fix, port from or re-pitch anything
here unless Kas names it. Never import from it.

| Folder | Game | Retired | Why |
| --- | --- | --- | --- |
| `slingshot/` | Slingshot Smash | 2026-12-11 | Kas: got too complicated, didn't do its own thing well. |
| `beads/` | Bead Wall | 2026-12-11 | Kas retired it with Slingshot. |
| `monster-diner/` | Monster Diner | 2026-12-12 | Kas retired it. Last live: main `a5e7faf`, save point `claude/backup-before-little-railway`. |
| `balloons/` | Balloon Pop | 2026-12-12 | Kas retired it (Balloon Mania replaces it). Same save point. |
| `hexpower/` | Hex Power | 2026-12-12 | Kas retired it (the hex wall game). Same save point. |
| `meteors/` | Meteor Shower | 2026-12-21 | Kas retired it. Last live: main `2fff7ca`. |
| `splat/` | Splat Attack | 2026-12-21 | Kas retired it. Last live: main `5d0db84`. |
| `slice/` | Fruit Slice | 2026-12-21 | Kas retired it. `tests/` holds its old test. Last live: main `5d0db84`. |
| `backspin/` | Backspin | 2026-12-21 | Retired with the clockwork robots preserved for future games. See `game/robots.js`, `game/metal.js` and `game/encounters.js`. Last live on main at `b7c6a32`. |
| `galloping-goats/` | Galloping Goats | 2026-12-23 | Kas retired it the day it joined Carnival. Its test is inside `game/`. Last live: main `e35374f`. |
| `kraken-rings/` | Kraken Rings | 2026-12-23 | Kas retired it the day it joined Carnival. `tests/` holds its old test. Last live: main `e35374f`. |
| `croc-loot/` | Croc Loot | 2026-12-28 | Kas took it off the Carnival board. Its tests are inside `game/`. Last live: main `a26b433`. |
| `munch/` | Monster Munch | 2026-12-29 | Kas retired it. `tests/` holds its old test. Last live: main `000d131`. |
| `ghost-gulp/` | Ghost Gulp (Ghost Soup) | 2026-12-31 | Kas retired it: "a failed attempt". `tests/` holds its old test. Earlier versions are in git: the clock and nights game (branch `claude/backup-before-ghost-soup`), the last boss version (commit `4ceb688`, branch `codex/ghost-gulp-bottles`). Last live: main `36bde42`. |
| `beatflow/` | Beat Flow | 2027-01-01 | Kas retired it. `tests/` holds its old test. Last live: main `df12474`. |
| `shard-swarm/` | Shard Swarm | 2027-01-01 | Kas retired it. `tests/` holds its old test. Last live: main `df12474`. |
| `carpet-cast/` | Carpet Cast | 2027-01-01 | Kas retired it. Its tests are inside `game/`. Last live: main `df12474`. |

Each folder holds `game/` (the old `src/games/<id>/` folder as it was) and, for
Slingshot, `tests/` (its old tests and the Havok level simulator). Last live
version: main `acea99b`, save point branch `claude/backup-before-graveyard`.

To bring one back (only if Kas asks): move `game/` back to `src/games/<id>/` and
its tests back to `tests/`. Slingshot also needs the `lazyHavok` Vite plugin
(see `vite.config.js` at `acea99b`) because it is the only game that used Havok.
