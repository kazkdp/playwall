# Emerald Express • engine inspection

Concept B was selected on 12 December 2026. The GLB is a mechanically separated near model, 310 mm over buffers, about 138 mm wide over the two external cylinders and 170.5 mm above rail level. Its six finishes use vertex colour, with no external textures. There are 42,688 triangles and 26 mesh primitives. The five empty attachment nodes are intentional.

## Reproduce

After npm ci at the repository root, run the following from this game folder.

```sh
node model/build.mjs
node --test model/motion.test.mjs
blender -b -t 6 --python-exit-code 1 --python model/check_clearance.py
node inspection/package.mjs /tmp/Emerald-Express.html
```

Open the resulting HTML locally in a WebGL 2 browser. It embeds the engine and pinned renderer. The packaging helper uses the esbuild installation already present through Vite. For live development use the project's Vite server at /src/games/little-railway/inspection/index.html. The inspection page is a development tool and stays out of the production game build.

Drag to orbit, pinch or scroll to zoom, right-drag to pan. Select Wheels and drag Turn to stop and inspect a single crank angle. Speed is expressed as a percentage of one revolution per second. Reverse changes travel direction. Underneath hides the test track. On the straight rig the sleepers travel under the engine. Bend test places both axle centres on a circular 360 mm radius route. Sound enables wheel-synchronised exhaust, while Whistle plays on demand.

## Runtime handoff

Use the same GLB through the host's supported asset loader. Clone its hierarchy before binding each instance. Call fitRunningGear(instance) once, then invoke the returned function with signed, cumulative distance in metres and brake release from zero to one. Animate the locomotive root separately. This keeps wheel phase continuous at the loop join. The GLB deliberately has no fixed-speed animation clip. The viewer lighting, shadow map, controls and sound rig are for desktop inspection only.

The local tests measure the actual asset and its animated nodes. The Blender test samples moving parts against the fixed body every five degrees. It does not test every pair of moving surfaces. No Quest performance or interaction claim is implied. The next work is hand-guided track building and the continuous two-tunnel journey. Leave portal allocation to the wall owner. No game metadata has been registered.
