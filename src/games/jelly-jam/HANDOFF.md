# Jelly Jam • Stage Dive

PlayWall's jelly-jam portal, order 180. Play and Free Play buttons at the foot of the stage. Menu at upper left returns to this choice and ends the current show. The shared pull ring leaves Jelly Jam.

## Stage Dive

- Play starts First flight. Tap the singer under the baby, or tap the baby itself. A hand demonstrates and the front row fills one passenger at a time. A press counts once regardless of depth. Lift to repeat.
- First two arrivals always give a star. Then tap with the star in the middle of the rail for a perfect bounce and a chain. A wrong singer keeps the baby and resets the chain. The big baby needs a second bounce on the same singer.
- A show has six seats. First flight, Double trouble and Star parade have 10, 17 and 23 successful bounces respectively. Some later landings require gold timing. Two misses widen and then hold the gate open. Helped landings count for the base 100 points.
- The last six successful bounces seed the concert. Results offer Next show (New tour on the last act) and Replay. Rematches can mirror the later routes. Best points and chains per act are local only.

## Free Play

- Tap or press Bumbo (purple bass), Wiggle (turquoise lead) and Pip (orange high voice). Lowering a hand or pushing into the front bends pitch. Controller contact and trigger rays work too.
- Stroke for a trill. Tickle Pip to make him roll, or squeeze both cheeks. Rock Bumbo slowly from side to side to hear him snore. Pat his beanie to spin it.
- Pinch or hold the trigger near the hat to pull it down or lift Bumbo. Stretch Wiggle's curl, high-five an arm or grab both arms to dance. Release to let go.
- Tap the red crank or turn it in a circle. The gold music box cycles Classic, Jazz, Disco, Opera and Dreams. Each changes the voices, arrangement, movement and lighting.
- Hold any two for 0.48 seconds to invite the third. After 0.75 seconds of quiet, two taps echo. Three distinct beats trigger the Encore. Four fast beats make them dance.
- Play With Me starts after a short pause. Follow Bumbo, Bumbo, Pip. The lights show the sequence again. Answer in order at your own pace to extend it up to six taps. Improvise to go back to free play.
- Keep tapping for at least 16 seconds with no gap over 2.6 seconds, then lift both hands. The big concert reprises the last motif and ends with a rainbow chord, a giggling puddle and a rebound. A fresh touch takes priority.
- Look for the fourth jelly, baby, hiccups, imitation, hat games, voice swaps and party. Unseen surprises get priority on a return visit.

## Implementation

- index.js is the lazy hub preview. game.js owns game lifetime, shared sound and passthrough hand copies. The group and ordinary mesh resources belong to PlayWall. Dispose ECS proxies, instancing buffers and sound on exit.
- dive.js owns stage placement, routes, single-contact rules, score and playwall.jelly-jam.dive.v1 records. One stage unit is singer spacing, positive Z points into the room. signs.js pairs fixed IWSDK PokeInteractable targets with separate animated buttons. dive-input.js also supports controller rays, contacts already inside and the same target across singer, timing rail and passenger.
- passengers.js draws the seat row, squash, free flight and audience. choreography.js drives the cast and arranged concert only outside Free Play. ensemble.js clears existing voice ownership on screen changes.
- play.js and hands.js use PlayWall's filtered SDK joints and select state for continuous deformation and two-handed props. invitation.js, concert.js, encore.js and antics.js run the original Free Play responses. styles.js saves bounded preferences and discovery names on exit under playwall.jelly-jam.v1. No recording, microphone or analytics.
- singers.js and sugar.js handle the cast. stage.js, curtains.js, notes.js, music-box.js and guests.js draw the theatre. voices.js, spatial.js and pit.js own the synthesis and backing layers. speech.js decodes cues.wav, five local English Flite slt synth renders pitch-shifted with FFmpeg. Visual cues stay active if audio is unavailable.

## Verification

- 42 Jelly Jam tests passed. The IWER emulator passed controller Free Play and crank, wrong tap, first act, concert, next show, tracked hand menu and bounce, exit and restored record. No Quest hardware results yet.
- WebGL rendered three acts and Free Play. Eight create/dispose cycles returned geometry, texture, program and emitter counts to zero. Offline audio rendered the five cues, play and concert with silence after exit. Thirty simulated minutes per wall size completed 38 shows per run.
- Quest checks pending. Watch uncoached first taps, comfort reaching Menu, speech clarity, HUD placement and sustained frame rate. No changes to the core wall.
