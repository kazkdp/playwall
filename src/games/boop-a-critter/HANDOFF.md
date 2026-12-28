# Boop-a-Critter

Carnival ride 212 (`board: 'carnival'`, id `boop-a-critter`, `room: true`, `hideWallOutline: true`).
Auto-discovered by Carnival from `index.js`; no main-wall portal or reactor tool. One Home ring pull returns to Carnival.
Dev: `__open('carnival')`, then `__open('boop-a-critter')`. Inspect `__play().state`.

## Active Files
- `index.js`: light metadata, icon, animated 3D stall diorama preview (`order: 212`).
- `layout.js`: pure 45° tilted stage ergonomics, 7 staggered holes (3 upper, 4 lower), `stageToBooth`/`boothToStage` transforms, Home ring clearance (`RING_KEEP = 0.27 m`).
- `sim.js`: pure critter state machine (normal, helmeted BONK→dazed→BOOP, neighboring Twin Pop-Ups within 0.36 s, party-horn comedic miss with zero penalty, adaptive pacing).
- `hands.js`: independent left/right bare-hand open-palm slap tracker (45° inward normal velocity `>= 0.28 m/s`, swept dome hitboxes, 150 ms per-hole/per-hand debounce + rearm latch).
- `craft.js` & `booth.js`: stencil `0x80` red-and-white carnival tent interior, barber-pole pillars, chasing marquee bulbs, top arch numeric flip score + 8 combo bulbs, 45° oak stage with 7 cut holes & beveled rims, 7 unrigged head-tracking cartoon critters, pooled flying helmets, rim ring ripples, and 96-star instanced bursts.
- `sound.js`: lazy Web Audio synth (wood pop, punchy slap + springy rubber BOING! + rising marimba scale, metallic BONK!, twin double-bell chime, party-horn TOOT!).
- `overlay.js`: zero-allocation passthrough hand mask over the 45° stage.
- `game.js`: zero-allocation hot loop, lazy audio/timer start on first `update()`, clean disposal.
- `game.test.js`: unit tests for ergonomics, clearances, slap detection, debounce, critter loops, twin combos, comedic miss, and adaptive pacing.

## Locked Ergonomics & Contracts
- 45° tilted stage (`STAGE_TILT = Math.PI / 4`, local `+Z` normal = `(0, +0.707, +0.707)`) positioned at chest-to-eye height (`~24 cm` below eyes) protruding forward of the glass so both palms slap freely with zero neck strain.
- Quest 3 guardrails: zero shadow maps, zero `transmission`, zero bloom, zero WASM physics, stencil `0x80`, zero per-frame allocations in `update()`.

## Next
- Quest 3 hardware check by Kas: 45° stage height/reach comfort, open-palm slap sensitivity, twin double-slap feel, and audio balance.
