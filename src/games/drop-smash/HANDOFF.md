# Drop & Smash

## Entry and coordinates
- `index.js` registers `drop-smash`, order 193, room mode, no tool. A main wall game (Kas, 2026-12-23), not a Carnival ride. No shared files change.
- `game.js` fixes both the split court and the fixture group to PlayWall. The host owns wall placement, return ring, passthrough, camera and both eye projections.
- `layout.js` uses wall-local metres, y up, d = −z. Height above the floor is sampled at entry. The four wide shelves face the room, one item deep. Keep the centre clear and controls outside the return ring’s reserved cylinder.
- The court uses uniform scale and translation. The two surfaces meet at x=0, beginning 24 mm behind the glass. Both grow equally with depth via span(L,d). Match the rendered edge, side contacts, loose contents and rinse.
- `stage.js` writes stencil bit 0x80 at order −90. The opening stays in the wall plane. The left lift and the right flight with its landing fill the width. Keep the 3D geometry and unobstructed centre. A raised lift can obscure the adjacent edge from acute left angles.
- `objects.js` applies the same rigid transform as `dynamics.js` to the vessel, liquid and cargo. Flight stays visible above the opening until contact. The player can release at any x and velocity. Only minimum forward carry across the gap is assisted.
- References include `docs/DEPTH-WINDOW.md`, [WebXR reference spaces](https://www.w3.org/TR/webxr/#xrreferencespace-interface) and [per-eye projections](https://developer.mozilla.org/en-US/docs/Web/API/XRView).

## How to play
- Take one of 16 objects from the four shelves on the left. The top row holds marbles, fizzy soda, dice and striped rubber balls, right to left. Pinch, curl a hand, or use a controller trigger. A reaching pinch draws distant stock closer. A depleted socket refills.
- A stationary release drops straight ahead. The final stroke contributes to lateral velocity and distance. A slow release in a side well loads ten copies. Teal picks the platform, amber the stairs. Distant aim also works.
- `loader.js` moves the single empty tray and populates it over the selected side. Red ×10 drops the batch, amber ×1 releases one. An early tap queues until the tray arrives. Rows clear bottom-first. Items start in their own columns. Reload with any stock item.
- The blue wheel toggles slow motion. The brass crank toggles deck height or follows a vertical drag. The cyan knob rinses the court. Leave with PlayWall’s pull ring.
- `controls.js` uses SDK OneHandGrabbable proxies, Grabbed, and PlaySystem hand shape/select for fist, assisted pickup and release. For distant targets, use the SDK controller pointing direction or the line from eye to pinch. A yellow ring indicates the selection. Direct grabs take priority. A tracking gap over 135 ms retires held stock.
- `machinery.js` separates the moving woodwork from input targets. Clocks slow only for the simulation and its effects.

## Destruction and cost
- `dynamics.js` runs bounded 144 Hz substeps. Shared physics is off. Swept tread contacts, axial support, sphere and capsule pairs, rolling, damage and delayed rupture approximate rigid and soft bodies.
- `objects.js`, `fracture.js`, `palette.js` build the rack, slosh planes, glass profile patches and irregular fruit cells. Debris uses simplified support, with bounded bead pairs.
- `optics.js` and `debris.js` implement pressure deformation, tear, moving liquid crowns, drape, strands, droplets, films, drips and wash. These are procedural surfaces and ballistic approximations. Timed runoff accelerates over successive risers. Pools and flow are approximations without coupled fluid simulation or physical refraction.
- `residue.js` reserves large films independently of spray. Same-surface puddles blend pigment and coalesce on flat ground. Contact transfers a finite coating that lays trails by distance. Honey and jelly damp both spin and translation. Marbles and other loose fills can disturb resting debris.
- `rinse.js` carries contacted objects down the court while the foam takes on paint colour. New impacts behind the moving front survive. Swept objects skip normal collisions and return to their pool at the far edge.
- The membrane sequence follows Lund and Dalziel, [Bursting water balloons](https://doi.org/10.1017/jfm.2014.453). The supplementary video was inaccessible. [SideFX VAT](https://www.sidefx.com/docs/houdini/nodes/out/labs--vertex_animation_textures-3.0.html) informed the decision to avoid per-frame lookup textures.
- `audio.js` builds original modal and noise buffers, 13 positional voices on the SDK listener, one quiet reflection, a low-pass filter and a soft limiter. Rinse has a reserved source with a slow envelope. Fill and gauge tune impact pitch. Simultaneous voices have spacing limits and reduced gain. No music or external assets.
- Limits are 36 bodies, 16 sheets, 432 secondary pieces, 108 loose contents, 144 marks and 288 trail segments. Slow frames reduce secondary detail. Batches exist before prewarm. Game disposal removes SDK proxies, hand skins, sound nodes and instance buffers. PlaySystem frees geometry and materials.

## Bottle collection
- `bottles.js` holds seven profiles for eight vessels. `rolling.js` tips right-side and tray releases, resolves rounded spines, and uses ring support, rolling inertia, wobble and slip. Approximate glass gauge, fill-dependent mass, balance, moving contents, rim and edge impacts and accumulated damage decide the break. Cracks grow from a local contact ring. Soda and some flasks and bottles eject one cap early. No scripted step numbers.
- `cargo.js` packs and spills the same nine marbles, six dice or five rubber balls. Small steps use simplified contacts, downhill assistance and a boundary at the split. Dice align to a face on settling. The 108-piece pool reuses settled pieces first. `cargo-view.js` draws the contents and the loose pieces with the same shaders.
- Glass splits into five pairs of matching shoulder and foot patches. Position and spin follow the parent. Glass, interior contacts, splash sheets and dice dynamics are approximations. There is no fracture solver or physical optical transmission.

## Checks for the wall-mounted layout
1. Test fixed target transforms after stepping away and during a hold. Verify a uniform scale, depth separation, changes in stereo and lateral parallax, aperture clearance and 4,032 sampled sightlines across 24 viewpoints. Include the raised lift, low wall and seated views.
2. Check direct and assisted grabs, grip versus controller pointing, tracking loss, home ring clearance, all 16 items in both lanes, batch and single drops, final stroke, early and late breakage, loose fills, repeat washes, cleanup and disposal.
3. Run `node --test tests/drop-smash.test.js` and `npm run build`. Include `npm test` for main. When changing input, the stereo IWER check covers a step back and sideways, fixed targets, distant controller pickup and slot loading, full release, hand pinch and free throw, marble and dice spills, rinse and return to menu.
4. Relative to 065de4d, offline Web Audio measured rinse RMS down 3.1 dB and nine simultaneous mixed breaks down 3.8 dB at the same source position. These are digital signal measurements.
5. Check paint followed by marbles, a new drop behind the wash, and runoff from the first tread to the landing. The 50-batch simulation at two heights and three widths landed all 4,500 marbles. The WebGL compile check passed all 32 programs. Hardware remains unverified.

## Next hardware checks
1. Lock a wide wall at floor level. Enter from the left, step back and inspect from either side seated and standing. Check the top step, landing, hand silhouettes and comfortable reach.
2. Compare a rinse, single drops, a tray of bottles and repeated full loads at low headset volume. Listen for masking, harshness and positional errors.
3. Check hardware frame times at 72 and 90 Hz through the first burst, a cascade, slow motion, rinse, home and re-entry. Watch for stereo clipping and fatigue.
