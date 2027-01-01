# Development log

Newest last. Record decisions, actual test results and open issues. Never claim a headset result Kas has not reported.

Entries from before 15 December 2026: `docs/archive/DEVELOPMENT-before-2026-12-15.md` (history only).

## 2026-12-15 — the blink, and the loading plan for bigger games
- Kas: games will grow 3-4x (Little Railway lags on open). Decided with Kas: (1) the blink now (src/play/blink.js): hide heavy frames by fading out what we draw, since passthrough stays smooth; (2) next, load on intent (the game a hand reaches for) with the last 1-2 kept warm under a memory cap, NOT every game preloaded (the train alone is ~100 MB of GPU textures); (3) for big games, streaming (first area fast, rest while playing) and compressed (KTX2) textures as a kit standard so every agent builds that way. A Meta Store release is a packaged web app (PWA); it needs a service worker to keep game files on the headset, but the per-open build/GPU work stays, so this plan holds there too. Store packaging waits for Kas.
- Draw-call audit (IWER, both eyes): hub ~1000 draws (368 meshes, 244 see-through); games 28-270, max ~290k triangles. Quest renders multiview, so per-eye cost is lower than these counts suggest. Flumpkins are limited by fur shells (fill), not draws. Wall merge agreed with Kas as the next core job.
- Results: 189/189 tests, build, IWER checks in NEXT.md. Not tested on Quest.
- Same day, 21:30: Kas found the dark blink looked broken. Replaced the pilot glow with a loading hex on an IWSDK quad layer (src/play/loading-hex.js), drawn by the Quest compositor so freezes don't make it slide; known heavy games now build after the hex is up instead of dimming at the press. Next: break the remaining big jobs into steps (a kit helper so games can build in pieces), then load on intent.
- Same day, 21:40: wall placement. Kas: the wall must always stand straight and only the adult decides where it goes; no automatic turning. Removed the face-the-adult turn after a drag. Saved spots from another room are ignored unless within reach; a far-away set wall returns for placing; start page button "Place the wall again" replaces clearing browser history.
- Same day, 22:20: Kas still saw freezes, found the launch busy (old animations left over) and the galaxy hex cheap. Launch stripped to one motion with a crisp neon hex (no image), and a `?perf=1` loading report (src/play/load-report.js) so Quest shows which frames freeze and why. Decision (Kas): freeze fixes must not lower game quality and must not be imposed on games; fix the wall first, game helpers only as an option, and bring game-side findings to Kas first.
- Same day, 22:50: first Quest reports. Quest browser lacks parallel shader compile; big freezes sat outside our code just after a game is built. Prewarm now makes one new shader a frame on such devices, the hex and tool shaders are built with the hub, and the report marks seen vs under-the-hex freezes and names code between frames. Next: Kas's v2 reports decide whether anything game-side is left (optional helpers only, Kas's rule).
- Same day, 23:30: home wall merge (agreed with Kas). Per-portal merges only (every portal's colours and fades animate on their own, so pieces of different portals can't share a draw without a custom shader): stepped rings 6 -> 2 draws, cut line into the shade band, press volumes not drawn. Hub 333 -> 242 draws per eye in IWER. The rest is game previews (games' own code) and per-portal masks.
- 2026-12-17: wall turning. Kas: in a new room the wall came up sideways and couldn't be turned (PR 203 made it slide-only). Decision card: side edges swing the wall like a door round the other edge (upright, face never away from the adult); top/bottom move; corners resize; still no automatic turning.

## 2026-12-17 — one potion game: Heartwood
- Kas kept Heartwood (living tree in the room, baked trunk from Antigravity) and asked to remove every other version. Potion Pour (`potions`, the other agent's Glassvine valley) and Elixir Grove (`elixir-grove`) were deleted with their tests; restore from main 64a84e3 if ever needed. Game agents should now work in `src/games/heartwood/` for the potion game.

## 2026-12-21 — Meteor Shower retired
- Kas asked to retire Meteor Shower. Moved to `graveyard/meteors/game/` per the graveyard rule (not built, not on the wall, not tested). Last live: main 2fff7ca.
- Same day: Fruit Slice retired too (Kas). Moved to `graveyard/slice/` (game + its test).
- Same day: Splat Attack retired too (Kas). Moved to `graveyard/splat/`.

## 2026-12-27 — IWSDK 1.3.0
- Upgraded for the smaller startup download; the release notes list no breaking changes. Excluded `spatialUI` (unused; bring it back in vite.config.js if a grown-ups' screen ever needs panels). Kept `audio`: a trial that excluded it built and passed all tests, but it would have removed the shared AudioListener and with it many games' positional sound, which unit tests don't catch.

## 2027-01-01 — Sporeway: bridges in three steps
- Decision (Kas): the player makes every lock, with one hand; base parts are shared (`parts.js`, `docks.js`); subtle changes on a few basic ideas so there is still something new after fifty games.
- New moving things keep their state in one plain module (stones, fan, winder, zip) and draw it in another. The fan has a vertex shader of its own because pleated silk has to follow two ribs at once; everything else bends with `bender()` or moves as a whole.
- A new turning thing is a body, a pillar and two rows in daisies.js. Tests find crossings by name, so the order can change.
- Next: Kas's Quest look, then more versions of the four new ideas (other fans, mats, lifts and steps) towards fifty crossings.

## 2027-01-01 — Sporeway: second pass over every world
- Kas: one world at a time, screenshots of both sides, fix, publish, next. Platforms, connections and doors matter most because they are always in view.
- Lily Ocean done first. The ledge footprint stayed the same so bridges and dropped mushrooms are unaffected. Detail went into the shader, and near-to-far drawing plus a plainer reflection pay for most of it.
- Honeycomb Heights done second, same rules: footprint unchanged, detail in the shader.
- Bluebell Hollow done third, same rules. Near-to-far drawing outweighs the new detail: the same view draws 4-15% faster in software rendering.
- Next: the other three worlds. Open question: frame time on Quest.

## 2027-01-01 — Sporeway: Frostlight Lake

- Kas asked for one more world as good as the Lily Ocean. Chosen for what three.js draws best: a sky per pixel, flat facets that bend it, and still ice that doubles it.
- Six worlds now, one per crossing, so each is seen three or four times in twenty.
- Next: Kas's Quest look. Open question: frame time facing the igloo.

## 2027-01-01 — Sporeway: crossings rebuilt
- Decision (Claude, from Kas's Quest feedback): two mechanics Kas loves, turning and swinging, now carry ten crossings through a `looks` or `look` name in levels.js, instead of ten separate mechanics. Variety comes from the model and one small twist each (geared, rolling, two in a row).
- Joints are a ball in a socket struck from one centre, because flat ends gap or overlap as soon as two pieces meet at an angle. Everything new shares one shader and one set of parts (`joinery.js`).
- A tug that slips the hooks is a hand's width on a long rope but scales down on a short crossing, where a fixed distance could never be reached.
- Open: frame time at 12 and 13 (156-194k triangles for the crossing alone), and the old hand gap at 5.

## 2027-01-01 — Sporeway: code clean-up
- Decision (Claude): fix the two places the game could freeze without touching how it looks. Worlds are generators that woodland.js advances one part a frame (largest part about 6 ms on a desktop, against 75-90 ms for a whole bank before). Later shaders are listed in `later.js` and warmed by the wall's `warmMaterials`; the cost is roughly 18 more shaders while loading, at 57-145 ms each on Quest (numbers from December's loading reports), so an estimated 1-2.5 s.
- Fixed a leak: every crossing and replay left its shader materials in memory.
- Crossings 5, 8, 12, 13 and 15-20 keep the older bridge designs on purpose until Kas agrees new ones.
- Open: frame time on Quest, heaviest in Bluebell Hollow with both banks in view. Everything left to cut there would change the look, so it is Kas's choice.

## 2027-01-01 — Sporeway: Dandelion Meadow
- Decision (Claude, from Kas's "if dandelions, go big and massive"): seed heads are spheres filled in by the shader, so size and number cost almost no triangles. Bank 133-143k triangles, below Bluebell Hollow.
- They are see-through, so the cost is in pixels instead. Open: frame time on Quest with the great clock filling the view. When the game's quality drops, heads skip their far side.
- Removed the nine files only the old meadow used, the moss noise volume, and everything in `bank.js` but the window cut.

## 2027-01-01 — Sporeway: Bluebell Hollow
- Decision (Claude, from Kas's art direction): one well-made flower carries the whole world. It is the carpet, the lamps and the way out, and its bulb is the way home. Nothing built by carpenters is left.
- The flowers are real geometry, not a texture, so this is the heaviest bank so far at about 145-150k triangles. Open: frame time and shimmer of the far flowers on Quest. If it drops, thin `carpet()` and the far row in `giants()` first.

## 2027-01-01 — Sporeway: Honeycomb Heights
- Decision (Claude, from Kas's art direction): the second world is a honeycomb city, because hexagonal cells can be traced per pixel with true depth. That gives thousands of rooms without extra triangles.
- Shared world parts now live in `bank.js`, `village.js` and `hollow-stem.js`, renamed from the grove files. Open: frame time close to a comb on Quest.

## 2026-12-31 — Sporeway: Lily Ocean
- Decision (Kas): big shapes stay big in the background, only the crossing is up close, nature is the doors and houses, no water wheels or contraptions, and worlds start from what three.js draws best. The ocean is the first world built that way; the others follow one at a time.
- Sky and reflections are computed per pixel instead of painted, so frame time on the Quest is the open question. In mono the world costs 22-32 draws and 210-300k triangles including bridge pieces, against 115-156k for the old glen.

## 2027-01-01 — Sporeway: locks by hand, a parts kit, the long rope
- Decision (Kas): no bridge locks itself, the player's action does, with one hand. Each lock is a single state (`fixed`, `closed`, `hooked`, `pinned`), so a later rescue moment could open one again.
- Decision (Kas): shared base parts instead of new ones per crossing. `parts.js` holds them. Approved order: step 1 kit, locks, leaf and rope; step 2 older bridges remade from the kit; step 3 new ways to cross and new things to turn.
- A joined but slack span takes a longer, harder pull to come apart (17 cm for .35 s), so reaching for the cord cannot undo it.
- Step 2, same day: the bank end of a bridge is one shared part (`doorstep`, placed by docks.js), because Kas judges the connection to the platform first. The fallen log lost its own shader; it is bent and lit like every other piece.

## 2027-01-01 — Sporeway: rescue moments
- Kas: building the bridge is the first play, helping the mushrooms when something goes wrong is the second. Only on crossings they walk by themselves, not every time, all of it in the room. Kas approved the whole list, one at a time, each live before the next, and would rather have things three.js draws well than a massive creature in front of the player.
- Shared frame: `incidents.js` (list and runner), `trouble.js` (hanging, floating, coming back). One file per kind, with its own logic and drawing.
- Animal attack: a dragonfly, not a bird. Feathers never looked good here; lacquer, facet eyes and glass wings do, and 30 cm is enough to scare a mushroom without filling the player's view.
- The beetle is the rescue you solve by moving the trouble, not the mushrooms. It is never hurt: it is carried off or turned round.
- The frog swallows somebody only to spit them out at once. It is a joke, not a loss, and the pull always wins, however gentle.
- The acorn only works as a chase because somebody trips first: everyone can outrun it, and the one on the ground is who the player runs to.
- A breaking bridge is a lock coming undone, not a broken piece, so the repair is the move the player already knows. It is the one trouble that waits for the player for ever, because no bridge may lock itself.
- The wind blows away from the player: nothing flies at the face, and the ones left hanging look at the player over the rim.

## 2027-01-01 — the readout, and Sporeway's speed
- Kas: a permanent debug readout above the play area in every game, off before the store submission. It wraps the SDK's frame from outside (`src/readout.js`) instead of an SDK system, because it has to time all systems and the draw; letters are one picture, refreshed once a second by moving texture coordinates, so it costs one draw and no uploads of pictures. One switch in `src/testing.js`.
- Sporeway looks fuzzy when the head moves. Working theory: missed frames from per-pixel cost. First round changes nothing visible. Open until Kas's Quest numbers arrive: whether 72 Hz is held, and if not, sharpness 1.2 or simpler reflections (both Kas's choice). Answer the same evening: about half of 72 in three worlds. What can be cut without being seen is nearly used up, so the next step is fewer dots: softer edges of the view or a lower sharpness, for Sporeway alone (Kas's choice after comparing).
