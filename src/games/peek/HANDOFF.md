# PEEK! · Step 2, Moonrise and Cloud Sea

Game folder only, order 224. Kas approved First Snow, Palm Cay, Coral Garden, Firefly Hollow and Toadstool Wood. Stop after publishing these two worlds for the next Quest test.

## The game
- After opened(), Peek flies in, says hello and vanishes. No eye covering, countdown, clues from closed gates, trail, sparks, seals, home or hat.
- game.js runs one 120 s game. The clock pauses for voice, lost tracking, and when no safe opening fits. A tag scores one, then Peek talks and hides again.
- hunt.js asks for four gates, then five after the first tag. The first 120 s game cycles Moonrise, Cloud Sea, Firefly Hollow, Toadstool Wood, First Snow, Palm Cay and Coral Garden. Advance by the number of gates that fit each hide. Shuffle gate positions and pick the target and spot independently.
- With four then five gates, all seven finished worlds are available across the first two hides. Tagging to replay restores the previous mix with Moonrise, Cloud Sea and First Snow first in line. Reopening PEEK! starts the seven-world cycle again.
- Only a small ear tip appears in the open world. Push a cover, withdraw and tag him. The covers and reveal persist across visits. Closed visited gates dim equally.
- A quarter of reveals attempt a short flutter in the room. Skip it if the scanned reach is blocked. No need to chase. After 6 s or if out of reach he giggles and hides again without changing the score.
- watch.js places one pocket watch to the right at each hide. Time up brings it under Peek with finds and best (localStorage, session fallback). Tag him to play again.

## Locked contracts
- placement.js reads labelled furniture, planes, mesh clutter and wall edges. Rescan for each hide. Prefer new positions. Keep the full width off furniture and 1 m from scanned walls. If boxed in, pause and retry. An unscanned room cannot guarantee obstacle clearance.
- Keep choose() and crossing(), the 30 cm lean cap, 27 cm recess and fracture.js stencil bit 0x80. No new core or SDK capability.
- search.js uses PlayWall's tracked tips, palms and select edges because the covers move in a stencil and aren't free grabs. Targets are at x ±22.5 or 0, y −19.5, z −21.5 cm relative to the landscape. Tag depth 28.8 cm. Compact windows have no recess. Reach or pinch to open, then reach again or pinch to push and tag.
- scenery.js and shapes.js draw a single dome and one vertex-colour batch for the open world. Parts 1–3 are covers and 6 is the ear. Keep cover bounds and tips aligned with the reach tests.
- snow.js keeps the spruce, parcel, igloo and sneezing snowman. The three unfinished worlds use shared temporary props and a tumbling visitor.
- palm.js builds Palm Cay. Push the striped pail or pineapple, or lift the sandcastle. A crab juggles a coconut. Little crabs scuttle on the scanned floor.
- coral.js builds Coral Garden. Push the anemone or scallop, or lift the sea chest. A whale calf blows bubbles and sometimes rolls. Striped fish swim out.
- tide.js animates the two surprises and plays short effects only inside an open visit. The variant changes on re-entry regardless of Peek. No new voice recordings needed for this pair.
- hollow.js builds Firefly Hollow. Push the moonbells or fiddleheads, or lift the lantern. A firefly lands on a frog's nose and the frog blows it away. More fireflies drift into the room below eye level.
- wood.js builds Toadstool Wood. Push the acorn or berry basket, or lift the scarlet toadstool. A snail bounces on a mushroom. Little mushrooms sprout on the scanned floor and autumn leaves fall.
- woodland.js animates the frog and snail in the scenery batch. Parts 4 and 7–10 include the visitor, moving features and scenery. Short effects only run during a visit. No extra voice lines for this pair.
- moon.js builds Moonrise. Push the crystals or space helmet, or lift the rocket. A robot tosses and catches its head in low gravity. Ringed planets and little rocks drift out.
- cloud.js builds Cloud Sea. Push the striped balloon or windmill, or lift the rainbow cloud. A gust blows a lamb’s fleece into a ring and back again. Paper planes and feathers drift out.
- sky.js runs both tricks on the open visit clock. Parts 4, 7 and 8 animate the robot, 4 and 7 animate the lamb, 10 moves the distant balloons and 11–22 move the fleece. No extra voice lines for this pair.
- spill.js clears room effects when the portal closes. One instanced draw for the active species, plus the shared particle pool. Keep instanced objects at least 44 cm from the eyes at their centres. The new sky flecks use the same clearance.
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
- Kas on Quest 3 — check all six covers, ear visibility from a child's height, pinch in small windows, repeat surprises, planet and plane clearance and frame rate.
- After approval only, finish the remaining three worlds (Buttercup Hill, Painted Mesa and Crown Keep).
