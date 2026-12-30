# Tile Smash

Quest playtest baseline. Carnival 219, room mode, unchanged SDK registration.
The reactor, key objectives, special tiles and charged sequence are retired.
Keep play about returning the ball and clearing a full tile wall.

- game.js owns the glass-local group, update, shared audio routing and disposal.
- formations.js owns the 12 × 8 wall. Fixed footprint at −17 cm. Each impact
  fractures a local cluster. Only the last tile starts the next wall.
- arena.js draws a simple recessed backing. Width and height match the aperture
  at every depth. geometry.js keeps the rounded stencil on bit 0x80.
- rally.js moves one ball at 2.45 m/s both ways, using ≤1/144 s substeps.
  Misses rebound at safe reach and retry at full speed. Tracking loss pauses.
- physics.js uses PlaySystem hand.shape and swept palm/tip intersections.
  A small active tap or swipe arms contact for 95 ms. A resting palm cannot play.
  Palm angle and lateral velocity steer, with local edge help for the last 11 tiles.
  Head clearance is 58 cm plus radius. Radius is at most 5.2 cm.
- chamber.js sweeps the tile face and reflects through holes on the viewing ray.
  The nearest side, floor, ceiling or backing at −56 cm limits travel.
- hands.js borrows and restores the skinned hand or uses 25 tracked joints.
- orb.js clips the two complementary halves of the same orb and trail.
- tiles.js and debris.js share the facet/crack atlas. fracture.js supplies
  three reusable Voronoi cuts. Cap at 96 fracture batches and 384 chips.
- audio.js uses kit.audioOut and caps one-shots at 22 with priority for hits.

## Verification
- node --test src/games/tile-smash/tile-smash.test.js
- node src/games/tile-smash/simulation.js exercises actual hand samples.
- Chromium sampled 8 draws / 16286 triangles on the full wall. Quest 3 IWER
  stereo with two fallback hands sampled 10 draws / 24350 triangles per eye.
  Emulated joint poses plus synthetic forward taps returned with either hand.
- On Quest check angled edge shots, active palm timing, missed returns,
  skin alignment, frame rate and short seated reach. No device FPS claim.
