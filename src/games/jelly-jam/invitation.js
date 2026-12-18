import { styles } from './styles.js';

// Invitations are optional. A different answer immediately becomes the
// player's own phrase, including every note they got right at the start.
export function invitation(state,phrase,begin,finish) {
  let next=3.6, round=0, deadline=0;
  state.challenge=null;
  state.wins=0;
  state.hint=-1;
  state.glow=0;
  state.cheer=0;

  function cancel(t) {
    for (const [i,p] of state.players.entries()) if (p.mode==='call') finish(i);
    state.challenge=null;
    state.hint=-1;
    state.glow=state.cheer=0;
    next=t+7;
  }
  function invite(t) {
    const start=[[0,0,2],[1,2,0],[2,1,1],[0,2,1],[2,0,2]];
    const pattern=start[round%start.length].slice();
    for(let k=0;k<Math.min(3,state.wins);k++) pattern.push((round+pattern[k]+k+1)%3);
    round++;
    state.challenge={phase:'call',pattern,at:t,played:0,matched:0,pulse:styles[state.style].pulse};
    state.hint=-1;
  }
  return {
    cancel,
    note(i,t) {
      const c=state.challenge;
      if (!c) return;
      // Count a child who starts as the last demonstration note rings out.
      if (c.phase==='call' && c.played===c.pattern.length) {
        c.phase='listen';
        state.players.forEach((p,j)=>{ if (p.mode==='call') finish(j); });
      }
      if (c.phase!=='listen' || c.pattern[c.matched]!==i) { cancel(t); return; }
      c.matched++;
      deadline=t+5;
      if (c.matched===c.pattern.length) {
        c.phase='cheer';
        c.at=t;
        state.wins++;
        phrase.clear();
      }
    },
    update(t,held,busy,sound) {
      state.hint=-1;
      state.glow=state.cheer=0;
      if (!state.challenge) {
        if (held && next===Infinity) next=t+6;
        if (held || busy) next=Math.max(next,t+4.6);
        if (t>=next && !busy && !held && !state.act) invite(t);
        else return;
      }
      const c=state.challenge, age=t-c.at;
      if (c.phase==='call') {
        if (c.played<c.pattern.length && age>=c.played*c.pulse) {
          const i=c.pattern[c.played++];
          begin(i,'call',c.pulse*.58,.06,0,['boom','la','meep'][i],.91);
        }
        state.hint=c.pattern[c.played-1];
        state.glow=1-(age-(c.played-1)*c.pulse)/c.pulse;
        if (age>=c.pattern.length*c.pulse) {
          c.phase='listen';
          c.at=t;
          deadline=t+7;
        }
      } else if (c.phase==='listen') {
        // Replay the sequence silently on the plinths until the first
        // answer, then cue only the next singer. No accuracy timer.
        const k=Math.floor(age/c.pulse)%(c.pattern.length+2);
        state.hint=c.matched ? c.pattern[c.matched] : (c.pattern[k] ?? -1);
        state.glow=.38+.62*Math.sin(Math.PI*(age%c.pulse)/c.pulse);
        if (t>=deadline) { cancel(t); next=Infinity; }
      } else {
        if (held) { c.at=t; return; }
        if (!c.applause) {
          c.applause=true;
          sound?.chime?.('win');
          state.beat=1;
        }
        state.cheer=Math.sin(Math.PI*Math.min(1,age/.78));
        if (age>1.22) invite(t);
      }
    },
  };
}
