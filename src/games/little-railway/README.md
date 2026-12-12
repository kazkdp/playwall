# The Little Railway

**Design pass · 12 December 2026 · based on PlayWall `a5e7faf`.** This folder contains art direction and a build plan. No game has been registered. Continue on `codex/little-railway` and keep every addition, including tests and handoff notes, under `src/games/little-railway/`. Leave existing files, other games and the live site alone.

A whistle carries across a lake. A tiny engine crosses a distant viaduct, ducks into a hill and comes out of a stone arch into the room. Once the whole engine clears the wall, its brakes settle. A line of blue sleepers runs to the other arch. Sweep a hand along it to lay the missing track. The reward is watching that very train make the whole circuit, through the room and back across the valley. No text, tools, timers or wrong moves.

## First decision · the Emerald Express

![Three original Emerald Express locomotive concepts, A to C](./emerald-express.jpg)

| Concept | What will read in the headset | Trade-off |
| --- | --- | --- |
| A · Quarry | Domed saddle tank, tall stack, open canopy. Easy to see the driver. | Smaller, darker wheels make the mechanism harder to see. |
| **B · Emerald Express** | Large wine-red drivers, exposed boiler with three gold bands, copper chimney lip, leaf badge and arched cab. | Exposed running gear needs accurate moving joints. My recommendation, pending the owner's choice. |
| C · Suburban | Three pairs of wheels, long side tanks, twin cab portholes. | Long rigid wheelbase and broad flanks make tight curves and close inspection less rewarding. |

Treat the painting as a visual reference. In B the silver bar between the wheels is a coupling rod. Add a separate main rod from the front crankpin to a sliding crosshead, a straight piston rod and guides. Keep the cab open through the arch. The dial, brass controls, timber floor, coal and firebox should be visible from above and beside the train. The roof needs a finished underside. The back of the cab matters as much as the front once the train leaves.

## Next build · one engine on one short track

1. **Make a reusable GLB.** Use precision modelling for the running gear. Start with a dimensioned blockout of wheels, cylinders, rods, cab and couplers. Scrub a full turn before detailing the boiler. Keep modelling sources separate from the shipped asset, both within this folder. Use the project's lighting and an atlas for fine lining, rivets, gauges and wear. Model silhouettes, rims, pipe runs, window reveals and the gaps between spokes. No fused AI mesh for moving parts.
2. **Inspect in motion.** A local development viewer under `inspection/` should load the same GLB and motion code the game will use. Orbit, underside, cab, slow roll, stop, reverse, single-turn scrub and a bend test. Show a metre scale, draw calls and triangle counts in development only. Use the pinned Three runtime and no second XR session. Check both directions and both sides, including the hidden side of the cylinder. Save a side view, three-quarter view, rear cab view and a short motion sample for review.
3. **Pass criteria.** All four treads meet the rails, the crankpins stay joined, the rods keep their lengths, the crossheads slide straight and the brakes release before motion. Nothing passes through the running board or the cab. A stopped engine can breathe without wheel creep. Keep the whistle and steam local to the engine. Review the working model before spending time on the valley.

### Proposed dimensions for B

Use metres in glTF. Local +Z points towards the front buffers, +Y points up, X is the axle direction. Put the root on the rail top halfway between axles. Values below are starting dimensions in millimetres.

| Feature | Target |
| --- | --- |
| Engine over buffers | 310 long, 130 overall width, 170 high |
| Track | 80 between running centrelines, set tread and flange profiles from the actual rail section |
| Axle centres | Z = ±43, Y = 34. Tread radius 34, crank throw 12 |
| Guides | Main rod pin distance 51. Crosshead centre at Z = 82 to 106 on the axle height line. Keep the cylinder behind the front buffers and ahead of the slider. |
| Two coaches | Each 215 over buffers, 115 wheelbase, 35 straight gap at each coupling. Overall train 810. |

Keep separate named nodes for each axle, each side's coupling rod, main rod, crosshead and brake linkage. Add sockets for exhaust, whistle, light, front and rear couplers. Put the coupling rod and main rod on different lateral planes. Set the crankpins on one side in phase, the other side a quarter turn ahead. Keep the pin at the joint as the pivot.

