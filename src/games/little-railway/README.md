# The Little Railway

## Quest 3 track playtest · 14 December 2026

Sweep a hand or fingertip near any blue rail to start. A sideways sweep of about 16 cm at chest height also works from a seat after the opening cue. No pinch or grab is needed. Once started, the railway lays the remaining sections automatically in about six seconds or less. Keep sweeping to build ahead. The gold pulse and whistle launch the Emerald Express for a circuit. The train returns to the left gate before the next blueprint appears. The shutter changes worlds after every two circuits.

The 14 builds start with Meadow Loop, Flying Eight, Cedar Cape and Corkscrew. The remaining builds introduce a slalom, a suspension bridge, twin spirals, a dip, a reversed crossing, opposing hills, a left coil, a pinched waist, a crossed spiral and a final pair of crests. The player never has to walk around the track.

- High Suspension (6) and Summit Express (13) have suspension bridges. Each gate sits on a stone in every world. Other stones stay at least 1 m along the track from either gate and 2 m apart from one another. Their wooden mounts stay attached while the crystals bob.
- `journey/builds.js` combines approach widths, bends, hills, bridge bays and crossing or coil variants. `room-route.js` and `adventure.js` fit them to available space. `route.js` measures the 3D path for the existing train, construction and sweep code.
- Missing scans use compact dimensions. Only complete, usable scans resize the planning envelope. Furniture can still constrain the route. When all candidates fail, an assisted Meadow Loop remains visible. Use short strokes near the chest and avoid reaching toward obstacles. A room scan cannot guarantee clear reach.
- `game.state.planner` holds the scan mode, requested and actual build, variant, fallback flag and rejection reasons for the current round. No room data is logged or transmitted.
- `mineEnabled` in `journey/play.js` is off. Turning it on restores the eight freight journeys including the original loading, geode and delivery interactions. The current playtest skips their assets at scene creation, stop logic and mine clearance.

The train has one baked locomotive and one open Crystal Wagon built in Three.js by `wagon()` in `journey/art.js`. The same wagon carries the passengers and cargo.

## The Waystop Deck

The first trip is quiet. On the first suitable trip from round two onwards, a striped balloon brings Pippin to a floating halt. Cloud Sheep appears on the next suitable trip. The remaining five are shuffled. There is a quiet trip after every four encounters, so a clear run features all seven by round nine. Each subsequent shuffle includes all seven and avoids repeating the last encounter. The 14 track plans keep their existing order.

Follow the gold glints with either open palm. Lift and sweep towards the wagon for a passenger, parcel or star. A short brush works for the sheep, handle and bell. When a cue is distant, use a short chest-level motion instead of reaching across the room. A missed handoff returns the item for another try. Watching is always enough to continue.

| Invitation | A little help | If left alone |
| --- | --- | --- |
| Balloon Passenger | Scoop Pippin aboard for a reunion with Pip at the wharf. | Pippin checks a watch, shrugs and parachutes away. |
| Cloud Sheep | Wake the sheep after two toots. It rides the wagon and bounces into the sky. | A puff of steam sends it tumbling off the rails with a sneeze. |
| Postal Moth | Sweep the parcel aboard. The cottage lights up when it arrives. | The ribbon flips the postmaster upside down. |
| Mini Station | Collect the traveller under the striped awning. A friend waves a handkerchief at the wharf. | An airborne suitcase carries its owner away. |
| Fallen Star | Send the star home to a kite-shaped constellation. | It sneezes and spirals away. |
| Express Bell | Brush the bell to send a flock into the sky. The express keeps moving. | A swallow loses its perch and rings the bell. |
| Water Tower | Tip the blue handle to fill the wagon's can. Three steam rings rise inside the world. | A swallow intervenes and gets splashed. |

### Implementation and assets

- `journey/waystop.js` handles the deck, placement and palm gestures. The existing filtered construction samples support motion without a pinch or grip. A blocked site, planner fallback or near-wall warning defers the draw. Room scans cannot guarantee safe reach.
- `journey/encounters.js` schedules one scene and drives its invitation, timeout, ride and payoff. The balloon keeps its own parachute and retry timing in `journey/balloon.js`. The other scenes live in `sheep.js`, `deliveries.js`, `sky-visitors.js` and `water-tower.js`. The train resumes from its actual stop and the wharf sequence follows wagon distance in every world.
- Rebuild `model/Waystops.glb` from this folder with `blender -b -t 4 --python-exit-code 1 -P blender/waystops/build.py` (Blender 4.3). The script includes `deck.py`. Geometry and pivots use millimetres, +Y up and +Z towards the player. All 31 parts share one 2048² WebP atlas. Ordinary trips continue if the asset fails to load.

## Windroot, Lantern Marsh, Honeywind Hills and Starfall Summit

