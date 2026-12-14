# TrackKit · headless Shed PC bake

From the PlayWall repository root, with Python 3 and Blender 4.3 on PATH (or BLENDER pointing at blender.exe), run

    python src/games/little-railway/blender/track_kit/run.py

The runner generates its own starter and source. It replaces model/TrackKit.glb only after export, UV checks, Q90 conversion and two reimport renders succeed. The next Vite build picks up the file. No Python packages, manual UV steps, network access or separate texture files are required. The runner does not publish anything.

- Keep work/ local. It contains the editable TrackKit-Source.blend with PAINT_SOURCE hidden, PNG master, uncompressed and Q90 exports, atlas and fit reports and Front/Back review images. The runner regenerates these files. Change build.py to keep art edits across runs.
- Check the warm cedar grain, cool chipped stone, amber and jade cores, root tips and paper charm in both views. Inspect compressed edges at mip distances before committing the final model. No orange world light or transparent glow planes.
- Production uses 128 Cycles CPU samples, three diffuse bounces, soft overhead area lights, local AO and a separate masked crystal EMIT pass added in linear space. The exported single 2048² unlit atlas uses EXT_texture_webp. The UV audit counts unique covered texels before dilation credit. Minimum 36%.
- sockets.py defines millimetre bounds and contact origins. Blender X/Z/−Y becomes runtime X/Y/Z. Only geometry is instanced. Display translations stay in the contact sheet. LR_Yoke seats against the sleeper underside. The three moving stones share that origin. Chime zero hangs from the crossbar, RoofCap seats at the ridge, Semaphore pivots at the brass boss. MailHook and MailBag are separate future encounter pieces.
- The 243 mm yoke is instanced at 85% size with the stones, giving 165 mm at the 0.8 railway cap. The train clears through the centre. Do not change gauge, sleeper placement or the gate sockets to accommodate decoration.
