# Banana Hoist

## Integration
- One room pod, id `banana-hoist`, order 203. Illustrated portal art lives in `index.js`. Game code, the waterfall painting and the five audio files load on launch.
- The registry discovers 21 games. The current hub has 20 slots. Banana Hoist remains outside the visible set by request. No pod code changes the hub or takes another game's place.
- For IWER testing only, an isolated browser context omitted one registered game from the in-memory list before locking the wall. Use the actual registry module URL loaded by Vite, including its hot-reload query. Then open with `__open('banana-hoist')`.
- `game.js` owns creation, updates, prewarm readiness and cleanup. PlaySystem frees attached geometry/materials. The pod releases the texture uniform, instance buffers, audio and portal state.

## Interaction
- Pull the left braid with a fist, pinch or controller trigger. A 3.3 cm ratchet advance arms three musical lights. Release and repeat with either or both hands. Each gold band gives 2.35 s of boost after 16.5 cm of shared travel.
- `rope.js` uses PlaySystem's tracked palm/curl and grip/select. A translating SDK grab target cannot represent two contacts on a fixed pulley. A per-grip baseline measures downward travel against one common drum, with hysteresis and discontinuity rejection.
- Grips use stage metres. The glass sits at `room.glassZ`. The main stroke is 41 cm forward and about 33 cm below eye level. The pulley refits between strokes and retreats on a lean. Tracking loss on both hands suspends active racing.
- `race.js` integrates in steps of at most 1/120 s. Opponent motors use independent randomized pace and stumble cycles. The first crossing freezes the order, using substep crossing times. Lane compression is visual only.
- The winner takes the fruit on a vine. Tap the miniature's key to wind it. Release any held rope, then grab again to reset. The next pull starts the next countdown.

## Presentation
- `art.js` batches static geometry and joint-driven characters. Back layers use a rounded 0x80 stencil. Crossings project fragments onto the glass separately for each eye.
- `jungle.js` combines original generated art in `valley.webp`, river and waterfall shaders, recycled 3D foliage/ruins, moving wildlife and a pooled particle mesh.
- `cues.js` coordinates the two demonstration pulls, hand pressure, spring response, countdown, changing light and replay transition. None of these animations drive the shared drum or the race clock.
- `monkeys.js` and `hoist.js` handle articulated faces, wicker baskets, the overhead lights, brass pulleys and the rope. Leave the shader uniform for the red cuff named `guide`. The material uses `shine` locally for gloss.
- `finale.js` splits the ribbon at the winning lane. The basket lowers as the winner steps forward beneath the wheel, catches the bunch and swings. The prize exits separately so replay accepts a grab immediately.
- `samples.js` preloads and decodes five generated Opus files in `audio/` (939,464 bytes). These cover the climb, a crossfaded canopy loop, monkey calls, the winch and the finish. Aborting an open cancels pending requests. Synthesized signals remain available if decoding fails.
- `music.js` mixes through the SDK listener with a positional winch, stereo lane calls and quieter ratchets under the starting lights. The score follows tracking loss and accelerates in the final stretch.

## Verification
- Passed 10 tests with `node --test tests/banana-hoist.test.js`, including 36 seated/standing reach cases. Both targeted game-folder checks and the production build passed. Used an external build directory to preserve the existing dist.
- 180 simulated races across six rhythms took 31.6–39.4 seconds from go. Short 7.3 cm strokes every 0.60 s won 22 of 30. These are simulation results.
- Before the presentation pass, headless Chromium with the IWSDK dev plugin and Quest 3 IWER profile registered a trigger pull, left-to-right transfer and a fist pull without select. Completed a 36.47 s race, wound the prize, replayed, went home and reopened without reported frame errors. Use IWER remote set_transform to avoid DevUI overriding poses. XR input mechanics stayed unchanged in this pass, so IWER was not repeated.
- Presentation pass passed all 10 game tests, 36 reach cases and the production build. Vite reported dependency annotation and bundle size warnings. Two internal captures exposed a hidden rope cue and a winner passing behind the wheel. Both were addressed.
- After those fixes, scripted WebGL races on 0.6 × 0.4, 1.1 × 0.66, 2.8 × 1.8 and 0.6 × 1.8 m walls took 33.3–39.3 s. All wound and replayed. All 12 winner and wall combinations kept projected eye points below the pulley when behind it at the tested head poses.
- Sampled peaks were 31 draws and 89,718 triangles in one view, including brief replay overlap. Renderer memory showed zero geometries and textures after disposal.
- Chromium Web Audio check played all five assets through the listener. Reviewed the countdown, boost, tracking pause and resume, swing and winding in a shortened test mix. Peak was −6.8 dBFS in that recording.
- Physical Quest 3 still needed for hand overlap and tracking recovery, seated reach, stereo edges, winner clearance, audio balance and sustained 72–90 Hz. A free slot or separately approved hub expansion is needed for normal launch.
