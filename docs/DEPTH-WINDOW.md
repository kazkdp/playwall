# Depth window: a deep world behind the glass wall

How the Flumpkin Catch "Soot World" (`src/games/fluffkin/soot-world.js`) makes the flat wall look like a window into a world several metres deep, and how to reuse the technique in any game. The technique is written for AI agents and humans alike. The wall's own portals (`src/play/glass-wall.js`) use the same trick.

## The idea in one paragraph
Nothing is faked with a picture. Real 3D objects are placed **behind** the wall plane, up to about 5.4 m deep (the wall is upright; its local z axis points out into the room, so "behind" is negative z). Normally those objects would be visible wherever the player looks: through the real room, past the wall's edges. A **stencil mask** stops that. An invisible rectangle exactly the size of the wall is drawn first and writes a number (the stencil reference) into the stencil buffer. Then every object of the hidden world is drawn only where the stencil buffer holds that number. So the world can only ever be seen *through the rectangle*, like looking through a real window. Because the objects are truly at depth, the headset's two eyes see true stereo parallax, and moving your head shifts near things against far things. That is why it feels deep. No custom camera, no render-to-texture.

## Requirements
- `iwsdk.config.json` has `"render": { "stencil": true }` (already on). Without it the stencil buffer does not exist.
- Plain three.js material stencil properties only (`stencilWrite`, `stencilRef`, `stencilFunc`, `stencilZPass`...). IWSDK 1.2.0 has no portal component.

## Recipe

1. **A root group on the glass plane.** In a room game the glass is at `room.glassZ` in the game group's coordinates (wall-local metres, x right, y up, z out of the wall). `root.position.z = glassZ`. Everything below is a child of `root`; the world lives at z < 0.

2. **The mask.** A plane the size of the wall (slightly inset so it never shows past the frame):
   ```js
   const mask = new THREE.Mesh(new THREE.PlaneGeometry(PW - .008, PH - .008), new THREE.MeshBasicMaterial({
     colorWrite: false, depthWrite: false, depthTest: false,          // invisible, and never blocks anything
     stencilWrite: true, stencilRef: REF, stencilFunc: THREE.AlwaysStencilFunc,
     stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp,
   }));
   mask.renderOrder = -90;   // must draw before the world; the wall's own masks are -110 (glass) and -100 (portals)
   ```
   The mask material must be **opaque** (not `transparent`) so that it sits in three's opaque render list, which is drawn first; `renderOrder` only sorts inside a list.

3. **Tag every world material** to draw only where the mask wrote `REF`:
   ```js
   function inWorld(obj) {
     obj.traverse(o => { for (const m of [].concat(o.material || [])) {
       m.stencilWrite = true; m.stencilRef = REF; m.stencilFunc = THREE.EqualStencilFunc; m.stencilFuncMask = 0xff;
       m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.KeepStencilOp;   // test only, never write
     } });
   }
   ```
   Call it after adding children, and again on anything added later (sprites, puffs, creatures).

4. **Choose `REF` carefully.** Values in use: glass 1, reactor 2, portals 3–31, game window 64. The wall's background "dimension" draws where the low five bits (`0x1f`) are above 1, so a game window should use a value whose low five bits are 0. Flumpkin Catch uses **128**. A second depth-window game can reuse 128 (only one game runs at a time).

5. **Build depth in layers** (Soot World numbers, wall about 1.1 × 0.66 m):
   - **Backdrop** about 5.4 m back: one big plane (wall size + 16 m wide) with a shader sky (gradient, drifting noise clouds, twinkles, a moon, a far hill silhouette). It must be much bigger than the wall because players look in at steep angles.
   - **Ground**: a large plane laid flat just under the window's bottom edge (`y = -PH/2 - .03`) and running back to the backdrop. Vertices are displaced **on the CPU** by a function `groundH(x, z)` that rises with depth (hills become the skyline). Keep that function so creatures can stand on the same ground.
   - **Mid objects** in rows at 0.75 m, 1.6 m and 2.8 m deep: the houses. Further rows have more, bigger items spread wider, because the visible width grows with depth (about `PW/2 * (1 + depth / 1.6)` for a player 1.6 m away).
   - **Near detail**: pebbles, a hanging sign about 15 cm behind the glass, a lantern garland about 1.15 m deep. Near things give the strongest parallax.
   - **Atmosphere**: fog towards a horizon colour with depth (in each shader: `mix(col, horizon, smoothstep(.6, 5.4, depth))`), plus additive firefly points at all depths.

