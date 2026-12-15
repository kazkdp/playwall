# Little Railway Mk II — Hollow Interiors & Open Windows Report

**Branch:** `railway/mk-ii-interiors` (branched from `origin/main` at `80b6eb0`)
**Scope:** `Bramble.glb`, `SunsetCab.glb`, `SunsetTrailer.glb`, `blender/trains/alternates.py`, `blender/trains/interiors.json`, and this report. `Emerald` and all runtime JS / scenery / mines / core wall files remain untouched.
**Authoring Environment:** Blender 5.3.1, Cycles GPU (`OPTIX: NVIDIA GeForce RTX 3070`), 128-sample final bakes, WebP quality 92 (`1024×1024` shared atlas per vehicle).

---

## 1. Summary of Interior & Opening Changes

All Mk II exterior silhouettes, curved bodywork, paint palettes, integral aprons/chins, roof fittings, flower boxes, brass trim, running-gear clearances (`±78 mm` powered wheelbase on Bramble & SunsetCab, `±57.5 mm` on SunsetTrailer), and roof handoff recesses (`|X|,|Z| <= 26 mm, Y in [154, 204] mm`) were preserved while converting all three vehicles into genuine hollow miniature cabins:

1. **Genuine Cut Openings (Zero Painted Glass / False Backs / Solid Cores):**
   - **SunsetCab & SunsetTrailer:** Removed `s_windscreen`, `s_interior_wall`, continuous inner core walls (`core_out`), solid cream end caps, and sliding-door pocket backing boxes. Rebuilt solid 5.2 mm walls (`X = ±53.6` outer to `±48.4` inner) with exposed horizontal sills, headers, vertical piers, corner jamb returns, open front windscreens, open vestibule end-door windows, open side cab/saloon windows, open sliding-door leaf windows, and full-height open doorway cutouts (`Z ∈ [73, 105]` on Cab; `Z ∈ [-16, +16]` on Trailer). All rounded rubber seals wrap the wall reveals (`cap_back=True`) so openings read cleanly from both outside and inside. Glazing is left open (opaque-only, no transmission or transparent panes).
   - **Bramble:** Removed `b_glass`, `b_interior`, solid wainscot block, and solid entrance bulkheads. Rebuilt thin bowed petrol-teal front & rear aprons with inner cedar wall linings and curved sills, thin ivory side wainscot walls, solid cream window pilasters (`X = ±48.2..±53.2`), open arched centre/corner/side-cab/saloon/rear windows (`cap_back=True`), and panoramic half-height cedar foyer partitions (`Y = 54.5..93.5` with slim corner posts) so sightlines flow unobstructed through the front centre and corner arches all the way down the saloon and out the rear arches.
2. **Real Shared Cabin Volumes & Interior Furnishings:**
   - **SunsetCab:** Warm wood-plank floor (`Y = 54.5 mm`), warm cream walls & ceiling (`Y = 137.5 mm`), glowing warm ceiling light strip (`SunsetCabLights`), longitudinal moss-green benches (`Z = -114..+68 mm`), low wooden cab control desks under both windscreens (`Y <= 94.8 mm` to keep sightlines wide open), brass throttle/brake levers, half-height wooden partition behind the driver, and a driver seat centred at `(X = +33.8, Z = +111.5 mm)` facing `+Z` (Japanese left-hand convention matching Emerald Express) so the driver's face sits dead-centre in both the `+X` front windscreen and `+X` side cab window. Overhead grab rails and cream hanging ring grips now hang **inside** the carriage at `X = ±33.5 mm, Y = 118.2..128.2 mm`.
   - **SunsetTrailer:** Matching wood-plank floor (`Y = 54.5 mm`, extending seamlessly to the open doorway sill), cream interior walls & ceiling (`Y = 137.5 mm`), ceiling light strip (`SunsetTrailerLights`), warm cream interior linings on the lower faces of the sliding door leaves, four moss-green benches flanking the `Z = 0` doorway (`Z = -87..-21` and `+21..+87 mm`), and overhead interior hanging grips clear of the doorway vestibule. When `fleet.js` slides the `-X` doors apart, the doorway opens cleanly across the aisle to the opposite door windows.
   - **Bramble:** Continuous walnut floor (`Y = 54.5 mm`), warm timber walls & cream ceiling (`Y = 135.5 mm`), glowing ceiling light strip plus 6 pilaster-mounted warm amber sconces (`BrambleLights`), longitudinal cedar & sage-linen saloon benches (`Z = -102..+50 mm`), curved rear observation bench (`Z = -116.5 mm`), compact slatted cedar foyer seat, walnut & brass driver's control pedestal with angled brass levers, and centred driver's stool at `(0, Z = +101.0 mm)` facing `+Z`. Tied cream curtains and scalloped pelmets frame every open saloon arch.
   - **Zero baked characters or reflections:** No baked passengers, drivers, silhouettes, or outdoor glass reflections remain. Temporary non-exported test figures were used strictly for sightline verification renders (`--test-figures`) and never exported.

