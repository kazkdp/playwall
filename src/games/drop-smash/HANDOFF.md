# Drop & Smash

One narrow outdoor staircase beside a stocked rack. Load the ledge with whatever you like, sweep it off, watch it clatter down 15 steps and smash. Main wall pod, order 193, room mode, no tool.

## Who does what (Kas, 2026-12-28)
- Claude: movement, breaking, paint, sound, layout. `layout.js`, `physics.js`, `dynamics.js`, `ledge.js`, `film.js`, `film-view.js`, `grains.js`, `debris.js`, `slosh.js`, `controls.js`, `audio.js`, `palette.js`, `remains.js`, `game.js`.
- ChatGPT: artwork. `stage.js`, `garden.js`, `finishes.js`, `machinery.js` (cupboard, frame, ledge), looks in `objects.js`, the preview in `index.js`.
- If something does not behave on the stairs, take it out. Gone for good: pit, nails, cola, colour buttons, handrail collisions, the rolling loop sound, mess that fades by itself.

## Layout contract (`layout.js`)
- Split 50/50: rack from x = -unit to 0, opening from 0 to +unit. `L.size` is the ONE scale for rack, hand, ledge and flight. Never add a second scale.
- Staircase space: x across, +Y up, -Z down the flight, metres. Read `L.steps`, `L.landing`, `count`. The first tread lies a full rise below the ledge, or the tilt (`L.angle`, cap .52) lifts it above.
- `L.front` is the ledge depth (.4 m on the wall). `stock` pairs with `L.slots`. `L.handles.wash` is the only button, on the middle post, held for .3 s so that brushing it does nothing.
- Mask: stencil 0x80, order -90. Everything in the flight uses `pane`.

## Ledge (`ledge.js`)
- Waiting props have no solver body. They are discs (three in a row for a lying bottle) pushed by an open hand and by each other. Only the back edge is open, and only to something that was pushed. Set down upright they stand, set down tilted they lie. An egg tray turns into six loose eggs.
- Setting something on a full ledge squeezes one off the edge.

## Down the stairs (`dynamics.js`, `physics.js`)
- Havok, private world, 120 Hz, static boxes only. `steady()` takes a bite of speed on each knock (`pace`, `top` 2.1 m/s). A stuck prop is tipped on. Drawing is interpolated and never written back.
- Each prop is born with a `fate`: the step where the next firm knock breaks it. About 6% arrive whole.
- Pieces that come to rest give their body back and become `s.litter`. A passing bottle wakes a few. Past `keep.litter`, or when frames run late, the oldest melt away. Paint is never cleared for speed.
- `wash()` runs water down the flight and clears everything on it. The ledge and falling props are spared.

## Paint (`film.js`, `film-view.js`)
- A film 48 cells wide on one long strip of treads and risers, 40 Hz. Thick parts run, a coat stays, `lip` holds paint back at an edge until it spills in fingers. Pigments multiply (yellow + blue = green). `contents` in `debris.js` sets millilitres and how thin each filling is.

## Sound (`audio.js`)
- 28 voices, short hits only, NO loops (Kas 2026-12-29). Jars rattle on every knock. Drips follow the flow over the edges and stop with it. Sources in `sfx/SOURCES.md`.

## Quest rules
- No shadow maps, transmission, bloom or post-processing. All batches exist before `ready`.

## Verification
- `node --test tests/drop-smash.test.js` (25 tests), then `npm run build`. Not checked on Quest yet, and nobody but Kas has heard the sound.

## Next
1. Kas on Quest: pushing a load, ledge depth, wash button spot, paint speed, rattle and drip volume, frame rate with a full ledge.
2. More fillings only if they sound good.
