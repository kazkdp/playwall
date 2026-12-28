# PEEK! · Ten landscapes

Game folder only, order 224. The Quest build on main (a26b433) features Wood, Moonrise and Cloud Sea. The other seven landscape changes are local to peek/remaining-worlds. Ask before baking any GLB.

## The game
- After opened(), Peek flies in, says hello and vanishes. No eye covering, countdown, clues from closed gates, trail, sparks, seals, home or hat.
- game.js runs one 120 s game. The clock pauses for voice, lost tracking, and when no safe opening fits. A tag scores one, then Peek talks and hides again.
- hunt.js asks for four gates, then five after the first tag. Each game and replay starts with Toadstool Wood, Moonrise, Cloud Sea, Firefly Hollow, First Snow, Palm Cay, Coral Garden, Buttercup Hill, Painted Mesa and Crown Keep. Deal only as many as safely fit. Shuffle gate positions and pick the target and spot independently.
- With four then five gates, all ten worlds are available across the first three hides. Every opening round includes Wood, Moonrise and Cloud Sea when at least three gates fit, including replays. Wood gets priority in smaller spaces. After the initial offers, give skipped portals priority over worlds seen for 0.85 s or where the player revealed Peek. The order rotates once all ten are visited.
- Only a small ear tip appears in the open world. Push a cover, withdraw and tag him. The covers and reveal persist across visits. Closed visited gates dim equally.
- A quarter of reveals attempt a short flutter in the room. Skip it if the scanned reach is blocked. No need to chase. After 6 s or if out of reach he giggles and hides again without changing the score.
- watch.js places one pocket watch to the right at each hide. Time up brings it under Peek with finds and best (localStorage, session fallback). Tag him to play again.

## Locked contracts
- placement.js reads labelled furniture, planes, mesh clutter and wall edges. Rescan for each hide. Prefer new positions. Keep the full width off furniture and 1 m from scanned walls. If boxed in, pause and retry. An unscanned room cannot guarantee obstacle clearance.
- Keep choose() and crossing(), the 30 cm lean cap, 27 cm recess and fracture.js stencil bit 0x80. No new core or SDK capability.
- search.js uses PlayWall's tracked tips, palms and select edges because the covers move in a stencil and aren't free grabs. Targets are at x ±22.5 or 0, y −19.5, z −21.5 cm relative to the landscape. Tag depth 28.8 cm. Compact windows have no recess. Reach or pinch to open, then reach again or pinch to push and tag.
- scenery.js prepares and caches the worlds one at a time. The active scene takes three draws for sky, indexed terrain and the shapes.js batch. Parts 1–3 are covers and 6 is the ear. Keep the tips and bounds aligned with the reach tests.
- terrain.js supplies geometry and noise for the three scenery systems. Distant movement follows game time independently of the hiding place and portal visits. No entry performances or sounds.
- Wood uses valley.js and grove.js for the mushroom valley, bridge, houses and moth. wood.js keeps the acorn, toadstool and berry basket.
- sky.js pairs Moonrise with basin.js for the crater outpost and ringed planet, and Cloud Sea with banks.js for the islands, falls and sky ray. moon.js and cloud.js hold the covers.
- vista.js shares light, fog, water, animation and a noise texture across the remaining seven. landforms.js builds the indexed landscape shapes. PlayWall disposes the tree and uniform textures on exit.
- water.js builds Palm Cay, Coral Garden and Firefly Hollow. palm.js, coral.js and hollow.js hold the covers. The whale swims across the distant trench.
- uplands.js builds First Snow, Buttercup Hill, Painted Mesa and Crown Keep. snow.js keeps the igloo trim within the lean clearance. treasures.js holds the other nine covers.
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
- On peek/remaining-worlds, all 29 PEEK! tests passed including clearance and compact reveal/tag at 30 covers. Offscreen WebGL detected the ear at all 30 from four viewpoints.
- Quest 3 hardware review is pending for all ten worlds. Check both heights, ear visibility, pushes, compact pinch, stereo at the threshold, side turns, repeated portal swaps, replay rotation and frame time.
