# Little Railway · Quest 3 track playtest · 14 December 2026

Game-only work under `src/games/little-railway/`. Follow root AGENTS.md.
Quest ceiling fix after 18a3512. Core play-space.js now validates padded downward planes before selecting the lowest valid ceiling.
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
- Meadow Loop stays compact. Later builds use open +Z up to 2.65 rail metres and fit each side independently.
- Low obstructions may trigger an eased rise. Crossings lift together to preserve separation.
- Ignore flush wall boxes within 3 cm of the glass. Only full, usable scans constrain extents.
- All recipes rejected means state.planner.fallback=true and a classic assisted Meadow Loop.
- Clearance is unverified in fallback. Short chest strokes work immediately, without reaching.
- Initialise the flock hidden. Always update world animation, indoor rails and room guides.
- Alpine assets removed. Keep Glasswater dormant, including tide.js, tide-route.js and tests.
- Keep summer-sky.webp for daylight. Shared texture loading moved to texture.js.

## Checks and next steps
- 164/164 game tests passed, including a simulated 14-round no-scan cycle, freight and clearance.
- Inverted ceiling regression planned all 14 requested routes without fallback. npm test passed 185/185.
- npm run build passed with the Vite chunk-size warning. No browser or physical Quest verification.
1. Confirm ceilY above floorY + 1.4 and rounds 1–4 on Quest with ?debug=1. Capture the card if Meadow repeats.
2. Compare seated reach, crossing selection and sustained frame rate with a scanned room.
3. Use those results to tune builds before expanding the catalog. World work stays paused.
