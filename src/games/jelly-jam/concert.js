import { clamp } from './play.js';

// Keep only the recent motif. Time spent holding one singer or waiting for
// an answer can't trigger a concert on its own.
export function concert(state) {
  const motif=[];
  let start=0, last=-Infinity, hits=0, ready=false;
  state.buildup=0;
  state.concerts=0;
  function reset() {
    last=-Infinity;
    hits=0;
    ready=false;
    motif.length=0;
  }
  return {
    reset,
    note(i,t,depth) {
      if (t-last>2.6) reset();
      if (!hits) start=t;
      hits++;
      motif.push({i,t,depth,duration:.15});
      while (motif.length>10 || t-motif[0].t>4) motif.shift();
      last=t;
      if (hits>=9 && t-start>=16) ready=true;
    },
    hold(i,t,depth) {
      const n=motif.findLast(entry=>entry.i===i);
      if (n) {
        n.depth=Math.max(n.depth,depth);
        n.duration=clamp(t-n.t,.115,.64);
      }
    },
    update(t,dt,held) {
      if (!held && !ready && t-last>2.6) reset();
      const level=state.encore?.grand || state.act==='finale' ? 1 :
        hits ? Math.min(1,(last-start)/16,hits/9) : 0;
      state.buildup+=(level-state.buildup)*(1-Math.exp(-dt*3.3));
      if (ready && !held && t-last>=.53) {
        const phrase=motif.slice();
        reset();
        state.concerts++;
        return phrase;
      }
    },
  };
}
