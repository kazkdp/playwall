// Games on the wall, one portal each. Every game is one folder here:
//   <game>/index.js  light metadata, loaded at startup:
//     { id, title, color, order, icon(ctx2d, w, h), preview?, tool?, room?,
//       load: () => import('./game.js') }
//   <game>/game.js   the game itself, loaded only when its portal opens:
//     export default { create({PW, PH, group, fx, origin, ...}) } (see PlaySystem.createGame;
//     origin = the portal it opened from, for kit.animateSpillIn)
//     create() returns { update(dt, t, touches, hands), state, dispose?() }.
//   plus any files only that game uses (models, art, helpers).
// touches: fingertips {id, x, y, d (out from the wall), speed, inArea}.
// hands: grip points {id, x, y, z, speed, start, active, end} with pinch/trigger state.
// preview {back, build} is the live mini diorama in the game's portal (see preview-kit.js).
// Everything a game builds goes inside `group`; the play system frees it when the game ends.
// Boards: a second selection wall is a folder like any game, with kind: 'board'
// and room: true. A game with board: '<that id>' is a ride: it shows on that
// board and not on the main wall; the rest of its folder is the same as any
// game's (no `tool`: tools come from the main wall's reactor). A board's
// `places` is the most rides it shows (the first ones in `order`). Its
// create() also gets { rides, open(id, {x, y, r}) }; it may return opened()
// (it is on show now), pause() (a ride is opening) and resume(id) (back from it). A board must stop
// its own sounds in pause() and add no lights.
// Adding a game = adding a folder; removing one = deleting its folder. The
// portals are in `order` (smallest first). Shared code: kit.js, preview-kit.js.
const found = import.meta.glob('./*/index.js', { eager: true, import: 'default' });

const ALL = Object.values(found)
  .sort((a, b) => (a.order ?? 1e3) - (b.order ?? 1e3))
  .map(meta => {
    // fetch(): load game.js once (pressing or reaching for the portal starts
    // it); `module` is set when it is ready. A failed load gives null and can be retried
    // after 3 s.
    let pending = null;
    const game = {
      ...meta, module: null,
      fetch() {
        pending ??= meta.load().then(m => (game.module = m.default ?? m), e => { console.warn(`PlayWall: could not load ${meta.id}`, e); setTimeout(() => { pending = null; }, 3000); return null; });
        return pending;
      },
    };
    return game;
  });

// The main wall's games, and the rides of one board.
export const GAMES = ALL.filter(g => !g.board);
export const ridesOf = board => ALL.filter(g => g.board === board);
