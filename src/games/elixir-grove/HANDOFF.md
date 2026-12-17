# Elixir Grove

A separate copy of Potion Pour (2026-12-17) for Kas to try a new world. Id `elixir-grove`, folder `src/games/elixir-grove/`, order 97. Never import from or edit `src/games/potions/`; another agent works on that one.

## Keep exactly as is (Kas likes these)
- The three.js room canopy growing over the player (`crown.js`, `ceiling-leaves.js`, `vines.js`, `vine-*.js`, `sap-current.js`).
- Bottles, two-hand pour, tilt flow and liquid look (`game.js`, `floating-rack.js`, `liquid-*.js`, `stream-physics.js`, `layout.js`, `levels.js`).
- The glass orbs filling and the birds collecting them (`harvest-cycle.js`, `harvest-art.js` + `art/harvest.glb`, `couriers.js`, `finale.js`).

## The world: a dark hollow with far-off lights (Kas, 2026-12-17)
History: Potion Pour's valley, then a giant tree crown, were both rejected (Kas: the crown "doesn't look great"), and so was darkening the real room. Kas's own first version (tree middle, two side worlds) taught: a DARK middle makes the bottles shine and never competes; roots turning into vines into the room sell it; the harvest must go somewhere that makes sense, with no end. Don't spend effort on scenery nobody looks at (a kid looks at the bottles ~95% of the time).
- `hollow/shared.js`: per-eye clip to the arch (`hidden()`), noise, the far ridge (GLSL and JS agree).
- `hollow/space.js`: dark heartwood tunnel fading to black within a few metres, opening onto a deep night with a far hillside and faint stars. Two draws.
- `hollow/roots.js`: roots meet at `soilPoint` (the stalk and both climbing vines root there) and run left, right and down into the dark, plus the perch twig, two climbing roots and seven thin tendrils hanging from the arch top that sway in the wind (second draw). Roots are knobbly and flare where they meet. Each pour's `junction` sends a pulse of its colour from the soil along every root (`SAP_SPEED`). One draw.
- `hollow/lights.js`: far lanterns on the hillside (~115 m). `deliver(hex,id)` releases the orb at the perch; it floats off for `FLIGHT` s and settles as one more light in its colour, with a soft chime from the hole. Never ends (past 96 spots the oldest gives its place). `recall(id)` (undo) removes it. Dust motes in the hollow. One additive draw. Pure bookkeeping in `lightLog`.
- `hollow/rim.js`: bark lip around the hole (grain flows round the hole, cracks, moss on top; sides kept clear for the courier) and the bark knot that peels open on arrival.
- `world-fit.js`: fixed soil, perch and roost points the plant and courier were tuned on. Courier is life size.
- Everything stays inside the 200 m XR far plane. Dev: `__elixirGrove.sendOrb(hex)`, `__elixirGrove.sap(hex)`.

## Next (only after Kas tests on Quest)
- Side worlds at the edges, if still wanted: cheap, movement + spatial sound, not detailed scenery.
- Exit story needs a core exit hook; ask Kas.

## Tests
`node --test src/games/elixir-grove/*.test.js tests/elixir-grove-*.test.js`, then `npm run build`. `world.test.js` covers lantern bookkeeping, orb arc, limb/soil/perch fit and forest layout; `glassvine-fit.test.js` checks the bark rim stays clear of jet, flight and glass.