---

## 2. Exported GLB Metrics & Validation Results

All three replacement GLBs stay strictly within their existing Quest 3 triangle budgets (no budgets or validators were loosened):

| Vehicle | Meshes (Draws) | Triangles / Budget | GLB Size | Embedded Atlas | Bounds (railway mm) | Floor / Subfloor Verts | Swept Tyre Hits (`±78`/`±57.5 mm`) | UV Guard Band Verts |
| --- | --- | ---: | ---: | --- | --- | ---: | ---: | ---: |
| **Bramble** | `Bramble`, `BrambleLights` (2) | **7,844 / 8,000** (`7,492` + `352`) | 718,528 B | `1024×1024` WebP (255,498 B) | `X [-59.0, 59.0]`<br>`Y [41.1, 169.0]`<br>`Z [-139.0, 141.0]` | 156 / 556 | **0** | **0** |
| **SunsetCab** | `SunsetCab`, `SunsetCabLights` (2) | **5,610 / 6,000** (`5,418` + `192`) | 478,652 B | `1024×1024` WebP (153,662 B) | `X [-57.18, 57.18]`<br>`Y [40.66, 169.20]`<br>`Z [-135.5, 135.5]` | 130 / 404 | **0** | **0** |
| **SunsetTrailer** | `SunsetTrailer`, `SunsetTrailerLights` (2) | **3,956 / 4,000** (`3,944` + `12`) | 379,072 B | `1024×1024` WebP (138,452 B) | `X [-57.18, 57.18]`<br>`Y [41.30, 165.00]`<br>`Z [-99.5, 99.5]` | 108 / 156 | **0** | **0** |

### Validator Command Results
1. `python blender/trains/validate_glb.py Bramble SunsetCab SunsetTrailer` — **PASS** (all 3 GLBs pass 2 opaque draws, `1024×1024` WebP atlas, mesh names, bounds, `Y=50` floor datum, wheel & roof handoff clearances, no Draco/animations/skins/cameras/lights).
2. Independent raw-GLB buffer verification (Python/NumPy) — **PASS**:
   - Exact `fleet.test.mjs` swept tyre cylinder check (`R = 22.5 mm, W = 10 mm, Y = 21.55 mm, Z = ±78 / ±57.5 mm`, roll `[-0.014, 0, +0.014]`) on every exported triangle: **0 hits** on all 3 GLBs.
   - Shader vertex masks verified on raw GLB buffers:
     - `SunsetCab` `fleet.js` wipers: **104** vertices (zero front windscreen seal vertices captured; seals stop at `Z <= 132.2 <= 132.25`).
     - `SunsetTrailer` `fleet.js` `-X` sliding doors: **514** vertices (includes lower interior door linings; zero doorway jambs, benches, or grab rails captured).
     - `Bramble` `carriage.js` swinging front lanterns: **326** vertices.
     - `SunsetCab` / `SunsetTrailer` new interior hanging grips (`|X| ∈ [32.6, 34.4], Y ∈ [118.0, 127.8]`): **1,256** / **688** vertices.
   - Two-zone UV split verified on raw GLB `TEXCOORD_0.y`: **0 vertices** in guard band `[0.270, 0.286]` across all 6 meshes (`Bramble`: `2,506` int / `9,934` ext; `BrambleLights`: `216` int / `260` ext; `SunsetCab`: `2,178` int / `6,659` ext; `SunsetCabLights`: `24` int / `160` ext; `SunsetTrailer`: `1,522` int / `5,148` ext; `SunsetTrailerLights`: `24` int / `0` ext).
3. `node blender/trains/check.mjs Bramble SunsetCab SunsetTrailer` & `node --test journey/fleet.test.mjs` — **PASS** in the integration checkout. The Node validator also checks the 44 window centres, both drivers’ sightlines and the runtime seating plan against the Blender guide.

