# Potion Pour · Three.js field notes for the Living Grotto

Companion to [HANDOFF.md](HANDOFF.md). Use its A, B, C and D identifiers for progress. The opening sections describe the handover baseline. [Development evidence](#development-evidence--desktop-only) records A01–A16 and the [baked delivery and C rerun](#antigravity-delivery--b01b03) with remaining hardware checks. See [D01–D09](#living-canopy--d01d09) for the current canopy.

## Working copies and references

Start on `potions/living-grotto` in `kazkdp/playwall`. Use Node ≥22.12 and the repository lockfile. Inspect the working tree first and preserve unrelated edits. The kit branch has the same responsive code plus a large artist handoff and an older game handover. Fetch its kit separately. From the repository root these commands put a clean reference copy under a new temporary directory.

```sh
git fetch origin refs/heads/potions/antigravity-13
kit_ref=$(git rev-parse FETCH_HEAD)
kit_path=src/games/potions/antigravity-13
kit_dir=$(mktemp -d)
git archive "$kit_ref:$kit_path" | tar -x -C "$kit_dir"
python3 "$kit_dir/Tools/check.py" --kit
printf '%s\n' "$kit_ref" "$kit_dir"
```

The reviewed kit revision is `97de20f667285d1b74895db61f8cfffea12aced0`. Check for later changes before using its tools. The standalone oak determines the shape. The full painting sets the mood and shows six illustrative bottles. The real rack can hold eight. Use the left slate reference, with a little wear from the right. Keep the cave interior dark until a separate design pass.

## A01–A04 · Two failures to reproduce

**Repeated fitting.** The current grotto calls `vines.seat([wood])` once. A future late swap could run it again. `seatVines` overwrites `route.stem`, joint centres and positions. The second pass can sample the already reshaped curve. Repeating the very same fit displaced an interior joint by 154 mm on Hero, 95 mm on Compact and 181 mm on Pocket. Both endpoints stayed put. This is a desktop stress test of the replacement path. It does not establish that the shipped game jumps at runtime.

**Leaf clearance.** A stem centreline alone misses blade width. In a synthetic scan, fully open leaves extended 90 mm beyond Pocket's side limit, 40 mm beyond Compact's and 54 mm beyond Hero's. Pocket's outer stem reached 46 mm over. The Pocket example was a non-fruiting side leaf attached near X 0.633 m with a tip at X 0.690 m against the simulated limit X 0.600 m. These are rest positions in the submitted geometry before wind, shader fading or masking. They describe a layout issue, not a measurement of a real room.

Run this read-only probe from the repository root with dependencies installed. It constructs the existing meshes without a renderer. Adapt the setup if the builders change, and keep the same measurements. Convert the two cases into focused clearance regression tests while fixing them.

```sh
(
cd src/games/potions || exit 1
node --input-type=module <<'JS'
import {Group, BufferGeometry, Float32BufferAttribute, Vector3} from 'three';
import {growOak} from './grotto-oak.js';
import {treeGarden} from './tree-garden.js';
import {homeLane, gardenPaths, growGarden} from './vines.js';
for (const [name,w,h] of [['Pocket',.6,.4],['Compact',1.1,.66],['Hero',1.85,1.3]]) {
  for (const scanned of [false,true]) {
    const space = scanned ? {scanned,x0:-w/2-.3,x1:w/2+.3,z1:1.6,
      floorY:-1.4,ceilY:Math.max(.85,h/2+.16)} : undefined;
    const home=homeLane(w,space), room=new Group(), paths=gardenPaths(w,h,space);
    const wood=new BufferGeometry(), xyz=[],uv=[],ix=[],tint=[];
    growOak(w,h,space,xyz,uv,ix,tint);
    treeGarden(w,h,home,space,xyz,uv,ix,tint,true);
    for (const [key,array,n] of [['position',xyz,3],['uv',uv,2],['pigment',tint,3]]) {
      wood.setAttribute(key,new Float32BufferAttribute(array,n));
    }
    wood.setIndex(ix);
    const magic={wallSize:{value:{x:w,y:h}},home:{value:home},grotto:{value:true},oakGrain:{value:{}},
      fruiting:{value:new Float32Array(8).fill(8)},
      growth:{value:1},season:{value:1},unfurled:{value:new Float32Array(8).fill(1.155)}};
    const garden=growGarden(room,paths,magic,null,space);
    garden.seat([wood]);
    const mesh=room.getObjectByName('Bellflower vines'), geo=mesh.geometry;
    const {position,vein,joint}=geo.attributes;
    const initial=joint.array.slice(), ids=new Set(geo.index.array.slice(0,geo.drawRange.count));
    let beyond=0, drift=0;
    if (scanned) for (const i of ids) {
      if (vein.getY(i)>=0) beyond=Math.max(beyond,Math.abs(position.getX(i))-space.x1);
    }
    garden.seat([wood]);
    const p=new Vector3(), q=new Vector3();
    for (let i=0;i<joint.count;i++) {
      drift=Math.max(drift,p.fromArray(initial,3*i).distanceTo(q.fromBufferAttribute(joint,i)));
    }
    console.log(name,{scanned,triangles:geo.drawRange.count/3,
      jointDriftMm:Math.round(1000*drift),leafOverrunMm:scanned?Math.round(1000*beyond):null});
    wood.dispose(); geo.dispose(); mesh.material.dispose();
  }
}
JS
)
```

**Pass criteria.** Repeat on the same geometry without accumulating error. Aim for less than 0.1 mm joint drift and zero out-of-bounds rest positions. Also compare a fresh fit to B against A→B, then A→B→A. Check every ring, attached leaf and tangent, including the join into room space. Verify the mouth, original slot numbers, unchanged room tips and contact on steep folds. Preserve progress, loaded fruit and light phase in a mid-feed swap. Use the original path data as the source and update the references held by `finale.js`, wildlife and wisps together. Recompute bounds after a fit and include the maximum dynamic displacement.

**Surface selection.** The procedural tree marks foliage with negative UV.y. An imported Oak is a single indexed mesh with ordinary UV0, possibly with small disconnected plant islands. Avoid assigning a stem to the nearest petal, fungus or rock. Build an explicit wood contact surface from the fitted trunk, using connectivity across UV seams, continuity and the supplied route guides where useful. Keep stone planting separate. Revisit the fixed 72 mm depth clamp in `vine-seat.js` where the new surface differs. Protect the actual rear glass and peg volumes rather than flattening the whole trunk. Preserve the unique socket, fork and weight of each route.

**Space.** Check asymmetric scans and no scan, high and low placement, tight sides, low ceilings and the short-crown fallback. Inspect `gardenPaths` minimum spread and its tassel, drape and side sprig as well as `sideShoots` and `crownPaths`. Sample the whole spline plus the actual mesh, load and wind envelope. Fit the parent curve first. Shorten or redirect its children coherently. Avoid axis-clipping individual blades. Test the overhead droop with 140 mm vial height plus 26 mm sag, the existing head clearances and the full Home pull, including diagonal pulls. Do not shrink the 64 mm interaction targets.

## A05–A12 · Art review in motion

| Moment | What should read from the player’s position | Watch closely |
|---|---|---|
| Fresh rack | A grounded forked oak, two open cave gaps, the root hollow and a quiet canopy | No bright idle seams, duplicated fungi, straight border or leaves over glass |
| First dose | A splash, then the same colour travelling up a particular root and into a leafy stem | Check slow motion at the wood-to-room join. Compare the fitted arc lengths with the original split. Preserve the ring indices, flex and leaf delays. Avoid a flash at the fork. |
| Overlapping doses | Two distinct fronts with restrained local spill | Existing sap packets carry per-slot colour. The two moving reflections are a shared lighting budget. Check the single legacy veinCentre light for unwanted cross-colour changes. |
| Partial growth | First a tapered growing end, then curved stalks with unfolding leaf pairs | No detached sprigs, sliced stems, dark pinwheels or leaves popping open ahead of their parent |
| Levels 3, 6, 10 | Long arms and shorter irregular hanging silhouettes wrap the upper and side view, leaving a central gap | Separate level growth from individual potion progress. Inspect through the glass and from below. Avoid the same leaf and flower rhythm on both sides. |
| Full fruit | The same vial fills across eight matching bottles. Leaves bend with the loaded tip. The ripe flower opens once. | Keep the gold loop, stopper, petals and bird aligned. Check a skipped frame at pickup. Dew stays attached until release. |
| Return and undo | The bird disappears into the dark left lane and returns to the right landing. The rack stays playable. | Preserve fruit counters and active flights through rack changes. Undo removes only the relevant dose and any related delivery. |

- Use `vine-botany.js` for the moving leaf family and `tree-garden.js` for the static wall sprays. Both already have shaped blades. Consolidate shape and shading where it helps. Preserve their distinct coordinate encodings. Use a short petiole under each near blade, a relaxed asymmetric outline, a subtle central keel and a small twist around the midrib. Anchor each stem under the parent surface.
- Vary clusters by light, age and location. Darker broad leaves sit near the wood, smaller fresh pairs follow the growing tip, and a few narrow leaves hang edge-on. Leave breaks in the silhouette. Reserve the brightest accents for sap, fruit, glass and a few buds. Keep temporary leaf light local to the passing front.
- Match leaf bases and their parent rings through unfurling, hand brush, breeze, 26 mm sag and rebound. Preserve CPU and GLSL parity for `sway`, `gustAt` and brush. A moving tip must carry its dew, insect or flower with it. Limit the extra flutter to the outer blade. Fade veins and pin highlights with pixel footprint. Check both faces and eye angles without alpha-card bouquets or new full-screen effects.
- Avoid permanently raising the particle count. Let a small local response mark impact, growth and pluck. Check existing `harvestFocus`, pour focus and hand clearance in `dew.js`, `drift.js`, `wisps.js`, `butterflies.js` and `nectar.js`. Keep the bird and the next playable move readable.

## A13–A15 and B · Asset boundaries

1. Read `Contract/placement.json`, `FIT.md`, `Tools/fit.py` and `DELIVERY.md` from the kit. Use the true target measurements from the game. Compare the JS mapping against the Python proposal for Hero, Compact, Pocket, Landscape, Upright, Cinema, Tower, Large, Narrow, TwoRows and ThreeRows, plus intermediate sizes. Check ceiling clearance separately. The last three straddle the responsive tier change.
2. The Hero reference is 1.85 × 1.30 m. Heart centre (−0.379, −0.4004, +0.170) m, ellipse radii 78 and 60 mm, edge sag 14 mm, central jet radius 44 mm and height 140 mm. Keep the liquid and four inner lining rings rigid under every fit. Inspect the underside, peg contacts, first and last glasses and tilted bottle. Keep `heartJoined` true for the carved tree. The old standalone Heart must stay suppressed.
3. Place Footstone, Pillar and Chock by their bases. Cleavage and Keystone use centred pivots. Perch uses its top. Use the same atlas on the exterior and return, preserve the ledge turn across Z=0 and darken with depth. Retain a continuous opaque backing behind the overlapping rock pieces. Preserve the per-eye crossing calculation for triangles straddling the plane. Test for seams, passthrough leaks and Home interference from both sides. Keep one batched stone surface where practical.
4. Prepare isolated staging and material code using disposable fixtures before assets arrive. Avoid unconditional static imports of absent files. Follow `elderbloom.js` and `harvest-art.js` for SDK ownership and rollback. Distinguish grotto mode from the presence of the old procedural `oakGrain` sampler. Preserve the procedural fallback through late or failed staging. Dispose shared maps exactly once. Never let a late promise resurrect a disposed game.
5. On receipt, inspect the two assets, then run `python3 "$kit_dir/Tools/check.py" /path/to/extracted-return`. Expect TreeHero.glb with Oak, plus BouldersKit.glb with the six named modules. Check both 2048² embedded WebP atlases decode in the actual loader. The validator does not grade art or stereo. Keep temporary fixtures, the return ZIP and the artist kit outside production. The input kit is not the return.
6. Preserve the baked colour and soft contact in the two opaque unlit materials. Avoid applying the procedural bark generator, relief shading or contact darkening twice. Re-evaluate the `grotto-relief.js` height field and `root-garden.js` dressing on the final surfaces. Move the six crystal hangers to suit the real branches. Keep the fallback's existing gem clearance test and check the final hangers at their new anchors.

## A16 and C · Test and report

- Confirm repository test scope in AGENTS.md. The previous responsive milestone passed 63 game tests and 196 project tests. `npm test` only selects the root tests. Run the game tests separately. The existing dev-only `window.__potions` exposes state, loadLevel, demoHold, demoPour, demoRelease, demoSolve and undo. Test real transfers in addition to demo solves.
- Recheck level 1, full eight-bottle level 14, two and six simultaneous seals, feeding before a previous bird returns, cancel mid-flight, undo after pickup, compact tip reuse and default Woodland. On Pocket and Hero, compare a 21-round desktop run against the previous eight used tips and ten deliveries. Verify both entry modes dispose and re-enter cleanly. Stress delayed and failed loads during a pour and after exit.
- For Home compare the isolated ring, socket and cord against the full scene from each eye at centre and both leans, at rest, pulled straight and on both diagonals. Use a full rack, then mature foliage, with and without a scan. Check the line of sight to a held glass as well. The last pass compared 168 simulated eye views. These are desktop checks.
- Baseline fully revealed vine mesh, one draw, no scan. Pocket 71,118 triangles, Compact 75,344, Hero 76,934. Hero includes 28,078 blade triangles and 26,512 stem triangles. Prior 21-round desktop final views were 103 calls / 261,628 triangles on Pocket and 107 / 260,964 on Hero. Compare identical cameras and states. These figures are references, not hard limits or headset timings.
- Check renderer calls, submitted triangles, texture and geometry counts, shader compilation and retained objects before and after repeated visits. Keep dormant routes out of the draw range. Reuse buffers and avoid per-frame reseating, rebuilding or allocating per leaf. Preserve root contact, visible edges and the glass before spending more on distant bells, curls or hidden stem faces.
- Keep to the repo capture limit. Prioritise one low oblique view of an active hollow and one from under a mature canopy with multiple colours. Report what was observed, what was simulated and what still needs a real headset, especially stereo comfort, reach, frame pacing and image stability during a slow head turn. Do not publish without Kas asking.

## Development evidence · desktop only

- **A01** 25e0061, Node 24.22.3. All 63 tests passed. The probe reproduced all three published triangle, repeat drift and tight-scan overrun measurements. Chromium WebGL2 compiled the fresh and six-seal Hero scenes without shader errors. The art branch is still the verified input kit at 97de20f.
- **A02** 64 tests passed. Full float arrays match on repeat, fresh B vs A→B and A→B→A at all three sizes. The original split, sockets, forks and route identities stay fixed. Loaded Hero baseline with the SDK initialized was 55 calls / 125,524 triangles at entry.
- **A03** 64 tests passed including the 140 mm fold and recessed bark. Explicit structural indices exclude the procedural leaves and twigs. Stone and wood now have separate depth samples. Re-evaluate contact on the returned mesh.
- **A04** 65 tests passed. The original tight-side probe now reports 0 mm overrun and 0 mm drift on Pocket, Compact and Hero. Added 9 scanned mesh cases, 201 samples per spline, asymmetry, 310 mm shallow fallback, vial sag, brush reserve and forward courier extension.
- **A05** 65 tests passed with staggered side arcs, staggered crown release, tapered collars and ring-snapped nodes. See C for the oblique checks.
- **A06** 65 tests and WebGL2 oblique views at X ±0.32 m passed. At 6.55 s two distinct packets were at 0.895 and 0.401 with matching spills and the legacy light zero. Fitted travel uses 64 measured chords and the room length.
- **A07** 65 tests passed, including all fully open leaf, collar and stalk vertices. The close family uses real tapered petioles and 4-column folded blades. Narrow blades use 2 columns.
- **A08** 65 tests passed. Both oblique WebGL2 renders compiled with shared world-up leaf shading on drift, wall and moving faces. Pixel-footprint filters cover lateral veins, sheen and edge light. Headset shimmer remains unverified.
- **A09** 65 tests passed. A 1,000-pose CPU sweep with both grips active left pinned joints fixed and stayed under 62 mm displacement. Release decayed below 0.001 after 60 frames at 72 Hz. The reacquisition check used float tolerance. Dew uses the same tip wave and load.
- **A10** WebGL2 Hero renders at levels 1, 3, 6 and 10 submitted 19,650 / 22,750 / 31,962 / 47,148 vine triangles while all eight unfurled values stayed zero. All 65 tests passed.
- **A11** 65 tests passed. Full Hero game compiled with the joined hollow and planted ledges at 55 entry calls / 123,102 triangles. The grotto skips the old edge rows and four duplicate lip roots. A baked oak can suppress the remaining root dressing.
- **A12** 65 tests passed. In a simulated eight-rack run with harvest.glb loaded, a 170 ms step across each pluck left two loop-to-courier offsets below 0.001 mm. Load fell to .439 on the skipped step. Both deliveries completed.
- **A13** 4,200 positions across the 11 kit cases and 3 intermediates matched fit.py within 4.45e−16 m. Checked all 224 rigid seal points per opening, a welded six-face box and the procedural oak. Fitted anchors can return null across gaps.
- **A14** Six box stand-ins on 12 sizes passed bounds, straddling triangle, level Perch and 3 m backing checks. The same per-eye mouth test will clip both slate and the opaque backing.
- **A15** 69 tests passed including missing, corrupt, partial, failed, delayed, exit and failed-reseat cases. Injected stand-ins into a live WebGL2 pour with sap in transit. State snapshots matched before and after success and failure. Both new materials compiled and each transaction rolled back once. The production URLs are intentionally absent.
- **A16** One indexed draw, 55,713 vertices on Hero. Reveal appends only newly active surfaces and eight-ring tube sections. Refit expands bounds by 150 mm and keeps growth buffers. An additional 33 scan probes spanning the eleven openings, floor heights 1.05–1.8 m, asymmetric sides, shallow depth and low ceilings found no side, ceiling or depth overrun with the tested flex reserve.
- **C01** Node 24.22.3, IWSDK 1.2.0, Three r185. All 70 Potion Pour tests passed, including undo during flight and after pickup, two-tip reuse, six concurrent seals, mid-feed replacement and contact. Production Vite build passed with the existing large-chunk warning. Game-only development branch. No input changes, IWER, PR, main push or deployment.
- **C02** See the matched runs and residual risks below. This is desktop evidence only.

### Matched desktop runs

Headless Chromium with SwiftShader, IWSDK asset loader, real game update and WebGL2 rendering, simulated world entities and hands. Used the same camera at (0.03, 0.075, 1.57), 65° vertical FOV, 1152 × 800 and identical solve timing at handover and after A16. Each run used 21 consecutive demo solves, 30 simulated seconds per round plus 90 seconds for returns, finishing on rack 22 with eight used tips, ten deliveries and no jobs. Counted one eye. These are submission counts and do not predict Quest timing.

| No scan | Fully revealed vine triangles at 25e0061 → A16 | Final calls | All final triangles at 25e0061 → A16 | Final geometries / textures / programs |
|---|---:|---:|---:|---:|
| Pocket | 71,118 → 71,622 | 102 → 102 | 240,776 → 241,076 | 45 / 7 / 38 |
| Compact | 75,344 → 74,942 | — | — | — |
| Hero | 76,934 → 75,566 | 101 → 101 | 257,384 → 254,740 | 51 / 7 / 38 |

- Five entry and exit cycles across Pocket, Compact and Hero included two plain Woodland entries with both sizes of Elderbloom, a live two-bottle transfer via demoHold/demoPour, release, undo and a full level 14 rack. The first two units moved from bottle 0 to 2 and undo restored the exact stacks. After game and wall disposal and loader settlement, renderer counts returned to zero geometries, two shared textures and zero programs every time. No shader compile errors.
- Compared an isolated core pullRing with the full game using flat identification colours in a 120 × 120 target. Pocket and Hero, full rack then mature geometry, scan and no scan, centre and ±300 mm leans, ±32 mm eyes, rest and 240 mm straight and two inward diagonal pulls. Zero missing ring, socket or cord pixels across 192 views. Another 12 views found no vine fragments in the projected 34 mm radius held-glass centre up to its rear plane.
- Tested each channel independently on the isolated moving mesh at 39%, 72% and 93% progress with all tips in view. All 24 produced visible changes. Orange increased green more than blue, pink the reverse. Cyan increased blue more than green, emerald the reverse. All eight simultaneous synthetic packets stayed in one draw. Normal play still has six colours and two local spill sources.
- The two internal views were low left across a cyan pour and upward under the mature multi-colour canopy. The first showed the joined rim, dark opening and a visible cyan wake. The second exposed bare overhead stretches and abrupt stem colours. Added short ring-bound lateral fans, blended stem tints and kept tip columns together during unfolding. Rechecked geometry and shaders after the changes. No further captures.

## Antigravity delivery · B01–B03

**B01** Used the two GLBs from the uploaded PP13 delivery, checked against kit `97de20f`. Kit integrity, the return checker and a byte-verified repack passed. The production build also emitted identical bytes. The 11 openings passed sill, bounds, pour, hollow, 3–8 glass envelopes and straight Home checks. The sixth old hanger intersected the upper right fork on Upright, Tower, Narrow, TwoRows and ThreeRows.

| Asset | Bytes | Triangles | SHA-256 |
|---|---:|---:|---|
| TreeHero.glb | 1,446,616 | 26,919 | `bf3fdf5487c695857f5830e2417c66d38e12977defe7fff53b6914001a473af3` |
| BouldersKit.glb | 666,348 | 4,256 across six solids | `23a999a98623974a46d05c97734570a3fff5561ffa715be59b27371697694adb` |

- IWSDK decoded both opaque unlit materials with 2048² sRGB WebP maps. UVs were in range with no zero-area UV triangles. All six stones passed the back-face winding and closed-edge checks. Welding only for connectivity identified 20,198 structural oak triangles. The return also contains a detached triangle under 0.4 mm across near (−.202, −.453, .137). It is outside the seal and excluded from the contacts. Preserved the artist's source bytes.
- The low oblique eight-bottle view exposed the suspended hanger line, slate cutting across the upper oak and the underside of the rack. The elevated mature view showed nectar in the carved root, the green pour, the visible right landing and two sets of gems. It also showed crowded gems, a strip of backing above the fork, repeated slate ridges and soft grain on the broad trunk. Moved the hooks forward, varied the exposed corners and brow, and softened the red cast of the stems. Used numerical checks after these adjustments. Two internal views total.

**B02** Kept the original Woodland selection and the immediate procedural grotto. The game stages the pair on the main thread and allows 2.7 seconds for prewarm. Late success reuses live vine routes, uniforms, bottle slots and progress. Failure retains the original scene. The new geometry replaces the temporary tree, root garden and outer rock without removing the dark shell. Replanted ferns and violets using fitted wood and ledges. Left the artist's moss, fungi and crown clumps intact.

- The previous centre hanger line had no supporting wood. Three brass hooks on each fork now share the lamp arm draws. Tested the swing envelopes, jet and landing against real triangles at the eleven kit sizes and 1.34 × .92 m. The highest rear glass has at least 8 mm below the conservative 70 mm drop. A sweep of 247 width/height pairs with a low ceiling found no missing lamp, hanger, tested crown or bracket contacts. Tall racks can reach below the saddle for wood.
- The original landing was hidden by the cheek at six sizes. Moved the landing inwards, added supporting slate and accounted for the measured centre below the top pivot. The old flight crossed the cut bough. The bird now folds its wings and tips the vial through the lower opening on short walls. Sampled the full-size 50 × 45 × 50 mm radius glass ellipsoid against oak and slate triangles on the left crossing from the available unscanned tips at 27 sizes. Also sampled five 400 mm tall cases at 4 ms intervals from four tips. No intersection in those samples. The tightest separation was about 1.5 mm in the scaled ellipsoid test. This leaves little margin. Check the neck, wings and loaded return in motion on Pocket.
- Repeated the 33 asymmetric room probes with the fitted tree and the flex reserve. No side, depth or ceiling overruns. Repeated fallback → fitted → fallback → fitted during partial growth on Hero, Compact and Pocket. Positions and joints matched on return with fixed endpoints and draw ranges.

**B03** Preserved the baked contact shading. Added linear lamp tint at the moving lanterns, a narrow pool reflection, shelf contact and two moving spill sources. Checked all 11 sizes at three leans and two eyes in Chromium WebGL2. The isolated backing had 0 missing samples out of 67,584 across the aperture. 9,220 of 9,504 central samples were nearly black. No clipped highlights in 1,276,407 sampled oak and slate pixels in those views. These are sampled desktop views, with no guarantee of headset contrast or shimmer.

### Desktop C rerun with the baked assets

- **C01** All 72 Potion Pour tests and the production Vite build passed. Existing dependency annotation and large chunk warnings remain. No hand or controller changes, IWER, full-repo release run, PR or live deployment.
- **C02** Same 21-round method, camera and simulated timing as A16. Both runs finished on rack 22, eight tips used, ten deliveries and zero jobs. Each final vine draw still submitted 71,622 triangles on Pocket and 75,566 on Hero.

| No scan | Calls A16 → B03 | All triangles A16 → B03 | Final geometries / textures / programs |
|---|---:|---:|---:|
| Pocket | 102 → 103 | 241,076 → 238,755 | 46 / 9 / 38 |
| Hero | 101 → 102 | 254,740 → 251,149 | 52 / 9 / 38 |

- The planted garden costs one extra draw. Two new 2048² atlases add texture memory. Repeated five visits, including both Woodland sizes. Held-glass transfers, release, exact undo and level 14 passed. Each settled exit returned to zero geometries, two shared textures and zero programs. Two 170 ms pluck steps kept the pickup offsets below 0.001 mm. Delaying the real stone load through an active pour and sap flight, injecting a corrupt response and exiting during loading all preserved state or disposal as applicable. Each transaction rolled back once.
- Before protecting the moved pendants, 27 Home pixels were lost across ten Pocket views. After correction, zero missing pixels in 192 ring, cord and socket comparisons. Zero vine pixels inside the held-glass centre in the 12-view test. All 24 isolated colour probes and all 64 front probes with fitted oak and slate changed visible pixels. At the wide comparison distance, slot 4 at 52% was least visible, with three changed pixels. At 1.42 m facing the same bend in the full game, both eyes across three leans showed 55–62 changed pixels per view in the 660² target. Eight synthetic packets still shared one draw. No shader compilation failures.
- **Quest 3 remains unverified.** Inspect the broad bark UV transitions and overhead foliage during slow head turns, the close-up seal and loaded return on short walls, tracking, simultaneous pours and the full Home pull. Measure sustained frame pacing and memory including a late swap. Keep the interior dark and Woodland the default. No publication requested.

## Living canopy · D01–D09

Compared with `41179b8`. The PP13 GLBs, timing, colours, liquid transfer, hands, grab targets, rack layout, courier path, Woodland default and release settings are unchanged. All numbers below describe desktop tests with simulated input. Hardware review remains open.

### Review and corrections

- **D01–D02** The mature upward view now has overlapping groups with open sky between them. The fork fringe and curled tips are part of the same draw as the long arms. Leaves unfold from a packed local pose, including after a late refit. Their edges catch light from below. The PP13 clumps are still coarser and more angular than the moving ivy.
- **D03–D05** The existing 5.5 s travelling front opens a permanent path. Later fills add a pair, a lateral shoot, a curl, a cluster, a closed bud, an opening flower and bracts. Tight scans can shorten or omit these parts. The same fruit units control the reversible stages. The sap front now lifts the margins, lights the veins in sequence and colours the dew. Dew uses the same tip displacement and pluck recoil as the plant.
- **D06–D08** The settled opening showed a more readable cyan hollow, stronger light on the fork leaves and a conspicuously isolated centre stone. Recessed the key and brought its supporting course forward. Reused the existing grain texture for filtered near detail. The broad trunk still has visible painted transitions. Varying rotor pitch, banking, braking and the responding flower all use the original flight and fill times.
- **D09** The second internal view caught a drooping flower across the cyan vial. Numerical inspection also found a right arch through glass and compressed scans with overlapping stems. Refit the droops, bends and local spread around the full 128 mm presentation. Shallow scans can reuse fewer safe tips. Rechecked the adjustments numerically after the two internal views. No further captures.
- The first expanded mesh exceeded 65,535 vertices. Welding untextured seams brought Hero down to 61,580 vertices with 16-bit indices. Only submit a stage the first time it opens, then use the shader on undo and reuse. The largest of 66 tested layouts had 62,259 vertices. No extra vine draw or postprocessing pass.

### Desktop checks

- **74 tests passed** across the game and `tests/potions-*.test.js`. Added tests for independent dose reveal and index reuse, and for loaded vial clearance. `npm run build` passed with existing Zod annotation and chunk-size warnings. No SDK input changes or IWER run.
- Used the same 21-round WebGL2 method as B03. Each run reached rack 22 with eight tips used, ten deliveries and zero pending jobs. Counts are for one eye and include the whole scene in the last two columns.

| No scan | Vine triangles B03 → D09 | Scene calls B03 → D09 | Scene triangles B03 → D09 |
|---|---:|---:|---:|
| Pocket | 71,622 → 81,012 | 103 → 103 | 238,755 → 248,953 |
| Hero | 75,566 → 87,096 | 102 → 102 | 251,149 → 262,941 |

- Three additional sessions repeated the full six-colour rack ten times. Pocket with 0.69 m and 1.6 m scans used two and five tips, Hero at 0.69 m used seven. Each finished with six deliveries and no pending jobs. Two skipped-frame pickups were within 0.001 mm. The first seven settled fills matched the visible dose clock. Five entry/exit runs including both Woodland sizes passed transfer and exact undo, then settled at zero geometries, two shared textures and zero programs. Late loading, corrupt stone and disposal during load each rolled back once.
- Tested all eleven kit openings without a scan and in five room configurations each. Checked submitted geometry with 55 mm times flex in reserve at scanned sides, ceiling and far edge. Checked mature vertices against a 50 mm radius swept along the loaded vial's presentation with 26 mm sag. No violations in the 66 probes. These are sampled rest poses. Moving leaves, hands and the courier still need inspection in stereo.
- Zero missing ring, socket or cord pixels in 192 paired-eye Home comparisons. Zero vine pixels over the held glass centre in 12 views. All 24 isolated sap probes and all 64 probes with oak and slate at 3.64 m changed visible pixels. A 2.15 m camera cropped four outer tips near arrival. The least visible wide bend was slot 4 at 52% with four changed pixels. Facing that bend at 1.42 m gave 59–67 pixels in six views. Eight simultaneous synthetic packets used one draw. Normal puzzles have six colours.
- At eleven sizes with both eyes and three leans, no backing gaps in 67,584 samples, 9,220 of 9,504 central samples nearly black, no clipped highlights in 1,276,285 sampled oak and slate pixels. No WebGL shader errors.
- Repeated the loaded courier ellipsoid check at 27 sizes plus five dense short-wall runs. Minimum sampled clearance was 1.54 mm from wood and 1.60 mm from slate.
- **Quest 3 pending**. Check frame pacing and memory in the mature garden, vein stability and light during slow head turns, pickup through the short opening, compact tip reuse, simultaneous colours, grip loss and full Home travel. The loaded courier still has a narrow passage. Keep this on the development branch until release is requested.
