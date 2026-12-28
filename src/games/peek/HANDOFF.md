# PEEK! · Quest review of Wood, Moonrise and Cloud Sea

Game folder only, order 224. Test Wood, Moonrise and Cloud Sea together. Ask before baking any GLB.

## The game
- After opened(), Peek flies in, says hello and vanishes. No eye covering, countdown, clues from closed gates, trail, sparks, seals, home or hat.
- game.js runs one 120 s game. The clock pauses for voice, lost tracking, and when no safe opening fits. A tag scores one, then Peek talks and hides again.
- hunt.js asks for four gates, then five after the first tag. The first 120 s game cycles Toadstool Wood, Moonrise, Cloud Sea, Firefly Hollow, First Snow, Palm Cay and Coral Garden. Advance by the number of gates that fit each hide. Shuffle gate positions and pick the target and spot independently.
- With four then five gates, all seven finished worlds are available across the first two hides. Every opening round includes Wood, Moonrise and Cloud Sea when at least three gates fit, including replays. Wood gets priority in smaller spaces. Later replay hides use the usual Moonrise, Cloud Sea and First Snow mix. Reopening PEEK! starts the seven-world cycle again.
- Only a small ear tip appears in the open world. Push a cover, withdraw and tag him. The covers and reveal persist across visits. Closed visited gates dim equally.
- A quarter of reveals attempt a short flutter in the room. Skip it if the scanned reach is blocked. No need to chase. After 6 s or if out of reach he giggles and hides again without changing the score.
- watch.js places one pocket watch to the right at each hide. Time up brings it under Peek with finds and best (localStorage, session fallback). Tag him to play again.

## Locked contracts
- placement.js reads labelled furniture, planes, mesh clutter and wall edges. Rescan for each hide. Prefer new positions. Keep the full width off furniture and 1 m from scanned walls. If boxed in, pause and retry. An unscanned room cannot guarantee obstacle clearance.
- Keep choose() and crossing(), the 30 cm lean cap, 27 cm recess and fracture.js stencil bit 0x80. No new core or SDK capability.
- search.js uses PlayWall's tracked tips, palms and select edges because the covers move in a stencil and aren't free grabs. Targets are at x ±22.5 or 0, y −19.5, z −21.5 cm relative to the landscape. Tag depth 28.8 cm. Compact windows have no recess. Reach or pinch to open, then reach again or pinch to push and tag.
- scenery.js draws the active dome and shapes.js prop batch. Wood, Moonrise and Cloud Sea each add one indexed landscape draw. Parts 1–3 are covers and 6 is the ear. Keep cover bounds and tips aligned with the reach tests.
- snow.js keeps the spruce, parcel, igloo and sneezing snowman. The three unfinished worlds use shared temporary props and a tumbling visitor.
- palm.js builds Palm Cay. Push the striped pail or pineapple, or lift the sandcastle. A crab juggles a coconut. Little crabs scuttle on the scanned floor.
- coral.js builds Coral Garden. Push the anemone or scallop, or lift the sea chest. A whale calf blows bubbles and sometimes rolls. Striped fish swim out.
- tide.js animates the two surprises and plays short effects only inside an open visit. The variant changes on re-entry regardless of Peek. No new voice recordings needed for this pair.
- hollow.js builds Firefly Hollow. Push the moonbells or fiddleheads, or lift the lantern. A firefly lands on a frog's nose and the frog blows it away. More fireflies drift into the room below eye level.
- wood.js builds Toadstool Wood. Push the acorn or berry basket, or lift the scarlet toadstool. Keep all three targets. The ear sits under the basket arch or beside the acorn stem. Floor mushrooms and falling leaves are sparse.
- woodland.js now runs the frog only. Wood has no visit-triggered performance or sounds.
- Wood replaces the shared dome with a procedural sky and an indexed valley mesh. terrain.js batches geometry and generates a noise texture. grove.js builds the ledge, bridge, houses and distant silhouettes. valley.js moves the moth on game time independently of the search. PlayWall disposes the tree and uniform textures.
- moon.js builds Moonrise. Push the crystals or space helmet, or lift the rocket. basin.js adds a crater basin, outpost and a distant ringed planet.
- cloud.js builds Cloud Sea. Push the striped balloon or windmill, or lift the rainbow cloud. banks.js adds floating islands, waterfalls and a sky ray crossing on game time.
- sky.js uses the shared terrain.js layers and portal stencil for both skies, with no opening performance or sound. Keep scenery independent of the hiding place.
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
- Check all three worlds on Quest 3 from both heights, all nine ears and pushes, compact pinch, stereo at the threshold, side turns, repeated portal swaps and frame time.
- After approval only, finish the remaining three worlds (Buttercup Hill, Painted Mesa and Crown Keep).
