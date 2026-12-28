# Skee-Roll (Carnival Ride)

Bare-hand underhand skee-ball booth on the Carnival board (`board: 'carnival'`, `order: 212`, `room: true`, no `tool`). Dev: `__open('carnival')`, then `__open('skee-roll')`.

## Active Files
- `index.js`: light metadata (`id: 'skee-roll'`), icon, and animated 3D stall preview diorama.
- `layout.js`: standing-height stage fit, continuous `laneSurface(z)` + curved jump ramp, angled target board, 6 rings (`10/20/30/50` + two `100` corners), right pull-ring clearance.
- `physics.js`: lightweight substepped (120 Hz) custom physics (no WASM), ergonomic release velocity curve, lane settling, rail rebounds, swept-sphere ring entry + forgiving funnel rims, 9-ball rack loop, Golden Ball (2x) spawning.
- `hands.js`: dual-hand bare-hand + controller grab (`11.5 cm` radius, pinch or loose close), 75 ms velocity smoothing, spike clamping, tracking-loss guard.
- `booth.js`: stencil `0x80` recessed Carnival booth, wood lane & jump lip, striped guardrails, 3-ball auto-refill rack, glowing rings, diegetic 9-bulb + numeric score marquee, pooled balls/confetti/score pops.
- `sound.js`: lazy procedural Web Audio (rolling wood rumble, ramp whoosh, rail clacks, pitch-scaled ring chimes, rack fanfare).
- `overlay.js`: Quest passthrough hand-punch overlay over held balls.
- `game.js`: lifecycle, IWSDK `OneHandGrabbable` rack proxies, zero-alloc update loop, clean `dispose()`.

## Locked Contracts & Guardrails
- Stage local metres (`+Z` into room, `z = 0` glass plane); `fit.y` keeps front rack at waist-to-chest height (`~48 cm` below eye) with full sightline to marquee.
- Zero shadow maps, zero `transmission`, zero bloom, zero Havok WASM, zero per-frame allocations in `update()`.
- Audio starts lazily on first `update()`, never in `create()`.

## Next
- Quest 3 hardware check by Kas: standing rack height, natural underhand throw feel across 20/30/50/100 rings, rolling audio mix, and frame rate.
