# Little Railway · Quest 3 track playtest · 14 December 2026

Game-only work under `src/games/little-railway/`. Follow root AGENTS.md.
Quest confirmed the ceiling fix on bb3717d. Play-space bounds span the entire scan and cannot identify an interior corner.
Railway independently validates vertical bounds for furniture filtering and track clearance.

## Active contracts
- `game.js` loads the train, Windroot, Lantern Marsh, Gates, Wayside, optional TrackKit and three skies.
- `journey/play.js` defaults to mineEnabled=false. Build → gold → continuous lap → return.
- The berth still signals sunset and the return leg. The shutter swaps worlds every two rounds.
- Turn mineEnabled on to restore the eight freight journeys, SDK interaction and geode.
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
- Nine parts, 4,512 triangles and one 2048² WebP atlas. Mail and overhead fittings are reserved for later.
- Debug shows measured left/right/forward reach. Keep 14 sequential builds. Shuffle and waystops remain deferred.
- Low obstructions may trigger an eased rise. Crossings lift together to preserve separation.
- Ignore flush wall boxes within 3 cm of the glass. Only full, usable scans constrain extents.
- All recipes rejected means state.planner.fallback=true and a classic assisted Meadow Loop.
- Clearance is unverified in fallback. A 12 cm sideways chest stroke helps there or when all guides are distant.
- Follow blue guides with palm or fingertip. After starting, a 3.5 s stall fills up to 20 cm, enclosed gap first.
- Initialise the flock hidden. Always update world animation, indoor rails and room guides.
- Alpine assets removed. Keep Glasswater dormant, including tide.js, tide-route.js and tests.
- Keep summer-sky.webp for daylight. Shared texture loading moved to texture.js.

## Checks and next steps
- 186 railway and 185 repository tests passed, 72 Blender gear poses clear. Production build includes TrackKit.
- IWER passed on Meadow Loop. Off-guide motion built 0, palm sweep 12, first idle repair 7 more, home returned.
- Split TrackKit passed Blender fit, 41.21% unique UV coverage, zero repeated pixels and WebP decode.
- No physical Quest verification of this milestone. Debug remains opt-in only.
1. Check the palm and fingertip sweep, pause timing and both gate mounts in passthrough.
2. Rerun railway clearance tests after any mesh changes.
