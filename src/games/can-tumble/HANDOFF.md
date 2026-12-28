# Can Tumble

Carnival ride 211 (`board: 'carnival'`, id `can-tumble`, `room: true`, `hideWallOutline: true`).
Auto-discovered by Carnival from `index.js`; no main-wall portal or reactor tool. One Home ring pull returns to Carnival.
Dev: `__open('carnival')`, then `__open('can-tumble')`. Inspect `__play().state`.

## Play & Feel
- Bare hands only (optional controllers supported); zero tools, menus, timers, or Game Over.
- Front chest-height oak counter with tufted-velvet 3-ball auto-replenishing trough (`fit.trough`, clear of Home ring `RING_KEEP = 0.27 m`) and proximity invitation rings.
- Forgiving grab: pinch (`pinch > 0.48`), loose hand-close (`curl > 0.36`), controller trigger, or SDK `OneHandGrabbable` proxy within `0.135 m`.
- 70 ms smoothed release velocity with single-frame teleport/spike clamp, force-neutral speed band (`2.5–4.4 m/s`), and subtle magnetic aim-assist cone (`8°–21°`) leading moving targets.
- Locked stacks stay still until hit. Swept-sphere ball hits detach struck cans, blast light neighbours, and drop unsupported cans above.
- **Gold Star cans** (24k lathe body + 3D star crest + shimmer halo) explode with confetti and knock nearby cans (including heavy). **Heavy Striped cans** (flanged riveted iron + hazard enamel, bottom row) resist light blasts and need a direct hit or 2 cascade impacts.
- Clearing all cans rings the brass carnival bell, fires confetti + 3D sparkle stars, increments the diegetic flip-counter + 3D streak bulbs, and raises a fresh stack in ~1.4 s (rounds 1–6 escalate to towers, bricks, and a gently sliding shelf).

## Active Files & Contracts
- `index.js`: metadata, striped carnival icon, 3D rimmed-can pyramid + stitched ball preview.
- `layout.js`: pure `fitBooth()` and `inWindow()` in booth-root coordinates (`z = 0` glass, `-z` stall, `+z` room).
- `stacks.js`: pure `arrangement()` round generator with support graph (`below`/`above`).
- `tumble.js`: pure 120 Hz ballistic/knockdown sim (`createTumble`, `sweepAxis`), no heavy physics engine.
- `hands.js`: pure `createHandSystem`, `smoothVelocity`, `applyAimAssist`, `ballisticVelocity`.
- `craft.js`: sculpted Lathe/Extrude geometries & handcrafted procedural textures (stitched cream-and-color balls, brushed tinplate rims, vintage labels, wood planks, tufted velvet, striped tent canvas with spotlight pool, contact shadows).
- `booth.js`: stencil `0x80` booth proscenium, barber-pole columns, 3D draped bunting, marquee bulbs with halos, 2-part metallic-rim cans, 3D-star gold cans, riveted heavy cans, stitched balls, baked contact shadows, 3D streak bulbs, brass bell, pooled VFX. No shadow maps, transmission, or post-processing.
- `overlay.js`: clones IWSDK tracked hand SkinnedMesh material (`NoBlending`, `renderOrder = 998`) so real hands draw over held balls.
- `sound.js`: Web Audio synth on `audioOut().master` (metallic clatter combos, gold pop, heavy clang, carnival bell, wood thud).
- `game.js`: wires layout, sim, hands, booth, sound, SDK grab proxies, and clean `dispose()`.
- `game.test.js`: unit tests for layout ergonomics, escalation, knockdown/cascades, smoothing, aim-assist, and tracking-loss safety.

## Verification & Next
- Unit tests (`src/games/can-tumble/game.test.js`, `tests/game-folders.test.js`, `tests/carnival.test.js`) and `npm run build` pass.
- IWER headless Chromium check + visual render inspection completed (v2 graphics pass).
- Quest 3 hardware check pending: standing/seated counter & trough reach, bare-hand pinch/fist release feel, aim-assist subtlety, stereo stencil clipping, and audio balance.
- Next (separate tasks): build the remaining 3 Carnival booths one at a time (Skee-Roll, Coconut Shy, and booth 4).
