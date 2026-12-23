# Panda Pit Stop

Room pod `panda-pit-stop` uses the available order 204. Models, artwork and animation are procedural. The two original audio assets ship locally with the pod.

## Portal availability

PlayWall currently fills all 20 slots before reaching order 204. The module is discovered and built, but the regular wall cannot display it until capacity becomes available. Shared files and other games are unchanged by request.

For the approved IWER-only check, run `npm run dev:runtime`, load the local Vite page and run this in the browser console before entering XR. This creates one temporary slot in memory for the current page.

```js
const { SLOTS } = await import('/src/wall/hex-layout.js')
if (SLOTS.length === 20) SLOTS.push({ x: -1.95, y: 0, size: 0.45 })
```

Enter XR, lock the wall and use the new portal or the development hook `__open('panda-pit-stop')`. Reloading removes the test slot. The production game has no layout override.

## Play

- Both tools follow tracked grips or palms. Seat either socket on a lit hub and hold trigger, pinch, curl or press inward with a bare hand. Keep it there through the swap, or return to tighten. Either hand can do both wheels.
- A fresh touch of the green dome launches a fully serviced car. Touch it with a fingertip, palm, controller or gun. The first release starts 45 seconds and the odometer counts subsequent services.
- The red pennant is the player's team. Gold and six-wheel cars give bonuses. A clean service within 3.85 seconds builds a streak. The last nine seconds accelerate arrivals.
- A single socket wins a contested hub. Holding through the tyre swap keeps that seat. Losing contact cancels a partial spin. Losing both hands pauses competition and music. Finished wheels and held-button state survive tracking gaps.
- After the parade, pinch or hold the trigger on the red prize, pull it left and release for a lap. Bare-hand pulls follow the pinch midpoint. Select a previous casting on the stand to switch. Press the green circular arrow to replay.
- Four castings rotate by finish count. Only the local count is saved under `playwall.panda-pit-stop.awards.v1`. Storage is optional.

## Implementation

- `index.js` supplies the illustrated portal and animated preview. `game.js` owns lifecycle, placement, pooled effects and disposal. PlaySystem frees attached geometry and materials.
- `input.js` uses PlaySystem's IWSDK select, palm, grip, ray, fingertip and haptic data. The two continuous socket contacts and constrained pull-back motion require game-specific tests. No grab proxies or global listeners.
- `race.js` owns timing, nut ownership, scoring, rank, reward history and restart. `__play().state` exposes race, sockets, wall-local hub and button positions, and spring motion in development.
- `paint.js` batches indexed parts. Behind the glass, stencil bit 0x80 isolates the valley. Crossing meshes clip by projecting each eye ray onto the aperture. Model +X follows the pit straight and +Z faces the player.
- `course.js` shares a sampled spline across the circuit, pit, parade and miniature. `valley.js` builds the mountain venue. `cars.js`, `garage.js` and `timing.js` animate the hero cars, pandas, guns, lifts, flags and instruments.
- The car and prize cast soft contact shading directly in the paving shader. Tool rings, pressure needles, hub lights and the driver react to the wheel state. The jack and socket positions share the wheel lift curve.
- `sound.js` decodes local mono Vorbis files on first update. `alpine-swing.ogg` covers 45 seconds and a short ending. `workshop.ogg` contains engine, wrench, impact, winding and crowd clips. Both were created with audio generation and edited for this game.
- Web Audio supports pitch changes, sample slicing, music ducking and immediate motor cancellation through the SDK listener and positional panners. Synthetic effects work if clips cannot load. Exit aborts loading and disconnects sources.

## Checks

- `node --test tests/panda-pit-stop.test.js tests/game-folders.test.js` passed 33/33, including ten Panda tests.
- `npm run build` passed. Lazy game chunk 57.38 kB, 24.27 kB gzip. Audio assets total 518.35 kB. Existing Zod annotation, IWSDK sourcemap and bundle size warnings remain.
- Chromium IWER with the temporary slot and developer launch/home hooks passed contested and simultaneous controller use, tracking loss and recovery, bare-hand press, one-hand pinch, bonus cars, rush, parade, spring lap, restart, home and reopen. No recorded frame errors.
- Chromium audio probe confirmed decoding, score restart from the paused time, and silent output on disposal.
- Inspected offscreen service and prize renders. Checked four body styles through both gates at five depths. Six Node simulation rounds across three wall sizes sampled up to 35 visible game meshes and 78,626 triangles with valid instance bounds. These checks exclude the rest of PlayWall and headset rendering costs.

## Remaining hardware checks

1. Once a portal slot is available, check seated and standing reach, small hands, either controller, pull-ring access and haptics on Quest 3.
2. Check stereo clipping from the sides, audio balance and tracking recovery in passthrough.
3. Measure sustained 72 Hz and 90 Hz frame timing, thermals and memory over repeated rounds and exits.
