# Jelly Jam

The choir lives in PlayWall's jelly-jam portal, order 180. It opens immediately and uses the normal pull ring to leave. There are no menus or scores.

## Playing the Grand Finale

- Tap or press Bumbo (purple bass), Wiggle (turquoise lead) and Pip (orange high voice). Lowering a hand or pushing into the front bends pitch. Controller contact and trigger rays work too.
- Stroke for a trill. Tickle Pip to make him roll, or squeeze both cheeks. Rock Bumbo slowly from side to side to hear him snore. Pat his beanie to spin it.
- Pinch or hold the trigger near the hat to pull it down or lift Bumbo. Stretch Wiggle's curl, high-five an arm or grab both arms to dance. Release to let go.
- Tap the red crank or turn it in a circle. The gold music box cycles Classic, Jazz, Disco, Opera and Dreams. Each changes the voices, arrangement, movement and lighting.
- Hold any two for 0.48 seconds to invite the third. After 0.75 seconds of quiet, two taps echo. Three distinct beats trigger the Encore. Four fast beats make them dance.
- Play With Me starts after a short pause. Follow Bumbo, Bumbo, Pip. The lights show the sequence again. Answer in order at your own pace to extend it up to six taps. Improvise to go back to free play.
- Keep tapping for at least 16 seconds with no gap over 2.6 seconds, then lift both hands. The big concert reprises the last motif and ends with a rainbow chord, a giggling puddle and a rebound. A fresh touch takes priority.
- Look for the fourth jelly, baby, hiccups, imitation, hat games, voice swaps and party. Unseen surprises get priority on a return visit.

## Code and lifetime

- index.js owns the hub preview. game.js connects PlayWall, passthrough hand copies, the renderer and disposal. Leave the shared pull ring and group cleanup to PlayWall.
- play.js measures wall-local metres. One stage unit equals singer spacing. Positive Z points into the room. hands.js combines SDK select, pinch and tracked joints. Continuous bend, two independent arm holds and crank angle need the movement beyond a binary poke.
- ensemble.js arbitrates live notes, invitation.js, concert.js, encore.js and antics.js on one clock. Retain at most 12 taps over four seconds, 1.6 seconds of bends per tap. No microphone.
- styles.js saves only five bounded style preferences and discovery names locally on exit under playwall.jelly-jam.v1. Blocked storage is safe. No hand samples or melodies persist.
- singers.js and sugar.js handle faces, jelly and gestures. stage.js, curtains.js, notes.js, music-box.js and guests.js draw the theatre. No external assets, shadow maps, transmission or postprocessing.
- voices.js, spatial.js and pit.js synthesise the three positional voices, instrumental layers and chimes. Stereo fallback uses the shared bus.

## Verification

- 35 Jelly Jam tests and production build passed. Vite reported its existing large chunk advisory.
- IWER passed matching a call, changing all five styles, two-controller harmony, echo, Encore interruption, five emulated fingertips and tickling. The second run passed the hat, curl, high-five, two-arm dance, cheeks, 82-note concert, interrupting the finale, exit, restored style and discovery memory.
- Offline Web Audio rendered all five styles with no clipping in the tested mixes and silence after disposal. Eight WebGL lifecycle runs returned tracked resources to baseline.
- A separate 30-minute simulation covered 1,929 touches and 54 concerts on three wall sizes. The offscreen rainbow frame used 36 draw calls and 46,390 triangles including the wall backdrop.
- Pending on Quest 3. Check sustained frame rate (90 Hz target, 72 Hz minimum), pinch comfort, hand visibility and positional balance. Observe whether a first-time player discovers the invitation and crank without coaching.
