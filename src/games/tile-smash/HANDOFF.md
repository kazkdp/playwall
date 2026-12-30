# Tile Smash

Carnival 219, room mode, unchanged SDK registration. Keep play about returning
one ball and clearing the full wall. No engine, key objectives or special tiles.

- game.js owns the glass-local group, shared audio routing and disposal.
- formations.js owns the 12 × 8 wall at −78 cm, with backing at −82 cm.
  Each impact fractures a local cluster. Only the last tile resets the wall.
- arena.js draws the straight tunnel, corner lights and bank contact flash.
  The footprint matches the aperture. geometry.js uses stencil bit 0x80.
- rally.js moves the ball at 2.45 m/s both ways with ≤1/144 s substeps.
  Carry unused time across hits and glass crossings. Choose a reachable lane
  at rebound. Misses retry without tile credit. Tracking loss keeps flight live.
- physics.js sweeps PlaySystem palm and tip samples against the moving ball.
  No swing timer. Two consecutive live poses are required. A parked hand
  can block and the next pass shifts toward the other hand or a nearby lane.
  Palm tilt and lateral velocity steer. Head clearance is 58 cm plus radius
  (up to 5.8 cm). Small local aim correction applies to the last 11 tiles.
- chamber.js sweeps the front faces and all four rails. Bank at the backstop
  through cleared gaps. No hidden targets or extra hits behind the grid.
- hands.js borrows and restores the SDK skin or uses 25 tracked joints.
- orb.js clips the two complementary halves of the same orb and trail.
- tiles.js and debris.js share the facet/crack atlas. fracture.js supplies
  three reusable Voronoi cuts. Cap at 96 fracture batches and 384 chips.
- audio.js uses kit.audioOut and caps one-shots at 22 with priority for hits.

## Verification
- node --test src/games/tile-smash/tile-smash.test.js
- node src/games/tile-smash/simulation.js uses synthetic poses.
- Chromium rendered a bank with the full wall. IWER Quest 3 stereo supplied
  fallback joints. Both hands returned a serve and a second pass with
  synthetic lateral motion. No hardware or device frame-rate verification.
- On Quest check palm timing and seated reach, then try ceiling and side banks.
