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
- construction.js builds overhead cedar galleries, chime portals and suspension bridges using the bay sweep.
- levitation.js seats instanced nodes on built sleepers away from furniture, bridges and stacked turns.
- TrackKit.glb is the 8-sample playtest bake. Without it the Vite glob uses procedural replacements.
- Run python src/games/little-railway/blender/track_kit/run.py from repo root for the 128-sample master.
- Blender 4.3 plus Python 3. Review work/Front.png and Back.png before shipping an updated model.
- Eight parts, 5,088 triangles and one 2048² Q90 WebP atlas. Mail fittings reserved for later.
- Debug shows measured left/right/forward reach. Keep 14 sequential builds. Shuffle and waystops remain deferred.
- Low obstructions may trigger an eased rise. Crossings lift together to preserve separation.
- Ignore flush wall boxes within 3 cm of the glass. Only full, usable scans constrain extents.
- All recipes rejected means state.planner.fallback=true and a classic assisted Meadow Loop.
- Clearance is unverified in fallback. Short chest strokes work immediately, without reaching.
- Initialise the flock hidden. Always update world animation, indoor rails and room guides.
- Alpine assets removed. Keep Glasswater dormant, including tide.js, tide-route.js and tests.
- Keep summer-sky.webp for daylight. Shared texture loading moved to texture.js.

## Checks and next steps
- 182 railway and 185 repository tests passed, 72 Blender gear poses clear. Production build includes TrackKit.
- Headless Blender test bake passed fit, 55.335% unique UV coverage, zero repeated pixels and WebP reimport.
- No physical Quest verification of this milestone. Debug remains opt-in only.
1. Compare gate height, early crossings and chime clearance in passthrough.
2. Review full-sample artist bake and rerun railway clearance tests after any mesh changes.
