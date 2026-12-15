# The Little Railway

## Quest 3 playtest · The Living Railway

The blue rails brighten near a palm or fingertip. Sweep either way to lay a stretch of track. When the hand stops, the pieces already in motion settle and the railway waits. Following an already built stretch again helps with distant bends. Short sideways sweeps at chest height also work from a seat. Once the final joint is in place the gold pulse and departure signal launch the train automatically. It returns to the left gate before the next blueprint appears.

The 14 builds start with Meadow Loop, Flying Eight, Cedar Cape and Corkscrew. The remaining builds introduce a slalom, a suspension bridge, twin spirals, a dip, a reversed crossing, opposing hills, a left coil, a pinched waist, a crossed spiral and a final pair of crests. The player never has to walk around the track.

- High Suspension (6) and Summit Express (13) have suspension bridges. Each gate sits on a stone in every world. Other stones stay at least 1 m along the track from either gate and 2 m apart from one another. Their wooden mounts stay attached while the crystals bob.
- `journey/builds.js` combines approach widths, bends, hills, bridge bays and crossing or coil variants. `room-route.js` and `adventure.js` fit them to available space. `route.js` measures the 3D path for the existing train, construction and sweep code.
- Missing scans use compact dimensions. Only complete, usable scans resize the planning envelope. Furniture can still constrain the route. When all candidates fail, an assisted Meadow Loop remains visible. Use short strokes near the chest and avoid reaching toward obstacles. A room scan cannot guarantee clear reach.
- `game.state.planner` holds the scan mode, requested and actual build, variant, fallback flag and rejection reasons for the current round. No room data is logged or transmitted.

### Train order

| Round | Route | Train | What to check |
| --- | --- | --- | --- |
| 1 | Meadow Loop | Emerald Express | Steam rods, two Lantern Coaches and changing loads in the rear Crystal Wagon |
| 2 | Flying Eight | Sunset Local | One cab and three coaches, paired horn, cab wipers, swaying handgrips, warm windows that light in sequence and a sliding rear door at the far stop |
| 3 | Cedar Cape | Bramble | A garden tram with blue luggage, swinging lanterns, fireflies over the marigolds, brass chimes, wheel clatter and steam from the front chimney |

The first shutter changes trains within Windroot. The second takes you to Lantern Marsh. Bramble stays for round 4. From round 5 the railway draws one train per two-trip world, shuffling all three before repeating. The next world gets a different train. Only Emerald loads at entry. The game requests a replacement when the shutter closes and keeps the shutter down until the load settles. It mounts one train at a time, disposes of the outgoing train and keeps the same models across consecutive trips. Missing alternates fall back to Emerald. If that also fails the previous train stays in service.

`journey/fleet.js` assembles the [baked shells](blender/trains/REPORT.md), shares a single rotating axle mesh per Mk II train and reuses one Sunset trailer mesh for all three coaches. Bramble and the Sunset cab use a 156 mm wheelbase, the trailers use 115 mm, and Emerald retains 86 mm. Keep the solver, authoring guides, wheel clatter and clearance checks aligned. Sunset Local has 25 mm gaps on straight track, with the rear door 708 mm behind the cab centre. Each flexible gangway joins the corners of the two sprung end walls. The pleats and drawbars share one draw call. Bramble stops with its door 69 mm ahead of centre. `journey/train-sound.js` uses the existing audio mixer.

The Emerald Express pulls two Lantern Coaches followed by the open Crystal Wagon. `journey/freight.js` fits parcels, mandarin crates, hydrangeas or travelling quilts inside the brass rails. Only one load is visible and the next Emerald journey carries something different. Both coaches share geometry and have independent suspension and occupants. The second coach lines up with the distant stops. If the coach fails to load, the open wagon continues the journey without passengers.

Rebuild the vertex-coloured shell from this directory with `blender -b -t 4 --python-exit-code 1 -P blender/trains/coach.py`. It seats on a 50 mm deck and shares the wagon wheel geometry. The centre spacing is 297.5 mm then 255 mm on straight track. `journey/coach.js` allows extra clearance on curves and grades. The [original alternate train brief](blender/trains/ANTIGRAVITY.md) describes Mk I. Follow the [Mk II report](blender/trains/REPORT.md) for current asset limits and sockets.

### On the move

