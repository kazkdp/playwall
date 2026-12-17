# Elixir Grove

A separate copy of Potion Pour (2026-12-17) for Kas to try a new world. Id `elixir-grove`, folder `src/games/elixir-grove/`, order 97. Never import from or edit `src/games/potions/`; another agent works on that one.

## Keep exactly as is (Kas likes these)
- The three.js room canopy growing over the player (`crown.js`, `ceiling-leaves.js`, `vines.js`, `vine-*.js`, `sap-current.js`).
- Bottles, two-hand pour, tilt flow and liquid look (`game.js`, `floating-rack.js`, `liquid-*.js`, `stream-physics.js`, `layout.js`, `levels.js`).
- The glass orbs filling and the birds collecting them (`harvest-cycle.js`, `harvest-art.js` + `art/harvest.glb`, `couriers.js`, `finale.js`).

## The world: a giant tree crown (Kas picked it 2026-12-17)
Potion Pour's valley, wizard window and boat are gone (Kas: the old world was bad; don't rebuild or tweak it). Darkening the real room was tried and rejected.
- You stand in the crown of one huge tree. The hole is a gap in its bark looking out over a sea of treetops at eye level, life size, with sky and clouds.
- `crown-world/shared.js`: one sun, sky, haze and wind for everything; per-eye clip to the arch (`hidden()`); morning on level 1 to dusk by the tenth clear (`setDaylight`, from the garden `season`).
- `crown-world/forest.js`: treetops built from the room canopy's own oak blade and palette (`profile`, `palette` exported from `ceiling-leaves.js`). Three draws: blades, crown bodies, deep canopy disc. 8 taller lantern trees, nearest first.
- `crown-world/limbs.js`: the great limb whose top meets `soilPoint` (stalk and both climbs root on it), the perch branch, boughs at the view edges. One bark draw.
- `crown-world/lights.js`: `deliver(hex,id)` sends an orb from the perch to the next lantern tree; it wakes in that colour and 5 fireflies drift back into the room. `recall(id)` (undo) restores it. Pure bookkeeping in `lanternLog`.
- `crown-world/rim.js`: bark lip around the hole (replaces the window frame; sides stay clear for the courier) and the bark knot that peels open ~1-3.4 s after arrival.
- `world-fit.js`: the fixed soil, perch and roost points the plant and courier were tuned on. Courier is life size now (`landingSize` 1, no inbound shrink).
- Everything stays inside the 200 m XR far plane (sky dome 160 m, sea to 125 m, haze hides the rest).

## Not done / ideas
- Exit story (branches pulling back through the hole) needs a game exit hook in the core wall; ask Kas first.

## Tests
`node --test src/games/elixir-grove/*.test.js tests/elixir-grove-*.test.js`, then `npm run build`. `world.test.js` covers lantern bookkeeping, orb arc, limb/soil/perch fit and forest layout; `glassvine-fit.test.js` checks the bark rim stays clear of jet, flight and glass.
