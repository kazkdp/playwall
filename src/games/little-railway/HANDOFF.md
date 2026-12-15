# The Little Railway · PlayWall on Quest 3

[Live gameplay `2600ef0`](https://kazkdp.github.io/playwall/?perf=1&v=2600ef0) includes `387f188`. [Pages run](https://github.com/kazkdp/playwall/actions/runs/49650721914). Physical Quest feedback is pending.
Fetch `origin/main` and `origin/railway/four-worlds-handoff`. Read this handover from the latter, then root `AGENTS.md`, the game `README.md` and `blender/trains/REPORT.md`. Start gameplay edits from latest main. Only work in `src/games/little-railway/`. Leave the core wall and other games untouched.

## Direction agreed with Kas
- The trains are the stars. Preserve the three designs, the 14 track recipes and the four existing worlds. Rain Valley is deferred. Mines and their assets were retired in `902474d`.
- Aim for Studio Ghibli-inspired magical realism, nostalgic Japanese country railways, warm light and convincing miniature depth. Negative space is king.
- Let distance, silhouettes, sound and tiny discoveries suggest a much larger place. Give every motion a reason and leave some trips quiet. Kas especially likes the people, weather and hanging lanterns.
- No instructions, design picker, tasks or departure gestures. Guide one hand through the build. Let the finished train leave by itself.
- Use Three.js, shared geometry, instancing and restrained lighting. Antigravity handles expensive Blender modelling and baking. Run both train validators after any rebake.

## Latest headset feedback and fixes
- After `902474d` Kas saw about 15 cm of track through closed slats, automatic building after a wave, a close koi and twisting Sunset gangways. The people made a difference.
- `387f188` hides the entire Room track group for the shutter cycle and clips inner steel with stencil bit 0x80. Hide moving stock at full closure. Keep the slats shut while loading.
- `journey/play.js` and `route.js` use palm or fingertip sweeps in either direction. Stop laying on stillness. Let committed pieces settle. The last two sleepers may close a gap.
- Retracing 12 cm of built rail helps distant bends. Repeated 16 cm sideways chest strokes assist seated players after contact or on unreachable plans. Blocked fallback uses 12 cm. No idle build timer.
- `construction.js` seats sleepers, rail shoes, rails and fasteners before the gold pulse launches the train. `wayside.js` hangs wind-responsive lamps from real supports. Keep the underside clear.
- `2600ef0` adds small chance encounters across all four worlds. `farewells.js` chooses a circuit per visit for the ridge flock, hares or sled. Minnows have their own clock. Keep the original swallows, butterfly and shooting stars.

## Rolling stock and journeys
- `game.js` starts with Emerald only. Stage one replacement behind the shutter. Preserve fallback to Emerald or the last working train. From round 5 shuffle once per two-trip world without an immediate repeat.
- Windroot 1 starts on Meadow Loop. Emerald pulls two Lantern Coaches and the rear Crystal Wagon. `freight.js` changes its cargo between trips without an immediate repeat. The second coach meets the platform.
- Windroot 2 brings Sunset Local to Flying Eight. Its last passenger can meet a friend and walk home. `sky.js` and `breeze.js` lift seven tiny birds when the engine reaches a far signal on one of the first two circuits.
- `fleet.js` folds Sunset gangways between sprung end faces. Straight gaps are 25 mm. The rear door is 708 mm behind the cab centre. Coach shells retain their baked lengths. Check bends before modifying shells.
- Lantern Marsh 3–4 features Bramble, rain on trip 3 and a possible parcel on trip 4. `shore.js` shapes the willow and ferry loft on the local mesh before reflection. Keep the paper mask aligned with `blender/marsh/build.py`.
- `koi.js` alternates two giant backs, 3.26 and 2.76 rail metres long, at the far loop. A tiny minnow jumps for 0.29 s and its rings can prompt the angler. `marsh.js` shares ripple buffers.
- Honeywind Hills 5–6 has a mill, gusts, workers, a cart and cyclist. The lamb follows its butterfly. A hare or two can cross the grass beside the orchard. Seat feet on the sampled ground in `hillside.js`.
- Starfall Summit 7–8 reserves one flight for the aurora whale. Foxes and the optional sled stay on the other circuit. Keep the centre open. Ice y=−0.13, straight to z=−11.14, halt at z=−14.
- `service.js`, `halt.js`, `platform.js` and `population.js` coordinate boarding, the 2.65 s stop and distant commuters. Preserve vacated seats, the Lantern Coach ink mask and the Mk II sockets in `interiors.json`.
- `memories.js` remembers the reunion, parcel stage and crossing direction locally. Compare fresh and returning visits. Preserve weather, air sounds, head-relative train audio, waves, palm lights and cupped steam.

## Engineering contracts
- Keep rail sockets x=±0.36 at z=0, hitch 0.2975, parking −0.30 and wheelbases 86 mm Emerald, 156 mm Mk II leads and 115 mm trailers. Keep axle sound, couplers and clearance tests aligned.
- Cap scale at 0.80, target 50 cm below starting eyes, lock on entry and fix the blueprint per round. Rebuild fixed scenic rails once per plan. Keep the ceiling fix from `bb3717d`.
- `envelope.js` keeps XR box labels, validates vertical bounds independently and filters flush wall boxes within 3 cm. A whole-room scan cannot identify an interior corner. Use compact dimensions without usable bounds.
- Respect furniture. If all recipes fail, keep assisted Meadow Loop with `state.planner.fallback=true`. Clearance remains unverified there. Use `?debug=1` for local diagnostics.
- Centreline limits are 0.90 ordinary, 0.96 coil and 1.16 Summit coil in rail metres. Main bends reach 2.46, longer trips 2.85 along +Z. Lift crossings together. Match bridge bays to sleepers on rounds 6 and 13.
- Keep the TrackKit WebP atlas and procedural fallback. Only stones bob. Pitch LR_Yoke with the sleeper, inset 1 mm with straps 2 mm proud. Gate stones sit at y=−.062, z=−.026. Keep lower lamps off.

## Verification and next steps
- Passed 145 railway tests including clearances, 189 repository tests and the production build. Run `node --test journey/*.test.mjs model/*.test.mjs` from this folder. Follow the root testing tiers.
- A 16-trip desktop WebGL run saw all four cargo types and all new encounters. Five closed shutters matched bare boards from six eye positions each. Sampled update P95 was 0.2–0.5 ms in software WebGL. Quest GPU timing is unknown.
- IWER controller test on `387f188` held 17 of 37 sleepers through a nine-second pause, then resumed to departure and menu. Optional controller visuals failed to download. No input changes in `2600ef0`.
1. Start with Kas’s headset feedback. Pause a one-hand build, resume from a seat, lean to both sides during the first two closures and watch the Sunset joints on Flying Eight.
2. Check how much of the giant koi shows, whether the new willow frames the train and whether the small discoveries reward lingering. Adjust position, timing or silhouette first.
3. Compare `?perf=1` on all four worlds after 15 minutes. Check missed frames, Game JS and GPU P95 where available against the README targets. Prioritise measured hitches.
