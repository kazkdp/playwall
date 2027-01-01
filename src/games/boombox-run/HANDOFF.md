# Boombox Run · Ocean Commotion

The main wall plays one continuous 232 s adventure. Keep the untimed invitation and replay.
The adventure works seated, standing, with one hand or by watching. No score or locomotion.

## Contracts and active files

- Room game, order 261. Keep the camera, wall and floor locked. Wall-local +Z faces the room.
  In game.js Bop stands on floorY on the sightline to the usable wall centre, 56.6–60.8 cm
  tall. Capture the anchor once. Recalibrate the player's reach at each start.
- hero.js, helmet.js and backpack.js retain the skinned guide and dual sleeve banks.
  poses.js plants the loaded boot and solves the glove in the moving waist frame.
- palms.js samples the displayed pad after posing. score.js sweeps tracked palms or grips
  against that moving face because a fixed poke target cannot follow the extending glove.
  Press, compress, rebound and latch until withdrawal. A distant wave starts without a slap.
  Never dispose SDK hand resources borrowed for the passthrough mask.
- chart.js owns the 464 beats at 120 BPM, 12 sections, actions, calls and optional tempo map.
  transport.js follows AudioContext time and handles pause, resume and seeking. The only
  finale is at 220–232 s. The last slap from 228 s celebrates without restarting the clock.
- groove.js scores bubble pops. swimming.js measures strokes and the two-hand response.
  lagoon.js, garden.js, wake.js and bay.js handle reef travel, the ravine and the portal.
  Keep per-eye clipping and stencil bit 0x80. models.js reuses the two bundled fish.
- encounters.js and score.js clear animated fish against posed joints, sleeves and a
  40 cm headset margin. Preserve lean and safe-side handedness on all four passes.
- scenes.js defines local shark and whale beats. deep.js reuses the swimmers.js actors,
  arch and sneeze effects. The shark stays behind glass. Both freeze outcomes rejoin.
- audio.js reuses dive.ogg through 56 s and its refrain for the two returns. Water, voice
  and effects carry the remaining scenes. No legacy 64 s ending. Keep effects responsive.
- See OCEAN-COMMOTION-CUES.md for timing, available voices and replacing the edit.
  PLAY-REVIEW.md covers Quest access and per-section rehearsal. Dev and ocean-preview
  accept ?ocean=whale etc. Dev supports window.__play().state.seek(167) while playing.

## Checks and next work

- 43 game tests and 746 repository tests passed. Production build passed.
- Quest 3 IWER used a programmatic palm from the hub, section seeks, replay, exit
  and re-entry. No frame errors. Chromium WebGL with controlled time covered all 12
  sections three times, including watch-only, held and missed final contacts, and mid-run
  exits. Sampled resource counts stayed level. These are desktop checks.
- Simulated full reaches and delays up to 500 ms hit 28/28 in four layouts. Tracking
  absent gave 0/28. Replay adds two safe-side targets. Check these with real hands.
- Next, check stereo passes, nose, palm cutout, seated reach and sustained 72/90 Hz on Quest.
- Record the shark warning and freeze instruction. Integrate the owner's final master and
  recheck measured downbeats, voice spacing and the final tail on hardware.
