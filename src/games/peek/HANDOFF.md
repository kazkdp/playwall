# PEEK! · real hide and seek

Game folder only (`src/games/peek/`, order 224). Run `node --test src/games/peek/*.test.js` and `npm run build`. Use IWER for XR changes.

## What Kas asked for (2026-12-28)
"You start, the little creature speaks, then he hides, you search the portals, you find him, you tag him, the game restarts with different portal places." No portals on furniture. Nothing that shows the way. No creature's home. Don't add these back: guide sparks, glowing hints, paw prints, the flight between portals, star seals, expeditions, the golden loft, the runaway hat.

## The loop (game.js)
1. `hello`: Peek flies out of the wall, says a greeting and a "no peeking" line while he covers his eyes, then vanishes.
2. `search`: portals open one after another. 3 in the first round, one more per catch, 8 at most (`portals()` in hunt.js).
3. An empty world only gets a "not in there". In the right world he peeks out, does a trick (every second round he first dashes to the other cover) and holds up a paw.
4. `caught`: a tag closes the portals. He says two short lines, vanishes, and `hide()` reads the room again and lays out new portals away from the old ones.
He uses all ten worlds before one repeats. His voice, coming from where he hides, is the only clue: once at the start, after a wrong world, and about every 14 s.

## Placement (placement.js)
- `furnitureBoxes`: Quest's labelled boxes plus flat tops that only exist as planes. `clutter`: unlabelled things from the room mesh, on a 10 cm grid.
- `layout`: first straight lines from the player, then `around()` fills in spots they can walk to around furniture, never past a wall.
- An opening's full width must be off furniture at any height. Keep 1 m to walls. Lean limit 30 cm.
- Fewer than two walk-up spots: small windows opened by reaching. These also keep off furniture.
- An unscanned room has no furniture data, so the game can't avoid it there.

## Voice (sound.js, lines.js, peek-voice.ogg)
One Opus file with every line. lines.js holds start and length. Made with Gemini TTS (voice Leda, pitched up 16%). The mouth follows the loudness. He squeaks if the file can't load. Listen to or transcribe new lines: one take of "Betcha" sounded like a swear word.

## Rendering contracts
- fracture.js writes stencil bit 0x80 for one opening at a time. The mask expands behind the near plane.
- Entry and exit logic: `crossing()` and `choose()` in hunt.js. Leave as is unless Quest shows a fault.
- scenery.js: ten worlds, only the chosen one draws. aviator.js, aviator-paint.js and peek.js: the Ear-Flyer rig, no external models.

## Next checks
1. Kas on Quest: voice loudness and clarity, portals versus his real furniture, number of portals, time between rounds.
2. Ideas pitched to Kas, not built: see the project thread of 2026-12-28.
