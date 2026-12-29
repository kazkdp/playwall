# Tile Smash

- Carnival 219. Registration, wall, SDK and room lifecycle unchanged. Root is at room.glassZ.
- game.js owns creation, updates, shared audio routing, instanced resources and disposal.
- rally.js runs a single orb at ≤1/144 s per step with a 55 ms cap. Acquisition needs two valid samples.
- hands.js borrows and restores the SDK skeleton plus outline or draws the 25-joint fallback.
- physics.js consumes PlaySystem hand.shape. Relative swept palm/tip contact needs no grab or pinch.
- 8 cm normal / 19.8 cm charged radius. Preserve 58 cm plus radius from the head, including seated reach.
- Push saturates at .39 m/s. Swipe adds spin. Pair window 82 ms, cooldown 5 s plus hand separation.
- Only changed poses expand aim correction after misses. Stationary palms never get escalating assistance.
- chamber.js sweeps oriented proxies, banks, back and closed shield. Exit after 7 rebounds or 1.7 s.
- Regional chain hits can collect sockets. Each has one fuse and one charge. No timer awards a key.
- Three keys → resolve fuses → open iris → charged serve held until contact → impact → wave → rebuild.
- formations.js owns tile pool, fuses, stage motion and repeat variations. Depth runs from −1.72 to −4.85 m.
- Crystal Garden has floating gemstone clusters. Ice Cathedral has linked piers. Pinball Palace uses bank lanes.
- Jelly Factory has spring beds. The Reactor uses four counter-rotating tracks shared by graphics and collision.
- Chain Reaction mixes linked pressure cells and ice. The Vault staggers depths. Supernova uses latitude bands.
- Crystal chips locally. Ice propagates by contact. Jelly bends the rebound. Mirrors use rotated normals.
- Lava and blast have delayed 3D fuses. Prism sweeps a physical row or column. Pop scatters rounded pieces.
- geometry.js and arena.js own the 0x80 aperture, merged ribs and panel shading.
- mechanisms.js batches sockets, travelling conduits, spring supports and deflectors. star.js drives three locks.
- orb.js draws complementary per-fragment cuts of the armour, core, hoops and ribbon, with shared wall inverse.
- tiles.js shares a generated atlas with debris.js. fracture.js precomputes three eight-cell Voronoi cuts.
- Up to 112 tiles, 112 fractured instances and 384 motes. Reduce secondary sparks when frames exceed 17 ms.
- audio.js synthesises buffers at open, routes head-relative panners to kit.audioOut and limits to 22 one-shots.
- Run node --test src/games/tile-smash/tile-smash.test.js and npm run build.
- Run node src/games/tile-smash/simulation.js for seeded hand streams using the actual rally.

## Verification on work, based on 4cb0bef
- 20/20 local tests passed, including two cycles, five wall shapes, restarts, loss, head clearance and pool drain.
- npm run build passed with a large main chunk warning. Source maps matched all 16 runtime modules.
- Scripted 72 Hz normal wall (1.10 × .66, eye 1.35), each line in formation order.
- Gentle returns including finisher: 12 / 6 / 6 / 7 / 6 / 6 / 13 / 13.
- Pieces before launch: 35 / 48 / 26 / 23 / 16 / 55 / 41 / 35. Each collected three keys.
- Simulated seconds: 23 / 15 / 15 / 16 / 16 / 15 / 29 / 26. Banks: 13 / 7 / 8 / 7 / 8 / 7 / 19 / 17.
- Gentle, accurate, limited, push, inaccurate and bank streams all finished. Neither still nor central finished in 16.
- Chromium WebGL scene samples (calls / triangles / instances, total across visible instanced meshes).
- Garden 14 / 29968 / 112. Crossing 18 / 36836 / 112. Ice collapse 19 / 31894 / 213.
- Full Chain Reaction 19 / 37484 / 339. Blast 20 / 40612 / 458. Supernova 19 / 35226 / 214.
- Final wave 20 / 51264 / 507. Forced samples reused a scene, so some include earlier debris.
- Software SwiftShader with blocking readback at 330 × 200 took 2.53–80.30 seconds per sample, including cold shaders.
- Renderer memory after disposal reported zero geometries and textures. No physical FPS inference.
- Direct Quest 3 IWER AR session, two views, 25 joints per hand through XRHandVisualAdapter and handShape.
- Each hand returned separately. Two fallback hands in Garden measured 16 calls and 37732 triangles per eye
  before the last contrast and socket-particle pass. The skinned path was tested with a fixture only.

## Hardware checks
1. Verify stereo portal edges obliquely, overlay alignment, tracking loss, reseating and short reach.
2. Profile standalone 72/90 Hz and thermals through ice, blast, wave and repeated game entry.
3. Listen for localisation, hand contact balance, comfortable hum and reward headroom.
