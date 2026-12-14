# Little Railway · Quest 3 track playtest · 14 December 2026

Game-only work under `src/games/little-railway/`. Follow root AGENTS.md.
Quest confirmed the ceiling fix on bb3717d. Play-space bounds span the entire scan and cannot identify an interior corner.
Railway independently validates vertical bounds for furniture filtering and track clearance.

## Active contracts
- `game.js` loads the train, Windroot, Lantern Marsh, Gates, Wayside and three skies.
- `journey/play.js` defaults to mineEnabled=false. Build → gold → continuous lap → return.
- The berth still signals sunset and the return leg. The shutter swaps worlds every two rounds.
- Turn mineEnabled on to restore the eight freight journeys, SDK interaction and geode.
- `builds.js` supplies 14 modular recipes. `room-route.js` fits independent wings and hills.
- `adventure.js` handles over/under crossings and coils. `route.js` measures the shared 3D path.
- Preserve the two x=±0.36 sockets at z=0 in rail space, hitch 0.2975 and parked distance −0.30.
- Keep scale locked on entry and the blueprint fixed per round. Retain short-stroke assistance.
- Missing scans use compact dimensions. Known limits and furniture constrain the plan.
- Add ?debug=1 for the local planner card with scan values, raw/kept counts and rejections.
- The core supplies bounded XR meshes as world boxes. Retain labels on conversion to stage space.
- envelope.js excludes shells and slabs before sizing and fitting. It samples the train plus local deck bounds.
- Meadow Loop stays compact. Later builds use open +Z up to 2.85 rail metres and fit each side independently.
- Scanned centreline limits per side are 0.90 m ordinary, 0.96 m coil, 1.16 m Summit coil only at scale 1.
- Debug shows measured left/right/forward reach. Keep 14 sequential builds. Shuffle and waystops remain deferred.
- Low obstructions may trigger an eased rise. Crossings lift together to preserve separation.
- Ignore flush wall boxes within 3 cm of the glass. Only full, usable scans constrain extents.
- All recipes rejected means state.planner.fallback=true and a classic assisted Meadow Loop.
- Clearance is unverified in fallback. Short chest strokes work immediately, without reaching.
- Initialise the flock hidden. Always update world animation, indoor rails and room guides.
- Alpine assets removed. Keep Glasswater dormant, including tide.js, tide-route.js and tests.
- Keep summer-sky.webp for daylight. Shared texture loading moved to texture.js.

## Checks and next steps
- 181/181 game tests passed, including a simulated 14-round no-scan cycle, freight and clearance.
- Open-plan screenshot regression fits all 14 in sequence without fallback. Cedar Cape reaches 0.90 m left at scale 1.
- npm run build passed with the Vite chunk-size warning. No browser or physical Quest verification.
1. Check Cedar Cape framing and Summit Express with ?debug=1. Zero boxes means unseen obstacles remain possible.
2. Compare seated reach, crossing selection and sustained frame rate with a scanned room.
3. Use those results to tune builds before expanding the catalog. World work stays paused.
