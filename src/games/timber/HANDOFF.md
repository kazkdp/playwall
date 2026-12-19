# SNACK SMASH! — Wrecking-Ball Knockdown with Levels

## Slot and files
- Folder `timber`, id `timber`, hub order 171, title SNACK SMASH!. Fully procedural, no binary assets.
- `game.js` runs the level loop: build, play, win (stars), next. It exposes `ready`, `warmMaterials`
  and `dispose`; `state.play(n)` jumps to a level (dev/test hook).
- `levels.js` holds the 8 designs (`level(n, PW, floor)`, endless; every other lap is mirrored) and `stars()`.
- `cast.js` is the jelly crew: Bumbo, Wiggle and Pip sit on perch blocks, plus the room hitchhiker.
- `collapse.js` is the AABB topple graph. `rock` blocks never fall; the ball clonks off them.
  `sweep()` returns a bit mask: 1 food hit, 2 rock hit.
- `board.js` has the LEVEL plaque (CanvasTexture, redrawn only on change) and the 3 big win stars.
- `progress.js` uses key `playwall.timber.v2`: `{ level, best[] }`, where best is the stars per level.
- `pastry.js` builds each snack with toppings in one instanced mesh. `glaze.js` shades the individual surfaces.
- `food.js` handles visual compression, stack caps and ground marks. `effects.js` emits crumbs and filling
  from wake events using the block velocity. Keep the visible skin independent of the support graph.
- Kept engine files: `pendulum.js` (plus `rebound()`), `hands.js`, `tension.js`, `rope.js`,
  `hand-punch.js`, `crane.js` (ball + chain only), `art.js`, `food.js`, `effects.js`, `audio.js`,
  `moods.js` (the level picks the mood), `stage.js` and `jellies/` (the kit).

## The game (Kas agreed 2026-12-18)
- Angry Birds–style knockdown. Each level seats 1–3 jellies on a snack structure.
- A jelly is OUT when it reaches the counter (it melts away) or falls off the counter.
- Win = all out. Stars: at or under par gives 3, par+2 gives 2, else 1. There is no failing.
- A swing that knocks nobody out is stale: the survivors giggle and munch spilled food,
  growing ×1.18 per bite (cap ×1.8). Three stale swings in a row (or par+6 swings) topple the
  leftovers, and every perched jelly tumbles off (`slip`, so it can't re-perch).
- Knocked jellies can land on a lower ledge that is still standing and re-perch.
- The boss (level 8, King Bumbo 0.46 m) takes 2 direct hits, or falls with his cake.
- Soda fizz, gong and meteor shock all throw jellies (`cast.blast`). A chili still sets the ball on fire.
- Pulling the ball to one side sends it across to the other (pendulum through the pivot):
  pull left to hit right. Sweep sideways during release to carry hand momentum into the arc.
- Pinching or holding a trigger keeps the ball attached until release. Open palms can still heave or slap.
- Both free passes sweep food and jellies. Each pass gets a primary impact, with no extra swing on return.
- The return follows gravity until the room-side cradle. The chain tip interpolates across substeps.
  Swing speed drives air noise and slack take-up triggers link sounds.
- Levels: 1 Pancake Stack, 2 Up High (rock; lift hands), 3 Side Shot, 4 Two Heights, 5 Soda Pop,
  6 Domino Run, 7 Jello Fortress, 8 King Bumbo. Moods go Breakfast, Breakfast, Bubblegum,
  Bubblegum, Sunset, Sunset, Disco, Disco.
- Cut: Kaiju growth, mini-pop, totem, lemon, rainbow, the bell, the sun dial, the medal wire,
  the vault, combos, charms and the wall hardware.

## Locked coordinates and contracts
- Glass-local metres, +Z toward the room. Floor = E − 0.52. Counter 0.95 PW wide, Z −0.55 to −2.45.
- Pivot (0, E − 0.39 + L, −0.68). Ball radius 0.12, HOME +0.28. Winch lift up to 0.4 (raise hands).
- Jelly 0.24 m, boss 0.46 m. Perched jellies keep |x| ≤ ball limit + 0.32 on PW 0.6–2.8.
- The plaque sits above the portal's top-left corner (room side, unstenciled). The win stars are recessed.
- Stencil bit 0x80, ref 128, mask at renderOrder −90. Room parts are unstenciled and clip at z=0.
- update() allocates nothing per frame. Audio starts on the first update().

## Verification
- All 49 Snack Smash tests, 272 repository tests and the production build passed.
- 30 simulated minutes passed with 189 levels, peak 28 draws and face clearance checks.
- Rendered all eight levels in headless WebGL with return sweeps and checked glass clearance.
- Previous swing pass checked Quest 3 IWER hand interaction. This art pass leaves input unchanged.
- Check close-up highlights, debris density and frame rate on physical Quest hardware.