- `journey/rail-audio.js` uses the wall mixer and head pose for stereo, distance filtering and small pitch shifts. Both axles of each car cross the same joints. Three impact sounds are generated once per session. IWSDK AudioSource accepts file paths, so the clocked steam, motor and rail sounds use the existing Web Audio context. The original short cues still work without spatial audio.
- `journey/carriage.js` springs the body above the solved chassis. Launch time is 1.64 s on Emerald, 1.19 s on Sunset and 1.5 s on Bramble. The brakes, wheels, moving grips and lanterns use the actual journey speed. The door and platform light share the 2.65 s stop.
- `journey/train-light.js` projects the gate and platform lights onto the moving train. Each car shares its lamp setting with its occupants. Moonlight catches roof edges and brass, with a turquoise wash over the lake. No additional lights, geometry or render passes are needed.
- Drivers glance down the line and towards the halt. Readers lower their books and a small Mk II passenger can point during the whale flight. A wave takes priority.
- Each eligible trip has a 43% chance of a train moment. Emerald sheds four embers from the steam, Sunset lights up from front to rear before a bell answers, and Bramble's fireflies leave the flower boxes and follow the tram. Skip the following trip and any whale flight.

## Discoveries on the line

The three train designs and the 14 track recipes are settled. Work on the four existing destinations. Keep the Rain Valley idea for later.

- The sleepers are clear underneath. The gold pulse still cues automatic departure. The wind catches hanging lanterns at the cottage and ticket office, the ferry, the bakery awning and the ridge poles of the winter camp. The same instanced paper lanterns hang from the Marsh poles.
- Try an open, upturned palm below a passing car. A few points of light settle and lift away. Two open hands can briefly collect the steam. A goodbye wave while the train is away can earn a lantern salute at the halt.
- `journey/weather.js` times sounds and changes of weather from departure. Each world has its own cues through the shared wall mixer. Windroot has chimes, light breaking through clouds and occasional faraway windows moving across a pass. The Marsh gets a shower on trip three and sometimes on later visits. Each streak shares its water contact with its ripple. The fisherman draws in his line as the frogs fall silent. Across the Hills a cyclist takes the mill lane on the alternate trip to the lamb. On the lake the snow blows across the headlamp and distant windows dim as the train leaves.
- `journey/platform.js` keeps the staff, lamp and post on the station clock. A red parcel leaves the Marsh on the second crossing and goes to the bakery. The garden flowers after the Windroot reunion. Tracks remain on the ice after the foxes pass.
- `journey/memories.js` stores only the completed homecoming, parcel stage and fox crossing direction in the local browser key `playwall.little-railway.stories.v1`. No positions or room data are saved. Private or restricted browsers can keep the stories in memory during the current visit. Every new game still starts on Meadow Loop.

## Travelling home

A passenger may answer a small side-to-side wave while the carriage passes through the room. Use an open hand or a controller. Steam curls around a nearby open hand. Watching is enough to complete every journey.

- `journey/passengers.js` keeps all travellers in one instanced batch on the active train. The Lantern Coach retains its paper profiles and the original ink mask. Sunset Local and Bramble have open windows, 3D drivers at the controls and individual passengers on the benches. `journey/occupants.js` uses the seating coordinates from [the Blender guide](blender/trains/interiors.json). Run `node blender/trains/check.mjs` to verify the seat positions, driver sightlines and all 44 openings after a rebake.
- `journey/carriage.js` warms the cabin surfaces using the atlas split. The grip straps on Sunset Local stay pinned to their overhead rails. Look into the last car from the platform side as its doors slide open.
- `journey/service.js` chooses who travels. The first Sunset Local visit to Windroot has a homecoming. Watch a seat empty in the rear carriage and look for two figures on the plank walk to the left of the far halt. Their cottage light comes on once they reach home. At busier stops up to three travellers exchange places through the same door. Watch for families, a late arrival and people who stay behind. The reunion, mail transfers and winter camp keep the single-traveller staging.
- `journey/population.js` shares one instanced draw between additional passengers and distant walkers. Look left above the clouds for the Windroot footbridge and homes lighting up one by one. In Honeywind a cart and a bicycle take turns on the lane while workers gather the harvest. Two explorers follow the snow bank on a non-whale trip.
- `journey/halt.js` and the carriage share one stop clock. Keep the 2.65 second dwell and the same occupants across a change of blueprint. `journey/greetings.js` uses existing PlayWall palm and grip samples for a reversal gesture, with one response at most per trip.

## Windroot, Lantern Marsh, Honeywind Hills and Starfall Summit

The cedar shutter changes destinations every two circuits. The eight-round cycle repeats independently of the 14 blueprints. The four routes share both gates. The light on the timbers follows the passing engine. The rails closest to the glass pick up the colour of the sky and the gate lamps. Windroot and Lantern Marsh have small passenger shelters on the distant ridge. Honeywind receives deliveries at the viaduct bakery. Starfall serves a winter camp on the far shore. The train pauses for 2.65 seconds at the passenger stop in each world.

