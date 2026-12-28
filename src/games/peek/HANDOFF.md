# PEEK! · Step 1 on top of PR #238

Game folder only, order 224. Stop here for Kas to test on Quest. Step 2 needs his approval.

## The game
- After opened(), Peek flies in, says hello and vanishes. No eye covering, countdown, clues from closed gates, trail, sparks, seals, home or hat.
- game.js runs one 120 s game. The clock pauses for voice, lost tracking, and when no safe opening fits. A tag scores one, then Peek talks and hides again.
- hunt.js asks for four gates, then five after the first tag. First Snow is in every set for testing. The target portal and one of three spots are picked independently each hide. Worlds can repeat.
- Only a small ear tip appears in the open world. Push a cover, withdraw and tag him. The covers and reveal persist across visits. Closed visited gates dim equally.
- A quarter of reveals attempt a short flutter in the room. Skip it if the scanned reach is blocked. No need to chase. After 6 s or if out of reach he giggles and hides again without changing the score.
- watch.js places one pocket watch to the right at each hide. Time up brings it under Peek with finds and best (localStorage, session fallback). Tag him to play again.

## Locked contracts
- placement.js reads labelled furniture, planes, mesh clutter and wall edges. Rescan for each hide. Prefer new positions. Keep the full width off furniture and 1 m from scanned walls. If boxed in, pause and retry. An unscanned room cannot guarantee obstacle clearance.
- Keep choose() and crossing(), the 30 cm lean cap, 27 cm recess and fracture.js stencil bit 0x80. No new core or SDK capability.
- search.js uses PlayWall's tracked tips, palms and select edges because the covers move in a stencil and aren't free grabs. Targets are at x ±22.5 or 0, y −19.5, z −21.5 cm relative to the landscape. Tag depth 28.8 cm. Compact windows have no recess. Reach or pinch to open, then reach again or pinch to push and tag.
- scenery.js draws one dome and one batched landscape. snow.js adds the spruce, parcel, igloo and sneezing snowman. The other nine worlds have shared temporary props and a tumbling visitor. spill.js draws one pool only while open, excluding the face.
- aviator.js, aviator-paint.js and peek.js keep the Ear-Flyer skin, rig, expression atlas and wrist target.

## Voice for Claude
Keep Leda pitched up 16% and the existing peek-voice.ogg. sound.js follows the player for ready and nope. No hide or call segments, only again takes 1 and 3. Check every recording before adding offsets to lines.js.
New cues use his squeak until recorded. Keep them short and friendly.
- Flutter launch — “Catch me right here!”
- Flutter timeout — “Hee hee! I'll hide again!”
- Finish — “Look how many you found! Tag me to play again!”
- New best — “Your best yet! Tag me to play again!”
Keep both numbers on the watch. No spoken number bank is needed.

## Checks and next steps
- Run node --test src/games/peek/*.test.js, npm run build and npm test before publishing. portal.test.js uses IWER stereo and an emulated fingertip.
- Kas on Quest 3 — test a child's reach, compact pinch, room clearance, flutter, floor snow, speech direction and level, watch readability, replay, tracking recovery and frame rate.
- After approval only, finish the remaining nine worlds in groups of two or three.
