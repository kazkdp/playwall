# Boombox Run · Ocean Commotion

64-second adventure developed on `feat/boombox-run` from the Ocean Commotion assets in `a9a11b2`.
Swimming, reaching and dodging are the choreography. Bop invites participation, and
watching or missing any movement always lets the story continue on the music clock.
Main-wall portal 21, order 261, room game. Beat Flow and the shared wall are untouched.

## Running the adventure

- Wave or return the offered high five to start or replay. Bop is 45–49 cm tall.
  `game.js` fixes his floor anchor on entry. Each start captures a neutral head pose for play.
  Glass-local +X is player right. The wall and camera stay anchored.
- `score.js` fits reach to eye height, depth and side margins. A swept fingertip or palm
  can pop. After contact, 4.6 cm of displacement readies that contact again at any speed.
  Reacquisition starts a new segment. A lean over 5.2 cm held for more than 230 ms counts.
- `chart.js` owns tempo, measured anchors, last beat, phrases, accents, motion envelopes,
  vocal reservations, dialogue, flights, passes and scenery. `transport.js` maps Web Audio
  seconds to beats and freezes on visibility loss. Keep `END` aligned with the last anchor.
- The existing 64 s, 120 BPM `dive.ogg`, two-second voice slots in `bop.ogg`, and
  `water.ogg` are unchanged. `audio.js` separates the buses and ducks beneath scheduled lines.
  Mark sung spans in `vocals` before authoring dialogue against a future master.
- `hero.js`, `helmet.js`, `backpack.js` and `enamel.js` keep the same rig, face, analyser,
  physical speakers and meters. `poses.js` samples each gesture through its contact beat.
  When facing the reef, Bop's local +X points to the player's left.
- Each audible hand splash stirs a short current through the little fish and bubbles.
  The stroke sets its side and timing. The current never moves the camera, Bop or the wall.
- `encounters.js` pools films, pops and boot trails. Catch a giant, alternate, climb,
  sweep, open into a chord and drum. The clownfish teaches leaning left. The tang adds
  two right-side targets. On replay the first pass offers two left-side targets too.
- `models.js` loads the same two fish. Their deformed capsule keeps a 40 cm head gap.
  `bay.js` retains the 0x80 stencil and per-eye crossing clip. `wake.js` draws the meniscus.
  `garden.js` packs the arch, wreck and reef together. `lagoon.js` animates schools and bells.
- The pod releases audio, listeners and skeleton. PlaySystem owns tree and instance disposal.
  The existing dev hook `__play().state` exposes run, beat, pose, lastPop and lean.

## Checks and next steps

- 30/30 focused tests and production build passed. Existing Zod and chunk warnings remain.
- At 72 simulated samples per second in four layouts, still palms got 2/15, full and
  56% reaches 15/15, missing tracking 0/15. Replay with fingertip input got 17/17.
- Quest 3 IWER with clock seeks exercised startup, mirroring, a pop, both fish,
  replay and return home with no frame errors. Final glove adjustments were checked
  with projected pose tests and mono renders. Two WebGL disposals left stable resource counts.
- In a separate Chromium run, scripted 72 Hz samples drove the game for two full songs.
  Both 6.3 cm leans registered in both runs, and a mid-pass exit stopped the backing track.
- Use PLAY-REVIEW.md for physical checks. Stereo comfort, child participation and sustained
  72–90 Hz still need Quest 3 testing.
