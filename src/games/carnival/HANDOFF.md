# Carnival Games (the board)

A second selection wall (`kind: 'board'`, order 184 on the main wall). Every game whose `index.js`
has `board: 'carnival'` gets a stall here by itself, in `order`. Nothing in this folder lists games:
adding, changing or removing a ride never touches it.

## Files
- `layout.js`: pure. The grid picks the columns that give the biggest stalls for any number of rides
  (tests cover 1 to 24). The board shows at most 20 rides (`places` in `index.js`; a test fails on a 21st). `picker` opens a stall only for a fingertip that comes in from the front.
- `stalls.js`: one mesh per booth, one shared atlas (each ride's `preview.back` and title). The ride's
  own `preview.build` lives in the round window and leans out when a hand is near.
- `fair.js`: dusk world behind the glass (stencil 0x80), frame, bunting, sign, all bulbs in one draw.
- `craft.js`: vertex-painted geometry. `tune.js`: the waltz, booked note by note, silent when parked.
- `game.js`: puts them together. `opened()` pops the stalls up, `pause()`/`resume(id)` around a ride.

## Rides
- Same contract as any game (docs/ADD-A-GAME.md), but no `tool`. One pull of the ring comes back here,
  the next goes to the main wall. The play system does all of that (`openRide` in play-system.js).
- Dev: `__open('carnival')`, then `__open('<ride id>')`.

## Next
- Kas checks on Quest: reach, sign size, how big the stalls feel, sound level, frame rate.
- Later, only if Kas wants it: a shared prize shelf (Puff Reef already accepts a `carnival` object).
