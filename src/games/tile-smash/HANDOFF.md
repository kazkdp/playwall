# Tile Smash

Carnival ride, order 219, room mode, hidden wall outline, no reactor tool.
The board discovers index.js and loads game.js on entry.

## Active files
- index.js builds the stall and icon. game.js owns lifecycle and ball/ring pools.
- vault.js builds aperture, kiln, deck, sill and painted numeric counters.
- ceramics.js owns instancing and the 512² glaze atlas. debris.js handles falling chips.
- stages.js owns the four layouts, tile damage, chain timing and Idol cover.
- idol.js draws the sun, tracking visor and shields from those poses.
- rally.js advances play in steps up to 1/120 s. physics.js reads tracked palms,
  sweeps relative motion, blends aim and protects the head.
- audio.js pools Web Audio voices through kit.audioOut(). No external assets.
- tile-smash.test.js runs with node --test src/games/tile-smash/tile-smash.test.js.

## Locked contracts
- Root at room.glassZ. Local +Z points into the room, −Z into the vault.
  Sill +.19 m, mosaic −1.06 m, core −1.58 m, back −3.8 m.
- Opaque rounded mask writes 0x80 at order −90. Vault uses Equal/Keep.
  Shared moving geometry has separate masked and room batches split at zero.
- Twenty drawable meshes including the mask. No scene lights or postprocessing.
- Use PlaySystem hand.shape only. Open-palm volleys need relative sweeps,
  which SDK grab/poke cannot supply. No controller, pinch or grab fallback.
- opened() starts sound. Only update advances play. Exit disconnects sound,
  detaches the pod and calls disposeGame once on its root.

## Tuning
- physics.js sets .17 m palms, .55 m/s capped Smash threshold, .58 m
  head clearance plus ball radius, and 55/45 physical/magnetic steering.
- rally.js sets speed progression, room dip, .32 s charge, five-ball cap
  and .8 s re-serve. Entry eye level can rise but never drops with a crouch.
- stages.js sets 45 ms seams and 1.6 s celebration. The loop mirrors patterns.
- debris.js reserves 432 chips. audio.js separates tinks from gong voices.

## Next checks
- Quest hardware still needs hand reach, clap timing, stereo edges and frame cost checked.
- Listen to the breach and clatter balance on the headset.