For a wheel angle measured from the top towards +Z, use travelled metres divided by 0.034. For each side, in mm, the front crankpin is at `z = 43 + 12 sin(angle)`, `y = 34 + 12 cos(angle)`. The crosshead stays at `y = 34`, `z = pinZ + sqrt(51² − (pinY − 34)²)`. Orient the fixed-length main rod between them. The second pin is 86 mm behind the first. Derive wheel phase and chuffs from unwrapped distance, including when the route wraps. Put suspension on the body only. A 310 mm roll is about 1.45 turns.

## First playable journey

**Give the player the best view of the mechanism.** The engine emerges nose first, so it initially hides its own wheels. Let the first bend bring it broadside across the nearest stretch at a walking toy's pace. Ease the throttle there for two beats. A passenger waves. The last coach is still in the room as the engine disappears under the return arch. A moving headlamp then leads the eye to a real 3D viaduct, seen side-on through the glass. One memorable landmark is enough for the first valley.

### A track that fits

- Start with straight lead-ins of 360 mm from each arch and a semicircle of radius 360 mm connecting them. Arch centres are 720 mm apart. The route projects 720 mm from the glass, with 1.851 m of centreline including the leads. Stop the nose about 320 mm out. Build the two leads in advance, including the last approach to the return tunnel. The first blue arc is 1.131 m. Never require a hand at the glass.
- These dimensions describe a reference case. Check the swept train body, hand volume, head, arch clearance and ring before accepting it. Use a comfortable height based on the player and wall opening. If the wall is too high or low, bring the line to the build height on prebuilt approaches, or use assisted construction. Keep the locked wall still. Use the front side for construction even in a freestanding room.
- **Long track does not imply long reach.** At 1 m from the wall, a centred player is about 73 cm horizontally from either end of that arc. Make the first visible, reachable sleepers respond to either hand. For distant sections, let a small brass construction trolley carry the sweep along the blue line. A short comfortable stroke feeds it more track. It waits when the palm stops. Demonstrate with a few self-laying sleepers at the start. Keep the same interaction when space is uncertain. No reaching into an obstacle or walking around the train to finish.
- A numerical check of the reference bend sampled each vehicle pair every millimetre over 2.4 m, solving for axle endpoints a fixed chord apart and placing the body midway between them. With buffer ends extending 43 mm sideways, the minimum separation projected along the bisector of the vehicle headings was about 10.4 mm at a 35 mm straight gap. A 20 mm gap lost that clearance. The engine–coach end-centre span varied from about 35 to 53 mm, so allow coupler swing and travel. These are bounding estimates only. Check actual geometry at curve transitions, both arches and the tightest allowed radius. Never shrink the radius independently of the train to fit a small wall.

### One path, one train

- A closed, distance-indexed centreline passes out through the left bore, around the room, in through the right bore, through the valley and back. Match tangents at the joins. Sample by arc length. Derive both rails, sleepers, blue guide and the vehicles from that same path. Precompute distances and frames. Keep one unwrapped odometer and wrap only for lookup.
- Solve each vehicle pose from its two axle contacts. Offset coach centres behind the engine by 297.5 and 547.5 mm for the first spacing test. Connect the actual end sockets, never parent a carriage to the engine. Check the consist on a straight, across the wrap and with one vehicle straddling each arch.
- Use a rounded wall mask, stencil reference 128, render order −90, and independent valley materials per [the depth-window guide](../../../docs/DEPTH-WINDOW.md). For a vehicle straddling the glass, render complementary halves from one pose using a per-fragment glass-plane test in game-owned materials. Only the valley half tests the stencil. Use disjoint half-spaces and one audio source. Limit the extra draw to the crossing. Do not change global renderer settings. Test each eye from oblique angles. A whole-vehicle switch at its centre can make a cab vanish at the frame edge.
- Start with one model at constant scale and a grey viaduct. Test a complete circuit before painting anything. Later hide detail changes in the hills. Give the near track, bridge, tunnel mouths and terrain real depth. Reserve a single panoramic painting for sky and distant landscape. Use a moving windmill and a few window lights to show scale.
- At the stop, keep the track under the entire train. Only dismantle unoccupied track after the rear clears it. Begin the next route with the same approach and consist in place. Never move track under a wheel.

