# Ocean Commotion • Quest 3 play check

Open [PlayWall](https://kazkdp.github.io/playwall/) in Quest Browser.
The dive runs for 64 seconds. The shark follows at 1:04 and the whale at 1:22.
Replay opens after the whale retreats at 1:42.
Choose a clear space, set the wall with an adult, enter PlayWall and open **Boombox Run**.
No movement requires walking, jumping or touching a real wall. Begin seated.
Give the offered glove a gentle tap with either hand or wave side to side.
Use the same gesture at the end to replay. Pull the home ring at any point to leave.

## Development links

Each query goes at the end of the preview root URL, before opening PlayWall.
The default production build ignores the queries. There is no scene menu.

| Query | What plays | Duration |
| --- | --- | --- |
| None | Dive, shark and whale | 102 s |
| `?ocean=dive` | The existing song with revised encounters | 64 s |
| `?ocean=whale` | Whale only | 20 s |
| `?ocean=shark` | Shark only | 18 s |
| `?ocean=dive-whale` | Song then whale | 84 s |
| `?ocean=dive-shark` | Song then shark | 82 s |
| `?ocean=tour` | Song, shark and whale in that order | 102 s |

To reproduce from the repository, use branch `main`, Node 22.12+ and
`npm ci`. Run `npm run dev:runtime` and use the trusted HTTPS network address shown by Vite
on a headset on the same network. A static HTTPS host can use the output of
`npm run build -- --mode ocean-preview` instead. Use a secure origin that permits immersive AR.
The shared PlayWall performance readout appears by default. Use `?debug=0` to hide it.

## First song

| When | Try | Look and listen for |
| --- | --- | --- |
| Before the song | Look around, wait for the small fish, then slowly press the glove. Replay with a faster tap and the other palm. | Bop stays centred at floor height. The extended palm stays reachable without leaning down. Check the real hand outline, impact ring, sound, recoil and return. |
| 0–16 s | Lift one hand and curl the fingers. Rest the other hand. | Bop copies each hand independently, with the boots on the floor. |
| 16–32 s | Try one stroke per side, both palms together, then rest. | The two shoals and bubble trails answer the matching side. A double stroke has one centred sound. |
| 35–46 s | Push, reach left then right, climb the stairs, sweep the rainbow, open both hands and drum. | Direct touch responds immediately. The staircase, arc and pair each finish differently. |
| 48–55 s | Lean a little left when the clownfish approaches. | Bop sees the fish, checks back, braces and makes room. Follow the fish from the glass past Bop to the right shoulder. |
| 55–61 s | Lean a little right and pop the two bubbles. | Check the tang's fins, Bop's helmet and the guiding glove together. Neither bubble should hide behind Bop. |
| 61–64 s | Keep watching as the shark arrives. | No second start gesture. On replay the first fish also brings two safe-side bubbles. |

## New sections

Times below are relative to the start of each encounter.

- **Whale**. Watch for the shadow and tail, the sleeping face, then the opening eye at about 7.5 s.
  Freeze with Bop. Watch which way the eye turns and what happens to his headphone.
  Try again with a gentle hand movement during inspection. Both takes end in a bubble sneeze.
  Check the nose at the glass from both eyes, especially in a short room.
- **Shark**. Find the dorsal fin, then swim with Bop. Compare stillness with steady two-handed
  strokes between 5 and 13 s. Watch the current and distance to the shark. The shark gets
  stuck at the arch and Bop escapes either way.

## Comfort and recovery

- Check seated and standing reach, comfortable downward view, small and large wall placements,
  and how easily a child understands the gestures without a spoken freeze line.
- Move a hand out of tracking during the invitation, then bring it back. Try a system overlay
  during each encounter. Check for phantom taps, doubled speech or a jump in the timeline.
- Stop if a pass feels too close. Try leaving during a crossing and at the whale's nose.
  Open another game and return. Check the room for stale hands, actors or sound.
- Check sustained 72 and 90 Hz on the real device, especially the paired pops, water trails,
  shark arch and whale sneeze. Emulation and mono captures cannot establish stereo comfort.
