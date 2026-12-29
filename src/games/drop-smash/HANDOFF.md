# Drop & Smash

One narrow outdoor staircase beside a rack. Take something, put it on the ledge, push it, watch it clatter down 16 steps and smash. Main wall pod, order 193, room mode, no tool.

## Who does what (Kas, 2026-12-28)
- Claude owns movement, breaking, sound and layout: `layout.js`, `physics.js`, `dynamics.js`, `marbles-sim.js`, `debris.js`, `slosh.js`, `controls.js`, `audio.js`, `palette.js`, `remains.js`, `game.js`.
- ChatGPT owns the artwork: `stage.js` (stairs, walls, garden, sky), `machinery.js` (frame, rack, ledge, buttons) and the shaders and meshes in `objects.js`, `liquids.js`, `optics.js`.
- If something does not behave on the stairs, take it out. Already gone: pit, nails, balloon pad, tower, bowling, cola rocket, egg carton, handrail collisions, rinse, liquid sheets and crowns.

## Layout contract (`layout.js`)
- The unit is centred on the wall and split 50/50: rack from x = -unit to 0, opening from 0 to +unit. `L.size` is the ONE scale for the rack, the hand, the ledge and the flight. Never add a second scale or a flare: that made the melon look bigger at the back.
- Staircase space: x across the lane, +Y up, -Z down the flight, metres. 16 steps, rise .175, tread .27, then a 1.75 m landing. The lane runs from `L.min` to `L.max`, at most .82 m wide.
- `L.angle` tips the flight toward the player just enough to see the landing. More tilt makes falls look wrong. Cap .52.
- `L.slots` are the eight grab spots (two per shelf), `L.handles` the five buttons, colours in `colors`.
- Mask: stencil 0x80, order -90, mesh name `Staircase opening`. Everything in the flight uses `pane`.

## How a prop moves
- `drop()` decides what a release means: laid on the ledge (`perch`), dropped into the flight, thrown from the room (bent gently through the opening) or returned to the rack.
- A perched prop has no body. An open hand moving forward sends it at the speed of the hand (`hand()`, `roll()`), or it goes by itself after 5 s. No moving colliders exist, so nothing can be kicked.
- Havok, private world, 120 Hz, only static boxes. `steady()` runs on each knock: speed above `pace` is partly lost, one end lands first, small hops and slews. This is what a real edge does to a real bottle. `top` is the hard limit (2.1 m/s).
- Typical trip: 3.5 to 5 s, 12 to 20 knocks. A prop resting on a tread for .55 s is tipped over the edge.
- Drawing is interpolated between solver steps (`b.seen`, `marbles.seen`, `s.lag`). Never write that back.

## How things break
- Each prop is born with a `fate`: the step where the next firm knock (over .9 m/s) breaks it. Ranges are in `palette.js`. About 6% have none and arrive whole, for suspense. A blow over `limit` breaks it at once.
- Cola is plastic. It never shatters. At its fate the cap pops, it foams for 2.4 s, empties and tumbles on. No thrust.
- Glass leaves a cap, a ragged neck, a base and 7 to 9 curved shards under 12 cm (`remains.js`), plus grit. Pieces fade after 13 to 15 s, survivors after 12 s, paint dries after 26 s, water after 9 s. There is no cleaning button.
- A jar holds 96 marbles of 15 mm radius, the same inside and out. They bounce at .42 to .58 and are held to 1.7 m/s.

## Sound (`audio.js`)
- 28 voices, all of them short hits. No loops and no rolling noise (Kas 2026-12-29: "take that off"). Louder and brighter with the blow, each vessel has its own note (`b.voice`). Sources in `sfx/SOURCES.md`. Nobody but Kas has heard the mix.

## Quest rules
- No shadow maps, transmission, bloom or post-processing. All instanced batches exist before `ready`. Detail drops after repeated late frames (`s.budget`).

## Verification
- `node --test tests/drop-smash.test.js` (21 tests), then `npm run build`.
- 2026-12-28: all tests and the build pass, the game opens in the emulator without page errors. The emulated hand does not reach the buttons there. No Quest check of this version yet.

## Next
1. Kas on Quest: ledge height, pushing, pace, how often things break, sound levels, clean-up times.
2. ChatGPT artwork pass (rack dressing, labels, stone, garden).
3. Add a new prop only if it rolls or tumbles well on stairs.
