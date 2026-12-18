# Jelly Heist! • gameplay prototype

The jelly-jam hub slot at order 180 opens one hands-first bakery encounter. Jelly Park and its progression have been retired. The former three-character art is preserved in Git at 8690306. Keep this trial to one thief and one pastry until the interaction has been tried on Quest.

## Playing
- Pip demonstrates the theft without scoring until first contact. Each match is a race to three doughnuts. The glove lights belong to the player and the orange lights to Pip. Rematches start automatically. The pull ring exits.
- Block Pip with a hand or poke him. Recover a stolen doughnut by touching Pip or his loot before he eats it. His next route favours the unguarded part of the counter.
- Pinch or close a hand on Pip and pull. A short release saves the pastry. Stretch farther and five little Pips scatter. Catch the one holding the doughnut as it changes places with another. Touching decoys squashes them briefly.
- If the player reaches two points without discovering the split, Pip tries it himself on match point. Scores are session-only. There are no menus, musical modes or saved progression.

## Implementation
- index.js owns the portal and game.js mounts the counter as a room game. The positive Z axis points towards the player. The stage origin is at the counter top under Pip. heist.js owns layout, match state, route commitment, contact, scoring and timed transitions.
- game.js uses a separate IWSDK PokeInteractable. hands.js also reads PlayWall's filtered index, palm, pinch, curl and SDK select for whole-palm interception and deformable grips. A rigid grab would move the feet. Brief lost tracking freezes a pull and longer loss restores the intercepted path.
- pip.js and sugar.js draw Pip and his five miniature copies. candy.js batches props. stage.js owns the cart, glazed pastry and sprinkles. signs.js draws the bakery graphics, score and demonstration glove. effects.js supplies positional one-shots.
- PlayWall frees ordinary mesh resources. Dispose the poke proxy, passthrough hand copies, instancing buffers and sound on exit.

## Verification
- Gameplay tests cover hand inputs, blocking, recovery, splitting, loss, rematches, stationary defence and clearance. IWER exercised controller contact, tracked-hand rescue, pinch and pull, the split chase, win, restart, exit and reopen.
- The remaining question is whether a first-time player on physical Quest understands how to save the doughnut and voluntarily plays another round.
