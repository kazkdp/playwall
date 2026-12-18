# Jelly Jam • Stage Dive

The jelly-jam portal, order 180, opens directly into the first act. The shared pull ring leaves Jelly Jam. The music-making mode and its selector were retired after a Quest playtest. No music box, note recording, pattern calls or genre system.

## Playing
- Tap the jelly under the baby or touch the baby. A hand demonstrates. Each press counts once regardless of depth. Lift to repeat. The hat, curl, arms and cheeks still respond to touch.
- The first two passengers always award stars. After that, align the star with the middle of the rail for points and a chain. A wrong jelly keeps the baby and resets the chain. A large baby may need two consecutive bounces on the same jelly.
- Each act has six seats. First flight, Double trouble and Star parade have 10, 17 and 23 successful bounces respectively. Of these, 0, 4 and 6 require the gold timing window. Two misses widen and then hold it open.
- A full row triggers a short celebration. The stage offers Next show (New tour after the last act) and Replay. Rematches can mirror the later routes. Only best points and chains per act persist locally.

## Implementation
- index.js owns the portal preview. game.js owns the game lifetime, shared sound and passthrough hand copies. PlayWall owns the stage group and ordinary mesh resources. Dispose ECS proxies, instancing buffers and sound on exit.
- dive.js owns placement, routes, timing, score and playwall.jelly-jam.dive.v1 records. One stage unit is jelly spacing. Positive Z points into the room. All babies and seats are in front of the glass. A depth-window redesign remains a proposal.
- signs.js uses separate fixed IWSDK PokeInteractable targets for the two result buttons. dive-input.js also supports controller rays, contacts already inside and the same target across character, timing rail and passenger. play.js and hands.js use PlayWall's filtered SDK joints and select for continuous deformation and two-handed props.
- passengers.js draws the seats, flying babies and audience. ensemble.js drives the cast from the dive clock. singers.js and sugar.js handle character visuals. stage.js and curtains.js draw the theatre. effects.js and spatial.js play short effects. speech.js decodes cues.wav, five local Flite slt renders pitch-shifted with FFmpeg.

## Verification
- 20 current Jelly Jam tests. WebGL exercised all acts and replay. Eight open/dispose cycles returned texture, geometry, program and emitter counts to zero. Offline audio rendered all five cues and effects with silence after exit.
- Production build passed. IWER passed direct start, wrong tap, first show, next show, tracked hand relay, exit and restored high score.
- Quest hardware checks still pending for the direct start, first spoken cue during the wall transition, touch comfort and playability.
