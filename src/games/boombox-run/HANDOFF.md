# Boombox Run · Ocean Commotion

Main wall room game, order 261. Keep the grounded character and one continuous MR session.
This revision follows the owner's Quest review of ccd01f8. No tutorial, wave start or scores.

## Contracts and active files

- Wall-local +Z enters the room. Lock the wall and camera. game.js places Bop once on
  the sightline to the usable glass centre at floorY, 56.6–60.8 cm tall. Refresh reach at start.
  Keep the skinned hero.js, helmet.js, backpack.js and both telescoping sleeve banks.
- poses.js plants the boots and solves the glove in the moving waist frame. palms.js
  samples the displayed pad. score.js sweeps actual palm or controller grip against it
  because a fixed poke target cannot follow the extension. The SDK owns the hand skin.
  High-five to start. The final slap from 228 s celebrates. Release and tap again to replay.
- chart.js is the timing authority for 464 beats, 120 BPM, twelve sections and 232 s.
  Reference seconds compile to beats. transport.js runs on AudioContext time. Keep cues
  aligned with the child's side. The safe side is always opposite the incoming shoulder.
- 120 films, including three free groups of eight. The first is at 2 s. Each refrain has
  two rounds of three left, three right and four alternating strokes. No input gates time.
- encounters.js pools visible films and effects. Each hand claims contacts in travel order.
  The tracker latches palm and fingertip together until meaningful movement. Keep the
  projected glove, short-room and 40 cm headset clearance tests in boombox-run.test.js.
- school.js normalises five distinct local GLBs (2, 5, 3, 6, 4). models.js gives the
  smaller butterfly a separate transform. Twenty passes, 19 dodges. Hold left at 88/88.75.
  Preserve per-eye clipping, 0x80, shared SDK geometry and textures and spatial audio lanes.
- lagoon.js, garden.js and bay.js share one reef. swimming.js drives the currents.
  scenes.js owns encounter timing, pursuit and freeze tolerance. deep.js reuses swimmers.js
  actors. Positive progress closes the gap to the retreating shark. Keep the tail behind glass.
- audio.js schedules existing dive, water and trimmed Bop clips. assets/freeze.ogg is a
  temporary offline eSpeak NG voice at beat 322. Duck the scene, leave speech audible.
  groove.js supplies responsive pops. OCEAN-COMMOTION-CUES.md lists all timing and music gaps.
- PLAY-REVIEW.md covers Quest access, dev and ocean-preview section URLs, and the dev
  control window.__play().state.seek(161). Production always starts at zero.

## Checks and next tasks

- 46 focused tests and 749 repository tests passed. Full and 500 ms delayed movements
  reached 120/120 at four heights. Reduced movements reached 118–120. Resting hands
  reached two and lost hands zero. Chromium decoded and rendered the freeze cue in the mix.
- Chromium reached replay after one watch-only run and two scripted 120/120 runs.
  Exit resource counts stayed level across seven re-entries. IWER Quest 3 started by
  palm, visited all twelve sections with seeks, reached replay and returned home cleanly.
  The first 230 s seek timed out. Starting the finale check at 221 s fixed the test.
- Check real palm occlusion, height, double-pass depth, stereo audio, timing of the calls,
  chase readability and sustained 72/90 Hz on Quest 3. Desktop emulation cannot verify them.
- Integrate the owner's final master and optional catch invitation. Recheck voice spacing
  and the gesture window after the final chorus.
