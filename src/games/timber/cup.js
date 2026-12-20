// Optional local three-board challenges. Both family players get the
// same boards, orientation and swing budget, even across midnight.
function score() { return { saved: 0, tricks: 0, swings: 0 }; }
export function compare(a, b) {
  return a.saved - b.saved || a.tricks - b.tricks || b.swings - a.swings;
}
export function line(s) {
  return s.saved + ' saved   •   ' + s.tricks + ' tricks   •   ' + s.swings + ' swings';
}
function valid(s) {
  return s && [s.saved, s.tricks, s.swings].every(v => Number.isInteger(v) && v >= 0 && v <= 9);
}
export function cup(record) {
  const old = record.data.cup;
  const best = record.data.cup = {
    day: Number.isInteger(old?.day) ? old.day : -1,
    daily: valid(old?.daily) ? old.daily : null,
    bonus: valid(old?.bonus) ? old.bonus : null,
  };
  const run = {
    mode: '', round: 0, player: 0, scores: [], order: [], day: 0, best,
    start(mode, date = new Date()) {
      const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
      run.mode = mode;
      run.day = day;
      run.scores = [score(), score()];
      run.player = run.round = 0;
      run.order = [0,1,2];
      if (mode === 'daily') {
        for (let i = 0; i < 3; i++) run.order[i] = (i+day)%3 + ((day >> i)&1)*3;
        if (best.day !== day) { best.day = day; best.daily = null; }
      }
    },
    finish(saved, trick, swings) {
      const s = run.scores[run.player];
      s.saved += saved;
      s.tricks += Number(trick && saved === 3);
      s.swings += swings;
      if (++run.round < 3) return 'next';
      if (run.mode === 'family') {
        if (!run.player) { run.round = 0; run.player = 1; return 'pass'; }
      } else if (!best[run.mode] || compare(s, best[run.mode]) > 0) {
        best[run.mode] = s;
        record.save();
      }
      return 'results';
    },
  };
  return run;
}