6. **Light as game state.** One shared uniforms object (`uLight`, `uTop`, `uHor`, `uT`) feeds every shader. `uLight` goes from 0 (asleep: dim, grey-blue) to 1 (awake: warm dusk). Lerp the sky colours from it every frame. Per-object uniforms (a house's `uLit`) add local light; the ground shader sums up to 15 light pools (`uPool[i] = (x, depth, strength, radius²)`) for warm light spilling onto the ground.

7. **Living creatures inside.** Use real models, but give them **their own materials**. StarSoot shares materials per pool, so the world's Flumpkins come from `fluffkinKit({ pool: 'home' })`; then `inWorld(f.root)`. Never stencil a material that is also used outside the window, or those objects vanish from the room.

8. **Crossing the glass.** An object does not move from room to world. At the glass the room copy is removed and a world copy appears at the same spot (`goHome` → `soot.arrive`). The reverse (`callOut` → `onOut` → `newCreature`) works the same way. Add a glow puff and a sound at the crossing so the swap reads as one motion.

## Painted backdrop + 3D foreground: merging them into one world (Beach Catch, rounds 6-7)
Kas's verdict on Beach Catch's sea: "building the 3D sea onto the image and merging it as one is brilliant". Use this whenever a painting sits behind real 3D ground. Code: `src/games/beach-catch/environment.js`.
- **Never let the painting show ground the 3D floor should own.** Beach Catch's painted bay had its own sea far below the 3D sand, so the beach read as a cliff top. Fix: cut the painting off below its horizon (`uCut` discard in the shader) so only the far things stay painted (islands, sky), and put a **real 3D plane** where the painted floor was (the sea, 4 cm below the sand).
- **Make the 3D plane take its far colour from the painting itself.** The sea shader looks up the sky painting along the view direction (same cylinder mapping as the shell: `uE` = shell centre, `uSky` = (half angle, v0, v1)), and blends from its own shallow/deep colour to that sampled colour between 5 and 40 m. At the horizon the 3D sea is exactly the painted colour, so there is no seam.
- **Meet the 3D ground along a ragged line, not a straight one.** One noise function `lipDepth(x)` (a JS copy for the mesh and an identical GLSL copy for shaders) decides where the sand ends, where the waves wash and where the sea's shallow colour starts. All three follow the same line.
- **Life on the 3D part, not the painting.** Ripples, glints and swash are 3D/shader on the near water; the painting stays still. Animated paintings looked fake to Kas.
- **Close the sides in 3D.** Players peek in from the sides, so the 3D ground must not end in an edge: it runs wide (7 m + 1.7 m per metre of depth) and rises into dune banks past the play area (with rocks on them), and every painted shell fades its own edges to transparent (`ef` in SHELL_FRAG). Check from steep side angles in IWER.
- **Round the mask** like the hub's outline (same corner rule as `outlineCorner` in src/play/glass-wall.js, minus the inset), so the game's edge and the wall's edge are one line.

## Gotchas
- **Additive materials over passthrough** must output alpha equal to their brightness, or they show as dark boxes. Inside an opaque world (sky behind them) this is not an issue.
- **Seen from behind the wall** (free-standing wall), the mask is a front-facing plane, so it is culled and nothing of the world shows. That is intended.
- The mask covers the game's own hex portal too, so its little preview world is hidden while the game plays. The neon hex outline stays.
- Things in the room in front of the glass (a creature clinging to it, your hand) still draw over the world normally: they are closer, so the depth test handles it.
- Keep costs low on Quest: one draw call per object type where possible (`InstancedMesh` for pebbles), shaders without textures, about 10k ground vertices, `frustumCulled = false` only where needed.

## Reuse checklist for a new game
1. Copy the mask, `inWorld`, and the layer pattern from `soot-world.js` into your game's folder (games must not import each other's files; move it to `src/games/kit.js` if two games need it, which is a core change Kas must approve).
2. Root at `glassZ`, mask at renderOrder -90 with REF 128, world materials tagged with `inWorld`.
3. Backdrop far, ground with a JS height function, rows of mid objects, near detail, fog, one light uniform.
4. Check it in IWER: look at the wall from the front and from steep angles; nothing may show outside the wall's rectangle.
