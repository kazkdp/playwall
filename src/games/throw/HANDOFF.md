# Throw! — packs and Paper Swallow

Read AGENTS.md first. [The seven-pass plan](PACKS-AND-SWALLOW.md) describes this update. The implementation builds on the eleven living spreads at 11012af. Keep changes in Throw and its tests.

## Game contracts

- Keep the book at wall-local z≈0 and derive the floor from the wall transform. Preserve front and around room modes, the 0.58 m head bubble, 0.90 m walker clearance and pane detours.
- Hands and controllers use the existing grab and release. Keep the three-minute clock, one score per finished animal, independent hero sections, rainbow pigment, tap-to-peel and the 2.6-second living finale.
- Keep both whale builds, wolf and pups, procedural dragon, paper toys, small painted eyes and folded volume. Leave retired species out.

## Active code

- spreads.js keeps 11 chapters plus endless remixes. Layout supports 5–10 separate stamps. The first spread has three little hares and two rotating companions. The first four-section hero arrives on page 3. Dragon and turtle share page 11.
- packs.js rolls each single-species group once. It reserves required families first, keeps scale and phase with each slot and handles moving seats, succession and short encounters. Hares always travel in threes to fives and goldfish in fours to sevens.
- flyers.js owns automatic and touch releases, clearance, flight, walking, hit dispatch, recall and returns. The reservation limit expands to fit a pack and its partner, up to eight automatic arrivals. Keep render rank and return slot stable when the leader changes.
- paper-trial.js shares each sheet between its rank-keyed actors. small-paper.js supplies hare hops. paper-roster.js instances fish and other sheets. hero-roster.js handles GLBs and pups. ribbon-dragon.js animates long animals.
- sketchbook.js and living-page.js share the finale texture. Small drawings retain the original touch area. paper-motion.js supplies individual reactions and return paths.
- game.js and paper-swallow.js unfold the paperSwallow projectile, distinct from the swallow bird. Rainbow and giant retain priority. Roughly one in twelve spawns is a Swallow. The first leg uses ordinary physics. Up to two more contacts reuse the original pigment, once per animal, with a short, bounded ribbon. Recheck reservations and clearance each frame.

## Verification

- Run node --test tests/throw-roster.test.js tests/throw-packs.test.js. The pack suite covers 4,800 reproducible spreads, missing models, succession, encounters, hop safety and contested hits.
- Headless Chromium checks covered front and around rooms, authored pages and remixes, group touch, full schools, competing hits, timeouts, page changes and disposal. These checks do not measure physical Quest performance.
- For main, run npm test and npm run build. Confirm the Pages Publish job for the pushed SHA at https://github.com/kazkdp/playwall/actions.
- Next hardware check is Quest 3 comfort, small-target aim and ribbon readability in both room modes.
