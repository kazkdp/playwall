# Throw! — animal packs, playful chases and the Paper Swallow

**Historical plan.** See [HANDOFF.md](HANDOFF.md) for the current roster, eight-animal opening and Ricochet Ball.

The room should be fun to watch for thirty seconds even if nobody throws paint. A family pauses between hops, fish part around a passing shark, and a folded swallow connects three targets with a streak of colour.

The seven passes below are new work. Preserve the shipped game described in [HANDOFF.md](HANDOFF.md). The percentages, timing and suggested implementation details are starting points for tuning. Always group rabbits and goldfish, keep packs single-species, and keep the game gentle.

## 1. Build random packs on top of the existing flocks

- Select groups once when making a page. Randomise eligible species, count, size differences, formation, starting phase and occasional leader changes. Preserve those choices through a page's peel, flight, painting and finale. Make random choices reproducible in tests.
- One species per pack. One larger leader and visibly different, usually smaller followers. A chase between two species is a temporary encounter between independent animals or groups.
- Give each member its own persistent identity, render slot, book slot, hit state, colours and return route. Keep leadership and formation position separate from that identity. A painted leader exits immediately and a remaining active member takes over smoothly.
- Reuse the existing flock anchor, steering and limits. Add soft separation, delayed turns and varied beat timing. Allow temporary separation and reunion. Avoid snapping to offsets or stacking followers.
- The current four formation offsets repeat at higher ranks. Generate enough positions for seven fish. The visitor renderer keys by species and rank. Keep one school per species per spread or give simultaneous schools unique render keys.
- Only active animals participate. A hit, recall, timeout, page turn or exit must cancel obsolete links. The final survivor may finish alone. Never respawn members to fill a pack.

**Check** that two members can be painted independently, a leader can leave mid-turn, and a follower keeps its own colour and destination after promotion.

## 2. Start with rabbits, goldfish and manta rays

Use these three groups to prove the system before applying it more widely.

- **Rabbit family** — use `hare`. Always 3–5 together. The largest is half the current rabbit's size. In the current opening the scale is 1.12, so the leader is 0.56 and followers are about 0.39–0.50. Keep them on the floor. Stagger two or three small hops, pauses, an occasional head turn and a catch-up. One can wait while the others arrive. Scale hop height, stride and spacing with body size. Give the walkers a shared destination and individual safe floor paths.
- **Goldfish school** — always 4–7 small fish. They bunch, bank and spread out. Occasionally one lags and swims back. Keep the tail joined to the body. Match the room budget to the school so several are visible together.
- **Manta family** — preserve the existing silhouette and wing motion. A large graceful ray leads one to three smaller rays on a delayed sweep. Sometimes use a solo manta.

Keep the small targets forgiving. Check controller aim, collision spheres and touch targets separately from visual scale. Never let overlapping assistance turn a normal shot into multiple hits.

## 3. Extend the formations

Sizes are relative to the current full-size solo or lead model for that species. Apply each factor once. For example, a 100% manta keeps today's lead size. Counts include the leader. The frequency describes what happens when the species is selected.

| Species | Count | Leader | Followers | Frequency | Movement |
|---|---:|---:|---:|---|---|
| Rabbit | 3–5 | 50% | 35–45% | Always | Ground family |
| Goldfish | 4–7 | 75% | 45–65% | Always | Tight school |
| Angelfish | 3–5 | 85% | 55–75% | Often | Loose school |
| Manta ray | 2–4 | 100% | 55–80% | Often | Family sweep |
| Swallow | 3–5 | 85% | 55–75% | Often | V formation |
| Butterfly | 2–5 | 85% | 55–75% | Often | Scattered swarm |
| Bat | 3–5 | 80% | 50–70% | Often | Sweeping flock |
| Dragonfly | 2–4 | 80% | 55–70% | Sometimes | Hover and dart |
| Jellyfish | 2–4 | 90% | 55–75% | Often | Staggered pulses |
| Baby turtle (`hatchling`) | 2–4 | 85% | 60–75% | Sometimes | Family glide |
| Crane | 2–3 | 100% | 65–85% | Sometimes | V formation |
| Pterodactyl | 2–3 | 100% | 65–80% | Sometimes | V formation |

When a pack is optional, allow a solo appearance. Keep the dragon, oarfish, kite ray and large GLB animals generally solo. Preserve the established adult wolf and pup pack as a special family. Keep the paper plane and shuriken out of animal behaviour.

## 4. Add brief encounters and player reactions

Use a low-frequency scheduler with cooldowns. Start with at most one special encounter at a time, lasting roughly 3–5 seconds. Aim for about 60% independent movement, 30% pack movement and 10% special interactions across play. Use this as a feel guide, with quiet gaps and no obligation to trigger an event.

| Participants | Behaviour |
|---|---|
| Fox and rabbits | A short floor chase. Rabbits scatter, pause and regroup. |
| Hammerhead and fish | The school splits around the shark and closes behind it. |
| Owl and bats | A gentle swooping pursuit. |
| Peregrine and swallows | A faster chase with a banking escape. |
| Paper dragon and small flyers | A sweeping pass sends the flock curving away. |
| Goldfish | A playful change of leader. |
| Butterflies | A brief circling dance. |
| Hatchlings and adult turtle | A short follow-along, then independent paths. |
| Mantas | Synchronized turns and an easy breakaway. |

