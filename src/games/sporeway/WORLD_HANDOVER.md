# Sporeway · next world art pass

**Start with Clover Glen, crossings 1–5.** Give the player a reason to lean around the tree and discover where the stream leads. Finish that world, compare it with Lantern Grove in the headset if available, then take the other worlds one at a time. The work below is proposed. The release already includes the atmospheric changes in `df91b96`.

## Starting point

Fetch the latest `origin/main` of [kazkdp/playwall](https://github.com/kazkdp/playwall) and branch from it. Read [AGENTS.md](../../../AGENTS.md), [HANDOFF.md](HANDOFF.md) and [WORLD_DESIGN.md](WORLD_DESIGN.md). Work only in `src/games/sporeway/`. Give any new feedback from Kas’s Quest session priority.

The four worlds already have a continuous lighting sequence across their five crossings, weather, sound, covered doorways and walks for the first three rescued residents. The day advances with puzzle time and rescues. Each village remembers its residents and first win within the session. The last crossing loops to **The Little Menace**, crossing 8. A new session starts fresh.

The next opportunity is visible depth and signs of work. Use Lantern Grove’s walkable-looking terraces as the reference for scale. Let a player at the centre read the destination immediately, then reveal something extra from each side. Keep the open space between banks quiet.

## 1 · Clover Glen — bring the mill yard forward

**Why first.** This is the first view players get. In `meadow.js`, `valley()` projects the mill painting onto a dome from the initial survey position. The rotating wheel is already three-dimensional. The stream, windows and smoke are mostly effects on the painting, so a sideways lean reveals less than it does in the other villages.

1. Block out the arrival bank first. In `meadow.js`, use the existing `millWheel()` axle and survey transform as the reference. Frame the moving buckets with a projecting timber sluice, stone wheel pit and a short mill terrace. Keep the original art behind it. Check for a second visible wheel or a gap behind the axle when leaning.
2. Bring a short stretch of stream into the middle distance. Use a shallow opaque ribbon with a broken highlight, wet stones, reeds and bank shadows. Hide its join to the painted water under a low footbridge or a bend behind rocks. Let one small pulse of foam follow the paddles using the existing rotor. Keep the doorway brighter than the water.
3. Make the existing `roots.js` lookout feel connected to that mill. Place a tiny covered flour store beside the far end, with sacks under the eaves and a shutter that opens as people arrive. Build beside the measured `promenade(0, …)` in `homeward.js`. Preserve the original planks, passage, walking space and sightline to the amber door.
4. Echo the mill on departure with a clover-leaf awning, tied grain bundles and a handcart tucked behind the waiting ledge. Study `forest.js`, `giant-meadow.js` and `mushroom-home.js` for scale and ground contact. Keep the timber rack and hand lane visually empty. Leave the butterfly out.

**Accept when** a sideways lean separates the lookout, stream and mill, a low view shows convincing supports, and the axle still meets the housing. Check The Fallen Log in morning light, The Bark Slide in rain and A Helping Hand with residents walking. The water must stay inside the bank at the narrowest mirrored survey.

## 2 · Lantern Grove — let the houses tell a story at dusk

The six bridge lamps already light in order. Keep the cool space behind the ropes. Add depth to two prominent windows in `acorn-village.js` with recessed sills, shutters and a warm interior wall. Let one small silhouette cross behind a curtain after a rescue. On the departure side in `gathering-station.js`, let the leaf shelter collect a few drops during rain and shed them at the edge. Use the existing weather and pane groups.

**Accept when** The Great Glide shows drips outside the hand lane and The Spiral Tree still has a clear door, distinct cap outlines and legible gold markers at the darkest point. Look under the balcony for gaps. Keep this village’s silhouette intact.

## 3 · Bluebell Hollow — let players see the bell ring

The bell already swings and sounds, the flowers flex, and the pond has rain and wheel ripples. In `bluebell-hollow.js`, use elapsed time since the existing chime to send a single expanding disturbance from below the belfry across the arrival pond. Rock the nearest lily pads in `moon-pool.js` as the front passes. Break up the reflected window light briefly, then let it settle. Keep the mill’s paddle rhythm separate. Bound the effect during a rush of arrivals and avoid a false toll on replay.

**Accept when** a single rescue is readable with sound muted, rain on Leapfrog remains distinct, and the 20 arrivals in The Great Migration leave no growing list of ripples or permanent glare.

## 4 · Dandelion Meadow — connect the pollen post to the roost

The basket lifts already cycle, and the wind already reaches the roost 1.1 seconds after the post. In `meadow-life.js`, `seed-trade.js` and `seed-houses.js`, make one delivery understandable. A loaded basket rises, a porter turns at the top and the basket returns empty. Hide the transfer behind the counter. Echo it on the other bank by filling a small rack of pollen jars as rescues accumulate. Let the final golden sweep catch the jars in sequence. Keep the giant seed head against clear sky.

**Accept when** a player can follow the lift from below on The Pollen Lift and see the stocked shelves at sunset on A Thousand Wishes. Preserve the bird reaction, wind timing, seed filtering and hand and eye fade. Avoid extra airborne seeds.

## Shared constraints and verification

- Keep the same four worlds and twenty puzzles. Preserve fixed dock height, room survey, grips, landing physics, bird, queues, rescue timing, audio cues, door concealment and replay. Keep scenery out of the playable gap. Reuse existing state in `landscape.js` and `daylight.js`. The homes value saturates at 12 and the first win sets the festival flag. Use local crossing progress for repeatable effects.
- Build in the existing Clay batches. Reuse the noise volume, vertex shading and opaque materials. Use stencil bit `0x80`. Avoid additional cameras, shadow maps, bloom, transmission and per-prop draws. Preserve the landmark and supports at low quality. Cull fine details first. Dispose of every new resource.
- Compare before and after with the same camera, survey and quality. Record draw calls and triangles per bank. Inspect straight on, across the room, low underneath and around ±55°, at adult and child heights with wide, compact and mirrored layouts. Check for seams, floating props, shimmer and obstructions. Follow the repository limit of one or two internal captures per visual milestone.
- From the repository root run `node --test src/games/sporeway/simulation.test.js` and `npm run build` for a visual milestone. Recheck route clearance and covered entrances when changing geometry. Run full `npm test` and the build before any PR or release. Use IWER only for changed hand mechanics. Update both game docs before committing. Keep HANDOFF.md under 60 lines.
- On physical Quest 3, check both eyes during slow lateral leans, the largest party with hands visible, sustained frame time, scene changes and replay. Record the crossing, bank, viewing angle and what felt off. Desktop checks cannot establish headset performance.

## Copy into the next chat

Continue SPOREWAY in kazkdp/playwall from the latest origin/main. Create codex/sporeway-clover-mill-yard. Read AGENTS.md and src/games/sporeway/{HANDOFF.md,WORLD_DESIGN.md,WORLD_HANDOVER.md}. Work on the worlds only. Implement section 1 of WORLD_HANDOVER.md on both banks of Clover Glen, using Lantern Grove as the visual benchmark. Preserve all four worlds, gameplay, fixed heights, hand interactions and Quest 3 performance. Follow the verification checklist, update the game docs, commit and report what changed and what still needs headset testing. Leave sections 2–4 for later passes.
