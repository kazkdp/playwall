// The third star is about the route taken, independent of swing count.
// These tests observe the actual releases and collision events.
export const tricks = [
  'Leave the strawberry standing',
  'Break both legs in one swing',
  'Let the orange light the soda',
  'Free one each way in one swing',
  'Free the far rider first',
  'Send a can into the other can',
  'Drop a pancake on the middle stack',
  'Lower mint before ringing pink',
  'Let the last bar tip the stack',
  'Bounce the orange into the balcony',
  'Tip all three from the pink end',
  'Fire both oranges into soda cans',
  'Swing the doughnut into the post',
  'Fold the bridge onto the sundae',
  'Hit the centre prop before a wing falls',
];

export function feats(info, blocks, p) {
  const t = info.trick;
  let done, freed, first, locked, transfers;
  return {
    reset() { done = locked = false; freed = first = transfers = 0; },
    get done() { return done; },
    cue(type) {
      if (locked) return;
      if (type === 'smash' && p.swingsOnFortress === 1) done = true;
      if (info.index === 2 && type === 'juice') done = true;
    },
    event(type, b, direct) {
      if (locked) return;
      if (type === 'transfer') {
        if (t?.type === 'wave' || t?.action === 'fireworks') {
          if (++transfers === 2 && p.swingsOnFortress === 1) done = true;
        } else if (t?.type === 'relay' || (info.index === 8 && direct.id === 5)) done = true;
      }
      if (type === 'gong' && info.index === 7 && b.id === t.bells[1] && !blocks[t.bells[0]].awake) done = true;
      if (type !== 'wake') return;
      if (info.index === 1 && (b.id === t.left || b.id === t.right)) {
        if (direct && first === p.swingsOnFortress) done = true;
        if (direct) first = p.swingsOnFortress;
      }
      if (info.boss && b.id === info.pin && direct && !blocks[t.wings[0]].awake && !blocks[t.wings[1]].awake) done = true;
    },
    free(j) {
      if (info.index === 3 && j.kind !== 0) {
        if (!first && p.phase === 'out') first = p.swingsOnFortress;
        if (freed && p.phase === 'return' && first === p.swingsOnFortress) done = true;
      }
      if (info.index === 4 && !freed && j.kind === 1) done = true;
      if (++freed === info.crew.length) {
        if (info.index === 0) done = !blocks[t.berry].awake;
        locked = true;
      }
    },
  };
}
