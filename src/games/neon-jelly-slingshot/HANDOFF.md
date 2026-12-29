# Neon Jelly-Slingshot

Carnival ride 217. Auto-discovered from `index.js`, lazy-loaded from `game.js`.
The Carnival stall uses its own little Y and pulsing jelly. No reactor tool.

## Placement and input
- Stage metres, positive Z toward the player. Capture the upright local eye once
  at opening or first update. The mounted fork never follows head movement.
- Rest Z is +0.20 m. The 13 cm grab preserves initial palm offset, with 32 cm
  travel. Height allows a sightline over the jelly on a short wall.
- `play.js` reads PlaySystem palm curl and index-tip depth along the palm normal.
  This handles shallow cups without the SDK grab pointer's required select.
  Open to fire. Missing tracking cancels safely. Controller trigger also works.
- The last held launch solution drives both dots and flight. Collision sweeps
  in each target's moving frame. The lane spans Z −5.32 to −6.05 m.
- Three consecutive scoring shots arm one Mega. A cluster counts as one
  successful shot. A miss resets charge and streak. Counters show score and
  session-best streak. Stars cycle every nine cleared waves.

## Rendering and lifecycle
- `booth.js` owns the 128 mask, sill, fork, bands, shot, guide and counters.
  Recessed dots test the mask. Front props and the projectile cross freely.
- `theatre.js` draws the tent, wheel and targets. `paint.js` batches shapes
  and adds the glossy rim. `juice.js` pools 48 splats, 128 drops and six cups.
- `audio.js` uses the shared game channel. No audio or motion during create.
  Ride disposal stops voices. PlaySystem then frees the entire scene tree.

## Checks
- Run `node --test src/games/neon-jelly-slingshot/play.test.js` and `npm run build`.
- IWER via the Carnival board scored with fist and cup releases and returned
  to Carnival. The final clearance and flip changes were checked in simulation.
- Quest 3 checks remaining are grab comfort at different heights, audio balance
  and GPU timing during Mega impacts. No hardware measurements yet.
