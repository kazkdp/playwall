# Volley Villains

Main wall, order 265, room pod. One opponent, the Pirate Octopus.
Return cyan orbs with an open palm. Lean or duck for red spikes.
Return a melon for 3.5 seconds of blindness. Slap a bubble for 12 seconds
of pans on both hands. Poke the centre crown after victory to rematch.

## Active files

- `index.js` supplies the portal and lazy loader. `game.js` owns lifecycle and coordinates.
- `rally.js` runs the fight. `rally.test.js` covers collisions, dodges, tiers and powers.
- `captain.js` owns the procedural model. A future replacement should keep
  `captain(parent, field)` returning a function of fight state.
- `parts.js` batches painted geometry. `coliseum.js` builds stands, mask and sill.
- `toys.js` draws shots, trails, bubble and pans. `effects.js` pools debris.
- `sound.js` feeds one-shot voices and pan delay into the shared game output.

## Locked contracts

- Glass-local metres. The root sits at `room.glassZ`. Subtract that offset from
  stage-local hand Z and tip D. Capture upright `baseEyeY` once on entry.
- Stencil bit 128 covers the recessed stadium, boss (Z −4.2) and deep debris.
  The sill extends about 0.21 m. Shots, trails, bubble and pans stay unmasked.
- Swat Z is +0.35 to +0.48. Limit shot centres to 0.58 m from the head.
  Lock fire aim at windup and check a 0.15 m duck or 0.18 m lean at approach.
- Use PlaySystem's tracked hand shapes. Relative swept segments cover fast
  palm and ball motion between frames, which a static SDK poke cannot do.
- The fight clock and Web Audio start on opened(). No grab, physics or controller path.
- Three hits per armour layer. Pans count twice. Left stars show remaining hits.
  Right crowns show cleared tiers. Gold repeats. Progress lasts for the pod visit.

## Checks and next steps

- Run `node --test src/games/volley-villains/rally.test.js tests/game-folders.test.js`
  and `npm run build` at the repository root. Both passed.
- IWER opened the game, registered a right bare-hand return and returned home.
  Two scripted WebGL fights reached victory. Sampled combat draws were 15–21 per view.
- On Quest 3, check reach at different wall heights, fire timing and pan alignment.
  Profile frame time during split volleys and listen for balance on the headset.