**Rounds 1–2 · Windroot (27.4 m).** A distant cloud bank shares the painted sky pass and shifts with the viewing position. A tiny flock scatters as the engine approaches one of the two distant signals on one of the first two trips. It shares the articulated wings of the three closer swallows. On the island, the seeds drift in a separate batch and a single spray mesh sits on the tree. The shader bends the upper foliage and signal flag. Four lanterns and the root beacon light up as the train reaches the berth. Look past the right bend for cedars and a shrine gate in the evening haze. They share the signal mesh.

**Rounds 3–4 · Lantern Marsh (26.5 m).** `journey/shore.js` shapes the willow crown and adds the ferry loft and its round paper window. The willow and its reflection share the same breeze and moonlight. Tiny minnows leap for a fraction of a second. Their ripples linger and the fisherman may lift his rod. The last of the ferry office lights comes on at dusk. The lights across the marsh and their reflections share the horizon shader. Two giant koi, 3.26 and 2.76 rail metres long, take turns surfacing beyond the fishing punt near the far loop. Only their backs catch the light. The first rise peaks after 19–26 seconds of Marsh time, then 38–67 seconds separate the peaks. The clock continues across both trips. A few lantern boats choose new anchorages behind the shutter. Only the fins have reverse faces so each cheek hides the far eye in profile. The paired rings mark the shallowest part of each dive. Two small water lilies sit among the reeds. See `journey/koi.js` for these details and `journey/marsh.js` for the water, reflections, petals, fireflies and mist. The editable scene lives in `blender/marsh/`. Run `node survey.mjs` there if the route changes.

**Rounds 5–6 · Honeywind Hills (28.6 m).** Look for a hare or two bounding between the trees and the lane. A gust runs through the orchard, wheat and mill on the approach to the viaduct. The sky and fields turn amber as the train climbs. The field mesh carries the shadows under trees and hay bales. `journey/hills-route.js` measures the climb to the six-arch viaduct. `journey/hillside.js` fits the pasture and ballast to the line and renders the ridges in front of `honeywind.webp`. `journey/honeywind.js` supplies the orchard, viaduct and animated leaves. The bakehouse and rotating sails are procedural in `journey/mill.js`.

**Rounds 7–8 · Starfall Summit (30.9 m).** Two straight tracks run from the gates across the frozen lake. The line opens out after 11.14 rail metres and turns at a canvas waiting room 14 rail metres behind the glass. The door aligns with the platform between the two bends. Warm lights along the shore brighten as the train approaches. On some trips a traveller pulls a child on a little sled between the two western shelters. The sled stays home during the whale flight. `journey/summit.js` batches the tents, snow shelters and lanterns with the trestles. The reflected railway samples the same frost as the sky pass in `journey/polar-night.js`. No extra GLBs or per-eye render targets are needed.

Each location remembers its previous return moment. Windroot can have swallows, seeds and a meteor. Marsh lanterns follow the train and the water can host drifting candles or spiralling fireflies. Paper birds and a kite take turns above Honeywind. Starfall gets occasional shooting stars. These moments require no gesture.

The first visit introduces each resident. Later pairs can be quiet. In Lantern Marsh the fisherman drifts across the moonlight to the right of the willow. An empty skiff is tied to the ferry landing. In Honeywind the lamb follows a butterfly back to the ewe between the orchard and the mill. Four white foxes race under the lake tracks in different bays. They share one instanced draw and one reflected draw. The lamb and foxes each make at most one excursion per pair of circuits. `journey/neighbours.js` uses the tallest station traveller as the size reference. `journey/daylight.js` colours distant silhouettes by time and depth while preserving selected lamps and windows.

One of the first two Summit circuits has a whale. Later pairs have a 40% chance. The foxes cross on the other circuit. The whale banks with ribbon-like fins, and the aurora follows its height. The opening and starting eye position set the vertical sweep once each round. The whale and its reflection share the same motion and aurora pigment. Both wildlife animations use elapsed time from the gate so the station stop keeps them moving.

### Testing performance on Quest 3

