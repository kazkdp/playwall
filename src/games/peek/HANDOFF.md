# PEEK! · Ten landscapes

Game folder only, order 224. The ten-world Quest playtest includes the opening tour and Pip reactions. Ask before baking any GLB.

## The game
- After opened(), Peek flies in, says hello and vanishes. No countdown or clues from closed gates.
- game.js runs one 120 s game. The clock pauses for voice, lost tracking, and when no safe opening fits. A tag scores one, then Peek talks and hides again.
- hunt.js requests five safe portals from the start. Each game and replay opens with Toadstool Wood, Moonrise, Cloud Sea, Firefly Hollow and First Snow. Round two has Palm Cay, Coral Garden, Buttercup Hill, Painted Mesa and Crown Keep.
- If fewer than five gates fit, leaving a checked empty portal brings in the next world from that same deal. With one window Pip waits in the fifth world. Later deals prioritise skipped worlds. Never bypass placement checks.
- personality.js tracks how long Pip has had the player in view. A head-direction estimate, hand proximity and adjacent pushes drive the peek, duck, flinch, ear twitch and giggle. No eye tracking needed.
- After three finds, allow a trick every other find. Ear-shaped leaves, a one-time swap behind untouched cover, an upside-down hide, undersized cover, a single escape to an unvisited portal or a surprise reveal. A tag is still required to score.
- Pip crouches at full gameplay scale behind one of two or three clusters. His own ears and goggles can show. Push the scenery aside to let him rise and lean forward, then withdraw and tag him. The covers and reveal persist across visits. Closed visited gates dim equally.
- A quarter of ordinary reveals attempt a short flutter in the room. Skip it if the scanned reach is blocked. No need to chase. After 6 s or if out of reach he giggles and hides again without changing the score.
- watch.js places one pocket watch to the right at each hide. Time up brings it under Peek with finds and best (localStorage, session fallback). Tag him to play again.

## Locked contracts
- placement.js reads labelled furniture, planes, mesh clutter and wall edges. Rescan for each hide. Prefer new positions. Keep the full width off furniture and 1 m from scanned walls. If boxed in, pause and retry. An unscanned room cannot guarantee obstacle clearance.
- Keep choose() and crossing(), the 30 cm lean cap, 27 cm recess and fracture.js stencil bit 0x80. No new core or SDK capability.
- nooks.js defines 25 spot types across ten worlds with three arrangements per world. Keep the layout fixed throughout one hide. Footprints, hidden poses, hand targets, and contact shadows share landscape coordinates. The final tag stays at 28.8 cm depth. Compact windows have no recess.
- search.js uses PlayWall's tracked tips, palms and select edges because the clusters move in a stencil and aren't free grabs. Ignore spent or masked covers. Sweep consecutive samples for brushes and reset on exit. A compact opening reach needs releasing before pushing.
- planting.js builds foreground clusters and fixed undergrowth. scenery.js moves parts 1–3, emits contact particles on parts 4–6 and uses 7–9 for the decoy. The two-cover worlds ignore the third move slot. Three scenery draws plus the character in the target portal.
- soundscape.js shapes noise for distant gusts and local touches. Leaf, cloud, powder, solid and reef responses share the foreground draw. Close the emitters on exit.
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
- Test the two-round rotation at different room capacities, the 75 cover placements, gesture detection, replay, surprise reveal and escape.
- Quest 3 hardware review is pending for all ten worlds. Check both heights, ear visibility, pushes, compact pinch, stereo at the threshold, side turns, repeated portal swaps, replay rotation and frame time.
