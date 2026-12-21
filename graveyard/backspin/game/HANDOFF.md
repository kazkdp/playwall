# Backspin

- PlayWall room pod, id `backspin`, order 183, lazy-loaded via `index.js`. No new dependencies or shared changes.
- `game.js` connects the wall's IWSDK head, hands and audio listener. All positions are stage-local metres, +Z toward the player. No game UI or score display.
- `play.js` owns the active hand, pinch/trigger edges, tracking gaps and catches. Custom flight capture is needed because IWSDK's near-grab radius cannot cover assisted catches or post-release guidance.
- `flight.js` drives both preview and flight. Position aims relative to the shoulder. Palm tilt or controller roll changes curvature. Forward motion saturates at 0.32 m/s. Palm displacement after release steers independently of fingertip opening. Catch radii are 13.6 cm open and 23.5 cm pinching.
- `encounters.js` defines six formations, mirrored on repeat. Swept shield and rear-key contacts are evaluated in flight order. The admiral has three independent sockets.
- `sky.js` uses the wall's outline, a recessed 0x80 stencil window, a locally bundled original sky painting (`sky.webp`) and two 3D airships. The SDK has no depth-window component.
- `robots.js` and `metal.js` batch the articulated meshes by part. `boomerang.js` builds the wood and inlays, preview and trail. `audio.js` connects synthesized sources to five Three.js positional emitters on the IWSDK listener.
- PlayWall calls dispose on exit, then disposes geometry, materials and mapped textures. The game releases its instance buffers and audio nodes.
- Run `node --test src/games/backspin/backspin.test.js` from PlayWall. Tests are in this folder to keep all changes local. The repository's root test glob only covers tests/ files.
- Verified 12 gameplay tests and the Vite production build. IWER checked launch, controller and hand input, three keys on one steered return with both input types, a shield deflection, home and reopening. No physical Quest 3 test.
- Next hardware checks are palm tilt and rethrow comfort, perceived direction of the return sound, and frame pacing in the rotating formation.