Open [PlayWall with the monitor](https://kazkdp.github.io/playwall/?perf=1), then enter The Little Railway. The top right card updates about once a second. Normal play leaves it off. It stores no logs and sends no measurements. Leaving the game releases the card and any outstanding GPU query.

- Let the first lap warm up. Ride through at least round eight and repeat after 15 minutes. Compare a build, a wave to the moving train and a change of world. Take a screenshot if missed frames keep climbing or movement stutters.
- FPS measures update cadence. Hz comes from the XR session. Misses estimate the difference between expected and observed frames over each sample window and accumulate during the visit. They cannot identify compositor drops. Hidden or interrupted sessions and gaps over a second break the window.
- P95 is the 95th percentile in the current window. Frame is the display interval, Game JS covers Railway updates, and GPU samples the SDK scene render asynchronously when WebGL exposes timer queries. Unavailable readings show n/a. Calls and triangles cover the last renderer pass, including stereo where applicable. Textures count renderer allocations.
- Aim to hold the reported refresh rate with few misses. Compare JS and GPU times separately with the 75% target (10.4 ms at 72 Hz, 8.3 ms at 90 Hz). The target leaves room for spikes. The panel adds a draw and occasional texture uploads. It cannot measure all browser or compositor work, or establish spare capacity when GPU timing is unavailable.

### Rendering checklist · Quest 3

| Destination | What to check while riding | Parked triangles before → after |
| --- | --- | ---: |
| Windroot | Look across the cloud bank at sunset. Light should brush the canopy as the cloud shadow passes. Check the crescent and stars at night. | 135,252 → 121,522 |
| Lantern Marsh | Lean sideways. Mist should meet its reflection without a seam. Look for moonlight on wave crests and glints along both koi. | 155,342 → 136,442 |
| Honeywind Hills | Watch the rotating sail shadow cross the pasture. The footpath through the grass should lead to the mill. | 163,423 → 146,056 |
| Starfall Summit | Follow the train to the far bend. Check the ice reflections, the crossing beneath the trestles and the whale against the aurora. | 174,254 → 151,200 |

The table records the earlier comparison with `5ceab0a` before the redesign. A parked sample with Emerald, its two cars and TrackKit before the winter camp gave 116,690, 131,832, 139,608 and 111,366 triangles respectively. Counts can vary with the selected route and residents. Load the game models, use a 1.1 × 0.66 m window with no scan and head at (0, 0.2, 1.15), preview rounds 1, 3, 5 and 7 in order and advance each by 40 updates at 1/60 s. Sum triangles across visible meshes including active instances before camera culling. Measure frame time separately on Quest during construction and a moving lap.

The fixed rails behind the window rebuild once per plan. Each straight chord covers at most four sections and deviates by at most 0.35 mm at the original joints. Sleeper spacing, the wheel path and the room-side construction sequence stay independent of this simplification.

### Assets and history

Scenery and four WebP skies load independently of the selected train. The cloud bank and summer sky still belong to Windroot. The island and booking office studies in `blender/windroot-study.mjs` supply the alignment guides for Blender. Only the baked models appear in the game. Keep the procedural support fallback for a missing TrackKit.

After a fresh PNG bake of Windroot, Gates or Wayside, run `node blender/pack-atlas.mjs source.glb packed.glb` with ImageMagick 7 and WebP support. Keep the source PNG bake for editing. Copy the checked output to the matching file under `model/`. The packer retains the original resolution and uses WebP quality 94.

Git retains the retired maps and design work. Use `221b0a6` for Alpine, `4ef0b4c` for Lotus Hollow and `24df9d9` for Glasswater, the locomotive concept sheet and the early passenger proposal. See [the inspection notes](inspection/NOTES.md) to rebuild and check the engine.

## Construction and shutter

- The 14 plans cycle automatically. Keep the headset free of instructions, selection menus and extra departure gestures. The route selector belongs to the developer viewer only.
- `journey/route.js` records the direction and order of contact. A 12 cm pass along finished track fills about one eighth of the route, starting with enclosed gaps. A 16 cm chest stroke does the same after contact or when the whole route is out of reach. The blocked-room fallback uses 12 cm. The last two missed sleepers can join on the final pass.
- Each sleeper rolls into place in 310 ms. The rail shoes follow, the two rails slide home 65 ms apart and the brass fasteners turn into the joint. Bridge bays follow the same sweep. `journey/rail-audio.js` reuses the wheel samples for wood, metal and the final catch. The mixer limits simultaneous sounds.
- `journey/shutter.js` shares the window plane with the stencil mask in `journey/sky.js`. The entire room track, including both gate approaches, disappears as the shutter starts moving and returns when fully open. The closed boards clear bit 0x80 under their surface before the scenery draws. The clock holds at 0.86 s during a train load, swaps the scene at 0.91 s and begins opening at 1.26 s.
- Check both sides from a low and a high viewpoint during the first two shutter changes. The slats should cover the scenery all the way to the frame and the gate lamps should disappear as the shutter passes over them.

## Verification

From the game folder run `node --test journey/*.test.mjs model/*.test.mjs`. For gameplay milestones also run `npm run build`. See [HANDOFF.md](HANDOFF.md) for device checks. The simulation tests do not establish headset comfort or performance.
