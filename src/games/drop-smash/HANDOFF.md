# Drop & Smash

## Entry and coordinates
- `index.js` registers `drop-smash`, order 193, room mode, no tool. The animated blue balloon is portal 19. No shared files change.
- `game.js` mounts two sibling groups. The court is a fixed 3D model in locked wall space. The rack, hopper, tipper, levers and hands use reach space. The SDK owns the camera, tracking, wall pose and return ring.
- `layout.js` uses metres, y up, forward d = −z. The court matrix translates the top edge to the glass, tilts the model 55°, and limits perspective depth and lateral parallax for the launch and later centred view. The stencil stays flat on the wall, with a lower extension only if floor clearance permits.
- `stage.js` writes only stencil bit 0x80 at order −90, with a cobalt surround replacing the stock outline. One nine-step slate staircase is on the right. The flat lift is on the left. `courtyard.js` keeps planting and tile accents outside the run. No white side stairs.
- The dock faces the centre. It follows a sustained change of position over 16 cm after 360 ms. Holds and visual transfers suspend this motion. Low placements move the tray outboard. `objects.js` and `optics.js` move the complete bottle, contents and liquid from dock to court over the flight.

## How to play
- Take one of 16 objects from the four shelves on the left. The top row holds marbles, fizzy soda, dice and striped rubber balls, nearest to farthest. Pinch, curl a hand, or use a controller trigger. A reaching pinch draws distant stock closer. A depleted socket refills.
- Release left of centre for the lift or right of centre above the stairs. Gentle forward motion carries farther. Velocity is capped. Set objects down low over the small tray on the right to load it.
- Squeeze the red hopper lever for one balloon. Move it about 6 cm to release all nine. Let go for refill after the run clears.
- The low orange handle tips the tray. The blue pause wheel toggles slow motion. The left brass crank toggles deck height or follows a vertical drag. The cyan knob rinses the court. Leave with PlayWall’s pull ring.
- `controls.js` uses SDK OneHandGrabbable proxies, Grabbed, and PlaySystem hand shape/select for fist, assisted pickup and release. The SDK fixed grab radius alone misses back rows. A tracking gap over 135 ms retires held stock.
- `machinery.js` separates the moving woodwork from input targets. Clocks slow only for the simulation and its effects.

## Destruction and cost
- `dynamics.js` runs bounded 144 Hz substeps. Shared physics is off. Swept tread contacts, axial support, sphere and capsule pairs, rolling, damage and delayed rupture approximate rigid and soft bodies.
- `objects.js`, `fracture.js`, `palette.js` build the rack, slosh planes, glass profile patches and irregular fruit cells. Debris uses simplified support, with bounded bead pairs.
- `optics.js` and `debris.js` implement pressure deformation, tear, moving liquid crowns, drape, strands, droplets, films, drips and wash. These are procedural surfaces and ballistic approximations. Paint overlaps by alpha. No coupled fluid solver, VAT or physical refraction.
- The membrane sequence follows Lund and Dalziel, [Bursting water balloons](https://doi.org/10.1017/jfm.2014.453). The supplementary video was inaccessible. [SideFX VAT](https://www.sidefx.com/docs/houdini/nodes/out/labs--vertex_animation_textures-3.0.html) informed the decision to avoid per-frame lookup textures.
- `audio.js` builds original modal and noise buffers, 13 positional voices on the SDK listener, one quiet reflection, a low-pass filter and a soft limiter. Rinse uses one board source with a slow envelope. Voices have spacing and density limits. No music or external assets.
- Limits are 36 bodies, 16 sheets, 432 secondary pieces, 72 loose contents and 108 marks. Slow frames reduce secondary detail. Batches exist before prewarm. Game disposal removes SDK proxies, hand skins, sound nodes and instance buffers. PlaySystem frees geometry and materials.

## Bottle collection
- `bottles.js` holds seven profiles for eight vessels. `rolling.js` tips right-side and tray releases, resolves rounded spines, and uses ring support, rolling inertia, wobble and slip. Impact speed, rim and edge loading, strength and accumulated damage decide the break. No scripted step numbers.
- `cargo.js` packs and spills the same nine marbles, six dice or five rubber balls. Small steps use simplified contacts, downhill assistance and a boundary at the split. Dice align to a face on settling. The 72-piece pool reuses settled pieces first. `cargo-view.js` draws the contents and the loose pieces with the same shaders.
- Glass splits into five pairs of matching shoulder and foot patches. Position and spin follow the parent. Glass, interior contacts, splash sheets and dice dynamics are approximations. There is no fracture solver or physical optical transmission.

## Checks for the overhead view and sound
1. Exercise initial and stepped-back sightlines from both eyes. Check all treads, both lift heights, the final landing and glass clipping against real meshes, including floor-level, seated and wide walls.
2. Verify short reaches, grab stability after a step, loss of tracking, return-ring clearance, direct drops and loading the offset tray.
3. Check tap versus full gate, refill, gentle bottle rolls, varied breaks, marbles reaching the landing, dice settling on steps, mixed cargo and slow motion.
4. Check double rinse, persistent marks, bounded repeated cascades, cleanup and repeated disposal. Run `node --test tests/drop-smash.test.js` and `npm run build`. Include `npm test` for main.
5. Stereo Chromium/IWER passed the step back, controller marble spill, hand pinch and direct dice drop, rinse clearing 15 pieces, and return to menu. Final lateral depth and bracket tuning were checked by ray tests. No Quest verification.
6. Chromium offline stereo at 48 kHz measured rinse RMS down 32.4 dB including the old click. Nine simultaneous break sounds peaked at 0.161 versus 0.527. All 16 breakup events produced audio and the 13 voices detached. These are digital measurements.

## Next hardware checks
1. Lock a wide wall at floor level. Enter from the left, step back and inspect from either side seated and standing. Check the top step, landing, hand silhouettes and comfortable reach.
2. Compare a rinse, single drops, a tray of bottles and repeated full loads at low headset volume. Listen for masking, harshness and positional errors.
3. Check hardware frame times at 72 and 90 Hz through the first burst, a cascade, slow motion, rinse, home and re-entry. Watch for stereo clipping and fatigue.
