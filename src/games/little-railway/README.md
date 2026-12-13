# The Little Railway

## Windroot · first world

The registered entry is `little-railway` (order 170). All source, tests and handoff notes for this game belong under `src/games/little-railway/`. The passenger version is recoverable from PlayWall commit `fd1104d`. The original design notes below are historical.

### Play

1. Sweep an open palm over the blue track. On later routes, build the bridge first. The engine waits on the left gate until the last rail locks.
2. The Emerald Express parks its open wagon beside the floating mine. Brush the sand to expose the sunstones. Pinch a sparkling tip, follow the trail to the open wagon and let go as the rim brightens. Either hand can pick up the next crystal. The amber, aquamarine and amethyst cuts stay buried until you brush their patch of sand. The train waits indefinitely for all six landings.
3. Follow the loaded train along the right-hand line into the daylight. The wagon unloads at Windroot in the golden hour. Lanterns light up as the train climbs over the clouds.
4. Watch for swallows when the train leaves Windroot and a shooting star as the engine crosses the night sky. On the second return the shutter opens on Lantern Marsh.

Windroot uses an instanced flock with articulated wings, a separate drifting seed batch, and a single static spray mesh attached to the tree. The rail-space shader bends the upper foliage and signal flag. The four lanterns and the root beacon respond to the number of gems unloaded. Lantern Marsh uses the same breeze animation for petals and a shared willow movement for the tree and its reflection.

## Lantern Marsh · second world

The cedar shutter changes destinations every two deliveries. Rounds 1–2 and 5–6 use Windroot (27.4 m). Rounds 3–4 and 7–8 use the low 26.5 m marsh causeway. Both routes share the two gates and the unloading berth. The game owns the water, projected lamp trails, moving reflections, fireflies, mist, reeds’ waterline and shutter timing. The editable art pipeline is in `blender/marsh/`. Run `node survey.mjs` there if the route changes, then follow the kit instructions.

### Earlier prototypes

 The Alpine Valley source and its separate tests remain available for future maps.

### Glasswater · 13 December 2026

- The original cloud painting is baked into `journey/summer-sky.webp`. The window shader in `journey/tide.js` reflects it into rippled shallows and draws sleepers, rails, train shade and broken lantern reflections. Two merged meshes supply the posts and lantern glass.
- The train and lamps use the same vanishing point as the water in each eye. The depth taper starts at the wall. A constant-radius turn on `journey/tide-route.js` keeps the locomotive and wagon coupled out of sight during the delivery.
- In the standalone viewer select Follow train and Assist. Inspect both crossings and the transition back to daylight. The desktop renderer submitted 3 window scenery calls and 2,882 triangles. Check real Quest stereo, frame time, fine rail shimmer and alignment at extreme viewing angles before release.

### The hidden geode · 13 December 2026

While the wagon waits and no crystal is in transit, lean just through the centre of the ring from the front. Keep your feet still. Look around the gallery, then lean back to resume loading. Skip the optional peek if the ring is out of comfortable reach. In the desktop viewer use Assist for building, turn it off as the train approaches, then choose Peek inside, drag to look around and use Pull back or Escape.

- `journey/peek.js` converts the SDK head pose into the angled collar's local space. Both eyes switch together. Entry and exit thresholds differ to avoid rapid toggling near the rim. Sideways or deep movement also exits. Entry is disabled below 56% railway scale or when PlayWall flags the wall as too close. The game does not move the headset or change the XR session.
- The hall remains fixed to the same stage. `journey/cavern.js` shares the forward gallery design with the outside view. `journey/vault.js` closes the tunnel into a crystal chamber with a hanging sunstone, timber walk, pool, lamps and drifting sparks. The chamber uses one batched draw and a depth range that keeps the wall behind it.
- In IWER a simulated headset approached the parked train's mine, crossed the front, stayed inside through small movements, pulled back with cargo unchanged and returned to the menu. Controller model downloads reported certificate errors. No frame errors were recorded. Desktop tests include a full turn, vertical views and resuming delivery after a visit.
- Still to check in physical Quest passthrough are alignment, comfort on entry and exit, nearby real obstacles, stereo depth, brightness and frame time. Room scans may be missing or incomplete.

### Loading by hand · 13 December 2026

The new interaction is limited to the loading stop. In the desktop viewer, select Follow train, start Assist and switch it off during approach. Drag a gem to the wagon. Release outside the wagon to see it return. Leave Assist on for automatic loading.

