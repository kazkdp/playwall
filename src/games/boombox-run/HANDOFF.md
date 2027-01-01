# Boombox Run · Ocean Commotion

64-second local revision. Not deployed. Main-wall portal 21, order 261, room game.
Bop follows the written design pending comparison with the two-panel illustration.
The original `assets/tentacle-trouble.mp3` is unchanged and never loaded.

## Running the adventure

- Bop stands about 0.9–1.0 m tall, double the first build. Wave or return
  his extended high five to start or replay. A palm in the air works too.
- Beats 10–23 mirror each tracked palm across all three axes and map hand curl
  to the glove. The old wobbly-arm slot is silent and no longer in the chart.
- `game.js` anchors Bop to the SDK floor, samples PlayWall palms or grip points,
  and records a neutral head position at each start. Glass-local +X is player right.
- `chart.js` owns zero-based beats, phrases, voice calls, launches and arrivals.
  At 120 BPM the four eight-bar sections begin at beats 0, 32, 64 and 96.
- `transport.js` reads Web Audio time and handles visibility. `audio.js` schedules
  the music, voice and Foley separately. All three Ogg reels are original Sound
  recordings edited for this game. `dive.ogg` runs 64 s at 120 BPM with the final
  accent at 62 s. `bop.ogg` uses 18 two-second slots and a measured mouth envelope.
  `water.ogg` has the passing rush, hand splashes and bubble chord accents.
  The rush uses a head-relative HRTF panner on the PlayWall bus to avoid wiring
  nodes across the separate game and SDK audio contexts. `groove.js` provides
  C major pop notes and the local fallback if the new master fails to load.
- `hero.js`, `helmet.js`, `backpack.js` and `enamel.js` build Bop in millimetres.
  One shared skin and a curved shader display. A pre-ducking analyser controls
  two recessed drivers (7.5 mm travel), separate light rings and five meter bars.
  `poses.js` animates the joints, winks, reactions and over-the-shoulder glances.
- `garden.js` batches reef formations and kelp. `lagoon.js` animates pennants,
  jellyfish and motes. `bay.js` masks the reef with stencil 0x80. Crossing meshes intersect the viewing
  ray from each eye with the glass. `models.js` loads the clown and tang on the
  main thread and preserves shared textures and geometry. All six GLBs remain.
- `encounters.js` pools soap films, droplet sprays and hit flashes. Palm and tip
  sweeps trigger a panned pop and pitched tail. Misses drift up and through.
- `score.js` sizes both fish at 70% of the earlier length. The shoulder route
  uses an oriented capsule with a 40 cm headset margin. A lean opens the lane.
  Staying still triggers an extra outside bank. `wake.js` draws the ripples.
- Normal play has no arrows. Add `?bopCue` in development to compare a small chevron.
- PlaySystem owns tree disposal. Game code releases the skeleton, sources, audio
  connections, pending audio fetches and page or session listeners.

## Verification and next checks

- Check both fish passes in stereo, seated reach, controller-free hand tracking,
  speaker movement, speech level and frame pacing on Quest 3. See PLAY-REVIEW.md.
- Hardware comfort and sustained 72–90 Hz remain unverified.
- 22 focused tests and production build passed. IWER verified three-axis copy,
  both passes, replay and exit. Browser checks covered pause/resume, spectrum,
  paired pops, player splash reactions and two scene disposal cycles.