- Nobody catches, eats, harms, removes or automatically paints another animal. Keep the targets visible and hittable.
- Reuse existing near-miss and open-palm behaviour. Let schools part around missed bolts, packmates scatter briefly after a friend is painted, butterflies approach a calm palm, and separated animals reunite.
- Cancel the encounter immediately if either participant becomes ineligible. Priority goes to wall, floor, room and head clearance, then hit and return animations, then social movement.
- Ensure suitable partners actually share some pages and overlap in flight. The current authored fox and rabbit appearances are on different pages. Vary pairings without forcing a chase whenever partners meet.

## 5. Balance the book and progression

- Keep the 11 designed chapters and endless remixes. Keep the gentle two-page introduction, the first four-hit hero on page 3 and the dragon plus turtle finale on page 11. Use the first few pages to reveal the behaviours gradually.
- Build the roster within the page and room budgets before layout. Today's book has 5–10 slots. Reserve space for a whole required pack first, then choose the supporting cast. Prefer replacing a solo or an optional group over shrinking every drawing. If a required pack will not fit, select a different eligible group or page composition.
- A possible opening is a manta, a crane and three small rabbits. Rotate companions while keeping a calm start. Occasionally put the fox and rabbits together on a later page. Schedule a seven-fish school only where it can be seen as a school. Stagger arrivals and keep simultaneous activity comfortable.
- Every member peels from its own drawing and returns to it in the exact colours painted. Match relative sizes while preserving legibility. Keep taps, score, timer and the living book finale correct for the actual member count. Leave space for the gutter, timer and page number.
- A touch may call a school. Stagger it safely. Avoid duplicate releases, invisible targets, missing stamps, and waits that prevent page completion. A timeout recalls unpainted members without scoring them.

## 6. Add the Paper Swallow bolt

A small folded swallow opens from a glowing paint ball in the player's hand. Throw it with the existing gesture. On the first valid impact it bends towards another nearby animal, then possibly a third, drawing a continuous neon ribbon through the room. It ends in a short burst of paper confetti.

- Keep normal and giant throws and the current rainbow paint behaviour. The code currently selects rainbow every eighth spawn and giant every eleventh if rainbow has not won. Add the swallow at about one in twelve throws overall. Avoid overlapping fixed intervals that silently make it rarer. No new button, ammo or force requirement.
- Treat it as a projectile with a separate identity from the playable swallow bird. No score or book slot for the projectile. The first leg follows the player's throw. A miss uses the normal miss behaviour.
- Paint at most **three distinct animals total**, including the first. Use the thrown pigment for every strike. One swallow may paint at most one section of a given four-hit hero. Keep standard hit reactions, colour propagation, score and return logic.
- Prefer a nearby eligible packmate, then another suitable target. Keep every hop short and readable. Respect the player's head space, wall and room bounds. Skip toys as automatic animal targets. End gracefully when no safe target remains. Cancel on page change, timeout or exit.
- Revalidate the target before each strike, including when another ball paints it first. Use one normal hit dispatch per contact. Never combine with the giant area hit. Bound the chain's lifetime, reuse trail effects and dispose of every visual on exit.
- Defer Bubble, Firework, Boomerang and Vortex. Only the Paper Swallow is approved for this round.

## 7. Verify, clean up and publish

- Keep edits inside Throw and its tests. Preserve the latest unrelated changes on main. Follow the repository's AGENTS.md, including its testing tiers and visual capture limits.
- Test many repeatable page selections for pack rules, valid render identities, room limits, safe layouts and reachable encounters. Exercise leader loss, split and reunion, group touch, early timeout, partial hero paint, simultaneous throws, no remaining targets and page changes mid-chain.
- Run the actual game in both room modes through all authored pages and representative remixes. Verify independent stamps, correct colour sections, one landing per member, score, finale, page turn and repeated entry and disposal. Check the busiest school and swarm for performance and clearance.
- Run `node --test tests/throw-roster.test.js` for Throw. At release run `npm test` and `npm run build` against the merged revision. Run IWER if XR input mechanics change. Distinguish simulated results from physical Quest testing.
- Once the release checks pass, push main, wait for the GitHub Pages workflow, verify the deployed revision, and report the live link, actual test results and any outstanding limitations. If blocked, retain the work and identify the exact blocker. Never claim hardware testing from browser results.

## Prompt for a fresh chat

> Continue Throw! in kazkdp/playwall. Read AGENTS.md, then src/games/throw/HANDOFF.md and src/games/throw/PACKS-AND-SWALLOW.md. I approve this seven-pass plan. Start implementing pass 1 now, then complete the remaining passes in order without stopping for routine approvals. Keep the game simple, playful and recognisably folded paper. Preserve the living book, painted colours, controls, one-hit animals and four-hit heroes. Test both room modes, clean up, run the full release checks, push main and verify GitHub Pages publication. Report what shipped, what passed and any limitations. Do not claim Quest hardware verification without a physical test.
