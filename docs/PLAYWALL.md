# PlayWall product spec

Working spec, updated 2026-12-04. Kas owns product direction; record changes here.

## What it is
A mixed-reality toybox on a real wall, for Meta Quest, built with Meta's Immersive Web SDK. One continuous passthrough session: the wall is the home, the game picker and the stage. Nobody leaves the app or learns a menu system.

## Rules
- **Fun first.** Games are for fun, not lessons or therapy, and "sensory-friendly" must not mean dull. Avoid clichés like snow globes or "relax and blow bubbles".
- **Simple and complete.** Each game is one thing, playable straight away. No menus, sub-games, shops, levels to unlock, crafting or meta progress (no "match bubbles to build a castle"). A themed second wall (a board, Carnival Games, Kas 2026-12-23) is a place to pick a game, one touch from each; its games stay simple and complete.
- **Few buttons, direct touch.** Hands first; controllers optional. Things you can press stand out; nothing that does nothing looks like a button.
- **No harsh fail states.** No timers, alarms or game over. Missing something just lets it go.
- **Adult setup, then hand over.** An adult places, sizes and locks the wall; a locked wall cannot move. The wall is always upright. Passthrough stays on. Don't reward hitting hard.

## The wall
- Setup: drag any frame edge to move the wall (it keeps its angle while held, then turns to face you), drag a yellow corner to resize, press **Set Wall** to lock. Hold **Edit** (just above the wall's top-right corner, hidden during games) for five seconds to unlock.
- Locked (0.11, Kas 2026-12-04): the wall the adult set becomes a pane of **glass** (the crisp glowing outline Kas likes) with a dark dimension *behind* it: deep navy, faint nebula and drifting sparks, all at real depth so it shifts as you move your head. Nothing sticks out towards the player. A large hex **reactor** sits in the middle: a tunnel of neon hexes going deep behind the glass to a glowing core; it breathes, brightens when a hand comes near and hums when touched (not a button). Later it will show short how-to-play animations (placeholder kept). Each game is a **portal**: a hex cut into the glass and edged with a crisp neon tube; through it you see that game's little world floating behind the glass. Continuous neon **conduits** in the glass wire every portal into the reactor (a portal hidden behind another is wired through it); a soft pulse runs along one every few seconds. Empty slots are faint glass-wire hexes (touch: soft boop and wobble). One colour for all the lines (white with a little cyan); the colour comes from the worlds inside. Edit is a small pencil button above the top-right corner, only on the hub.
- Opening a game (0.12): press the portal (touch the glass). The reactor charges (a band of light rises from its core), an energy wave runs along the neon conduit to the portal and wraps round its tube, the portal flares, its world rushes up to the glass, the other portals close like irises, and the game blooms out of the portal through a hex window that grows until it fills the wall. About 2.3 s, slow enough to follow (Kas asked for it). Going home reverses it: the energy drains back into the core.
- Eye level (0.12): what is behind the glass leans towards your eyes, so on a big wall you can see into the bottom and top portals without crouching or stretching, while small head moves still show the depth.
- Glass tone (0.12): light smoked glass (Kas picked it, 2026-12-04): the room shows through a pale tint and only the portals and the reactor look into the dark. Dark (0.11) and clear are kept as options. Light glass keeps the lines crisp with a thin dark band under every tube.
- Up to 25 portals (temporary, normally 20): new games take the next slot automatically and are wired into the reactor.
- The living wall: the reactor beats and a pulse runs down to each world now and then. Touching bare glass sends a small ripple. (Removed 2026-12-10, Kas: back to basics: things slipping out into the room, the opening stampede, Easter Egg visitors, glass shards and the storm behind the glass. They are in Git history before PR "Wall back to basics" if they are wanted again.)
- Tools from the reactor (0.16, Kas's idea): a game that needs a tool holds after its box lifts out, and the tool appears in the reactor's core (Fluffkin: a glove). Reach your hand through the glass into the core and the glove rolls onto your hand (0.16.1: a bigger toy glove in the game's colour with glowing fingertips, a rolled cuff and a little beating reactor on the back of the hand); pull your hand out and the game opens. If you don't reach in, the tool floats out to you. The glove comes off when you go home.
- Opening a game (0.14): reach for a portal and it glows in its colour while its world rises to meet you. Press it and it dips, the reactor beats, every other world is pulled across the glass into it, it lifts out of the glass towards you as a glowing hex box, and then it pops and the game unfolds across the wall as a honeycomb of hex tiles swinging open. Going home folds the game back into its portal, the box sinks into the glass and the other worlds spring back out.
- The earlier pod-cluster wall (0.10) is in main's history at commit 5e9a12f (its backup branch was removed on 2026-12-05).
- Leaving a game: pull the ring docked outside the wall's right edge (middle of the side, kept 0.85–1.4 m above the floor). Pinch or grab it (anywhere within about 15 cm of the ring) and pull about 24 cm; the cord glows and clicks, and past the line it pops and the game shrinks back into its portal. Let go early and it springs back; bumps and balls do nothing. No Restart: every game is endless. Room games will dock the ring on the jar pod.
- Floor games (later idea): drop an orb (an egg or seed pod, not a snow globe) and a game opens on the floor where it lands.
- Room games (Stage 2+): the glass clears away and only the game's portal stays open; creatures and tools come out of it into the room, and the game brings its own props (for example a jar); no score counters. The play system already supports this (`room: true`, 0.12). Drawer games (Stage 3) leave the wall intact.
- Stages: 1 cluster + window pods + button fixes; 2 Throw! as the first tool pod; 3 a drawer pod. Each is checked on Quest before the next.

## Look (direction, not final)
Kas, 2026-12-04, after the pod cluster: the depth goes behind the glass; hexes are simple and elegant neon tubes or glass wire, like the old vrtest Hex Power game; crispness matters more than colour ("not 1,000 different colours"). Reference pictures (for mood only, not the design): neon hex portals in a dark glass wall looking into other worlds, a central hex reactor wired to the portals, warm sparks floating in the dark. Lines are real geometry with unlit colours, plus a soft additive glow; no textures for lines. Game toys at reference quality will still need real 3D models later (a model pack needs Kas's OK on its licence). The earlier clay-toy pod look (0.9/0.10) is on the backup branch.

## The wall is a portal (Kas, 2026-12-04)
A game comes out of its hex: creatures and toys emerge from the opened cubby. A game that does not play on the wall face makes the wall cascade or fold into the props it needs (for the Mochi catcher, for example, a jar on a table and a few things to count). 0.9 starts this with the pod's own world growing out of it to fill the wall; per-game emerging and folding comes with those games.

## Games
- **Live:** one folder per game in `src/games/` (the portals follow those folders). Retired and not to be rebuilt: Tug-o-War, Little Garden, Hex Crush, Hex Match, Brick Breaker and Window Wipe (the last two removed 2026-12-07).
- **Could port from vrtest:** Join the Stars, Simon Wall, Colour Call; Power Path (without its level and star systems).
- **Bigger ideas:** Mochi catcher (from vrtest Fluffkin Catch, minus sticker book, levels and settings: a portal opens in the wall, little creatures hop into the room and you catch them); diorama drawers; marble run, levers and dials, musical pads.

vrtest (https://github.com/kazkdp/vrtest) is reference only. Port game logic, not its duplicated kit, and never modify it.
