# Elixir Grove

Elixir Grove is a separate copy of Potion Pour, made on 2026-12-17 at Kas's request. Kas wants to try a different approach to the world around the player, so it is its own game: id `elixir-grove`, folder `src/games/elixir-grove/`, order 97. Never import from or edit `src/games/potions/`. Another agent works on that one.

## Keep exactly as is (Kas likes these)
- The three.js room canopy growing over the player (`crown.js`, `ceiling-leaves.js`, `vines.js`, `vine-*.js`, `sap-current.js`).
- The bottles, two-hand pour, tilt flow and liquid look (`game.js`, `floating-rack.js`, `liquid-*.js`, `stream-physics.js`, `layout.js`, `levels.js`).
- The glass orbs (fruit vials) filling and the birds collecting them (`harvest-cycle.js`, `harvest-art.js` + `art/harvest.glb`, `couriers.js`, `finale.js`).

## What changes here
- The world: the scenery behind the play hole (`wetlands/`, `wizard-window.js`, `glassvine-fit.js`, `art/spring-valley.webp`) and how the AR room canopy and the VR world combine, plus the story transitions in and out. Plan pitched to Kas in the "Copy Potions as a new world experiment" thread; wait for Kas's pick before building.

## Tests
`node --test src/games/elixir-grove/*.test.js tests/elixir-grove-*.test.js`, then `npm run build`.

The copied Potion Pour notes still apply to the unchanged parts: [CHECKS.md](CHECKS.md) and [wetlands/HANDOFF.md](wetlands/HANDOFF.md).
