# Swim, Swim, Zoom! | Quest 3 play check

Open [PlayWall](https://kazkdp.github.io/playwall/) in Quest Browser. Reload an old tab.
An adult should set the wall in clear space. Choose **Boombox Run** on the main wall and
begin seated. There is no need to walk, touch the physical wall or jump. Pull the existing
home ring to leave. Stop if a pass or reach feels too close.

## One complete run

Use the [recording and movement map](SWIM-SWIM-ZOOM.md). Test once with no interaction
after the initial high-five. Both rescues must resolve and the full recording must finish.
On a second pass, try these checks.

- Use small hand motions in the first chorus. Extend either arm gently and check the rings
  light up. Catch a golden star by sweeping a hand or fingertip across it.
- Let Bop show the pop. Rescue the yellow fish with a fingertip and Bop with the opposite palm.
  Try the free bubbles in either order and sweep through the two arcs. Check the real
  glove is visible before and after the floating miniature returns to his original position.
- Lean with Bop through four passes, holding one lean for the two yellow fish.
- Wait for Bop to duck first. Dip a few centimetres under the beams and check for green.
  Lean away from a swinging buoy. Try one pass sitting still. The trip should continue.
- Swim for several seconds, then let the shark catch up. Freeze when Bop asks.
  Check the eye, slipping earcup and the jet of bubbles during the sneeze.
- Hold one palm in the path of the ink. The blob should rebound and make the crab wobble.
  Check the same response in the final chorus. Follow the last stars into the bubble tunnel.
- Return the last high-five and hold still. Only a fresh tap after withdrawing should replay.

## Development access

Use Node 22.12+, `npm ci` and `npm run dev:runtime`. Use the trusted HTTPS address printed
by Vite on the same network. A static test host can serve `npm run build -- --mode ocean-preview`.
The ordinary production build ignores section queries and excludes the seek control.

Append `?ocean=whale`, for example, to the preview root, enter PlayWall and open Boombox Run.
Accept the invitation to start there. Playback continues through the remaining sections.
Each replay uses the same starting point. The following names are valid.

| Start | Query value | Start | Query value |
| --- | --- | --- | --- |
| 0:00 | intro or full | 2:16 | wreck |
| 0:12 | chorus1 | 2:24 | deep |
| 0:28 | swim | 2:40 | shark |
| 0:52 | bubbles | 3:00 | whale |
| 1:08 | current | 3:16 | combination |
| 1:24 | stream | 3:32 | crab |
| 1:32 | fish | 3:48 | finalchorus |
| 1:52 | chorus2 | 4:20 | finale |

The former dive and tour queries play the full run. Dive-shark and dive-whale start at the
named encounter. On Vite dev, use `window.__play().state.seek(167)` during playback to seek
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
