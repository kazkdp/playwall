# Ocean Commotion | Quest 3 play check

Open [PlayWall](https://kazkdp.github.io/playwall/) in Quest Browser. Reload an old tab.
An adult should set the wall in clear space. Choose **Boombox Run** on the main wall and
begin seated. There is no need to walk, touch the physical wall or jump. Pull the existing
home ring to leave. Stop if a pass or reach feels too close.

## One complete run

| Time | Try | Check |
| --- | --- | --- |
| Before the clock | Let Bop extend into a resting hand. Then withdraw and tap the visible pad. On other runs use a curved reach, a quick tap during extension, the opposite palm or a distant wave. | No start from rest. Look for face contact, hand outline, small gold ripple, sound, wrist compression and release. A wave has no slap. |
| 0:00–0:12 | Raise just one hand. Curl the fingers. | Bop responds, then notices the clownfish, misses and beckons. Boots stay on the floor. |
| 0:12–0:36 | Follow two rounds of sway left, right, swim, bounce twice and open wide. | Speaker cones, shoals and light follow the phrase. No stepping. |
| 0:36–0:56 | Alternate small strokes and then pull both palms together. | Each shoal answers its own side. Listen for the centred splash and watch the arch move past. |
| 0:56–1:20 | Tap one large bubble, alternate sides, climb, trace the arc, spread both hands and drum. Try delayed touches and a single fingertip. | The film ruptures at contact. Missed bubbles drift up and out. No ending at 1:04. |
| 1:20–1:36 | Lean left, then right. Try staying still next run. | Both fish clear the guide and headset. Listen behind each shoulder. The second pass offers two bubbles to the right. On replay the first adds two to the left. |
| 1:36–2:00 | Repeat the first chorus. | The returning phrase continues through 1:42. The sweeps have bubble pairs. |
| 2:00–2:16 | Sweep a hand slowly as Bop does. | Coral and jellyfish light up. The fish scatter before the fin. |
| 2:16–2:36 | Compare steady strokes with rest. | Swimming opens a gap. The shark stays behind the glass, wedges itself in the arch at 2:34 and wobbles free of view. |
| 2:36–2:52 | Watch the shadow and closed eye. Freeze at 2:42. Move a hand during inspection on another run. | Check eye contact, the nose from both eyes, Bop's slipping earcup and the sneeze at 2:50. Both paths finish together. |
| 2:52–3:16 | Tap the trail. Lean left and reach left, then right and right. Make a broad stroke. | One direction at a time. The reef brightens into the last refrain. |
| 3:16–3:40 | Repeat the two familiar phrases. | Find the clownfish and the whale wearing matching headphones. |
| 3:40–3:52 | Watch for the bump. Tap the last glove after 3:48 and hold it through the ending. | The slap celebrates once. No auto-replay. Also try missing it. |
| After 3:52 | Withdraw the hand and reach again or wave from a distance. | A fresh 3:52 run begins. Wait without acting and check that the ending still arrives. |

The current edit uses excerpts and water effects. The owner's final recording and two spoken
cues are pending. See [OCEAN-COMMOTION-CUES.md](OCEAN-COMMOTION-CUES.md).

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
early to exercise the lead-in. The optional `bopCue` comparison is dev-only.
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
