# Sky Noodle · Sky Trails · Entry 2 by ChatGPT

Pip is an original baby cloud dragon. The game uses articulated geometry and two painted sky plates.
`concept.png` is design art only. All three images were created for this game.

## The play loop

- Raise either hand. The gold butterfly comes to the index finger. A controller grip works without a button.
- Sweep the butterfly through the bright ring. Pip follows your path and grows with each chime.
- The other gold rims show the road ahead. A trail of lights demonstrates where to move after a pause.
- The crown starts a giant dance in the sky, stardust, a landing and a firework sneeze. No palm pose required.
- Stroke Pip with a second hand or wait for a gift, a nap or a surprise between flights.
- Touch the blue miniature course to advance. The opening route is Rainbow Road.
- Next come Golden Spiral, Dragon’s Eight, Waterfall, Great Dive, Blossom Dance, Star Garden and Infinity Flight.
- Infinity Flight keeps generating rings. A little gold finish ring below the road appears after seven passes.
- Touch the feather to draw a course. Move the seed, then pause after drawing about 21 cm or fill the trail.
- If tracking drops while drawing, return to the seed. Pip races the finished line, including its curves and crossings.
- The curved arrow lets you play your latest drawing yourself. A new drawing replaces it. Leaving clears it.
- Opening skies rotate during a wall session. Each new route changes sky. Five royal dances, coat variants and gifts rotate.

## Integration

- Keep id `sky-noodle`, room mode and order 182. Lazy entry `game.js`. Metres, +Z towards player, glass at `room.glassZ`.
- `flight.js` uses the PlayWall IWSDK tip, palm and grip data. A continuous flight path has no grab or poke target.
- `courses.js` defines the reach envelope, three-dimensional swept capture, paths and bounded drawing buffer.
- `playtime.js` animates reactions without taking over steering. `pip.js`, `face.js`, `ribbon.js` drive Pip and a 64-link spine.
- `trails.js` and `gate.js` render the butterfly, road, preview rims and choices. Only the scenery uses the 0x80 stencil.
- `magic.js` batches particles. `festival.js` scatters 2,048 instanced motes. `song.js` uses the SDK listener and PositionalAudio.
- PlaySystem disposes the tree. Game disposes shader textures and audio. No persistent storage, external assets or global timers.

## Verification

- Node tests cover tracking, continuous motion, reach limits, all routes, drawing, replay, return and five finales.
- IWER exercise covers hands, recovery, the first route, a handmade course, controller input and returning to the wall.
- On Quest 3 check stereo depth, fingertip alignment, comfort and actual frame timing at peak growth and festival.
- Aim for 90 FPS with a 72 FPS minimum goal. Observe whether first-time children discover flight and drawing without coaching.
