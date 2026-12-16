# Potion Pour release checks

## Repeatable checks

Use Node 22.12 or newer from the repository root. The project command selects only files in `tests/`. Run the Potion Pour suite separately to include game-local tests.

```sh
node --test src/games/potions/*.test.js tests/potions-*.test.js
npm test
npm run build
```

- All 66 Potion Pour tests and 196 project tests passed. The counts overlap. The geometry tests load the shipped oak and slate and check the procedural branches against the swept volumes of the rack slots. Node supplies synthetic texture metadata, so check image decoding in WebGL too.
- Select Potion Pour on Hero (1.85 × 1.30 m), Compact (1.10 × 0.66 m) and Pocket (0.60 × 0.40 m). Check the carved oak and slate. The game ignores previous scene parameters.

### Historical baseline on PP13 (e621b55)

- Five WebGL2 entries including older bookmarks passed a two-unit transfer, release, exact undo, level 14 with eight bottles and disposal. Every exit settled at zero geometries, two shared textures and zero programs. The tests used the game scene and real assets with simulated entities and input.
- At Hero and Pocket sizes, the initial view, active pour and mature garden had identical rendered pixel checksums, vine positions, joints and indices before and after cleanup. Both 21-round simulations reached rack 22 with all eight tips used, ten deliveries and no remaining jobs.
- With all three GLB requests forced to return 404, both sizes remained playable through a pour, undo, a full rack and exit. Delayed slate swapped in during an active pour without changing its state. Corrupt slate retained the procedural scene. Exiting during loading released the transaction once.
- In 192 simulated eye views of Hero and Pocket with and without a scan, the Home ring, cord and socket remained visible.
- When changing the canopy, repeat a full rack, simultaneous seals, new feeds during a delivery, cancellation, undo after pickup and tip reuse in shallow scans. Compare the ring, socket and cord in both eyes from centre and both leans at rest, pulled straight and on both diagonals.

## Antigravity PP14 oak with PP13 slate

The tree is the unmodified TreeHero.glb in the returned ZIP. The checker is in `src/games/potions/antigravity-14/Tools` at `a688cd99` on the isolated kit branch. All eleven openings passed the sill, bounds, pour, hollow, glass and straight Home checks. Its warnings about the old PP13 lamp and crystal locations prompted new attachment points in oak-fit.js.

| Asset | Bytes | Triangles | SHA-256 |
|---|---:|---:|---|
| TreeHero.glb | 943,512 | 29,800 | `b163756ab9589ee621e3c21e36450b1b52f29827416df77fea40282c63ba0048` |
| BouldersKit.glb | 666,348 | 4,256 across six solids | `23a999a98623974a46d05c97734570a3fff5561ffa715be59b27371697694adb` |

- All 29,800 triangles belong to the connected oak across UV seams. The fitted lamp and crystal bases reached wood at 88 width/height combinations under a low ceiling. The sill gap was 0.044–0.427 mm.
- Desktop WebGL2 with real asset loading and simulated entities completed ten demo solves on both Hero and Pocket. Both reached rack 11 with two deliveries and a third in flight. The runtime oak had 89,400 indices in each case. Quest performance and stereo appearance remain unverified.

## Harvest model

`art/harvest.glb` contains five rigid parts. The Calyx, Courier, Leaf, Petal and Wing vertex data, normals, UVs, indices and shared atlas were verified byte for byte against the earlier library. The GLB is 818,492 bytes. The procedural oak and the detailed oak each include their own hollow.

## Mature garden measurements

These desktop measurements are from the D09 canopy at `75b78ee`. Chromium WebGL2 used SwiftShader, real IWSDK asset loading, simulated hands and world entities, a 65° camera at (0.03, 0.075, 1.57) m and a 1152 × 800 target. Submission counts cover one eye. Each run used 21 consecutive demo solves at 30 simulated seconds per round plus 90 seconds for returns. Both reached rack 22 with eight tips used, ten deliveries and no outstanding jobs.

| Opening without scan | Vine triangles | Scene calls | Scene triangles |
|---|---:|---:|---:|
| Pocket | 81,012 | 103 | 248,953 |
| Hero | 87,096 | 102 | 262,941 |

- The mature Hero vine draw used 61,580 vertices. The largest of 66 sampled layouts had 62,259. Keep 16-bit index limits in mind when adding detail.
- All eleven openings passed six room configurations each with 55 mm times flex in reserve. Rest poses cleared a 50 mm radius swept along the 128 mm presentation including 26 mm sag. Three ten-round sessions with constrained scans each ended with six deliveries and no outstanding jobs.
- In 192 paired-eye comparisons no ring, socket or cord pixels were lost. In 12 views no vine covered the centre of held glass. All 24 isolated sap probes and 64 probes with wood and stone changed visible pixels. The wide bend at slot 4 was least visible. Eight synthetic packets shared one draw.
- Across eleven openings, two eyes and three leans, 67,584 samples showed no holes in the cave backing. Most central samples were nearly black. No sampled oak or slate highlights clipped. No shader errors were observed.
- At 27 sizes plus five dense short-wall runs, minimum sampled clearance for the loaded courier was 1.54 mm from wood and 1.60 mm from slate. This margin is small.

## Quest 3 checks still open

- Inspect the loaded return, vial neck, wings and glass clearance on Pocket. Check tight tip reuse and simultaneous colours.
- Test grip loss, two-hand pouring, the full Home pull and player clearance in a scanned room.
- Inspect bark transitions, thin moving veins and stereo stability during slow head turns. Measure sustained frame pacing and memory with a mature canopy and during a late asset swap.
