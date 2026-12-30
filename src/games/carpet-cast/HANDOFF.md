# Carpet Cast · Tropical Ocean Rescue

Main wall, order 260. No tool or board.
- index.js supplies the diorama and SDK plane iterator. game.js owns the lazy room game.
- The first update closes the hub portal. Keep one attached tree for prewarming and PlaySystem disposal.
- Inspect __play().state for phase, elapsed, cycle, flood, opening, bowl, tracked, owner, carrying, fish, rescued, greeting and wave.
- The default is a glass bowl and the original brass hole. The three rock pools are temporarily off.
- Kas wants major Carpet Cast updates published after Tier 3 and CI unless a hold is requested. Verify the live build.
- Passing useBowl=false to game.create restores the previous hand.js, bubble.js and tide.js interaction for comparison.

## Play
- Spill → shallows → reunion → reef → call → whale → parade. First launch has a 5.6 s spill.
- Three babies ride the crest to separate lanes in the brass hole. The worried parent guides with bubbles.
- The surge finishes drawing by 5.22 s. Replay uses a short opening without another flood.
- rescue.js keeps the easy swimmer, wide arc and dart with half strokes of 3.9, 2.95 and 2.3 s.
- bowl.js owns pickup and delivery. glass.js draws rolled glass, rippling water, braided ropes and moving cues.
- Grip the bowl or turquoise handles with curled fingers or the existing controller trigger. Either or both hands work.
- PlayWall supplies IWSDK hand shape and grip poses. TwoHandsGrabbable uses select and first-pointer translation.
- Here each hand independently grips without a pinch. The mean motion of the tracked grips pays out the rope.
- The empty bowl follows a short pickup. Lower 16 cm from rest to submerge it. Steer sideways to choose a swimmer.
- After 190 ms submerged near a fish it swims over the lip in 810 ms. Gold chevrons signal lift. Released handles pulse to invite a new grip.
- Raise to the cradle. Open the lifting hand palm-up in the bowl or reach inside with a fresh grasp or controller.
- Move toward the bubbles on the tank. A 15–28 cm reach extends into the glass. Pulling back reverses it.
- The parent greets each actual arrival. The third starts the 3.14 s reunion and sends a ripple to the brass rim.
- The same bowl rescues 10–12 deep animals and the whale. The 8.6 s parade leads to replay.

## Space and rendering
- Stage +Y up, +Z toward player. Glass at room.glassZ. space().floorY is authoritative.
- placement.js converts world boxes and plane edges to stage space. Scan refresh every 1.18 s.
- Check the route from the cradle to the opening and the moving fish to the pane. Wait on blocked placements.
- Hand loss stops travel. Reconnect rebases movement. After 650 ms or trigger release the carried fish returns to the bowl.
- Loss of the floor pauses play. Preserve the catch and rope depth on relocation.
- spill.js limits connected water to a rounded shore inset 6 cm from the sides, far end and scanned edges.
- The front slows, foams and thins there. The waterfall still starts at the wall and meets the floor at z = 0.22 m.
- portals.js owns stencil bit 0x80. Wall stamp −90, erase −80, deep floor stamp −79. Clip per eye.
- water.js supplies shared slope and light textures. effects.js pools 144 particles. brass.js draws the rim.
- reef.js and coral.js share instanced colonies. geometry.js, creatures.js, skin.js and swimming.js own the animals.
- Local +Z is nose. audio.js uses five positional buses. No new dependencies or render targets.

## Verification
- Tier 3 passed 724/724 repo tests including 22 game tests and the production build with the existing chunk size warning.
- Tests cover shore clearance, both modes, gaps in tracking and scans, blocked arrivals, family, reef, whale and replay.
- IWER Quest 3 passed a one-hand fist-to-palm rescue, two hands and two controllers through wall arrival.
- The isolated game used emulated XR joints with handShape, controller select and stepped simulation time.
- Internal WebGL checks covered the rounded wave and loaded bowl. No physical Quest measurements yet.

## Next Quest 3 checks
1. Watch a child discover grip, dip, lift, palm and forward placement seated and standing. Check hand occlusion and comfort.
2. Check side and rear clearance in tight and irregular scans, furniture changes, tracking loss and stereo edges.
3. Check glass legibility, sound and 72 Hz pacing through the surge, reunion, deep animals and replay.