- `journey/interaction.js` uses IWSDK's OneHandGrabbable on a single invisible sphere over the nearest sunstone. GrabSystem identifies the holder. A depth-tested cutout follows the SDK hand skeleton during loading and is detached on exit. The cutout uses PlayWall's existing passthrough technique and needs no scene depth permission.
- `journey/grasp.js` uses the shared fingertip midpoint and pinch strength for small crystals that are closer together than the SDK grab sphere. The first hand owns the crystal until release. The code tolerates 65 ms of open fingers and 230 ms of missing tracking. A miss returns the crystal. The wagon accepts a small area over the rim and guides the gem to a free seat. A landing plays the next note and emits sparks.
- A direct palm pass reveals crystals. The accessible sweep near the chest still works away from the mine. The chute remains available for Assist and for palm input without fingertip data.
- IWER used an accelerated controller to build the first route, squeeze a crystal, move it over the wagon, release it, verify cargo reached one and return to the menu. External controller meshes failed certificate checks. The app reported no frame errors. A separate stepped Chromium pointer run placed all six and reached departure.
- Quest checks still needed include passthrough at fingertip edges, hand tracking around the barrel, pinch comfort, recovery when fingers leave view and frame rate.

### Sunstone Mine · 13 December 2026

The wood and brass collar encloses a 53.6 cm opening in model space. The gallery in `journey/cavern.js` reaches 5.6 m back. Both dimensions scale with the railway. Four timber frames surround a plank crossing. Lanterns flicker against the beams and the crystal veins pulse more slowly.

Each eye projects its own view through the circular opening. The gallery shader keeps vertices on their eye rays and fits the rendered depth into the last 4 cm of the barrel. It relies on uniform scaling. The interactive sand, chute and falling gems stay in ordinary room space. Only the gallery bypasses the railway window clip. The room planner checks clearance around the physical collar.

To inspect on desktop, enable Follow train and Assist, then turn Assist off during approach. Toggle Side view while parked. Drag each gem into the wagon to resume. On Quest check eye alignment, nearby hand tracking, oblique views, clearance above the suspension bridge and frame rate.

### Wind and light · 13 December 2026

