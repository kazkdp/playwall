# Potion Pour release checks

## Repeatable checks

Use Node 22.12 or newer from the repository root. The project command selects only files in `tests/`. Run the Potion Pour suite separately to include game-local tests.

```sh
node --test src/games/potions/*.test.js tests/potions-*.test.js
npm test
npm run build
```

### Wizard’s window and spring valley

- The [verified deployment](https://github.com/kazkdp/playwall/actions/runs/50069932474) of `687b3f8138e1` is the visual baseline. Measurements below are from that build. The foreground is real geometry. The far hills use the 252,788-byte `spring-valley.webp` painting. The production asset matched the source byte for byte.
- Passed 62 Potion Pour tests and 196 project tests. The suites overlap. The build passed with the existing Rollup warnings for dependency annotations and chunk size.
- Across 96 wall sizes the animated lotus and the entire window cleared the swept glass and final courier approach. The game suite also tests the jet. A separate 2 cm grid of 7,881 wall sizes sampled 3–8 bottles and four eye heights. The central cup and first 8 cm of the jet were clear between the parked glasses from the sampled centred views. Minimum slot spacing in the XZ plane was 132 mm.
- A sweep of 66 wall and scan combinations found at most 60,413 vine vertices. At maturity the sampled points cleared the room bounds including flex by at least 17.5 mm and the projected vial centre line by at least 58.2 mm, including presentation and sag.
- Two internal WebGL2 views covered a first pour and a full canopy with seven playable glasses, three waiting bottles, an active jet and a loaded skiff. The latter used 117 calls and 285,942 triangles for one desktop eye. It showed the boat crossing behind a green bottle. The channel was then curved towards open water. Sampled projections on that same Hero view cleared the skiff centre. At other angles the boat can still pass behind glass, especially with a full Pocket rack.
- Chromium WebGL2 with simulated input passed nine sessions on the final channel. On Pocket, Compact and Hero, each with no scan, a shallow scan and a roomy scan, two units transferred and undid, the rack progressed during harvest and reached eight bottles, and exit and re-entry completed. All 54 deliveries matched their colours. No pending jobs remained after settling.
- Across 216 simulated eye views, the Home ring, socket and cord retained every sampled pixel at rest and through three full 24 cm pulls at three leans. This does not measure frame pacing, passthrough or tracked hands on Quest 3.

## Quest 3 checks still open

- Try Pocket (0.60 × 0.40 m), Compact (1.10 × 0.66 m) and Hero (1.85 × 1.30 m). Check the lotus through empty bottles, both hand grips, undo and the complete Home pull from either side.
- Watch the same colour go from the lotus up the window and into a hanging vial. Follow a loaded bird back through the opening. Confirm a new puzzle is playable throughout.
- After nine clears, check where the canopy meets the real ceiling. Measure sustained frame pacing in a scanned room with waiting bottles and a delivery in motion.