---

## 3. Seating Guide & Interior Lighting Identification (`blender/trains/interiors.json`)

`blender/trains/interiors.json` is emitted directly from `alternates.py` in railway millimetres (`+X` left facing forward, `+Y` up from railhead `0`, `+Z` forward) and includes:
- **Driver coordinates:** `seat_center_mm`, `seat_top_y_mm`, `facing_dir`, `shoulder_y_mm`, `head_center_mm`, `eye_y_mm`, `hands_mm` (`left`/`right` on control levers), `desk_bounds_mm`, and `visible_through_windows` for `SunsetCab` and `Bramble` (`null` on `SunsetTrailer`).
- **Passenger seats & standing zones:** 16 bench seats (`SunsetCab`), 12 bench seats (`SunsetTrailer`), 15 saloon + rear observation seats (`Bramble`), plus clear aisle and vestibule standing volumes (`min_mm`, `max_mm`, `floor_y_mm`, `max_head_y_mm`).
- **Door travel & opening bounds:** Clear doorway bounds, `SunsetTrailer` sliding door travel (`x_outward = -3.9 mm`, `z_per_leaf = 14.5 mm`, `opened_clear_z_mm = [-15.1, +15.1]`), and exact `fleet.js` vertex mask.
- **Ceiling lights & window opening bounds:** Complete list of all 14 (`SunsetCab`), 14 (`SunsetTrailer`), and 16 (`Bramble`) open window bounds and clear sizes, plus ceiling light strips and Bramble's 6 pilaster sconces.
- **Zero-extra-draw interior lighting identification (Two-Zone UV Atlas):**
  - Every GLB packs **interior faces** into glTF `TEXCOORD_0.y ∈ [0.004, 0.268]` and **exterior faces** into `[0.288, 0.996]`, separated by a 20 px empty bleed buffer `[0.268, 0.288]`.
  - Because Three.js `GLTFLoader` sets `texture.flipY = false`, a fragment shader `onBeforeCompile` hook can distinguish interior vs exterior pixels across **both** the main mesh and the `*Lights` mesh with a single threshold:
    - **Interior:** `vMapUv.y < 0.278` (cabin floor, walls, ceiling, benches, desk, grips, window reveals, ceiling light strips, Bramble sconces)
    - **Exterior:** `vMapUv.y >= 0.278` (body paint, roof, underframe, exterior headlamps/markers/lanterns)
  - 3D `interior_bounds_mm` are also provided in `interiors.json` as a spatial fallback.

---

## 4. Runtime integration

- `journey/fleet.js` moves the rear door leaves and their linings together. The old opaque backing card is gone. The other two trailers keep their doors shut.
- `journey/carriage.js` lets the hanging rings swing under the rails at X = ±33.5 mm. The runtime stops the moving mask at Y = 127.4 mm to exclude the fixed rail vertices at 127.487 and 127.759 mm. The upper strap vertices stay pinned.
- The interior light uses the V = 0.278 atlas split on the shell and lights meshes after the outdoor lighting wash. The ceiling strips and sconces use the same materials as their respective exterior lights.
- `journey/occupants.js` holds the compact seating plan and the instanced driver and passenger geometry. The full authoring JSON is only needed for validation. `journey/passengers.js` keeps the Lantern Coach ink figures on Emerald and places one 3D figure per occupied seat on the Mk II trains.
- Check the cab front, grips, side openings and rear platform exchange on Quest 3. The rotating tyres, wipers, Bramble lanterns and roof sockets keep their existing mounting points.

---

## 5. Reproduction Commands

From `src/games/little-railway/`:
```bash
blender -b --python-exit-code 1 -P blender/trains/alternates.py -- --only Bramble --samples 128
blender -b --python-exit-code 1 -P blender/trains/alternates.py -- --only SunsetCab,SunsetTrailer --samples 128
python blender/trains/validate_glb.py Bramble SunsetCab SunsetTrailer
node blender/trains/check.mjs Bramble SunsetCab SunsetTrailer
node --test journey/fleet.test.mjs
```
Optional non-exported visual sightline preview with temporary running gear & driver/passenger test figures:
```bash
blender -b --python-exit-code 1 -P blender/trains/alternates.py -- --samples 24 --preview-samples 32 --no-export --test-figures --renders /tmp/interior_preview
```
