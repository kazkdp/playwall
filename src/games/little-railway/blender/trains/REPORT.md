# Bramble & Sunset Local — Asset Handoff Report

Built and baked in one repeatable Blender session via `blender/trains/alternates.py` (Blender 5.3.1, Cycles OptiX GPU @ 128 samples with OpenImageDenoise; compatible with Blender 4.3+ with automatic CPU fallback). All coordinates below are **railway millimetres** (`+X` across rails, `+Y` up from railhead `Y=0`, `+Z` forward out of nose).

## Deliverables & Validation (`node blender/trains/check.mjs`)

| Asset | Meshes (Draws) | Triangles / Budget | File Size | Bounds Min (mm) `[X, Y, Z]` | Bounds Max (mm) `[X, Y, Z]` | Embedded Atlas |
| --- | --- | ---: | ---: | --- | --- | --- |
| `model/Bramble.glb` | `Bramble`, `BrambleLights` (2) | 7,532 / 8,000 | 667,456 B (652 KB) | `[-59.22, 50.00, -139.88]` | `[59.32, 169.00, 140.40]` | 1 × 1024² WebP |
| `model/SunsetCab.glb` | `SunsetCab`, `SunsetCabLights` (2) | 4,460 / 6,000 | 390,472 B (381 KB) | `[-57.22, 50.00, -135.90]` | `[57.22, 168.92, 135.90]` | 1 × 1024² WebP |
| `model/SunsetTrailer.glb` | `SunsetTrailer`, `SunsetTrailerLights` (2) | 3,800 / 4,000 | 363,816 B (355 KB) | `[-57.22, 50.00, -99.70]` | `[57.22, 166.20, 99.70]` | 1 × 1024² WebP |

All three shells pass `node blender/trains/check.mjs` with zero errors:
- Exact shell floor seated at `Y = 50.00 mm`, total height `<= 169.00 mm` (`<= 170 mm` limit), lateral width within `±59.32 mm` (`<= ±60 mm` limit).
- All origins at `(0, 0, 0)` with identity transforms, flat mesh hierarchy (`Main` + `MainLights`), opaque materials only, zero animations/skins/cameras/lights/Draco/external URIs.
- Every `*Main` mesh uses a standard PBR material (`Principled BSDF`, roughness `0.62`, metallic `0.08`) so `daylight.js` scene lighting wraps dynamically; every `*Lights` mesh uses `KHR_materials_unlit` (Three.js `MeshBasicMaterial`) sharing the exact same single embedded 1024² WebP atlas so lamps, lanterns, clerestory jewels, and warm window interiors glow cleanly through dusk and night.

## Socket Coordinates (Railway Millimetres)

### Bramble (`model/Bramble.glb`)
- **Headlamp lens centre:** `(0.0, 79.5, 140.4)`
- **Chimney top centre (exhaust):** `(0.0, 169.0, 90.0)`
- **Roof handoff luggage recess (open from above):**
  - Centre on floor: `(0.0, 154.0, 0.0)`
  - Floor height: `Y = 154.0 mm`
  - Unobstructed clear opening: `50 × 50 mm` (`X ∈ [-25.5, +25.5]`, `Z ∈ [-26.5, +26.5]`, rim top `Y = 161.6 mm`)
- **Open side doorway centre (both flanks):** `Z = +69.0 mm` (`Z ∈ [+54, +84]`, `Y ∈ [54.5, 129.0]`)

### SunsetCab (`model/SunsetCab.glb`)
- **Headlamp lens centre:** `(0.0, 158.0, 131.5)`
- **Forward sliding side door centre (both flanks):** `Z = +89.0 mm`

### SunsetTrailer (`model/SunsetTrailer.glb`)
- **Centred sliding side door (both flanks, for far stops):** `Z = 0.0 mm` (`Z ∈ [-17, +17]`)
- **Roof handoff luggage recess (open from above):**
  - Centre on floor: `(0.0, 154.0, 0.0)`
  - Floor height: `Y = 154.0 mm`
  - Unobstructed clear opening: `50 × 50 mm` (`X ∈ [-25.0, +25.0]`, `Z ∈ [-25.0, +25.0]`, rim top `Y = 159.6 mm`)

## Design Notes & Compromises

- **Bramble weather vane omitted:** Following `ANTIGRAVITY.md`, the roof weather vane from `reference.png` was omitted to keep all ornaments comfortably below the `170 mm` ceiling (chimney top at `169.0 mm`, bell arch at `167.2 mm`, luggage at `166.5 mm`).
- **Bramble clerestory + handoff recess:** The stained-glass clerestory forms the perimeter wall of the centred `50 × 50 mm` open wooden luggage tray at `Z = 0` (`Y = 154.0 mm`), preserving the jewel-like clerestory silhouette from side/3/4 views while providing a clean top-down parcel/guest berth.
- **Sunset Cab / Trailer alignment:** Both shells share one `SUNSET` datum dictionary (`y_floor = 50.0`, `y_rub = 53.5`, `y_skirt = 90.0`, `y_cream = 133.5`, `y_brow = 144.0`, `y_crown = 158.0`, `x_body = 53.5`, `corner_r = 12.0`, window sill/header `95.5..128.0 mm`, identical sliding doors and roof ventilators) so the cab and two instanced trailers couple seamlessly.
- **Opaque painted windows with real 3D recesses:** All windows use opaque geometry (no transparency/transmission). Side passenger windows are recessed `7 mm` into the body with warm unlit back walls, plush green seat backs, hanging hand-loops, and dark passenger silhouettes; front windscreens use opaque painted blue-grey glass with diagonal reflection stripes and sculpted wipers.
- **No running gear or scene extras:** Wheels, axles, chassis, buffers, drawbars, couplers, smoke, light sprites, pantographs, logos, and destination text are intentionally excluded for runtime assembly by Codex.

## Regeneration

From `src/games/little-railway/`:

```bash
blender -b --python-exit-code 1 -P blender/trains/alternates.py
node blender/trains/check.mjs
```
