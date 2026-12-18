# Bumbo, Wiggle and Pip

Reusable Three.js character kit for another game. This branch contains just the creatures, their interaction code, documentation and tests. All models, materials and animation are procedural. No GLB files, network requests or external textures are needed.

## Integration handoff

Copy the seven runtime files together into a subdirectory of the destination game, for example `src/games/<your-game>/jellies/`. They are index.js, ensemble.js, hands.js, play.js, singers.js, sugar.js and pip.js. Use the host's existing Three.js instance. PlayWall maps `three` to super-three 0.185.0. For standalone use install Three.js r185 and use WebGLRenderer. The branch has independent history, so copy the files instead of merging it into main.

```js
import { createJellies, createPip } from './jellies/index.js';

const cast = createJellies({ x: 0, y: 0, z: 0.16, s: 0.2 });
scene.add(cast.root);

// Call every frame with seconds, including frames without input.
function tick(dt, tips = [], hands = []) {
  cast.update(dt, { tips, hands });
}

// Call at scene teardown.
function exit() { cast.dispose(); }
```

Group order is 0 Bumbo (purple, knitted beanie with star and pom-pom), 1 Wiggle (mint, elastic curl and arms), 2 Pip (orange, freckles and wink). Each group includes any detached accessories. The trio faces +Z, Y is up and the origin sits at the middle character's feet. Spacing is s metres and the centres are x−s, x, x+s. Body heights before accessories are 0.86, 1.16 and 0.82 times s.

## Use one character anywhere

```js
const cast = createJellies({ s: 1 });
const i = 0; // Bumbo
cast.groups.forEach((group, j) => { group.visible = j === i; });
cast.groups[i].position.x = 1 - i; // cancel the lineup offset
cast.root.scale.setScalar(0.25);
scene.add(cast.root);
// When using custom positions, supply contacts from your own collision system.
const pressed = [];
pressed[i] = { depth: 0.4, dx: 0, y: 0.45, z: 0.26, down: false };
cast.update(1 / 72, { pressed, cue: { surprise: i } });
// On release call cast.update(dt, { pressed: [] }) each frame.
```

## Touch and animation

- Default lineup input uses PlayWall's filtered tips and hands in the parent coordinate system. Tip objects have id ('left' or 'right'), x, y and d (or z). Optional extra fingertip contacts go in fingers. hands.js reads the host's hand.shape, palm, pinch and select state. The kit never starts its own XR session.
- For custom contacts use pressed as shown above. Depth is 0–1. dx is lateral displacement from the creature's centre. Distances are in unscaled character units. Use down for top pats, prop 'hat' or 'curl' with pull for stretching, or cheeks for squeezing Pip. play.js contains the original hit shapes and damped spring. hands.js retains capture and release behaviour.
- Optional cue fields focus, squash, surprise and jump take a character index. dance takes a boolean. cheer, rainbow and hatArc take 0–1. ensemble.js drives idle gaze, blinking, reactions, tickling and gestures. singers.js builds and poses the meshes. sugar.js contains the glassy skin, projected facial features, dents, ripples and gold shader.

## Pip with arms and miniature copies

```js
const pip = createPip({ small: true }); // omit small for the full-size version
scene.add(pip.root);
pip.root.scale.setScalar(0.22);
pip.update(1 / 72, { run: true, hug: false, pull: { y: 0.3 }, smile: 0.5 });
pip.dispose(); // on exit
```

pip.js provides the later arm and leg rig and lighter miniature mesh. Each instance has independent face uniforms. Pull displaces the crown in local units while keeping the base planted. Pass an empty options object to release. The host controls spawning, movement and collisions.

The original trio came from PlayWall commit 8690306. The later Pip and pull shader came from f18975b. Run `npm install` and `npm test` in a standalone checkout to exercise the rigs and interactions.
