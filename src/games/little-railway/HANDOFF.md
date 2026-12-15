# Little Railway · The Living Railway · Quest playtest

Game-only work under `src/games/little-railway/`. Follow root AGENTS.md and base changes on current main. Leave the core wall untouched.
Quest feedback on 902474d identified automatic building, exposed rail ends and twisting gangways. The follow-up awaits hardware checks.
Preserve negative space, quiet trips, rare connected stories and a clear view of the train. Use Antigravity for expensive Blender work. Run both validators under blender/trains after rebaking.
Quest confirmed the ceiling fix on bb3717d. Play-space bounds span the entire scan and cannot identify an interior corner.
Railway independently validates vertical bounds for furniture filtering and track clearance.

## Active contracts
- `game.js` loads Emerald on entry and stages replacements under the closed shutter. Missing alternates fall back to Emerald or the last working train.
- `journey/play.js` runs build → fasten → gold → lap with optional wave → return. Keep automatic departure and avoid prompts or menus.
- Three trains and 14 recipes are final. Defer Rain Valley. Every two trips the shutter cycles Windroot → Lantern Marsh → Honeywind Hills → Starfall Summit.
- The shutter shares the aperture plane and clears only stencil bit 0x80 under its boards. Hide the entire Room track group for the full shutter cycle. Hold it closed until the next train is ready.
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
- wayside.js hangs paper lanterns from eaves, poles, an awning and tent ridges. Link sway to weather and keep the underside of the track clear.
- TrackKit.glb retains the uploaded WebP atlas. LR_Yoke is a separate fixed mesh with straps 2 mm proud.
- Align yoke with sleeper pitch, seated 1 mm into the wood. Only the stones bob. Use procedural fallback without GLB.
- Run python src/games/little-railway/blender/track_kit/run.py from repo root for a new 128-sample bake.
- Low obstructions may trigger an eased rise. Crossings lift together to preserve separation.
- Ignore flush wall boxes within 3 cm of the glass. Only full, usable scans constrain extents.
- All recipes rejected means state.planner.fallback=true and a classic assisted Meadow Loop.
- Clearance is unverified in fallback. A 12 cm sideways chest stroke helps there.
- Palm and fingertip strokes lay track in either direction. Pause on stillness. Repeated sweeps along finished track or seated 16 cm strokes can reach distant gaps.
- Initialise the flock hidden. The distant flock uses the same draw and takes off as the engine approaches the ridge. Rebuild fixed scenic-track.js rails once per plan.

## Travelling home
- passengers.js uses one instanced draw across the mounted train. Keep the Lantern Coach ink mask. occupants.js seats Mk II drivers and passengers using interiors.json dimensions.
- service.js assigns varied occupants, remembers empty seats and uses the halt.js clock. Do not reset the cast on a blueprint change.
- Round 2 rear passenger meets a friend at the distant Windroot halt. The cottage window lights after the walk.
- greetings.js and charms.js use wall input. Optional palm lights, cupped steam and waves. Keep automatic departure.
- daylight.js shades distant details with haze and a night wash. Mark actual lamps separately. Introduce residents on the first visit. Later visits can be quiet.
- One of rounds 7–8 has an aurora whale. Later visits may be quiet. Fit the flight to the initial view. Keep the white foxes on the other circuit. Use elapsed time so the animals move during station calls.

## Worlds and checks
- marsh.js shares the willow and ferry lighting with their reflections. Keep the paper panel mask aligned to blender/marsh/build.py. shore.js shapes the crown and loft. koi.js supplies koi, leaping minnows and lilies.
- halt.js and platform.js share the stop clock. memories.js keeps only reunion, parcel and pawprint progress locally. weather.js times air, gusts, showers and ambient calls.
- fleet.js and rail-audio.js share axle distances. train-light.js projects gate and halt light onto rolling stock. Round 1 Meadow Loop has Emerald Express, two Lantern Coaches sharing the shell and the rear Crystal Wagon. freight.js changes cargo each Emerald trip. The first shutter swaps trains within Windroot.
- Round 2 Flying Eight has Sunset Local (cab + 3 shared trailers). Pleated gangways span 25 mm straight gaps. The platform door is 708 mm behind the cab centre. Rounds 3–4 use solo Bramble in Lantern Marsh.
- From round 5 shuffle once per world without immediate repeats. Mk II lead wheelbase 156 mm, trailer 115 mm. See blender/trains/REPORT.md for sockets.
- summit.js and polar-night.js share the ice level at y=-.13. Keep the centre open. The 30.9 m line runs straight to z=-11.14. The passenger platform sits at z=-14 in the far loop.
- neighbours.js uses 112.5 mm for a full-height traveller. Keep the three swallows in breeze.js. Hares dash through the orchard and a child sometimes rides on a sled in population.js. Four white foxes pass under both tracks between z=-5.4 and -7.82.
- population.js batches extra travellers and distant walkers. Keep groups clear of the reunion and postal stops. Both giant koi surface rarely in the far half of Lantern Marsh.
1. On Quest pause mid-build, finish with one hand and check the first two shutter changes from an angle. Watch the carriage gaps through Flying Eight.
2. Use https://kazkdp.github.io/playwall/?perf=1 (journey/performance.js) for local cadence, Game JS and optional GPU times. Test all worlds after 15 minutes.
