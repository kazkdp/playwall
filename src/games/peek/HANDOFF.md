# PEEK! · Ten landscapes

Game folder only, order 224. The Quest build on main (a26b433) features Wood, Moonrise and Cloud Sea. The other seven landscape changes are local to peek/remaining-worlds. Ask before baking any GLB.

## The game
- After opened(), Peek flies in, says hello and vanishes. No eye covering, countdown, clues from closed gates, trail, sparks, seals, home or hat.
- game.js runs one 120 s game. The clock pauses for voice, lost tracking, and when no safe opening fits. A tag scores one, then Peek talks and hides again.
- hunt.js asks for four gates, then five after the first tag. Each game and replay starts with Toadstool Wood, Moonrise, Cloud Sea, Firefly Hollow, First Snow, Palm Cay, Coral Garden, Buttercup Hill, Painted Mesa and Crown Keep. Deal only as many as safely fit. Shuffle gate positions and pick the target and spot independently.
- With four then five gates, all ten worlds are available across the first three hides. Every opening round includes Wood, Moonrise and Cloud Sea when at least three gates fit, including replays. Wood gets priority in smaller spaces. After the initial offers, give skipped portals priority over worlds seen for 0.85 s or where the player revealed Peek. The order rotates once all ten are visited.
- Pip crouches at full gameplay scale behind one of two or three clusters. His own ears and goggles can show. Push the scenery aside to let him rise and lean forward, then withdraw and tag him. The covers and reveal persist across visits. Closed visited gates dim equally.
- A quarter of reveals attempt a short flutter in the room. Skip it if the scanned reach is blocked. No need to chase. After 6 s or if out of reach he giggles and hides again without changing the score.
- watch.js places one pocket watch to the right at each hide. Time up brings it under Peek with finds and best (localStorage, session fallback). Tag him to play again.

## Locked contracts
- placement.js reads labelled furniture, planes, mesh clutter and wall edges. Rescan for each hide. Prefer new positions. Keep the full width off furniture and 1 m from scanned walls. If boxed in, pause and retry. An unscanned room cannot guarantee obstacle clearance.
- Keep choose() and crossing(), the 30 cm lean cap, 27 cm recess and fracture.js stencil bit 0x80. No new core or SDK capability.
- nooks.js defines 25 spots across ten worlds. Footprints, hidden poses, hand targets, and contact shadows share landscape coordinates. The final tag stays at 28.8 cm depth. Compact windows have no recess.
- search.js uses PlayWall's tracked tips, palms and select edges because the clusters move in a stencil and aren't free grabs. Ignore spent or masked covers. Sweep consecutive samples for brushes and reset on exit. A compact opening reach needs releasing before pushing.
- planting.js builds foreground clusters and fixed undergrowth. scenery.js moves parts 1–3 and keeps part 0 still. The two-cover worlds ignore the third move slot. Three scenery draws plus the character in the target portal.
- terrain.js supplies geometry and noise for the three scenery systems. Distant movement follows game time independently of the hiding place and portal visits.
- Wood uses valley.js and grove.js. sky.js pairs Moonrise with basin.js and Cloud Sea with banks.js. vista.js shares light, fog, water, animation and noise across the remaining seven.
- water.js builds Palm Cay, Coral Garden and Firefly Hollow. uplands.js builds First Snow, Buttercup Hill, Painted Mesa and Crown Keep. landforms.js supplies the shared terrain shapes.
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
- Local checks passed for 31 unit tests and the Quest 3 stereo and fingertip emulation. Includes clearance, compact reach and pinch, a fast brush, early contact, a second hand and a separate tag.
- Quest 3 hardware review is pending for all ten worlds. Check both heights, ear visibility, pushes, compact pinch, stereo at the threshold, side turns, repeated portal swaps, replay rotation and frame time.