### Building by hand

Sweep the segment between successive valid palm samples against nearby guide sections. Start with a generous 8–10 cm capture distance, a small hysteresis band and a little visible lag as sleepers settle, rails extend and fasteners click. Fill short skipped gaps, never jump branches at a crossing. Either hand can start, stop or resume. Clear previous samples on loss, implausible jumps, hand changes and ring use. No progress from disappearing and reappearing. End with a golden chase, a whistle and a gentle launch. Keep the stopping point and train visible while the player builds.

## How this fits PlayWall

- [Discovery](../index.js) uses an eager glob for game metadata. [Folder tests](../../../tests/game-folders.test.js) expect both entry points as soon as there is a top-level JS file. Keep early inspection work nested. When playable, add light `index.js` metadata with `room: true` and lazy `game.js` together. Use only this game, approved shared kit modules and the pinned runtime. No imports from neighbouring games.
- **All 16 slots are in use at the reviewed commit.** [The layout](../../wall/hex-layout.js) clamps the list and [PlaySystem](../../play/play-system.js) takes the first games in order. A temporary 17th entry at order 170 had no portal. Order 155 put it in the last slot and hid Monster Diner (160) on all three wall sizes checked. Keep the viewer independent. For later integration, an explicit Vite DEV-only query switch in the new metadata could select 155 for a private test session, defaulting to 170. Recheck the list first. Leave the production choice to the owner. No other game needs editing.
- Use `create({ PW, PH, group, room, head, listener, space })` and `update(dt, t, touches, hands)`. Use `room.setPortal(false)` to close the original hex while the two scenic arches are visible. Keep game objects under the supplied group. In stage coordinates the pane is at `room.glassZ`. Positive Z faces the room. If using glass-relative points, subtract that offset once. Hands already use stage coordinates. Use `hands[i].shape?.palm` and open-hand cues from the supplied shape. Respect filtering around the pull ring, which uses XY even far out in Z.
- [Play space](../../wall/play-space.js) returns a coarse box with fallback extents, floor, ceiling, scan state and wall gap. It does not certify a clear route. Furniture boxes from `room.furniture()` are world-space. Transform all eight corners through the inverse group matrix before comparison. Convert the head too. Empty furniture data can mean missing permission. Allow for late scans. Do not reroute mid-stroke. Switch to assisted building if a new obstacle makes reaching unsuitable.
- Let the host prewarm assets. Start sound and action on the first visible update. Use the supplied listener and release audio nodes, callbacks and owned resources on exit. Check against the installed SDK and project guidance before adding XR behaviour. Keep the existing session and pull ring.

## After the engine review

1. Test a hand sweep on a simple guide, including an unreachable end, missed frames and switching hands.
2. Test both tunnels and a complete grey railway with two coaches. Check small and tall walls, rotated placement, missing room scan, furniture, side views, launch, exit and repeated entry.
3. Finish Emerald Valley only after the crossing works. Start with the brief's provisional triangle ranges of 30–45k near, 8–15k medium and 2–4k far for the engine, 3–6k per coach, 15–25k for track and 10–20k for scenery. Measure the whole scene, material passes, loading, memory and frame time on Quest. Reduce detail where the headset shows a cost.
4. Add one idea per journey. Longer curve, timber bridge, grade, viaduct, hillside tunnel, station, elevated section, drawbridge, then a grade-separated figure eight where space permits. Reuse the same interaction for most pieces. Keep a return to the simple loop available. No unlock requirements.
5. For implementation, run the game-local checks, repository tests and build, then IWER and physical Quest separately. Record outcomes here in the game folder. No runtime, emulator or headset result is claimed in this design pass.
