# Coconut Shy

Carnival ride 214 (`board: 'carnival'`, id `coconut-shy`, `room: true`, `hideWallOutline: true`).
Auto-discovered by Carnival from `index.js`; zero main-wall portal or reactor tool. One Home ring pull returns to Carnival.
Dev: `__open('carnival')`, then `__open('coconut-shy')`. Inspect `__play().state`.

## Play & Feel
- Bare hands only (optional controllers supported); zero menus, timers, or Game Over.
- Chest-to-waist oak counter holds a wooden trough of **5 chunky tan wooden balls** (`fit.trough`, clear of Home ring `RING_KEEP = 0.27 m`) that auto-replenish immediately when grabbed.
- Forgiving grab: pinch (`pinch > 0.46`), loose hand-close (`curl > 0.34`), controller trigger, or SDK `OneHandGrabbable` proxy within `0.12 m`.
- ~72 ms velocity smoothing window with spike/teleport clamp, force-neutral speed band (`2.65–4.35 m/s`), and subtle magnetic aim-assist cone (`6.5°–16.5°`) tuned so players still aim left-to-right across the 5 posts.
- **5 turned-wood posts** with shallow cups in one readable depth lane at chest-to-eye height. Each fuzzy brown coconut has expressive cartoon eyes that blink and glance toward the player/incoming ball.
- Swept-sphere ballistics (120 Hz, no Havok): clean hits (`<= 72%` envelope) launch coconuts spinning backward with hit-flash, husk splinters, and woody THWACK/CRACK; outer-edge grazes trigger dramatic wobbles with wood-cup rattles that either tip off after a comic lean or steady back upright.
- **Wave 2+ specials & escalation:** Striped **Helmet Coconuts** (1st hit pops helmet off with metallic BONK + surprised eyes, 2nd hit pegs coconut), **Golden Crown Coconuts** (double points + extra fireworks), staggered heights, 1–2 bobbing posts, and slow horizontal rack sway.
- Taut striped back canvas curtain visibly ripples on missed balls/coconuts; clearing all 5 pegs rings the brass bell, flashes marquee bulbs, drops empty posts, and springs up 5 fresh coconuts in ~1.2 s.

## Active Files & Contracts
- `index.js`: metadata (`order: 214`), striped carnival icon, 3-post animated coconut preview.
- `layout.js`: pure `fitBooth()` and `inWindow()` in booth-root coordinates (`z = 0` glass, `-z` stall, `+z` room).
- `waves.js`: pure `buildWave()` generator (Wave 1 classic -> Wave 2+ helmets, gold crowns, staggers, bobbing, rack sway).
- `sim.js`: pure 120 Hz ballistic/wobble simulation (`createSim`, `sweepSphere`, `sweepPost`), zero-allocation pools.
- `hands.js`: pure `createHandSystem`, `smoothVelocity`, `applyAimAssist`, `ballisticVelocity`.
- `craft.js`: sculpted Lathe/Extrude geometries & procedural textures (rippling curtain, woodgrain balls, fuzzy coconut husks, helmets, crowns, turned-wood posts).
- `booth.js`: stencil `0x80` stall, vertex-rippled back curtain, barber-pole columns, bunting, marquee bulbs, diegetic top booth sign (score + streak + 5 remaining lights), brass bell, expressive eye rigs, zero-allocation VFX pools, full `dispose()`.
- `overlay.js`: passthrough hand mask (`NoBlending`, `renderOrder = 998`).
- `sound.js`: Web Audio synth on `audioOut().master` (THWACK/CRACK, metallic BONK, cup rattle, curtain thump, rising marimba combo, brass bell), lazy start on first `update()` + clean `dispose()`.
- `game.js`: wires layout, sim, hands, booth, sound, SDK grab proxies, zero-allocation hand conversion, and clean `dispose()`.
- `game.test.js`: unit tests for ergonomics, swept-sphere hits (clean vs graze), helmets, golden double points, wave reset timing, velocity smoothing, aim-assist L-to-R targeting, and tracking loss.

## Verification & Next
- Unit tests (`src/games/coconut-shy/game.test.js`, `tests/game-folders.test.js`, `tests/carnival.test.js`), `npm run build`, and IWER runtime + visual render inspection completed.
- Quest 3 hardware check pending: standing counter/trough reach, bare-hand pinch/fist throw feel, L-to-R aim-assist subtlety across 5 posts, stereo stencil clipping, and audio balance.
