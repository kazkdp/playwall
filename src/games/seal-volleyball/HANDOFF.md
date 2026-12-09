# Seal Volleyball — Play Wall game

## Install

Extract this ZIP into the Play Wall repository root. It adds
src/games/seal-volleyball/. The existing game discovery loads index.js
automatically. Build and publish using the project's usual process.

Target integration was checked against Play Wall commit
91f824bb594e5ab4aaa3da09c5f87e3d423c9dd5, IWSDK 1.2.0 and its super-three runtime.
The folder is independent and contains its GLB asset.

## Play

Open the portal and wait for the seal model. The seal balances a beach ball,
then serves into the room below eye height. Tap with either hand to return it.
Contact position and sideways hand motion steer the return. A wide shot can
beat the seal. Misses reset automatically. The seal waits for a tracked hand or controller before beginning a new serve.

After a miss, the accumulated return count selects the next ball profile. Each rally keeps one ball throughout. Size, colour, arc and flight time distinguish the three balls. The ball casts a moving shadow over the pool. Water spray and sound mark a winning shot.

The child sees the game itself. Rally counts are internal state for diagnostics.

## Implementation

A game-owned transform entity follows the wall pose, allowing the ball into
the room. A stencil value of 128 clips the seal, pool and rocks behind the
glass. During a crossing, complementary fragment clipping splits the sphere at the wall plane. The inner portion obeys the portal stencil and the outer portion renders in the room.
This follows the existing depth-window recipe.

The generated seal is approximately 31,139 triangles, with its own eight-bone
rig. Game code drives the existing bones towards the moving ball.
The baked audition clip remains in the file but is unused by gameplay.
The file has a base-colour, normal and metallic/roughness texture.
Metallic factor is zero.

Hand positions and the head pose come from the existing SDK/PlaySystem
interface. Swept ball/hand checks handle a swipe between frames.
Flight follows authored arcs. These game-specific operations use custom code
because the experience needs a broad, forgiving volley contact, not grab
ownership. Physics remains at the host's setting.

Audio uses the host SDK listener and short synthesised positional voices.
A model request finishing after disposal releases its own resources.

## Current quality limits

Desktop checks pass. Physical headset acceptance is pending.
The eyes use a local blink morph on the textured mesh. Gaze uses the head and neck.
The seal breathes, anticipates a serve, paddles through turns and dips after a miss.
A soft water contact shadow and a local wake follow its body.
The pool uses inexpensive opaque stylised water and ripple rings.
Contact and splash sounds are synthesised locally.
The pool has no real-room occlusion or furniture collision.
The model-loading failure is exposed in state.loadError and the console.
A failed load requires leaving and reopening the game.

## Validation

- [x] Production build and 151 repository tests passed.
- [x] Exercise a stationary tracked palm, nine wide winners, ten stretch saves and one celebration in a 72-return simulated run.
- [x] Repeat with fingertip-only input and no room scan callback.
- [x] Exercise a nonzero glass offset, room bounds callback, controller feedback callback, running Web Audio listener and disposal with voices active.
- [ ] Verify seated and standing reach, actual tracking recovery and haptics on Quest.
- [ ] Verify stereo glass crossing from an oblique viewpoint, placement in a scanned room, audio localisation and sustained frame timing on Quest.
Browser render checks exercise the actual game module and loaded GLB using
a standalone scene, including the pool stencil and the ball crossing it.
Automated hand trajectories test rally and wide-shot paths.
Those trajectories do not establish physical hand feel.

Physical Quest testing and the complete wall launch/home transition still
need evaluation in the user's build. Check model load, face readability,
gentle taps, left/right aim, hand tracking recovery, and returning home.
The first headset result determines reach, timing and lighting adjustments.
