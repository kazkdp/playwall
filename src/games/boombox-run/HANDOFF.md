# Boombox Run · Ocean Commotion

Local prototype on `codex/ocean-commotion`, based on `36532c2`. Main-wall portal 21,
order 261, room game. The checkout predated the game. The only available upstream
version was Tentacle Trouble. The simplified branch and the requested two-panel
illustration were unavailable. Bop follows the written design pending visual comparison.
The original `assets/tentacle-trouble.mp3` is unchanged and never loaded.

## Running the adventure

- Wave or return Bop's high five to start. The same gestures replay after 64 seconds.
- `game.js` anchors Bop to the SDK floor, samples PlayWall palms or grip points,
  and records a neutral head position at each start. Glass-local +X is player right.
- `chart.js` owns zero-based beats, phrases, voice calls, launches and arrivals.
  At 120 BPM the four eight-bar sections begin at beats 0, 32, 64 and 96.
- `transport.js` reads Web Audio time and handles visibility. `audio.js` schedules
  the mastered buffer and voice clips, analyses bass, plays pops and positions water.
  `groove.js` synthesises a temporary original mono 24 kHz track. For a final song,
  replace the backing buffer and supply measured [beat, seconds] points to beatMap.
  `assets/bop.ogg` is temporary generated speech edited into two-second slots.
- `hero.js`, `helmet.js`, `backpack.js` and `enamel.js` build Bop from geometry in
  millimetres. The rig uses rigid bones, one shared skin and a curved shader display.
  Both recessed drivers travel up to 4 mm. `poses.js` solves limbs from musical time.
- `bay.js` masks the reef with stencil 0x80. Crossing meshes intersect the viewing
  ray from each eye with the glass. `models.js` loads the clown and tang on the
  main thread and preserves shared textures and geometry. All six GLBs remain.
- `encounters.js` pools soap films and droplets. `score.js` contains palm sweeps,
  tracking, placement, leans and fish clearance. There are no points or failure states.
- Normal play has no arrows. Add `?bopCue` in development to compare a small chevron.
- PlaySystem owns tree disposal. Game code releases the skeleton, sources, audio
  connections, pending speech fetch and page or session listeners.

## Verification and next checks

- 15 focused Node tests and Vite production build passed. Existing Zod and size warnings.
- IWER Quest 3 ran from the hub through wave, song, bubble contact, both crossings,
  replay by high five and pull-ring exit. No PlayWall frame errors on that run.
- Browser checks exercised visibility pause and resume, moving speakers and teardown.
  Final short-room slowdown and end-of-track recovery tweaks followed the emulator run.
- Compare the final character against the missing illustration. Then use PLAY-REVIEW.md
  for physical Quest 3 testing before publishing. No headset or child testing yet.
