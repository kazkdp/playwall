# Bop’s Adventures · Swim, Swim, Zoom! | Quest 3 play check

Open [PlayWall](https://kazkdp.github.io/playwall/) in Quest Browser. Reload an old tab.
An adult should set the wall in clear space. Begin seated. Choose **Bop’s Adventures** on the main wall. Touch the single ocean
bubble labelled **Swim, Swim, Zoom!** and high-five Bop. There is no need to walk, touch the physical wall or jump. Pull the existing
home ring once for the bubbles, twice for the main wall. Stop if a pass or reach feels too close.

## One complete run

Use the [recording and movement map](SWIM-SWIM-ZOOM.md). Test once with no interaction
after the initial high-five. Both rescues must resolve and the full recording must finish.
On a second pass, try these checks.

- Use small hand motions in the first chorus. Extend either arm gently and check the rings
  light up. Vary your pace and watch the sand and coral speed up and coast. Catch a golden star by sweeping a hand or fingertip across it.
- Let Bop show the pop. Rescue the yellow fish with a fingertip and Bop with the opposite palm.
  Look for a new bubble each second in all three streams. Check the real
  glove is visible before and after the floating miniature returns to his original position.
- Lean with Bop through four passes, holding one lean for the two yellow fish.
- Wait for Bop to dip under a red fish. Follow with a small nod. Lean away from the
  blue fish. Try sitting still. Each passing fish should clear the headset either way.
- Swim for several seconds, then let the shark catch up. Bop should be facing the reef.
- After the shark, watch Bop demonstrate a block. Hold one palm in the path of the ink.
  The blob should rebound and make the crab wobble.
- Freeze for the whale. Check the eye, slipping earcup and the jet of bubbles during the
  sneeze. Free Bop and follow the last stars into the bubble tunnel.
- Return the last high-five and hold still. Only a fresh tap after withdrawing should replay.

## Development access

Use Node 22.12+, `npm ci` and `npm run dev:runtime`. Use the trusted HTTPS address printed
by Vite on the same network. A static test host can serve `npm run build -- --mode ocean-preview`.
The ordinary production build ignores section queries and excludes the seek control.

Append `?ocean=whale`, for example, to the preview root, enter PlayWall and choose Bop’s Adventures, then Swim, Swim, Zoom!
Accept the invitation to start there. Playback continues through the remaining sections.
Each replay uses the same starting point. The following names are valid.

| Start | Query value | Start | Query value |
| --- | --- | --- | --- |
| 0:00 | intro or full | 2:16 | crossing |
| 0:12 | chorus1 | 2:24 | deep |
| 0:28 | swim | 2:40 | shark |
| 0:52 | bubbles | 3:00 | crab |
| 1:08 | current | 3:16 | whale |
| 1:24 | stream | 3:32 | combination |
| 1:32 | fish | 3:48 | finalchorus |
| 1:52 | chorus2 | 4:20 | finale |

On Vite dev, use `window.__play().state.seek(167)` during playback to seek
to an absolute second. This clears prior contacts and movement history. Seek a few seconds
early to exercise the lead-in.
The shared readout is on by default. Use `?debug=0` to hide it.

## Hardware checks still needed

- Compare child, seated and standing views. Look down to confirm the boots are planted
  and the guide remains easy to follow on a short wall. Confirm the mask fits real palms.
- Lose hand tracking and restore it. Open a system overlay mid-action. No phantom hits,
  doubled lines or time jumps should follow.
- Check stereo clipping at the pane, especially the fins and nose. Compare both lean
  directions in short and deep rooms. Listen for the rush to travel behind the shoulder.
- Exit during a pass, chase, sneeze and finale. Re-enter and check for stale sound or actors.
- Use the shared diagnostics for 72 and 90 Hz runs, including the first shark reveal,
  the sneeze and sustained replays. Desktop rendering cannot establish headset performance.
