# SNACK SMASH! — Sky-Pendulum Wrecking Ball vs Jelly Food Towers

## Slot and files
- Folder `timber`, id `timber`, hub order 171, title SNACK SMASH!. The game is fully procedural, with no binary assets.
- `index.js` holds the metadata, the hex icon (pancake stack, jelly face, brass ball) and the preview build.
- `game.js` handles lifecycle, simulation, events and the feast/rebuild rule. It exposes `ready`, `warmMaterials` and `dispose`.
- Kept engine files: `pendulum.js`, `hands.js`, `tension.js`, `hand-punch.js`, `progress.js`, `charms.js` and `collapse.js` (AABB topple).
- `art.js` is the single `gloss()` shader family with PAT pattern codes, near/far/rim glass clip, `pool()` instancing and `windowed()`.
- `stage.js` builds the 0x80 `PortalMask` and one merged `CandyCounter` mesh (sky dome, butcher-block top, marble, candy-stripe lip).
- `moods.js` has four dial moods: Breakfast Bright, Bubblegum Pop, Sunset Syrup and Neon Disco Night.
- `towers.js` has six sets: Pancakes, Mega-Burger, Donut Pagoda, Fizzy Factory, Waffle & Jello and Cupcake Twins. It also has `candyVault` and `weddingCake`.
- `food.js` handles the FOOD table, stack-drop `landing()`, five instanced food pools, living wobble and `stains()` splat decals.
- `cast.js` runs the jelly loop. It covers feeding, Kaiju growth, chunk-pop, the gags, hitchhiker, glass-splat and totem.
- `crane.js` builds one `WallHardware` draw (sconces, bell, sundial, tally, trophy wire). It also has the gold ball's room and recessed halves, the chain pools and the sheath.
- `effects.js` has three particle pools: Specks (far), RoomSpecks (near, unstenciled) and Rings.
- `audio.js` has the lazy Web Audio bank, helium voices `voice(type,size,kind)`, the low pull groan and ratchet.
- `jellies/` is the kit from `origin/jelly-creatures`. sugar.js adds `windowed()`, `glassClip`, `roomHalf()` and `candy(..., recessed)`.
  Allocation-free loops were patched into ensemble.js, singers.js and index.js.

## Locked coordinates and contracts
- Glass-local metres, with +Z toward the room. Floor (counter top) = E − 0.52. The counter is 0.95 PW wide, Z −0.55 to −2.45.
- Fixed pivot (0, E − 0.39 + L, −0.68), with L from 2.48 to 3 m. Ball radius 0.12, HOME +0.28. Rest clearance 6 cm.
- Grab: one palm within 26 cm for 35 ms below 0.95 m/s, or a pinch. Two palms within 30 cm lock immediately.
- One hand caps at 0.72 and two hands arm Meteor at 0.86. Meteor gives 1.32× speed, 55 ms hitstop and a 0.95 m blast.
- Sconce escutcheons sit at ±(PW/2 + 0.015). The bell is on the right and the dial/tally on the left. The trophy wire is anchored at ±(PW/2 + 0.01), top − 0.035.
- The recessed world uses stencil ref 128 at renderOrder −90 for the mask. Room objects (ball near half, sconces, sheath, hitchhiker) are unstenciled and clip at z=0.
- `hand-punch.js` stays at renderOrder 998 with NoBlending. No lights, shadow maps, transmission, post-processing or physics.
- update() makes zero allocations. Nothing starts in create(); audio unlocks on the first update().
- cast.js constants: TINY 0.15, KAIJU 1.6, POP_SIZE 0.55 (pop shrinks 35–45% and spawns 2–3 minis), 6 pooled minis, MINI_CAP 0.9.
  Jelly hitstop is 45 ms, the lemon raisin is 0.12 m and the melt lasts 2 s. Soda FIZZ radius is 0.8 m.
- Progress key `playwall.timber.v1` is unchanged, along with its six charm bits.

## Settled decisions
- The kit has no `melt` or `hug` uniforms. Melt uses an ensemble flatten for heroes and a scale squash for minis. Hug is the pip.js pose option.
- Jelly limbs render through instanced `JellyLimbs` (48) and hitchhiker limb pools. Chunk "shower" uses Specks/Rings, not extra meshes.
- Specials when smashed: chili gives the ball fire coat (gong power), lemon gives a sour vortex (crystal), rainbow gives Pinball Goo (slime) for 2 swings, soda fizz-blasts.
- Splats are rate-limited (5 s cooldown, speed threshold). The feast window holds rebuild until the food is eaten or 4.5 s passes.
- The Candy Vault opens after three bell strikes in 2.6 s. Every 6th regular clear brings the Wedding-Cake finale (0.38 s slow-mo, fireworks, 4-part encore).

- Run 2 (2026-12-18): the ball ploughs through jellies into the stack in the same stroke. Stale swings
  (nothing new felled) make the leftovers `topple()`: 1 at ≥50% down, 2 at ≥25%, 3 always, or 8 swings.
  Heroes hatch at HATCH 0.26 m across the front; jellies under DODGE 0.8 scurry out of the ball lane, a
  Kaiju can't. Growth ×1.17+ per snack; a jelly chunk-pops at most every 3 s and only on an outward swing.
- Sets sit NEAR 0.18 m closer to the glass; pancakes are fatter (15-layer main stack). `stage.js` adds a
  candy-land skyline (meadow, gumdrop hills, cupcake mountains, lollipops, clouds) inside the stage draw.
- Limb pool takes only unit SphereGeometry meshes. Bumbo's star badge keeps its own mesh (it used to be
  drawn as a 30 cm yellow ball).

- Feel pass (Kas's Quest notes, 2026-12-18): the return keeps its momentum into an underdamped cradle
  (`DOCK_W` 8, `DOCK_ZETA` .42) that overshoots home and hands leftover motion to the rest sway. Food
  slows the ball only 5%/3%. `rope.js` is an 18-node verlet chain (taut when loaded, slack kicks on
  release/impact/dock); crane.js lays the 36 links along it. Pull audio: low triangle groan under 700 Hz
  (the old 520→4920 Hz saw whine is gone), a ratchet click per tenth of pull (game.js) with a ball gleam
  and a pulse up the chain; release "vwoomp" falls 1500→260 Hz; 'dock' clunk. Food art upgrade is next.

## Verification (feel pass)
- Timber tests 52/52 (`node --test src/games/timber/timber.test.mjs`; `npm test` skips it), 30-min run clean, ≤30 draws.
  `npm test` 227/227 and `npm run build` pass. Nothing here is Quest-verified until Kas plays it.

## Next
1. Kas on Quest: ball momentum, chain whip, groan/ratchet balance, cradle bob.
2. Food art quality (Kas: far below the jelly characters).
3. Tune the voice mix and the Kaiju front-edge distance on hardware.
