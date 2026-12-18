# TIMBER! — Bakery Asset Drop (`bakery/timber/`)

- **Coordinate system & scale:** glTF 2.0 / Three.js right-handed Y-up, `+Z` forward, `+Y` up, 1 unit = 1 meter (`scale = 1`).
- **Format:** Single `2048x2048` WebP Q90 unlit atlas per GLB (`EXT_texture_webp`, `KHR_materials_unlit`, no Draco/meshopt).

## Files
- `TimberHeroKit.glb` — `2,222,748 B` (2.12 MiB, 42,912 tris, 52.0% UV occupancy, 0 overlaps)
- `QuarryPlinth.glb` — `1,246,108 B` (1.19 MiB, 14,232 tris, 66.0% UV occupancy, 0 overlaps)
- `sky-arc.webp` — `175,812 B` (172 KiB, `2048x1152` 16:9 WebP Q90, horizon ~46% from bottom)
- `manifest.json` — Exact Three.js `min`/`max`/`size`/`pivot`/`triangleCount` per node

## Meshes, Pivots & Dimensions (m, Three.js X × Y × Z)
- `PostLeft`, `PostRight` (pivot `0,0,0` bottom-center): `0.095 × 1.000 × 0.1415` (`y: 0..1.00, z: 0..+0.1415`)
- `CrossBeam` (pivot `0,0,0` center): `1.000 × 0.110 × 0.1095` (`x: -0.50..+0.50`, unit-X scalable)
- `Trolley` (pivot `0,0,0` shackle): `0.140 × 0.120 × 0.116` (`y: -0.020..+0.100`)
- `WreckingBall` (pivot `0,0,0` sphere center): `0.240 × 0.2798 × 0.240` (`r = 0.120`, shackle to `+0.160`)
- `ResetBell` (pivot `0,0,0` top swing-hinge): `0.165 × 0.170 × 0.165` (`y: 0..-0.170`, crest faces `+Z`)
- `BrikkinBody` (pivot `0,0,0` boot bottom, no arms): `0.110 × 0.1799 × 0.0926`, matte `#0B0F18` visor at `(0, 0.124, +0.044)`
- `BrikkinHat` (pivot `0,0,0` crown seat): `0.118 × 0.066 × 0.1251` (`y: -0.008..+0.058`, headlamp `+Z`)
- `QuarryPlinth` (pivot `0,0,0` deck top-center): `1.838 × 1.788 × 1.9715` (flat deck `y = 0`, strata to `-1.65`, corner bollards `<= 0.138`)
