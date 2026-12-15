# The Little Railway · PlayWall on Quest 3

Last gameplay build `1bd6eec` deployed successfully to [GitHub Pages](https://kazkdp.github.io/playwall/?perf=1&v=1bd6eec). Kas reported smooth Quest play on `e13e9af`. Headset feedback on the four-world update is pending.
Fetch current `origin/main` for gameplay work. Read root `AGENTS.md`, the game `README.md` and `blender/trains/REPORT.md`. Work only under `src/games/little-railway/`. Leave mines, other games and the core wall untouched.

## Direction agreed with Kas
- The three train designs and the basic track designs are finished. Preserve all 14 recipes. Refine the four existing worlds. Rain Valley is deferred.
- Aim for Studio Ghibli-inspired magical realism, nostalgic Japanese country railways and the illusion of a much larger world beyond the glass. Keep the trains centre stage.
- Negative space is king. Let distance, silhouette, light, sound and a few well-timed movements suggest the rest. Keep the centre open, especially on the lake.
- Every action needs a reason, a place to begin and somewhere to go. The three departing swallows are the benchmark. Avoid sudden appearances, oversize characters and constant loops.
- Leave some journeys quiet. Vary the cast and let people remember earlier trips. Watching alone should always be enough. Preserve automatic construction and departure.
- Kas is comfortable spending some Quest headroom on visible improvements. Measure the result and optimise where needed. Reuse assets and favour Three.js illusions. Antigravity handles expensive Blender modelling and baking.

## Journey through the four worlds
- `game.js` loads only Emerald initially. Stage swaps under the closed shutter, mount one train at a time and retain the working fallback.
- Keep `mineEnabled=false` in `journey/play.js`. The seven original Waystops remain paused and their GLB stays unloaded. Only freight and explicit Waystop runs use the receiving dock and chest.
- Windroot 1–2 starts with Emerald Express, Crystal Wagon and Lantern Coach on Meadow Loop. The first shutter brings Sunset Local Mk II and three trailers to Flying Eight. The rear passenger meets a friend and walks home before the cottage lights up.
- Lantern Marsh 3–4 features Bramble Mk II. Round 3 brings rain, matching ripples, a fishing line lifting and frogs going quiet. Round 4 sends the red parcel if it has yet to travel.
- Honeywind Hills 5–6 receives the parcel at the bakery. Look for the lamb on one trip and a cyclist behind the mill on the other. From round 5 shuffle trains once per world without immediate repeats.
- Starfall Summit 7–8 has one aurora whale flight and a separate white fox crossing. Later visits can be quiet. Fit flight height to the initial view. Keep the animals moving during stops.
- The four worlds repeat in pairs. The cottage garden, delivered parcel and fox trail reward return visits. A new game starts on Meadow Loop even with saved progress.

## Active systems in journey/
- `memories.js` stores only homecoming, parcel stage and crossing direction in `playwall.little-railway.stories.v1`. Blocked storage falls back to session memory. Use a fresh browser profile to check first-time stories.
- `service.js`, `halt.js` and `platform.js` coordinate bookings, the 2.65 s stop, door, keeper’s lamp and parcel. Preserve occupied and vacated seats across blueprints.
- `passengers.js` and `occupants.js` share one instanced draw. Keep the Lantern Coach ink mask, open Mk II windows, real seated figures and measured `interiors.json` sockets.
- `fleet.js`, `carriage.js`, `rail-audio.js` and `train-light.js` handle suspension, head-relative sound, axle timing and lighting. Occasional embers, lamp sequences and fireflies skip whale trips.
- `greetings.js` and `charms.js` use existing wall hand samples for waves, cupped steam, palm lights and a brushed bell or paper lamp. Omit fittings on fallback or unsafe spans.
- `weather.js` coordinates the ambient mixer and weather. Keep the sky, rain, reflections and night lighting coherent in both eyes. `daylight.js` distinguishes actual lamps from scenery.
- `sky.js`, `breeze.js` and `neighbours.js` cover clouds, swallows and distant residents. A full-height traveller is 112.5 mm.
- `marsh.js` and `koi.js` share the waterline. Keep the ferry pane mask aligned to `blender/marsh/build.py`.
- `honeywind.js` and `hillside.js` share ground heights.
- `summit.js` and `polar-night.js` share ice y=−0.13. The 30.9 m lake route runs straight to z=−11.14 and stops at z=−14. Foxes cross beneath both tracks.

## Engineering contracts
- `builds.js`, `room-route.js`, `adventure.js` and `route.js` fit and measure independent wings, hills and crossings. Rebuild fixed `scenic-track.js` rails once per plan.
- Preserve rail-space sockets x=±0.36 at z=0, hitch 0.2975 and parked distance −0.30. Wheelbases are 86 mm Emerald, 156 mm Mk II leads and 115 mm trailers. Run both train GLB validators after any rebake.
- Cap scale at 0.80, target 50 cm below starting eyes, lock on entry and keep each round’s blueprint fixed. A palm or fingertip sweep starts construction. Keep the seated 16 cm chest sweep.
- `envelope.js` filters shells and slabs and checks train and deck bounds. Keep XR box labels, validate vertical bounds independently and ignore flush wall boxes within 3 cm. Whole-room bounds cannot identify an interior corner.
- Use compact dimensions without a usable scan. Respect known furniture. If all recipes fail, retain assisted Meadow Loop with `state.planner.fallback=true`. Clearance is unverified there. Keep 12 cm sideways assistance and `?debug=1` diagnostics.
- Centreline limits are 0.90 ordinary, 0.96 coil and 1.16 Summit coil in rail metres. Main bends reach 2.46, longer rides up to 2.85 along +Z. Lift crossing levels together. Match bridge bays to sleepers on rounds 6 and 13.
- `levitation.js` keeps stones 1 m from gates and 2 m apart, clear of furniture and stacked turns. Gate mounts sit at y=−.062, z=−.026 and scale down near edges. Keep lower gate lamps off.
- Preserve the TrackKit WebP atlas and procedural fallback. Pitch the fixed LR_Yoke with the sleeper, inset 1 mm with straps 2 mm proud. Only the stones bob.
- Full rooms can reach ±31–38 cm vertically. Compact rooms limit grade and height. Retain the ceiling fix from `bb3717d`.

## Verification
The release passed 230 railway tests, 189 repository tests, production build and a 16-round browser simulation. IWER passed construction, bell, wave and menu return despite optional visual model download failures. Browser Game JS P95 was about 0.2 ms. Physical Quest GPU timing remains unknown.
From the game folder run `node --test journey/*.test.mjs model/*.test.mjs`. Follow the root testing tiers for future releases.

## Recommended next steps
1. Start with Kas’s feedback on `1bd6eec`. Check whether the bell, palm lights and station salute are discoverable, the shower and audio feel natural, and the parcel can be followed from the usual seated view. Compare fresh and returning visits.
2. I recommend a timing and visibility pass based on what Kas actually missed. If the train hides the keeper or handoff, adjust the walk, silhouette and lamp cue first. Preserve quiet stretches and leave the whale its own moment.
3. Recheck `?perf=1` after 15 minutes across all four worlds, including shutter changes. Compare missed frames, Game JS and GPU P95 where available. Prioritise measured hitches. Keep the existing headroom target in the README.
