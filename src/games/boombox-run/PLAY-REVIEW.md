# Ocean Commotion | Quest 3 play check

Open [PlayWall](https://kazkdp.github.io/playwall/) in Quest Browser. Reload an old tab.
An adult should set the wall in clear space. Choose **Boombox Run** on the main wall and
begin seated. There is no need to walk, touch the physical wall or jump. Pull the existing
home ring to leave. Stop if a pass or reach feels too close.

## One complete run

| Time | Try | Check |
| --- | --- | --- |
| Before the clock | Wave well away from Bop. Leave a palm still, withdraw and tap the visible pad. Try a curved approach and either hand. | Only deliberate contact starts the run. Listen for the short high-five request, slap and sparkle. |
| 0:00–0:12 | Reach left at 2, right at 4, left three times then right three times. | Bop turns straight to play. The golden arrow and spoken side match his glove. |
| 0:12–0:36 | Three left, three right, four strokes. Repeat. | No fish in phrase one. Blue tang passes right at 26.5 and yellow butterfly passes left at 30.5 while the bubbles stay on the safe side. |
| 0:36–0:56 | Alternate small strokes, sweep left, swim under the arch, sweep right and pull both arms twice. | The two five-bubble curves respond to a continuous sweep. |
| 0:56–1:20 | Sweep through six left and six right. Drum alternately. Take the wall of eight in reverse order. | Test palm, fingertip, two hands together, half-size movement and late touches. Resting hands should leave most of a chain intact. |
| 1:20–1:36 | Lean L, R, L, R, L. Stay left for both yellow fish at 88 and 88.75. Try staying still next time. | Six fish, five arrows. Check both yellow fish stay visible together. Check shoulder audio, separation from Bop and headset clearance. |
| 1:36–2:00 | Repeat the chorus. | All four triples have a fish on the opposite side. |
| 2:00–2:16 | Sweep through each glowing trail. | Watch the response travel along the reef. Find the fin. |
| 2:16–2:36 | Follow the shark. Swim for five seconds with one hand, then rest. | The shark turns away, grows closer with effort and pulls ahead at rest. Check the arch squeeze and sideways release. |
| 2:36–2:52 | Listen at 2:41 and hold still. Move a hand after 2:43 on the next run. | Bop says “Freeze!” over hushed water. Watch his mouth, the waking eye, nose, slipping earcup and sneeze. |
| 2:52–3:16 | Pop eight sneeze bubbles in any order, then reach R, L, R, L and open both arms. | Each group has three bubbles and one fish. Try ignoring everything on replay. |
| 3:16–3:40 | Repeat both phrases. | Check the headphone whale, four passes and twelve targets stay readable together. |
| 3:40–3:52 | Clear the last eight. Tap after 3:48 and hold through the ending. | Contact celebrates once. Missing the glove also completes the adventure. |
| After 3:52 | Wave, withdraw and high-five again. | Wait indefinitely until a fresh tap. Check the replay has the same timing and counts. |

The stereo game edit plays continuously. Check that the shark lyric meets the crossing at
2:16 and that the sung sneeze response follows the burst at 2:52. The freeze voice is temporary.
See [OCEAN-COMMOTION-CUES.md](OCEAN-COMMOTION-CUES.md) for every opportunity.

## Development access

Use Node 22.12+, `npm ci` and `npm run dev:runtime`. Use the trusted HTTPS address printed
by Vite on the same network. A static test host can serve `npm run build -- --mode ocean-preview`.
The ordinary production build ignores section queries and excludes the seek control.

Append `?ocean=whale`, for example, to the preview root, enter PlayWall and open Boombox Run.
Accept the invitation to start there. Playback continues through the remaining sections.
Each replay uses the same starting point. The following names are valid.

| Start | Query value | Start | Query value |
| --- | --- | --- | --- |
| 0:00 | intro or full | 2:00 | deep |
| 0:12 | chorus1 | 2:16 | shark |
| 0:36 | swim | 2:36 | whale |
| 0:56 | bubbles | 2:52 | combination |
| 1:20 | fish | 3:16 | finalchorus |
| 1:36 | chorus2 | 3:40 | finale |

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
