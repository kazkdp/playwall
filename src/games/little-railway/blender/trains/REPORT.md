# The Little Railway · Mk II Train Assets — Handoff & Validation Report

Built and baked reproducibly from `kazkdp/playwall` commit `2cbd290` using **Blender 5.3.1** (Cycles **OptiX GPU** on NVIDIA GeForce RTX 3070 @ **128 samples** with OpenImageDenoise; compatible with Blender 4.3+ with automatic CPU fallback). All coordinates below are **railway millimetres** (`+X` across rails, `+Y` up from railhead `Y=0`, `+Z` forward out of nose).

---

## Reproducible Commands

From `src/games/little-railway/`:

```sh
blender -b --python-exit-code 1 -P blender/trains/alternates.py -- --only Bramble --samples 128
blender -b --python-exit-code 1 -P blender/trains/alternates.py -- --only SunsetCab,SunsetTrailer --samples 128
node blender/trains/check.mjs Bramble SunsetCab SunsetTrailer
```

Independent Python binary GLB validator (mirrors `check.mjs` directly on raw GLB binary chunks):

```sh
python blender/trains/validate_glb.py Bramble SunsetCab SunsetTrailer
```

---

## Deliverables, Bounds, Budgets & Atlas Telemetry

| Asset | Meshes (Primitives / Draws) | Triangles / Budget | File Size (Mk I → Mk II) | Embedded Atlas | Bounds Min `[X, Y, Z]` (mm) | Bounds Max `[X, Y, Z]` (mm) |
| --- | --- | ---: | ---: | --- | --- | --- |
| `model/Bramble.glb` | `Bramble` (7,226), `BrambleLights` (732) — **2 draws** | **7,958 / 8,000** | 652 KiB → **695.4 KiB** (712,136 B) | 1 × 1024² WebP (236,262 B) | `[-59.00, 41.10, -139.10]` | `[59.00, 169.00, 141.00]` |
| `model/SunsetCab.glb` | `SunsetCab` (4,970), `SunsetCabLights` (360) — **2 draws** | **5,330 / 6,000** | 381 KiB → **435.9 KiB** (446,324 B) | 1 × 1024² WebP (139,718 B) | `[-57.18, 40.66, -135.50]` | `[57.18, 168.92, 135.50]` |
| `model/SunsetTrailer.glb` | `SunsetTrailer` (3,752), `SunsetTrailerLights` (144) — **2 draws** | **3,896 / 4,000** | 355 KiB → **339.4 KiB** (347,524 B) | 1 × 1024² WebP (115,128 B) | `[-57.18, 41.30, -99.50]` | `[57.18, 165.00, 99.50]` |

- **Complete 4-car Sunset Local shell total:** `5,330 + 3 × 3,896 = 17,018 / 18,000` triangles, 8 draws (shared trailer mesh & atlas).
- **Atlas & material contract:** Each GLB embeds one 1024×1024 WebP atlas (no external URIs, no Draco, no animations/skins/cameras/lights). Main mesh uses opaque `Principled BSDF` (`roughness=0.64, metallic=0.08`, responsive to `daylight.js` and `fleet.js` `0.71×`/`0.68×` enamel tint); `*Lights` uses opaque `KHR_materials_unlit` sharing the same atlas.

---

## Integration checks

Both GLB validators passed on the delivered binaries with the revised axle guides. The 156 mm powered wheelbase replaces the 86 mm shown in the delivery previews. The unmodified baked bodies fit the wider stance. Bramble and the cab use Z = ±78 mm. Keep the shared trailer at ±57.5 mm and Emerald at ±43 mm.

Run `node --test journey/fleet.test.mjs` for the in-game mesh, gate, coupling and switching checks. The mesh check sweeps an enlarged tyre cylinder against the actual shell triangles at maximum downward travel and both roll extremes. The script also checks the following asset contracts.
- **Mk II Sculpted Lower Trim Exception (`Y = 40..50 mm`):**
  - All three shells preserve the passenger floor datum at **`Y = 50.0 mm`** (`Bramble`: 152 floor-datum verts; `SunsetCab`: 136; `SunsetTrailer`: 108).
  - Integral sculpted trim (Bramble scalloped petrol-teal apron/sill, SunsetCab tapered blue-charcoal chin & hoses, shadowed recessed upper underframes) descends cleanly to **`Y = 41.10 mm`** (`Bramble`), **`Y = 40.66 mm`** (`SunsetCab`), and **`Y = 41.30 mm`** (`SunsetTrailer`), all strictly `>= 40.0 mm`.
  - **Wheel & suspension clearance:** 0 violations across all 3 GLBs against both the conservative footprint guide (`Y >= 46 mm` over `|X| ∈ [33, 49]`, `|Z - ±axle| <= 24 mm`) and the exact swept rotating tyre/hub volume (`R = 21 mm + 1.5 mm` margin, `|X| ∈ [34, 48]`) under worst-case body roll `±0.014 rad` and heave `±0.55 mm`.
