# Boombox Run · Ocean Commotion

Branch `feat/ocean-companions` starts from `f3fc6e5`, including the last Quest-tested
version `df12474`. Kas's headset feedback supersedes the hovering, offset placement
and air high five. Kas authorised the complete adventure on the main PlayWall.

## Contracts

- Main wall room game, order 261. Lock the wall, camera and room alignment.
  Adventure actions are the choreography. No scoring, compulsory routines or stepping.
- `game.js` anchors Bop once on the sightline to the usable wall centre at floorY.
  The factor is 1.25 times the previous placement curve, about 56.6–60.8 cm tall.
  Each start captures neutral reach again without moving the robot. Wall-local +Z enters the room.
- `score.js` handles reach, swept contact, waves, lean and deformed fish bounds.
  `hero.js` adds two banks of five nested sleeves per arm to the original skinned rig.
  `poses.js` solves the glove pad in the moving waist frame and plants the loaded boot.
  `palms.js` owns the contact ring, press and rebound, and borrows the SDK hand skin for
  a depth-tested passthrough cutout. No SDK materials or skeletons are disposed by the mask.
- Use an actual palm or controller grip for the high five. A wave is a separate start.
  `swimming.js` tracks strokes on both sides, combining close starts into one splash.
  `lagoon.js` animates the matching shoals, travelling current, arc and butterfly response.
- `chart.js` retains the 128-beat, 120 BPM song and measured anchor support.
  `audio.js` uses the unchanged dive, bop and water Ogg assets. AudioContext time drives
  `transport.js`, including pause, resume, replay and the independent scene clocks.
- `encounters.js` reuses the clownfish for the opening gag. It checks actual posed joints,
  animated fish capsules and a 40 cm headset margin. `bay.js` keeps 0x80 and per-eye clipping.
  `models.js`, `wake.js`, `garden.js` retain the two fish, meniscus, reef, arch and wreck.
- `scenes.js` holds retimable whale and shark timelines. `deep.js` mounts one actor at a time,
  clears it on transition or exit, and animates bubbles and the rock channel.
  `swimmers.js` uses procedural geometry and deforming shaders. No new external assets.
- Main plays the 64 s dive, 18 s shark and 20 s whale continuously before replay at 102 s.
  Vite dev and `--mode ocean-preview` also accept `?ocean=dive` (song only), `whale`,
  `shark`, `dive-whale`, `dive-shark` or `tour`. See PLAY-REVIEW.md for exact instructions.
  Direct scenes begin with the same invitation. Their foley is temporary. No freeze voice
  was available. The eventual song, arrangement and vocal reservations remain open.

## Checks and next steps

- Both production and ocean-preview builds passed with existing compile warnings.
- Quest 3 IWER with programmatic palms and audio clock seeks started by contact, mirrored,
  popped, passed both fish, replayed by touch and returned home with no frame errors.
- A separate 72 Hz scripted WebGL run got 15 then 17 contacts and both leans per run.
  Watch-only replay completed and a mid-pass exit released the sole backing track.
- Four 72 Hz simulated layouts gave 2/15 still, 2/17 with lateral
  oscillation, 15/15 at 56% and full movement, 0/15 without tracking and 17/17 on replay.
- Chromium WebGL exercised each preview twice, an early exit and both freeze outcomes.
  Captures use a neutral room and scripted inputs. No physical headset result for this branch.
- Check high-five hand alignment, stereo fish and nose clearance, seated readability,
  72–90 Hz, and whether the whale and shark cues are understood on Quest 3.
- Check both automatic transitions on Quest, then replay after the whale retreats.
