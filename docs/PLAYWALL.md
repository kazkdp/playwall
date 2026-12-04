# PlayWall product spec

Working spec, updated 2026-12-04. Kas owns product direction; record changes here.

## What it is
A mixed-reality toybox on a real wall, for Meta Quest, built with Meta's Immersive Web SDK. One continuous passthrough session: the wall is the home, the game picker and the stage. Nobody leaves the app or learns a menu system.

## Rules
- **Fun first.** Games are for fun, not lessons or therapy, and "sensory-friendly" must not mean dull. Avoid clichés like snow globes or "relax and blow bubbles".
- **Simple and complete.** Each game is one thing, playable straight away. No menus, sub-games, shops, levels to unlock, crafting or meta progress (no "match bubbles to build a castle").
- **Few buttons, direct touch.** Hands first; controllers optional. Things you can press stand out; nothing that does nothing looks like a button.
- **No harsh fail states.** No timers, alarms or game over. Missing something just lets it go.
- **Adult setup, then hand over.** An adult places, sizes and locks the wall; a locked wall cannot move. The wall is always upright. Passthrough stays on. Don't reward hitting hard.

## The wall
- Setup: drag any frame edge to move the wall (it keeps its angle while held, then turns to face you), drag a yellow corner to resize, press **Set Wall** to lock. Hold **Edit** (just above the wall's top-right corner, hidden during games) for five seconds to unlock.
- Locked: the wall becomes a floating cluster of hex pods in the middle of the space the adult set (the setup board hides; passthrough shows everywhere else). The wall floats in the air: nothing assumes a real wall behind it, so pods come forward, never back.
- Pod types (direction agreed with Kas 2026-12-04, from his reference picture): **window pods** (a deep shadow-box with a live mini preview of the game inside; press to open the game over the wall), **drawer pods** (pull out a tray and play on it, e.g. Tiny Garden), **tool pods** (slide a shutter, take a toy out into the room, e.g. Throw! ball, Mochi bubble gun). Different sizes for different pods. Empty slots are thin glowing outlines only (touch one: soft boop and wobble). A thin glowing line shows the wall the adult set. Edit is a small pencil button above the top-right corner, only on the hub.
- Built so far (0.9, Stage 1): seven window pods, outlines, home pod. Pressing a pod ripples the others away while the pod's world grows out of it to fill the wall, then the game starts.
- Opening a game: the pod squishes, its toys burst out, the other pods sink back, and the game appears through a hex window that grows out of the pod until it fills the wall.
- Leaving a game: pull the ring docked outside the wall's right edge (middle of the side, kept 0.85–1.4 m above the floor). Pinch or grab it (anywhere within about 15 cm of the ring) and pull about 24 cm; the cord glows and clicks, and past the line it pops and the game shrinks back into its pod. Let go early and it springs back; bumps and balls do nothing. No Restart: every game is endless. Room games will dock the ring on the jar pod.
- Floor games (later idea): drop an orb (an egg or seed pod, not a snow globe) and a game opens on the floor where it lands.
- Room games (Stage 2+): taking the tool out of its pod collapses the rest of the wall, leaving the tool pod (now the portal) and one pod that becomes the jar; no score counters. Drawer games (Stage 3) leave the wall intact.
- Stages: 1 cluster + window pods + button fixes; 2 Throw! as the first tool pod; 3 the drawer pod with Tiny Garden. Each is checked on Quest before the next.

## Look (direction, not final)
Kas's reference: soft clay-toy style. Flat-top hex pods with chunky, rounded, matte pastel rims and a soft glow line inside the opening; darker interiors for depth; toys and little worlds inside. A hand-designed cluster of mixed sizes, never a grid tiled across the whole wall (0.8.0 did that and came out as a white blob). Depth comes from lighting (SDK room IBL, one directional light, no shadow maps), darker pod interiors and stereo parallax; SDK ContactShadow for props later. The toys at reference quality will need real 3D models later (a model pack needs Kas's OK on its licence).

## The wall is a portal (Kas, 2026-12-04)
A game comes out of its hex: creatures and toys emerge from the opened cubby. A game that does not play on the wall face makes the wall cascade or fold into the props it needs (for the Mochi catcher, for example, a jar on a table and a few things to count). 0.9 starts this with the pod's own world growing out of it to fill the wall; per-game emerging and folding comes with those games.

## Games
- **Live:** Balloon Pop, Splat Attack, Brick Breaker, Meteor Shower, Reaction Lights, Throw!, Window Wipe (ported from the vrtest Power Wall; Kas picked the second four on 2026-12-04). Reaction Lights' "3 in a row!" text was replaced by a confetti burst every 5 in a row, and Window Wipe's picture names were dropped, to keep text off the wall.
- **Could port from vrtest:** Join the Stars, Simon Wall, Colour Call; Hex Crush, Power Path, Hex Match (without their level and star systems).
- **Bigger ideas:** Mochi catcher (from vrtest Fluffkin Catch, minus sticker book, levels and settings: a portal opens in the wall, little creatures hop into the room and you catch them); diorama drawers such as Tiny Garden; marble run, levers and dials, musical pads.

vrtest (https://github.com/kazkdp/vrtest) is reference only. Port game logic, not its duplicated kit, and never modify it.
