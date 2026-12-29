# Tile Smash

Carnival ride 219, room mode, hidden wall outline, no reactor tool.
index.js owns registration, stall and icon. game.js owns the opened/update/dispose lifecycle.
The local root stays at room.glassZ. +Z points into passthrough and −Z into the arena.

## Active files
- geometry.js and arena.js build the chamfered chamber and the order −90 rounded
  stencil aperture (0x80, Equal/Keep for recessed materials).
- orb.js renders one simulation orb with complementary per-fragment Z cuts
  on the core, shields and curved ribbon. The camera never moves.
- hands.js borrows IWSDK's skinned hand as a sibling on the same skeleton.
  Hide the SDK silhouette and its 999 outline together, restore both on exit.
  Never dispose borrowed buffers. Joint segments cover missing or late profiles.
- physics.js reads PlaySystem hand.shape, including the index/thumb midpoint.
  Grab and poke cannot express a relative swept palm volley. hands.js also
  checks the active XR wrist pose because failed fillPoses can leave old joints.
- rally.js advances one orb in at most 1/144 s steps, with a 55 ms frame cap.
  Contact disarms until the next approach. Tracking interruptions hold the serve.
- formations.js owns eight patterns, seven materials, star position and fuses.
  Tiles at −1.72 m and optionally −2.20 m, star −2.95 m, back −4.85 m.
  The first pattern spans 69% of the opening at the nominal entry eye distance.
- tiles.js shares a single procedural atlas with debris.js. fracture.js cuts
  three eight-cell patterns. Each GPU instance carries one entire fracture.
  Reserve 48 tile instances globally, plus 384 pooled chips, glints and blobs.
- star.js renders the button and socket. Press → charge → ready → launch →
  wave → celebrate → opening. A light single-hand touch gives full power.
- audio.js synthesizes samples on open, through kit.audioOut(). Two moving hum
  partials plus up to 22 one-shots, with six slots reserved from minor debris.

## Tuning and checks
- Normal radius 8 cm, charged radius 19.8 cm, palm tolerance up to 8.8 cm.
  Head clearance 58 cm plus radius. Forward spectacle caps at 0.43 m/s.
- Run `node --test src/games/tile-smash/tile-smash.test.js` and `npm run build`.
- 15 game tests passed, including stationary one-hand loops across five wall shapes.
- Direct IWER Quest 3 checks used emulator wrist and finger poses through IWSDK
  and handShape. Both hands returned the orb independently using the joint fallback.
  An isolated skinned fixture checked binding, loss, recovery and original visibility.
  The full development page timed out. No headset verification.
- Chromium samples had 12 draws crossing with one fallback hand and 13 draws,
  23,626 triangles during a wave without hands. These are individual frame samples.

## Next Quest checks
1. Confirm skin alignment, tracking loss, short arm reach and seated chest height.
2. Inspect the glass seam in stereo at oblique angles and the busy cascade frame time.
3. Listen for fatigue and balance of the approaching hum, crack and reward.
