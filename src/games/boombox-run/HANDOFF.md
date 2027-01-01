# Boombox Run · Tentacle Trouble

World 1 on `feat/boombox-run`. Main-wall portal 21, order 261. No tool or board.
Only this folder is required. Removing Carpet Cast will leave all six fish intact.

## Active files and assets
- `index.js` holds the animated preview. `game.js` owns entry, calibration, effects and teardown.
- `score.js` owns the chart, swept contacts, clearance, dodges, four looks and scoring.
- `gestures.js` handles mirroring, replay spacing and drum releases. `stage.js` directs the cast.
- `bay.js` builds glass, water and deck. `toys.js` batches and shades parts. `hero.js` owns
  Captain poses, `kraken.js` the eye and sweeps, `rail.js` the speakers and `catch.js` the fish.
- `models.js` uses static GLB URLs on the main thread. Keep the cached geometry and texture
  flags for PlaySystem disposal. All moving clones use game-local materials.
- No bakery pack was present. The boat and last two fish are original vertex-painted models.
  Fish 1–4 bake Carpet Cast's clownfish, tang, puffer and angelfish geometry and markings.
  Models face +X, centred, ~20 cm long and vertex-coloured. Boat deck at y=0.
- `tentacle-trouble.mp3` is the original Beat the Kraken upload. The measured beat period is
  480 ms (125 BPM, 30 ms offset). `cues.json` uses seconds of media time throughout.
- `audio.js` uses pitch-preserving HTML media. `voices.js` plays generated Captain and Kraken
  takes from `crew.mp3` in two-second slots and lowers the song briefly for each line.

## Play contract
- +Z out of glass. Stencil 0x80 for the bay. Moving objects clip at the glass per eye.
- Entry eye height sets the fixed rail at y = eye − 35 cm, z = 20 cm. Only the boat bobs.
- High-five the mitten. Tap fish with a forward-moving palm or grip. No force bonus.
  Use swept PlayWall samples for the moving targets. Lift between speaker taps.
- The intro and verse two leave room for imitation. Full charge makes either cone fire a wave.
- Three warning beats. Lean 22 cm or duck 20 cm. A sustained 15 cm lean or 13.5 cm duck counts.
- Eye at 108.03 s, spoken Freeze at 114.27 s. Each three-beat look needs 0.85 s of tracked
  media time after a settling blink. Lights persist. Four successes award ten stars in total.
- Last eight beats at 166.11 s for the final speaker tap. Captain assists on the last beat.
  Splash at 169.95 s. Normal replay mitten at 173.79 s. Red double arrow for 1.18×, double stars.
- Dev inspection uses `__play().state`. Targets, speakers and baseEyeY are in glass-local metres.

## Verification and next checks
- 19/19 pod tests passed and production build passed with Zod annotation and chunk warnings.
- Focused Quest 3 IWER session used media seeks. Verified high-five, both speakers, practice
  fish, bonus bubble, seated lean, four Freeze lights, charged and final hits, assisted ending,
  both replays, six-star gold fish at 1.18×, voice playback and audio release on home.
- Final replay spacing, countdown and cue refinements followed that session. Unit checks cover
  spacing and direction feedback. No physical Quest or child test yet.
- Next, use `PLAY-REVIEW.md` to check discovery and reach. Check hand jitter, stereo edges,
  voice clarity and frame pacing through a full song and replay on the headset.