- **Roof handoff clearance (`Bramble` & `SunsetTrailer`):** 0 vertices inside the `X ∈ [-26, 26], Z ∈ [-26, 26], Y ∈ (154.05, 204]` test-load volume. Level seats sit at `Y = 154.0 mm`, visually blended into the copper/silver roof profiles.
- **Existing `fleet.js` vertex-shader masks:**
  - `SunsetCab` wipers: existing `fleet.js` mask captures **104 vertices** (exclusively the two front wiper arms & blades, 0 stray vertices).
  - `SunsetTrailer` sliding doors: existing `fleet.js` mask (`x < -51.6, |z| < 16.1, y ∈ (53.7, 133.1)`) captures **480 vertices** (exclusively the `-X` twin door leaves & inset door windows, 0 stray vertices; visually verified in the Sunset review sheet open-door panel).

---

## Measured sockets and runtime bindings

### Bramble Mk II (`model/Bramble.glb`)
| Socket / Feature | Mk I Value (mm) | **Mk II Measured (mm)** | Runtime binding |
| --- | --- | --- | --- |
| Headlamp lens centre | `(0.0, 79.5, 140.4)` | **`(0.0, 78.5, 141.0)`** | `stock.lamp` in `fleet.js` |
| Front marker lamps | `(±30.5, 68.5, 136.0)` | **`(±31.2, 68.0, 134.0)`** | `fleet.js` `accents()` |
| Front corner hanging lanterns (2 only) | `(±55.0, 125.0, ±121.0)` (4 lamps) | **`(±54.8, 126.5, +132.0)`** (2 front lamps only) | Front only in `accents()` |
| Chimney top (steam exhaust) | `(0.0, 169.0, 90.0)` | **`(0.0, 169.0, 114.0)`** | `chimney` in `play.js` |
| Open entrance doorway (both sides) | `Z = +69.0` (`+54..+84`) | **`Z = +69.0` (`+54..+84`)** | Unchanged (`door: -0.069`) |
| Central roof handoff seat | `(0.0, 154.0, 0.0)`, `50×50` | **`(0.0, 154.0, 0.0)`, `53×53` clear** | Unchanged |
| **Roof bell & pollen spray** | Animated at `(0, 165.7, 58)` | **REMOVED in Mk II** | Retain audio chimes only |

### Sunset Local Mk II (`model/SunsetCab.glb` & `model/SunsetTrailer.glb`)
| Socket / Feature | Mk I Value (mm) | **Mk II Measured (mm)** | Runtime binding |
| --- | --- | --- | --- |
| Cab crown headlamp lens | `(0.0, 158.0, 131.5)` | **`(0.0, 158.0, 131.5)`** | Preserved exactly |
| Cab front marker lamps | `(±35.5, 65.5, 136.0)` | **`(±35.5, 65.5, 133.6)`** | Z = 0.1336 m in `accents()` |
| Cab working wipers | Pivot `(±30.5, 96.5)`, `Z > 132.25` | **Pivot `(±30.5, 96.5, 133.0)`** | **Exact `fleet.js` shader mask preserved (0 changes needed)** |
| Cab forward sliding door | `Z = +89.0` | **`Z = +89.0`** | Preserved |
| Trailer centred sliding doors | `Z = 0.0` (`-16..+16`) | **`Z = 0.0` (`-16..+16`)** | **Exact `fleet.js` `slidingDoors()` shader mask preserved (0 changes needed)**; `fleet.js` dark interior backing card at `X = -53.58 mm` aligns cleanly behind the open leaves |
| Trailer roof handoff seat | `(0.0, 154.0, 0.0)`, `50×50` | **`(0.0, 154.0, 0.0)`, `53×53` clear** | Unchanged |
| Rear trailer tail lights | Procedural at `(±36, 67, -103)` | **Left to game** | Preserve `Local tail lights` in `fleet.js` |

---

## Integrated undercarriage

The baked shells include the aprons, steps, sills, upper frame and coupler pockets. The runtime adds recessed jaws, narrow inner bars, suspension hangers, leaf springs and stationary axleboxes in one batch per car. Each car has two rotating wheelsets with tyre radius 21 mm and width 9 mm, centred at X = ±40 and Y = 21 mm. The full four-car train shares one wheelset geometry and one trailer shell geometry. Only the rear door materials are cloned for the sliding animation.

| Assembled train | Triangles | Mesh draws before stereo |
| --- | ---: | ---: |
| Bramble | 9,150 | 5 |
| Sunset Local with three trailers | 21,954 | 24 |

These totals include running gear, gangways and tail lights. They exclude the world, effects and shared rendering passes. Measure frame times separately on Quest with `?perf=1`.
