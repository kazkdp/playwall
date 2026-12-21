# Drop & Smash

## Entry and coordinates
- `index.js` registers `drop-smash`, order 193, room mode, no tool. The animated blue balloon is portal 19. No shared files change.
- `game.js` fixes both the courtyard and the fixture group to the PlayWall stage. They never track the player. The host owns the wall, ring, passthrough, camera and both eye projections.
- `layout.js` uses wall-local metres, y up, d = −z. Only height above the floor is sampled at entry. The shelf faces the room, one bottle deep. Its bottle centres stay 9–12 cm in front of the glass. Keep the centre clear and controls outside the return ring's reserved cylinder.
- The court has a single uniform scale and translation. Each tread is genuinely lower and farther away, starting 46 mm behind the glass. The landing centre is 0.90–2.01 m behind it. Preserve depth when the player crosses the room or bends down.
- `stage.js` writes stencil bit 0x80 at order −90. The opening stays in the wall plane. The game's blue surround extends down to the floor and up for low placements. The recessed lift stays left of a drain with the single flight on the right. `courtyard.js` puts the trees behind the first step and the arcade beyond the landing.
- `objects.js` and `optics.js` transfer the vessel, loose contents and liquid together, using the release position and a gravity arc. Gently thrown bottles can still break on shallow steps thanks to the height adjustment in `dynamics.js`.
- References include `docs/DEPTH-WINDOW.md`, [WebXR reference spaces](https://www.w3.org/TR/webxr/#xrreferencespace-interface) and [per-eye projections](https://developer.mozilla.org/en-US/docs/Web/API/XRView).

## How to play
- Take one of 16 objects from the four shelves on the left. The top row holds marbles, fizzy soda, dice and striped rubber balls, right to left. Pinch, curl a hand, or use a controller trigger. A reaching pinch draws distant stock closer. A depleted socket refills.
- Release left of centre for the lift or right of centre above the stairs. Gentle forward motion carries farther. Velocity is capped. Set objects down low over the small tray on the right to load it.
- Squeeze the red hopper lever for one balloon. Move it about 6 cm to release all nine. Let go for refill after the run clears.
- The low orange handle tips the tray. The blue pause wheel toggles slow motion. The left brass crank toggles deck height or follows a vertical drag. The cyan knob rinses the court. Leave with PlayWall’s pull ring.
- `controls.js` uses SDK OneHandGrabbable proxies, Grabbed, and PlaySystem hand shape/select for fist, assisted pickup and release. For distant targets, use the SDK controller pointing direction or the line from eye to pinch. A yellow ring indicates the selection. Direct grabs take priority. A tracking gap over 135 ms retires held stock.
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

## Checks for the wall-mounted layout
1. Test fixed target transforms after stepping away and during a hold. Verify a uniform scale, depth separation, changes in stereo and lateral parallax, aperture clearance and 3,744 sightlines across 24 viewpoints. Include the raised lift, low wall and seated views.
2. Check direct and assisted grabs, grip versus controller pointing, tracking loss, home ring clearance, tray loading, early and late breakage, loose fills, repeat washes, cleanup and disposal.
3. Run `node --test tests/drop-smash.test.js` and `npm run build`. Include `npm test` for main. The stereo IWER check covers a step back and sideways, fixed targets, distant controller pickup, hand pinch, marble and dice spills, rinse and return to menu.
4. The earlier audio comparison measured rinse RMS down 32.4 dB including the old click. These are digital measurements. The positional sound follows the fixed fixture and court transforms.

## Next hardware checks
1. Lock a wide wall at floor level. Enter from the left, step back and inspect from either side seated and standing. Check the top step, landing, hand silhouettes and comfortable reach.
2. Compare a rinse, single drops, a tray of bottles and repeated full loads at low headset volume. Listen for masking, harshness and positional errors.
3. Check hardware frame times at 72 and 90 Hz through the first burst, a cascade, slow motion, rinse, home and re-entry. Watch for stereo clipping and fatigue.