The cedar shutter changes destinations every two circuits. The eight-round cycle repeats independently of the 14 blueprints. The four routes share both gates. Windroot and Lantern Marsh have small passenger shelters on the distant ridge. Honeywind receives deliveries at the viaduct bakery. The wagon pauses for 2.65 seconds at each passenger stop in these three worlds. Paused freight mode retains its original two-world rotation.

**Rounds 1–2 · Windroot (27.4 m).** A distant cloud bank shares the painted sky pass and shifts with the viewing position. The flock has articulated wings, the seeds drift in a separate batch and a single spray mesh sits on the tree. The shader bends the upper foliage and signal flag. Four lanterns and the root beacon light up as the train reaches the berth.

**Rounds 3–4 · Lantern Marsh (26.5 m).** The willow and its reflection share the same breeze. Two large koi with painted eyes follow separate deep paths beyond the foreground reeds. The paired rings mark the shallowest part of each dive. Two small water lilies sit among the reeds. See `journey/koi.js` for these details and `journey/marsh.js` for the water, reflections, petals, fireflies and mist. The editable scene lives in `blender/marsh/`. Run `node survey.mjs` there if the route changes.

**Rounds 5–6 · Honeywind Hills (28.6 m).** A gust runs through the orchard, wheat and mill when the engine passes the bakery. `journey/hills-route.js` measures the climb to the six-arch viaduct. `journey/hillside.js` fits the pasture and ballast to the line and renders the ridges in front of `honeywind.webp`. `journey/honeywind.js` supplies the orchard, viaduct and animated leaves. The bakehouse and rotating sails are procedural in `journey/mill.js`.

**Rounds 7–8 · Starfall Summit (30.2 m).** A climbing figure eight passes a snowbound observatory and returns over the outbound line. `journey/summit.js` builds the valley, lodge, sequential lamps and drifting snow. `journey/polar-night.js` draws the aurora and stars in one sky pass and bends the passing whale in its vertex shader. No additional GLB or sky download is required.

Each location remembers its previous return moment. Windroot alternates among swallows, seeds and a meteor. Marsh lanterns follow the train and the water hosts either drifting candles or spiralling fireflies. Paper birds and a kite take turns above Honeywind. Starfall gets occasional shooting stars. These moments require no gesture.

### Rendering checklist · Quest 3

| Destination | What to check while riding | Parked triangles before → after |
| --- | --- | ---: |
| Windroot | Look across the cloud bank at sunset. Light should brush the canopy as the cloud shadow passes. Check the crescent and stars at night. | 135,252 → 115,412 |
| Lantern Marsh | Lean sideways. Mist should meet its reflection without a seam. Look for moonlight on wave crests and glints along both koi. | 155,342 → 129,852 |
| Honeywind Hills | Watch the rotating sail shadow cross the pasture. The footpath through the grass should lead to the mill. | 163,423 → 139,822 |
| Starfall Summit | Follow the train light over the snow, then check the whale against the aurora and watch for stutter as the flakes drift. | 174,254 → 145,686 |

The figures compare the scene graph with `5ceab0a`. Load the game models, use a 1.1 × 0.66 m window with no scan and head at (0, 0.2, 1.15), preview rounds 1, 3, 5 and 7 in order and advance each by 40 updates at 1/60 s. Sum triangles across visible meshes including active instances before camera culling. Measure frame time separately on Quest during construction and a moving lap.

The fixed rails behind the window rebuild once per plan. Each straight chord covers at most four sections and deviates by at most 0.35 mm at the original joints. Sleeper spacing, the wheel path and the room-side construction sequence stay independent of this simplification.

### Retired and dormant worlds

Lotus Hollow is recoverable from revision `4ef0b4c`. The retired Alpine terrain, lake, viaduct and baking inputs are recoverable from PlayWall revision `221b0a6`. The active routes still share `journey/valley-route.js`, the station, model helpers and sky textures. Glasswater remains available in source and tests, outside the current rotation.

### Glasswater · 13 December 2026

- The original cloud painting is baked into `journey/summer-sky.webp`. The window shader in `journey/tide.js` reflects it into rippled shallows and draws sleepers, rails, train shade and broken lantern reflections. Two merged meshes supply the posts and lantern glass.
- The train and lamps use the same vanishing point as the water in each eye. The depth taper starts at the wall. A constant-radius turn on `journey/tide-route.js` keeps the locomotive and wagon coupled out of sight during the delivery.
- Glasswater has no active runtime selection in this playtest.

## Freight mode reference · paused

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

## Verification

From the game folder run `node --test journey/*.test.mjs model/*.test.mjs`. For gameplay milestones also run `npm run build`. See [HANDOFF.md](HANDOFF.md) for device checks. The simulation tests do not establish headset comfort or performance.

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
