# Fire Brigade

Room game `fire-brigade`, order 194, a Carnival ride (`board: 'carnival'`). All art, sound and behaviour live here. No external assets.
The first incident is the bakery window. No timer, score, water limit or escalation for waiting.
Rest either palm or controller at the rubber grip for 150 ms, or grab it. Aim to spray.
Move away and return to the red cradle to stop. A fresh select away from the cradle also releases.
Spraying the rooftop vane switches between blue hour and daylight. Release the vane to rearm it.

## Files and contracts

- `index.js` registers the portal and helmet. `game.js` owns assembly, shared uniforms and lifecycle.
- `grip.js` uses a separate IWSDK OneHandGrabbable proxy. A hand-ID latch allows release of the pinch during play. Missing or invalid input stops emission immediately and releases after 340 ms.
- `nozzle.js` builds the brass hardware and trailing hose in real metres. Local forward is −Z. The outlet is 206 mm forward of the tracked grip.
- `window.js` uses the locked glass plane at room.glassZ and stencil bit 0x80. The town scales uniformly with the aperture. `tube.js` clips crossing water by the eye-to-fragment intersection with the glass in each eye.
- `flight.js` integrates 112 reusable packets at 144 Hz with gravity and swept nearest-hit boxes. Attach pressure responses with scene.box. Decorative trim, spray and secondary droplets have no independent gameplay hits.
- `water.js` sweeps three connected mesh runs, pools splash sheets and drops, and projects a 192² depth-tagged wetness texture onto walls and paving. Reflections, runoff and foam are approximations.
- `models.js`, `town.js` and `window.js` build the instanced district, sky and canal. `fire.js` defines eight locations, three heat zones per fire, and up to two incidents at once.
- `mechanisms.js` drives the mill, pail, cat shutters, tank, bells, boats, ducks, flowers, sign, chimney and vane. `brigade.js` animates the engine and crew along a scripted route.
- `audio.js` uses the SDK listener, separate positional nozzle and contact sources, filtered noise and a fixed note pool. Audio starts on update. PlaySystem disposes the attached geometry and materials after game disposal.

## Checks

- `node --test src/games/fire-brigade/game.test.js tests/game-folders.test.js` passed 29/29 including eight game tests. `npm run build` passed with Zod annotation, SDK sourcemap and bundle size warnings. Game chunk was 52.90 kB, 23.20 kB gzip.
- Vite IWER on Chromium/SwiftShader passed right-controller pickup, spray and dock, left-hand pickup and fire contact, tracking loss, home, clean reopen and home again. Used developer launch/home hooks and accelerated time. No recorded frame errors.
- A separate 43,200-step Node simulation at 72 updates/s reached all eight locations. Mesh count stayed at 28. Peak geometry was 61,578 triangles. Post-GC process heap samples were 96.06–96.11 MiB. Update plus matrix work measured 0.30 ms median and 1.23 ms p95 on the cloud CPU. This excludes GPU, audio and XR overhead.

## Quest 3 checks still needed

1. Check seated and standing reach, either hand, trigger and pinch pickup, relaxed aim, redocking and tracking interruptions.
2. Check stereo alignment from the sides, contact on roof edges, close-up water, positional sound balance and the physical home ring.
3. Profile sustained 72 Hz and optional 90 Hz with the tank, two fires and spray active. Check thermal behaviour, reopen and GPU memory.

Technique references include [Finch on wave shading](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models) and [particle-guided splashes](https://www.cs.nthu.edu.tw/~chunfa/PG08_1227.pdf).
