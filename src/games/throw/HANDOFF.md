# Throw! handover for the next chat

**Start here.** Read the repository's AGENTS.md and [the approved seven-pass plan](PACKS-AND-SWALLOW.md). Begin implementation with pass 1. The new work is planned only. None of these seven passes has been implemented or tested yet.

## Baseline to preserve

- Game ID `throw` in PlayWall at https://kazkdp.github.io/playwall/. Throw release `f1a7b6c` shipped via [GitHub Pages](https://github.com/kazkdp/playwall/actions/runs/52184843248). The handover is based on `11012af`, which has identical Throw code. Check current main and preserve newer changes.
- The previous eight passes are complete. They shipped 11 authored pages, endless remixes, folded models, brighter independent paint, varied hit and return motion, and an animated book finale on every completed spread.
- Previous release evidence only — 619 repository tests, build, browser simulations in both room modes and Pages deployment passed. The workspace could not directly open the live URL. No physical Quest verification was claimed.
- Keep the existing playable roster, including the flowing procedural dragon. Leave retired animals out. Keep both whale builds, the wolf pack, paper toys, subtle eyes, folded-paper volume, and the player's solid or rainbow paint.
- Keep hands and controllers, normal and giant throws, rainbow paint, three-minute clock, score, direct touch-to-peel, four independently coloured hero sections, one-hit small animals and the existing 2.6-second finale window. No extra buttons or force reward.
- Preserve wall-local coordinates. The book is at z≈0, floor height comes from the wall transform. Support front and around modes. Keep current head, walker, pane and room clearance, including the 0.58 m head bubble and 0.90 m normal walker clearance.

## Active files

- `spreads.js` defines chapters, remixes, layout and peel reservations. Today's templates support 5–10 slots. First spread has five single-hit animals. Automatic active limits are 3, 4, then 5 or 6 for the wolf pack.
- `flyers.js` owns school movement, ground walkers, collisions, aim targets, paint, recall and returns. `paper-motion.js` handles reactions and routes. The states are wait, peel, out, fly, hit, optional knock, return and done.
- `paper-trial.js` is active production code. It keys actors by kind and rank. Keep render identity stable through leader changes. `small-paper.js` defines the rabbit as `hare`. `paper-roster.js` handles instanced sheets. `hero-roster.js` handles GLBs and wolf pups. `ribbon-dragon.js` handles articulated animals.
- `sketchbook.js`, `living-page.js`, `story-cuts.js` and `story-animals.js` draw and animate one slot per member. Preserve the shared texture and resting pose at the turn.
- `game.js` owns throw selection, launch, collision dispatch, scoring and page lifecycle. `splash.js` supplies effects. The existing `swallow` is a paintable bird. Give the projectile its own identity.
- Tests live in `tests/throw-roster.test.js`. Replace outdated exact opening assumptions with checks for the new rules. Follow AGENTS.md test tiers. Work only in Throw and its own tests.

## First three actions

1. Check branch status and current main, then start a working branch without overwriting unrelated changes. Keep both handover files accessible.
2. Build shared pack selection, stable identities, follower spacing and leader succession. Test the logic before expanding the roster.
3. Implement smaller ground rabbits, fish schools and ray families. Continue through passes 3–7 in order. Update this handover with progress, checks and blockers if interrupted.

The agreed sequence ends with tests, a push to main and verified Pages publication after implementation. The handover itself changes no gameplay and requires no deployment.
