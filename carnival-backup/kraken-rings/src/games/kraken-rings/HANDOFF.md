# KRAKEN RINGS

## Entry
- The pod is `kraken-rings`, order 205, room mode, no reactor tool. PlayWall currently has 20 slots and 20 other games.
- Append `?kraken-rings` to the PlayWall URL for this build. Only that visit uses order 193.5, so the last portal shows Kraken in place of Fire Brigade. The normal wall is unchanged.
- When the wall gains space, remove the query override at the end of `index.js`. The icon and animated preview are the only eager game assets.

## Play
- Close either hand, pinch or squeeze the trigger at a floating rack. Swing gently and open. A glint invites a flick. Once the hand is moving, the dots use the same velocity as the release. A cross-body grab takes the nearer rack’s colour. One unscored toss starts the three-beat countdown.
- The 30-second round starts with three arms, adds two at 9 s, rotates targets and adds gold at 18 s, and finishes with all eight. The frame pearls track time. Losing both hands pauses the clock.
- A settled hoop earns 10 points, plus 5 at a distant station. Gold doubles that base. Each consecutive hit adds 2 more up to 10. Every third ring on one arm adds 30.
- On some misses the captain offers the hoop back. Closing on it takes it. Ignoring it lets it vanish.
- The chest awards a sailor, boatswain or admiral at 0, 60 or 200 points. Grab the miniature to inspect it. Opening releases it. Take another ring to replay immediately. The prize turns toward the player and docks on the sill on replay. Won costumes stay until exit.

## Code and coordinates
- `game.js` owns PlaySystem lifecycle, wall-local metres and the head listener. The wall is at room.glassZ. The lagoon uses stencil 0x80. Positive z points into the room.
- `field.js` anchors pools once to the floor or a usable room mesh top. `arms.js` uses the same centreline and tangent as collision and ring stacking.
- `toss.js` uses PlaySystem grip or palm history and opening speed. The SDK grab sphere cannot represent a wide ring bore, an early opening hand or a moving deformable shaft.
- `round.js` substeps at most 1/144 s, sweeps the tip through a moving ring plane and reserves stack slots before paying on settlement. It pools 48 hoops.
- `paint.js`, `lagoon.js`, `captain.js`, `rings.js` and `carnival.js` build the scene procedurally. `audio.js` synthesises ambience, music and the positional character voice.
- Game teardown disconnects audio and releases instance buffers. PlaySystem disposes the attached geometry, maps and materials.

## Presentation
- The captain greets the player with a wave and wink, eases its gaze toward flying rings, salutes on a hit and wears hoops on the moving curls for the final dance.
- The arms flash from tip to pool on scoring. The ring wobbles only visually so the collision and scoring path stays deterministic. Tall stacks shift down together.
- The lagoon uses analytic ripples, broken reflections and a small waterfall. Effects, score feedback and the one-time chest reveal follow round events.
- The soundtrack schedules a swung eight-bar phrase on the Web Audio clock. Reusable instrument buffers, ambient surf, two positional ring emitters and one voice share the SDK listener. Hits duck the music.

## Checks
- `node --test tests/kraken-rings.test.js tests/game-folders.test.js` passed 40/40, including 17 Kraken tests. `npm run build` passed with IWSDK sourcemap and chunk size warnings.
- Two internal WebGL captures reviewed. Tests rendered minimum, default and maximum walls from front and side and sampled through the dance. A three-hit frenzy sampled up to 32 draws and 64,990 triangles per view excluding PlayWall. Renderer memory returned to zero geometries and textures after teardown.
- A 10 s offline stereo render including overlapping cues and the finale had peak magnitudes 0.25 and 0.21. The last second after disposal was silent in both channels.
- IWER in headless Chromium opened the opt-in portal, landed the right controller practice hoop, confirmed the opposite rack colour on a cross-body grab and scored with the controller and left hand (32 total). The accelerated session reached the prize, replayed, canceled a hold on tracking loss, returned home and reopened without PlaySystem frame errors.
- Quest 3 still needs real-room reach, open-hand timing, stereo masking, volume balance and sustained 72–90 FPS checks.
