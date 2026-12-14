# Little Railway · Quest 3 track playtest · 14 December 2026

Game-only work under `src/games/little-railway/`. Follow root AGENTS.md.
The workspace started at fd1104d with local Alpine work matching e805090.
Only this game was refreshed from 221b0a6 before editing. No deployment.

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
- Inspect state.planner for requested, actual, mode, variant and rejected alternatives.
- No fit means waiting without hand targets, retrying every half second.
- Alpine assets removed. Keep Glasswater dormant, including tide.js, tide-route.js and tests.
- Keep summer-sky.webp for daylight. Shared texture loading moved to texture.js.

## Checks and next steps
- 155/155 game tests passed, including a simulated 14-round no-scan cycle, freight and clearance.
- npm run build passed with the Vite chunk-size warning. No browser or physical Quest verification.
1. Check Flying Eight on round 2, Corkscrew on 4 and Twin Spirals on 7 with no scan.
2. Compare seated reach, crossing selection and sustained frame rate with a scanned room.
3. Use those results to tune builds before expanding the catalog. World work stays paused.
