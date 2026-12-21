import { bird, clamp, delivery, distance, DRAG, FISH, FULL_PUSH, HALF, launch,
  MAX_ANGLE, MIN_PUSH, R, step, strokeFor } from './rink.js';

const nearest = (board, team) => {
  let best;
  for (const b of board) if (b.team === team && (!best || distance(b) < distance(best))) best = b;
  return best;
};

// Reward holding the button, a margin over blue, and a guard in the path
// of a future takeout. On the last shot only the final positions count.
function evaluate(board, last) {
  const ours = nearest(board, 'red'), theirs = nearest(board, 'blue');
  const d = distance(ours), gap = (theirs ? distance(theirs) : .5) - d;
  let score = .8 * Math.tanh(gap * 7) - 2 * d;
  if (gap > 0) score += last ? 4 : .34;
  if (last) return score;
  for (const b of board) {
    const lead = ours.s - b.s;
    if (lead > .18 && lead < .85 && Math.abs(b.x - ours.x * b.s / ours.s) < R * 1.25) {
      score += b.team === 'red' ? .26 : .06;
    }
  }
  return score;
}

// Generate goals in physical shot space. Evaluate only a few per update
// while the emperor studies the board. No target seeking after release.
export function plan(board, start, ice, round, scale, random) {
  const us = nearest(board, 'red'), them = nearest(board, 'blue');
  const level = clamp((round - 1) / 6), options = [];
  const add = (x, s, intent, extra = 0) => {
    const angle = clamp(Math.atan2(x - start.x, s - start.s), -MAX_ANGLE, MAX_ANGLE);
    const path = Math.hypot(x - start.x, s - start.s) + extra;
    const push = strokeFor(path * ice.drag / DRAG);
    options.push({ angle, push, intent });
  };
  add(0, FISH, 'draw');
  if (them) {
    for (const offset of [0, -.052, .052]) {
      add(them.x + offset, them.s, 'attack', .86);
      add(them.x + offset, them.s, 'attack', 1.93);
    }
  }
  if (us && us.s > .85 && board.length < 5 && (!them || distance(us) < distance(them))) {
    // A guard directly in line transmits the hit straight into our leader.
    for (const lead of [.37, .57, .75]) for (const side of [-1, 1]) {
      add(us.x * (1 - lead / us.s) + side * .08, us.s - lead, 'guard');
    }
  }
  for (const side of [-1, 1]) {
    add(side * .099, FISH - .066, 'draw');
    add(side * .065, FISH + .12, 'draw');
    if (level > .15) {
      // A reflected house across each side board, allowing for restitution.
      for (const off of [-.09, 0, .09]) {
        add(side * ((HALF - R) * 2.18 + off), FISH, 'bank', .16);
      }
    }
  }
  let best, bestScore = -Infinity, i = 0;
  const err = () => random() + random() - 1;
  const trial = board.map(b => ({ ...b }));
  const shooter = bird(3 + board.filter(b => b.team === 'red').length, 'red');
  trial.push(shooter);
  return function think(budget = 2) {
    while (budget-- > 0 && i < options.length) {
      const o = options[i++];
      for (let j = 0; j < board.length; j++) Object.assign(trial[j], board[j]);
      launch(shooter, delivery(board, start, o.angle, o.push, scale));
      // Keep planning bounded even in a pathological contact stack.
      let ticks = 720;
      while (!step(trial, ice) && --ticks > 0) { /* simulate to rest */ }
      if (!ticks) continue;
      const score = evaluate(trial, board.length === 5) + err() * (.33 - .27 * level);
      if (score > bestScore) { best = o; bestScore = score; }
    }
    if (i < options.length) return null;
    best ??= options[0];
    const miss = random() < .15 - .1 * level ? 2.3 : 1;
    const angle = clamp(best.angle + err() * (.076 - .053 * level) * miss, -MAX_ANGLE, MAX_ANGLE);
    const push = clamp(best.push + err() * (.042 - .032 * level) * miss, MIN_PUSH, FULL_PUSH);
    return { angle, push, intent: best.intent };
  };
}
