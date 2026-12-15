# Little Railway · Mk II trains · Quest playtest

Game-only work under `src/games/little-railway/`. Follow root AGENTS.md. Leave mines and core wall untouched.
GitHub Pages deployed Mk II from main `ddc276e` (run 49538065641). The older three-train-test branch predates Mk II. Start gameplay work from current main.
Passed 189 repo tests, 222 railway tests, both GLB validators, production build and 11 desktop rounds. Shared chunk warning remains. Quest 3 check pending.
Quest confirmed the ceiling fix on bb3717d. Play-space bounds span the entire scan and cannot identify an interior corner.
Railway independently validates vertical bounds for furniture filtering and track clearance.

## Active contracts
- `game.js` loads Emerald on entry and stages replacements under the closed shutter. Missing alternates fall back to Emerald or the last working train.
- `journey/play.js` defaults to mineEnabled=false. Build → gold → lap with optional rolling Waystop → return.
- Every two trips the shutter cycles Windroot → Lantern Marsh → Honeywind Hills → Starfall Summit. Freight keeps the original two worlds.
- Keep mineEnabled off. The eight freight journeys, SDK interaction and geode remain available in code.
- `builds.js` supplies 14 modular recipes. `room-route.js` fits independent wings and hills.
- `adventure.js` handles over/under crossings and coils. `route.js` measures the shared 3D path.
- Preserve the two x=±0.36 sockets at z=0 in rail space, hitch 0.2975 and parked distance −0.30.
- Cap uniform scale at 0.80, target 50 cm below starting eyes (11 cm lower), lock on entry and the blueprint fixed per round. Retain short-stroke assistance.
- Missing scans use compact dimensions. Known limits and furniture constrain the plan.
- Add ?debug=1 for the local planner card with scan values, raw/kept counts and rejections.
- The core supplies bounded XR meshes as world boxes. Retain labels on conversion to stage space.
- envelope.js excludes shells and slabs before sizing and fitting. It samples the train plus local deck bounds.
- Meadow Loop stays compact. Later builds use open +Z up to 2.85 rail metres and fit each side independently.
- Centreline limits in rail metres are 0.90 ordinary, 0.96 coil, 1.16 Summit coil.
- Main bends at 2.46 rail metres, longer slalom/multi-span trips and obstacle detours up to 2.85.
- Full-room profiles reach ±31–38 cm on the larger rides. Compact rooms limit grade and vertical range.
- High Suspension (#6) and Summit Express (#13) attach each bay to its matching sleeper on the same pass.
- Both gates seat on a TrackKit stone at rail y=-.062, z=-.026, scaled down near an edge. Keep lower lamps off.
- levitation.js leaves 1 m along either approach and 2 m between other stones. Skip furniture and stacked turns.
- Windroot replaces the hanging railway lamps with stones. Smaller Lantern Marsh stones sit over elevated bays.
- TrackKit.glb retains the uploaded WebP atlas. LR_Yoke is a separate fixed mesh with straps 2 mm proud.
- Align yoke with sleeper pitch, seated 1 mm into the wood. Only the stones bob. Use procedural fallback without GLB.
- Run python src/games/little-railway/blender/track_kit/run.py from repo root for a new 128-sample bake.
- Low obstructions may trigger an eased rise. Crossings lift together to preserve separation.
- Ignore flush wall boxes within 3 cm of the glass. Only full, usable scans constrain extents.
- All recipes rejected means state.planner.fallback=true and a classic assisted Meadow Loop.
- Clearance is unverified in fallback. A 12 cm sideways chest stroke helps there or when all guides are distant.
- One palm or fingertip sweep starts automatic construction. A seated 16 cm chest sweep also works. Freight keeps its original assistance.
- Initialise the flock hidden. Update world animation and room guides. Rebuild fixed scenic-track.js rails once per plan.

## Waystop Deck
- Keep the 14 tracks sequential. Seven optional stories cross the pane. Only scheduled platform stops pause the train.
- Rebuild Waystops.glb with blender/waystops/build.py plus deck.py. 31 parts, 32,228 triangles, one 2048² WebP.
- journey/waystop.js schedules balloon then sheep from round 2, then five shuffled visits. Rest after every four visits. One surprise at most.
- Defer an unsafe draw. Short chest motions assist distant prompts. Ignored invitations always resolve.
- journey/encounters.js drives the deck. balloon.js handles Pippin, the parachute and the reunion.
- passage.js brings visitors through the pane. sky-family.js replaces the star with two procedural sky whales.
- Brush for sheep, bell and water. Lift and sweep for passenger, station, parcel and calf.
- Waystops use the open wagon or the 154 mm roof tray. Bramble shifts the encounter clock forward by one hitch.

## Worlds and checks
- journey/koi.js supplies two deeper koi and two lilies to marsh.js under the reflections.
- halt.js adds far passenger stops to the first three worlds. Honeywind bakery and delivery berth sit together on the viaduct.
- fleet.js and train-sound.js drive the intro. Round 1 Meadow Loop has Emerald Express, Crystal Wagon and Lantern Coach. The first shutter swaps trains within Windroot.
- Round 2 Flying Eight has Sunset Local (cab + 3 shared trailers). First trailer carries guests, last opens at the platform. Rounds 3–4 use solo Bramble in Lantern Marsh.
- From round 5 shuffle once per world without immediate repeats. Mk II lead wheelbase 156 mm, trailer 115 mm. See blender/trains/REPORT.md for sockets. Reuse baked assets and glow batches to protect Quest headroom.
- summit.js and polar-night.js build the snowbound observatory, lights and sky whale. farewells.js adds passive return moments.
- neighbours.js animates the clothesline, fisherman, meadow flock and fox. carriage.js drives the lanterns, fireflies, hanging grips and compartment lighting.
1. Await headset feedback. Quest check shutter waits, wheel contact on bends, loaded gates, wipers, chimes, couplings, handoffs and rear stop in rounds 1–3.
2. Use https://kazkdp.github.io/playwall/?perf=1&v=ddc276e (journey/performance.js) for local cadence, Game JS and optional GPU times. Test all worlds after 15 minutes.
