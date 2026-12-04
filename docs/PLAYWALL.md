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
- Setup: drag any frame edge to move the wall (it keeps its angle while held, then turns to face you), drag a yellow corner to resize, press **Set Wall** to lock. Hold **Edit** (beside the wall's bottom-right corner, hidden during games) for five seconds to unlock.
- Locked: the wall becomes an off-white honeycomb shelf of recessed cubbies (the setup board hides). Empty cubbies sit behind frosted glass with a little handle; touching one gives a soft boop and a wobble, nothing more. Game cubbies have clear glass, the game's toy inside and a pulsing pastel rim glow; seven make a flower in the middle. Press one: its glass slides up, the cubby goes dark, portal space grows out of it to fill the wall and the other cubbies ripple away, then the game starts.
- Leaving a game: hold the home hex just below the middle of the wall for one second (an orange ring fills). The honeycomb ripples back.

## Look (direction, not final)
Hex honeycomb; matte soft pastels and warm off-whites; rounded, chunky shapes; rim glow is the only UI and a hex that wants attention pulses gently. Later ideas: hexes that fuse into bigger bays (each game says how many hexes it needs), glass hexes you open to take out a toy, pull-out drawers.

## The wall is a portal (Kas, 2026-12-04)
A game comes out of its hex: creatures and toys emerge from the opened cubby. A game that does not play on the wall face makes the wall cascade or fold into the props it needs (for the Mochi catcher, for example, a jar on a table and a few things to count). 0.8.0 starts this with portal space growing out of the opened cubby; per-game emerging and folding comes with those games.

## Games
- **Live:** Balloon Pop, Splat Attack, Brick Breaker, Meteor Shower, Reaction Lights, Throw!, Window Wipe (ported from the vrtest Power Wall; Kas picked the second four on 2026-12-04). Reaction Lights' "3 in a row!" text was replaced by a confetti burst every 5 in a row, and Window Wipe's picture names were dropped, to keep text off the wall.
- **Could port from vrtest:** Join the Stars, Simon Wall, Colour Call; Hex Crush, Power Path, Hex Match (without their level and star systems).
- **Bigger ideas:** Mochi catcher (from vrtest Fluffkin Catch, minus sticker book, levels and settings: a portal opens in the wall, little creatures hop into the room and you catch them); diorama drawers such as Tiny Garden; marble run, levers and dials, musical pads.

vrtest (https://github.com/kazkdp/vrtest) is reference only. Port game logic, not its duplicated kit, and never modify it.
