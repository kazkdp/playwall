// Games on the wall, one portal each. Every game is one folder here:
//   <game>/index.js  light metadata, loaded at startup:
//     { id, title, color, order, icon(ctx2d, w, h), preview?, leak?, tool?, room?,
//       load: () => import('./game.js') }
//   <game>/game.js   the game itself, loaded only when its portal opens:
//     export default { create({PW, PH, group, fx, origin, ...}) } (see PlaySystem.createGame;
//     origin = the portal it opened from, for kit.animateSpillIn)
//     create() returns { update(dt, t, touches, hands), state, dispose?() }.
//   plus any files only that game uses (models, art, helpers).
// touches: fingertips {id, x, y, d (out from the wall), speed, inArea}.
// hands: grip points {id, x, y, z, speed, start, active, end} with pinch/trigger state.
// preview {back, build} is the live mini diorama in the game's portal (see preview-kit.js).
// leak: what can slip out of its world into the room (see ../play/leaks.js).
// Everything a game builds goes inside `group`; the play system frees it when the game ends.
// Adding a game = adding a folder; removing one = deleting its folder. The
// portals are in `order` (smallest first). Shared code: kit.js, preview-kit.js.
const found = import.meta.glob('./*/index.js', { eager: true, import: 'default' });

export const GAMES = Object.values(found)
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
