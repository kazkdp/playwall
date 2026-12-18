# Sky Noodle · Entry 2 by ChatGPT

Pip is an original baby cloud dragon. `concept.png` is design art, never loaded in play.
The runtime uses articulated geometry and the painted `horizon.webp` and `kingdoms.webp` sky plates.
All three images were generated for this game. No runtime downloads from third parties.

## How to play

- Offer one open hand. Guide gently and rest the guide in a hoop for a dive. Lift off a palm with a small sweep.
- Turn a steady palm up for a landing. Stroke the forehead with the other index finger.
- Wave, wiggle fingers, draw a circle or heart, hide a hand and bring it back.
- Draw a figure eight or a winding path and pause for Pip to echo it.
- Two open hands start a weave. Bring palms up and together for a nap.
- With controllers move a grip to steer, hold the trigger to perch, hold both to weave.
- Each course has seven hoops. The fourth offers two destinations. Its symbol and colour preview the next kingdom.
- The crown triggers eye contact, a dive, a giant dance and a cloud of stars. Offer a steady palm for the sneeze.
- Opening sky and course rotate across visits. The wall session retains only a randomised starting counter.
- Later flights can bring a pearl, blue or celestial coat, a flower, a second sneeze or a bubble finale.

## Free play

- Stay away from the hoops for about six seconds to see the first invitation. Any invitation can be ignored.
- Guide Pip into butterflies at sunset, connect stars by moonlight, catch cherry blossoms or paint the aurora.
- These bring lanterns, meteors, a petal vortex or spirit dragons. Try matching Pip's demonstration too.
- Help him burst his bubble by touching three little ones. Offer a palm when he brings a treasure.
- Discover the little sibling, rainbow, sleeping guardian, tail chase or temple duet. Let go to see a farewell.

## Integration and constraints

- `index.js` registers room game `sky-noodle` at order 182. Lazy entry `game.js`. Metres, +Z towards player, glass at `room.glassZ`.
- `sky.js` and `landmarks.js` use the 0x80 stencil. `sculpt.js` clips crossing geometry by eye ray. Keep wall and renderer fixed.
- `pip.js`, `face.js`, `portrait.js` and `ribbon.js` animate one face and a 64-link spine. `treasures.js` binds gifts to mouth and palm.
- `flight.js` and `gestures.js` consume PlayWall IWSDK shape, tip and grip data. Continuous paths have no grab/poke target.
- `playtime.js` schedules games and reactions. Preferences last one visit. Tracking loss clears the drawing and cancels activities.
- `magic.js` and `wonders.js` share a bounded effects batch. `paint.js` uses a tail strip. `festival.js` scatters 2,048 instanced motes.
- `song.js` routes the synthesized voice through the SDK listener and PositionalAudio. No audio in prewarm.
- No global settings, listeners, timers, game-owned ECS entities or persistent storage. PlaySystem frees the tree. Game disposes shader textures and audio.

## Verification and next checks

- `npm test` passed 264/264, including 26 Sky Noodle tests and the unique portal order check. `npm run build` passed with Zod annotation, iwsdk-dev sourcemap and chunk warnings.
- Additional simulations completed five minutes of free play on each of 12 layouts at minimum size without accidental passes.
- IWER passed controller perch, petting, palm-up loop, wave, seven passes via alternate twin, festival, sneeze, weave, nap, wake, stars, tracking loss, goodbye and home/reopen/home. Blossom to moonlight, reopened in aurora. No frame errors.
- Two internal views informed revisions. Browser WebGL checks covered all five finales and four kingdom events with zero textures/geometries left after disposal. Audio check stopped 322/322 sources.
- Release review checked all skies and finales after switching to one shared particle quad and sampling only the active skies. WebGL checks found no shader errors and verified the live particle upload ranges.
- Pending on Quest 3 — profile full growth, twins and peak celebration (90 FPS target, 72 minimum goal). Check stereo edges, hand alignment, tracking recovery and comfort across wall sizes.
- Observe first-time players without coaching for discovery, five minutes of voluntary play, repeat interest and vocal balance.
