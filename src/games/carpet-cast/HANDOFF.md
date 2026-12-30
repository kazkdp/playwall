# Carpet Cast · Tropical Ocean Rescue

Main wall, order 260. No tool or board. One room game with two launch paths.
- Normal launch keeps the bowl. Only ?carpet=lift loads the crane on codex/carpet-cast-lift-net.
- Pages publishes main only. Run npm run dev:runtime on the branch and use the printed HTTPS address.
- Add /?carpet=lift before entering XR. Choose Carpet Cast. Remove the query and reload to return to the bowl.
- index.js owns the diorama, lazy switch and SDK plane iterator. The first update closes the hub portal.
- Keep one attached tree for prewarming and PlaySystem disposal. Detach borrowed masks and stop audio on exit.

## Bowl (default)
- game.js and rescue.js own spill → shallows → reunion → reef → call → whale → parade.
- Three babies ride a 5.6 s surge into the brass hole. Replay skips the flood. Rock pools remain off.
- bowl.js owns pickup and delivery. glass.js draws rolled glass, rippling water, braided ropes and cues.
- Grip either handle or rope with curled fingers or controller select. ropes.js shares contact and drawing.
- Lower 16 cm. After 190 ms near a fish it swims over the lip in 810 ms. Gold chevrons signal lift.
- Pull 32–48 cm hand over hand. Count upward travel once. A release or tracking loss preserves progress.
- Reach in palm-up or with a fresh grip. Extend 15–28 cm toward the bubbles to carry a fish into the tank.
- Parent greets each arrival. The third triggers the 3.14 s reunion and unlocks the deep reef.
- spill.js keeps the receding water inset 6 cm from walls and scan edges. useBowl=false retains the old bubble.

## Lift experiment
- lift/game.js surveys before construction. No complete layout means the unmodified bowl game takes over.
- layout.js tries mirrored front and compact side arrangements. Check the diagonal, legs, full sweep and lever.
- Root stays planted. A bad scan or unsafe head position suspends play until the same footprint clears.
- mechanism.js uses PlayWall palm curl or controller select. SDK rigid grabs cannot express a two-axis ratchet.
- Close around turquoise, move down 19 cm, watch the shoal, lift, then slide inward about 10 cm when loaded.
- Releasing brakes either axis. A tracking gap rebases translation. The brass stop latches and starts discharge.
- shoal.js sweeps each belly across the sagging cloth. Lower a load fully to release it. Empty lifts are fine.
- A free bearing keeps the discharge rail parallel to the tank. Four lines follow the pitched corners.
- crane.js, net.js and workshop.js share turned and bevelled stock, a grain map and dynamic rigging.
- flume.js and the fish share a downhill spline. Count only after the tail crosses. Five arrivals trigger replay.
- drain.js pools sheets, drops and ripples. lift/audio.js excites the original positional buses from travel.
- Inspect __play().state for mode, placementValid, owner, tracked, lever, lift, drum, angle, net, submersion,
  captured, slide, fish, phase, rescued and cycle. A failed initial layout reports mode bowl and placementValid false.

## Common contracts
- Stage +Y up, +Z toward player. Use room.glassZ and space().floorY. placement.js maps world scans to stage.
- portals.js owns bit 0x80. Wall stamp −90, erase −80, floor −79. Clip crossings per eye.
- hand-mask.js borrows SDK skins at order 998. Leave their skeletons, geometry and outline intact.
- water.js supplies slopes and caustics. reef.js and coral.js share colonies. creatures.js uses +Z nose.
- No new assets, dependencies, lights, physics or render targets.

## Verification
- Full npm test passed 718/718 on rerun. Peek timed out during parallel XR checks and passed in isolation too.
- All 34 Carpet Cast tests passed, including 9 lift tests. Production build passed with bundler warnings.
- The wide WebGL lift used 43 draws, 102,794 triangles, 32 geometries and 6 textures, excluding the hub.
- Crane, basket, flume and drainage accounted for 13 draws and 47,680 triangles in that frame.
- Inspected two offscreen views during lift and delivery. The opt-in bundle adds 13.95 kB gzip.
- IWER Quest 3 launched from the wall. Right trigger lowered, left fist raised and delivered one, then Home worked.
- Isolated IWER with stepped time delivered three by controller and one by hand. No physical Quest measurement.

## Next Quest 3 checks
1. Compare seated and standing reach, hand masking, the side arrangement and how players discover the lateral stop.
2. Try releasing mid-swing, re-immersing a load and late scans. Check stereo edges and sound levels.
3. Measure frame pacing and thermal performance across several replays before considering a default change.
