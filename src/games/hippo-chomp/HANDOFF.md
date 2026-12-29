# Hippo Chomp

- Carnival ride 217, id `hippo-chomp`. The board discovers `index.js` and its animated stall automatically.
- `game.js` owns the room lifecycle. First update or opened() samples upright local baseEyeY once,
  sets the surface 43.5 cm lower and starts the pour and audio. No tracking of head bob.
- `slap.js` samples SDK palm centres (controller grip fallback). An SDK fingertip poke cannot
  detect a swept downward palm crossing. Lift 3.1 cm to rearm. Tracking loss clears the stroke.
- +Z is roomward. Pond centre is 1.2 cm past glass, outer lip 24.5–31.2 cm past glass.
  Red's lever pad is 44.3 cm from pond centre before scaling. No pinch, hold or force bonus.
- `pond.js` uses seeded 120 Hz circle physics and 45 slots. The 28 opening beads include one chilli.
  After 14 captures, the fountain adds 15 including another chilli and a final +5 gold.
- A chilli takes up to four points and always spits four ordinary beads back. No negative scores.
  Highest tube wins, earliest seat wins ties (Red first). Tail or brass button restarts.
- `paint.js`, `booth.js`, `hippos.js` build merged wooden parts, hinged heads and curved eyes.
  Only the painted recess tests stencil 128. The tabletop, score tubes and actors are room meshes.
- `beads.js` pools marbles, tube beads, contact discs and effects. `sound.js` stops its Web Audio
  voices on exit. PlaySystem's disposeGame(group) frees geometry, materials and instance buffers.

## Checks
- `node --test src/games/hippo-chomp/pond.test.js` passed 6/6. Production build passed.
- 120 seeded rounds cleared, peak 36 live marbles. Scene check peaked at 27 visible meshes,
  with all 60 geometry, material and instance disposal events observed.
- IWER opened via Carnival, one right palm stroke registered once and exit restored Carnival.
  No page or frame errors. Two unclassified resource 404s appeared in the console.
  Final tube placement, snout and fountain tweaks followed the emulator check.

## Next
- Check reach, rapid alternating hands, visibility over Red and rematch on Quest 3.
- Measure actual stereo draw calls and frame time on hardware. Check clack and sneeze levels.
