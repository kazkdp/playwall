# TIMBER! — Frameless Sky-Pendulum & Heavy Pull

## Pod and portal
- Hub slot 16, order 171. The starting checkout was Studio Phase B at 9c3151e.
- Restored Phase C from 10d3a38 within this pod, including the Citadel, trophies and saved progress.
- Use glass-local metres with +Z toward the room. The opening calibration E stays fixed during play.
- E is bounded by −0.10 PH and +0.22 PH. On short walls its upper limit also reserves the chain entry.
- The 0.95 PW deck sits at E − 0.52, spanning Z −0.55 to −2.45. The canyon mask owns bit 0x80.
- The right sconce centres the bell at (max(0.17, PW/2 − 0.21), E − 0.37, +0.26).
- The dial and six-clear tally mirror it on the left. The brass wire starts 8 cm below the upper rim.
- bakery.js binds only the ball, bell, body, hat and plinth. Never dispose the manager's buffers or maps.
- All four baked assets are unchanged. The hand cutout still borrows the SDK rig at render order 998.

## Motion and feedback
- pendulum.js solves the rest crossing for 6 cm of clearance. L ranges from 2.48 to 3 m.
- Fixed pivot (0, E − 0.39 + L, −0.68). Radius 0.12. HOME +0.28. The dock never follows head X.
- Midpoint integration uses gravity and radial constraint acceleration. The dock brakes the last 14 cm.
- Check horizontal clearance even during hitstop. Allow 0.54 near the face, 0.34 held and 0.42 free.
- hands.js uses PlaySystem palm shapes beyond SDK pinch range. Controllers use grip, select and buzz.
- One palm within 26 cm for 35 ms below 0.95 m/s or a pinch catches. Two palms within 30 cm lock immediately.
- The damped spring follows 71% or 76% of hand travel. Unclamped anchors drive prog and peakProg.
- One hand caps at 0.72. Two hands arm Meteor at 0.86 until release. Allow 80 ms between opening hands.
- Opening, unpinching or heaving releases. Tracking loss alone returns safely. Return interactions start at +0.12.
- Side hooks follow hand velocity. Pulling left aims right. Three early slaps earn a rhythm blast.
- Meteor gives 1.32× launch speed, 55 ms hitstop and a 0.95 m blast. Each mutation lasts two swings.
- crane.js aligns 36 links. art.js clips links, coatings, ball and particles at the glass.
- tension.js pairs the crossed ribbons and counter-rotating coils across the glass. Room draws skip stencil.
- effects.js predicts first contact with the swing integrator and collapse.js capsule and blade tests.
- audio.js starts its voice bank on first update. Snap and tracking loss fade the strain gain in 30 ms.

## Progress
- The six regular sets rotate at 72% fallen. Three bell strikes in 2.6 s open the Golden Vault.
- Every sixth regular clear adds the Citadel of the Sky-King with its 2.4 s concert and six fireworks.
- playwall.timber.v1 saves manual mood, lifetime clears and six charm bits. Blocked storage uses session state.
- Earn medals for 15 wakes, Meteor, three return slaps, Vault, a one-shot clear and Citadel mastery.

## Verification
- npm test passed 264/264. TIMBER! and folder checks passed 65/65 (45 pod and 20 folder tests).
- All eight sets were swept at widths 0.6, 1.2 and 2.8 and heights 1.2 and 2.4.
- npm run build -- --configLoader runner --outDir src/games/timber/.verify/build passed.
- Existing Zod annotation, IWSDK sourcemap and chunk-size warnings remain. All four build assets matched byte for byte.
- The 1,800 s simulation at 90 Hz ran 162,000 frames across five re-entries. It recorded 328 clears,
  45 concerts, five Vault visits, 231 Meteors, five rhythm streaks, 29 drops and 34 invalid palm samples.
- No nonfinite states, clearance violations, exceptions, shared resource disposals or fingerprint changes.
- Estimated draws per eye before culling were 20–22 fresh, 26 loaded idle, 31 peak and 28 in Twilight encores.
  Limits are 28 idle and 38 peak, excluding hub and SDK hands. These are simulation counts.
- All 33 WebGL programs also linked on Mesa GLES 3.2. WebGL reported no errors and restored all six charms.
- IWER immersive AR supplied joint frames through handShape. Pinch and open-palm runs both launched Meteor.
- Scope vs 9c3151e is TIMBER! only. origin/main at 8690306 also differs on 56 pre-existing unrelated paths.
- Check Quest 3 frame time, physical hand occlusion, audio and controller pulse strength on hardware.
