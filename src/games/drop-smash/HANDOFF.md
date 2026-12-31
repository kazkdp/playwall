# Drop & Smash

One narrow outdoor staircase beside a stocked rack. Load the ledge with whatever you like, sweep it off, watch it clatter down 15 steps and smash. Main wall pod, order 193, room mode, no tool.

## Who does what (Kas, 2026-12-28)
- Claude: everything except the files below, and since 2026-12-29 also the cupboard and ledge (`machinery.js`, `joinery.js`, `shade.js`).
- ChatGPT: artwork in `finishes.js`, looks in `objects.js`, the preview in `index.js`. Claude rebuilt the garden 2026-12-31 (`stage.js`, `garden.js`, `world.js`, `wildlife.js`).
- If something does not behave on the stairs, take it out. Gone for good: pit, nails, cola, colour buttons, handrail collisions, the rolling loop sound, mess that fades by itself.

## Layout contract (`layout.js`)
- Split 50/50: rack from x = -unit to 0, opening from 0 to +unit. `L.size` is the ONE scale for rack, hand, ledge and flight. Never add a second scale.
- Staircase space: x across, +Y up, -Z down the flight, metres. Read `L.steps`, `L.landing`, `count`. The first tread lies a full rise below the ledge, or the tilt (`L.angle`, cap .52) lifts it above.
- `L.front` is the ledge depth (.4 m on the wall). `shelves` says what stands where and how wide it is; `stock` and `L.slots` follow from it. The top shelf is five paint bottles, one per colour, each refilled in its own colour. `L.spares` is a second row of full paint bottles behind it in five more colours, also for taking. No empty bottles: Kas saw them as filler. `L.handles.wash` is the only button, on the middle post, held for .3 s so that brushing it does nothing.
- Mask: stencil 0x80, order -90. Everything in the flight uses `pane`.

## What can be dropped (`palette.js`)
- A prop is a vessel (`shape`) plus a filling: `load` (marble, sweet, ball, duck, coin) and/or `ml` of liquid. A new vessel and filling pair is one line there and its name in `stock`. A new loose filling also needs its rules in `grains.js` (`hop`, `wall`, `floats`, `edge`) and its look in `fillings.js`; it then lives in `s.loads`.
- Kas 2026-12-30: the jars looked alike, so every filling must look, move and sound different. One marble jar and one sweets jar only. Balls hop, ducks float in the paint, coins roll on edge and lie down, slime (`slime.js`, a chain of 14 weights along the stairs) oozes down in about 25 s.
- `packing.js` pours the grains in one by one. What is drawn in the jar is what spills. Kas: the base must look full from below.
- Golden bottle: the paint bottle on the rack (the middle one) turns gold after 7 items, then every 11 to 17 (`golden` in `controls.js`). It always bursts, into confetti on the stairs and in the room (`confetti.js`). Let go in the room, it comes back.

## Cupboard (`machinery.js`, `joinery.js`, `shade.js`)
- Dark walnut, pale oak edges and ledge. Light is worked out in the shader. `shade.js` lays soft, slightly coloured shade under everything on the shelves and ledge.

- Never let two boards share a place: the window beam used to lie in the cupboard roof and flickered.
## Garden (`garden.js`, `world.js`, `wildlife.js`)
- `garden.js` is the flight with its walls, railings and flower beds, in staircase space (tipped). `world.js` is everything beyond the landing, standing upright: lawn, path, cottage, trees, hills, drifting clouds. The sky is a dome, so no edge shows from the side.
- Softer than the paint, nothing loose on the grass (Kas: litter looks weird). Plants grow in groups. Detail finer than a pixel fades out (`fine`), or it crawls.
- Birds sit on the railings and fly off when `s.bangs` goes up (big crash, jug, golden bottle), and come back after about 9 s. Butterflies come when nothing has broken for 7 s.

## Hands (`controls.js`)
- One thing in each hand, also two of a kind. A second hand on a held thing joins in and the line between the hands steers it. Either hand may let go, it drops when both have.
## Ledge (`ledge.js`)
- Waiting props have no solver body. They are discs (three in a row for a lying bottle) pushed by an open hand and by each other. Only the back edge is open, and only to something that was pushed. Set down upright they stand, set down tilted they lie. An egg tray turns into six loose eggs.
- Setting something on a full ledge squeezes one off the edge.

## Down the stairs (`dynamics.js`, `physics.js`)
- Havok, private world, 120 Hz, static boxes only. `steady()` takes a bite of speed on each knock (`pace`, `top` 2.1 m/s). A stuck prop is tipped on. Drawing is interpolated and never written back.
- Each prop is born with a `fate`: the step where the next firm knock breaks it. About 6% arrive whole. Glass and melons do not go at once: `shatter()` pins them where they struck for `race` seconds while the cracks (`b.raced`, `fissure` in `objects.js`) run round, then `rupture()`. Pieces nearest the blow fly, the far side drops.
- Pieces that come to rest give their body back and become `s.litter`. A passing bottle wakes a few. Kas 2026-12-30: glass clutters, so it goes first and by itself: lids about 1 s after they rest, necks and bases 5 s, shards and grit 8 to 22 s (`lingers`), twice as long on the landing. Paint, fillings, slime, fruit and confetti stay for the wash. Past `keep.litter` the oldest glass goes sooner.
- `wash()` runs water down the flight and clears everything on it. The ledge and falling props are spared.
## Speed (`optics.js`)
- Loose fillings and glass chips keep one place each in their batch and are written again only when `fresh` is set. Anything that moves or recolours one must set it, or it stays on screen where it was. Paint rows work the same way (`film.touched`). Piles at rest skip their solver.
## Paint (`film.js`, `film-view.js`)
- A film 48 cells wide on one long strip of treads and risers, 40 Hz. Thick parts run, a coat stays, `lip` holds paint back at an edge until it spills in fingers. Pigments multiply (yellow + blue = green). `film.roll` lets a prop pick paint up and print it further on (`b.coat`), drawn as a few streaks and specks, never a full cover (`smearFinish`), marbles do the same in `track`. `stains.js` holds splats on the side walls.
- The landing is a shallow dish (`pool`, `bed`) the film fills. `swirl.js` moves the colours on top of it in a small texture on the graphics chip, one pass a frame before the picture, carried by a flow that never repeats. `film.push` is how hard it moves (paint arriving drives it, 0 at rest skips the pass), `film.splats` are direct hits. Without a renderer the pool shows the plain film colours.
## Sound (`audio.js`)
- 28 voices, short hits only, NO loops (Kas 2026-12-29). Jars rattle on every knock. Running paint is silent: Kas had the drips taken out. When a load bursts together, `pileup()` plays one big `crash` on its own voice and the rest steps back (`bed`); `jolt()` makes a burst weaken its neighbours, further out the bigger the load. Further down is duller with more echo. Only the marble ticks are synthesised (Kas likes them). Sources in `sfx/SOURCES.md`.
## Quest rules
- No shadow maps, transmission, bloom or post-processing. All batches exist before `ready`.
## Verification
- `node --test tests/drop-smash.test.js` (36 tests), then `npm run build`. Kas on Quest 2026-12-30: "It's good". Claude cannot hear the sound.
## Next
1. Kas on Quest: the garden (does the picture stay smooth?), birds, the second row of paint, the top shelf without flicker, the big crash.
2. Kas's photo of 2026-12-30 shows a black patch at the top right of the sky. Nothing in the game or the wall draws there in the emulator. Ask whether it still shows.
3. Pitched, waiting for Kas: a few marbles and balls spill onto the real floor, painty hands.
