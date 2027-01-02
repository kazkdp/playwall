# Boombox Run · Swim, Swim, Zoom!

Main wall room game, order 261. One continuous MR session. Use the existing invitation
and home ring. No scores, directional arrows or repeated verbal coaching.

## Active game

- See SWIM-SWIM-ZOOM.md for the master, movement windows, exact Bop calls and story.
  PLAY-REVIEW.md has the Quest checks, preview queries and dev seek.
- chart.js owns 464 beats, 120 BPM, twelve sections, 232 seconds. Local section offsets
  use beats. transport.js runs on AudioContext time. No activity gates the recording.
- audio.js plays the owner's swim-swim-zoom.ogg in order. bop-zoom.ogg holds nine
  Sound voice clips, including the off-clock invitation. Water, pops and passing rushes
  stay separate. Leave the natural silence after Freeze alone.
- Wall-local +Z enters the room. game.js anchors Bop at floorY, 56.6–60.8 cm tall.
  The temporary bubble miniature returns to this anchor. Never move the locked wall.
- hero.js, helmet.js and backpack.js are the original skinned rig. poses.js has symmetric
  pulls, a long glide, copycat flapping, circles, four leans and a half-time last zoom.
  Bop faces the player except during dodges and the shark and whale encounters.
- palms.js samples the displayed glove. score.js sweeps a real palm or controller grip.
  Slap to start, celebrate from 228 seconds, release and tap again to replay.
- encounters.js reuses the spare butterfly as the copycat. Rescue it at 56 and Bop at
  184. Both bursts resolve even without touch. Three groups of eight are free play.
  Preserve the shared palm and fingertip latch, headset clearance and per-eye clipping.
- school.js and models.js use five SDK-managed GLBs. Five passes, four leans. The pair
  at 90 and 91 seconds uses two distinct transforms and one warning.
- bay.js, garden.js and lagoon.js share the reef. swimming.js handles gentle motion.
  scenes.js, deep.js and swimmers.js handle the pursuit, whale and final swim.
  More swimming puts the shark farther behind. Keep the nose and tail behind glass.

## Verification

- 46 game tests. Simulated full, reduced, delayed and untracked movements at four heights.
  Chromium rendered the full mix with five pauses and sample-aligned restarts.
- Scripted watch-only and active runs through replay. IWER Quest 3 palm start,
  twelve sections via seeks, replay, re-entry and return to menu.
- Check the mix, gesture comfort, copycat response, stereo separation and sustained
  performance on a physical Quest. Desktop tests cannot establish hardware performance.