Keep the ordinary room rails floating and the view between the sleepers open. The reference for warm accents against cool blue-green and lavender shadows was the [Movies in Color palette study collected by Ewen Henderson](https://github.com/ewenme/ghibli). All bridge shapes, mills and pendants are original procedural geometry.

- Cedar Ridge uses an open jade bow. Suncrest Viaduct has cream arches. Both have windmills. On tight bends the mill shrinks and moves to the convex edge.
- Starlight Pass carries a red suspension bridge. Flying Eight has a festival cord. Twin Spirals has shallow arches and omits pendants to clear the lower deck. Summit Express has green towers with fan stays following the bends.
- `journey/wayside.js` batches paper lanterns, mills and sails. Each fixture appears with its own bay. `journey/headlight.js` aims from the existing headlamp towards the upcoming track, brightens at dusk and fades at the portals. Only the room rails, plates, brass heads and sleepers receive it. There is no real-room or valley illumination.
- To review, select Family room and Cedar Ridge, then use Assist. On Starlight Pass watch the headlight on the first bend after loading. In Quest check contrast against passthrough, swing clearance, headset frame rate and audio balance.

62 local tests and 184 repository tests passed. The clearance suite includes attached decorations and furniture on either side. Quest performance, comfort and perceived brightness still need headset testing.

### Track and bridge craftsmanship · 13 December 2026

In the desktop viewer choose Family room, then Cedar Ridge, Suncrest Viaduct or Starlight Pass. Turn sound on and sweep the amber bridge guides, then the blue track. Assist can demonstrate a full delivery.

The floating rails and sleepers use instanced sections from `journey/joinery.js`. The grain texture is generated once per game and disposed with the material. Valley track keeps its original geometry. Diagonal members pivot into place, columns extend and fittings turn into their seats. The construction sound scheduler uses the existing PlayWall audio helpers. Contact times follow each bay's animation, with separate rate limits per material and stale events discarded after a stall.

54 local tests and 184 repository tests passed. Reviewed the three bridge styles in Chromium and checked the assembly timing with a stepped desktop capture. Check audio balance, contrast against passthrough, hand feel and sustained frame rate on the longest route on Quest.

### Floating crossings and spirals · 13 December 2026

After Starlight Pass, Flying Eight swaps the outgoing and returning tracks at a two-level crossing. Twin Spirals climbs from below the sockets to the stone bridge and descends on the way back. Summit Express adds a spiral to the lower approach of the figure eight. In the desktop viewer choose Family room, select journeys 6–8 and press Assist. Try Left sofa on Summit Express to move the spiral to the other side. The mine opens on the final approach.

`journey/adventure.js` builds tangent turns and eased grades in the existing room planner. The planner tries the opposite side or a single coil when a full pair does not fit. Summit Express can run as a suspended figure eight in compact spaces. Missing scans and very tight fits use simpler routes. The desktop Classic routes option deliberately bypasses room fitting. Routes stay fixed during play. All bridges, including the low crossing spans, hang from the rails.

51 local tests passed, including bridge clearance, non-adjacent track clearance and eight consecutive deliveries in both fallback and large-room layouts. Stepped Chromium runs completed journeys 6–8 and a mirrored Summit Express. Check the upper and lower hand targets, physical mine reach and frame rate on Quest. Scans are estimates and cannot guarantee a clear reach.

### Room layouts · 13 December 2026

At the start of each delivery, `journey/room-route.js` fits two independent sets of tangent arcs and straight runs to the wall's existing room bounds and furniture boxes. The head depth helps place the loading point. The track stays fixed until the train is back inside. Use short strokes near the chest to finish distant sections. Bridge assemblies hang from the track. There are no floor or tabletop legs.

The desktop room picker simulates four layouts at a fixed wall size. Choose Starlight Pass and compare Compact room (3.79 m), Family room (7.76 m), Left sofa (6.03 m) and Great hall (12.03 m). These lengths exclude the valley. Classic routes shows the original shapes. Switch layouts before building or use Assist to complete a single trip.

Missing room data retains the old compact layout. If a full scan yields no fit, the planner uses the shortest loop with the current bridge. The fallback is not a clearance guarantee. Room bounds can be approximate, furniture may be absent from a scan, and moving obstacles are not tracked during a trip. Keep the play area clear. Check headset reach and performance on the longest routes before release.

32 railway tests and 184 repository tests passed. Stepped Chromium playback completed the fifth Great hall delivery with all six crystals and opened the next blueprint.

### Run and package

From the repository root after `npm ci`, run `npm test` and `npm run build` for PlayWall. For the desktop viewer, start `npm run dev:runtime` and open `/src/games/little-railway/journey/index.html`. Drag to build and swipe across the sand, or use **Assist** for one delivery. **Follow train** and the sound switch are desktop controls only.

From this game folder, use these checks and the portable desktop export.

```sh
node --test journey/*.test.mjs model/*.test.mjs
node journey/package.mjs /tmp/Little-Railway.html
```

The single HTML file embeds the locomotive, renderer and landscape. The Quest version runs in the full PlayWall production build served over HTTPS. Keep preview exports out of the repository. Do not release the build without owner approval.

### Implementation

- `journey/route.js` defines the room paths and computes the engine stop distances from the wagon hitch. `journey/valley-route.js` owns the two tunnel sockets and wharf berth. The viaduct uses the same valley path.
- `journey/play.js` drives construction, braking and the trip. `journey/cargo.js` owns the loading gesture, six crystal instances, transfer timing and chimes. The game distinguishes released stones, landed cargo and unloaded stones.
- `journey/station.js` builds the station and runs its workers, lights and celebration. `journey/art.js` builds the open wagon and animates the powered mill. The engine model and running gear are unchanged.

### Alpine Lake Valley

`journey/valley-route.js` measures distance along the graded track in 3D. Keep the train, rails, viaduct, tunnel and station on that shared path when adjusting scenery. `journey/alpine.js` builds the banks, hills, trees, houses and mountain bore. `journey/lake.js` renders water at the foot of the piers.

### Milestone 3 checks · 12 December 2026

- All 20 railway tests and 184 repository tests passed. Production build and ZIP integrity checks passed.
- The five 60 Hz journeys took 14.83–14.85 seconds inside. The clearance test samples both vehicles against static scenery every 5 mm. From three viewpoints a ray to the firebox stayed clear for 7.04–7.41 of 11.33 moving seconds. This measures a single point, not how much of the train is visible.
- Simulated XR controller sweeps completed the delivery before the last berth and timing adjustments. External controller models reported certificate errors. Check depth, hand reach, visibility on bends and sustained frame rate on Quest before release.

### Crystal mine

The circular collar is open at the front and closed at the back. The sand bed retains cuts until the next load. Ridges slump over one second and airborne grains use a fixed pool. The local palm sweep uses the same yaw as the mine. The accessible chest-level gesture operates the next available deposit. Neither gesture requires a pinch.

The loading spout uses the wagon pose on each grade, including extra clearance on the suspension bridge. The chute and crystals use the same lip and outlet points. The mine opens on approach and folds away on departure. The mine uses the existing railway group, clipping, audio and disposal paths.

### Milestone 2 checks · 12 December 2026

- 18 local tests and 184 repository tests passed. The PlayWall production build passed with bundle-size warnings. The web ZIP passed its archive integrity check.
- A Chromium pointer test built the full loop, swept the sand, carried six crystals and advanced to round two. Reviewed the desktop front, side and follow views.
- IWER completed the first delivery with accelerated simulated controller sweeps, reached Willow Bend and returned home without a frame error. The external controller model requests still reported certificate errors.
- Physical Quest hand tracking, perceived depth, reach and frame rate await owner testing.

### Milestone 1 checks · 12 December 2026

- 15 railway tests passed, including five complete simulated freight trips. All 184 repository tests passed. The production build passed with bundle-size warnings.
- A stepped Chromium run using pointer drags completed Meadow Loop, including manual loading. In IWER, simulated controller sweeps at accelerated game time completed the first delivery, reached Willow Bend and returned to the menu with no reported frame errors. The browser rejected the CDN certificates for the two external controller models. Controller motion still worked.
- Physical hand feel, comfort, readability and Quest frame time remain unverified. Check the chute from both sides, its clearance over the later bridges, repeated entry and exit, and the reach of short players before release.


## Archived design pass · before integration

<details>
<summary>Earlier passenger prototype and modelling plan</summary>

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

</details>
