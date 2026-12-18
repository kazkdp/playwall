import { clamp } from './play.js';
import { arrange } from './encore.js';

// Share the three existing voice channels and deformable performers. During
// play the dive owns the score, so idle calls can never steal a player's turn.
export function choreography(state,begin,finish,playNote) {
  let lastScreen='', lastPhase='', concert, note, held=0;
  const players=state.players;
  return function dance(d,pressed,t) {
    const change=d.screen!==lastScreen;
    const entered=change || lastPhase!==d.phase;
    lastPhase=d.phase;
    lastScreen=d.screen;
    const active=d.screen==='play', show=d.screen==='concert';
    const ready=active && d.phase==='ready';
    state.hint=ready ? d.target : -1;
    state.glow=ready ? .77+.23*Math.cos(d.age*7) : 0;
    state.beat=show ? state.beat : active ? d.beat*.47 : 0;
    state.buildup=active ? d.filled/6 : Number(show);
    state.energy=show ? 1 : active ? d.beat*.32 : .08;
    state.rainbow=show ? clamp(Math.sin(d.time*Math.PI/5.4)*1.6) : 0;
    state.party=show ? .96 : 0;
    state.cheer=active && d.phase==='seat' ? Math.sin(Math.PI*clamp(d.age/.58)) : 0;
    if (change) {
      players.forEach((p,i)=>finish(i));
      state.encore=null;
      if (show) {
        const motif=d.motif.map((i,j)=>({i,t:j*.30,duration:.185,depth:i*.25}));
        concert=arrange(motif,d.act,state.style,true);
        state.encore={start:t,grand:true,fast:true,pulse:.30,length:concert.length};
        note=0;
        state.concerts++;
      }
    }
    const falling=d.phase==='drop' && !d.filled;
    const sneeze=falling ? Math.sin(Math.PI*clamp(d.age/.32)) : 0;
    state.inhale=sneeze*.53;
    if (falling) state.hatArc=.42*Math.sin(Math.PI*clamp((d.age-.23)/.59));
    if (show) {
      while (note<concert.events.length && concert.events[note].at<=d.time) {
        const event=concert.events[note++];
        playNote(event,d.time-event.at);
      }
    }
    for (const [i,p] of players.entries()) {
      if (t>=p.end) finish(i);
      const target=d.target===i;
      const hit=pressed[i], fresh=hit && !(held&(1<<i));
      if (hit) held|=1<<i;
      else held&=~(1<<i);
      if (active && target && d.phase==='squash' && entered) {
        begin(i,'live',.23,.54,0,['boom','woo','hee'][i]);
        state.hits++;
        p.speed=6;
      } else if (active && target && ready && entered) {
        p.speed=d.giant ? 9 : 5;
        p.release=.46;
        p.rippleAt=t;
      } else if (fresh && !show && !change && (!active || !target)) {
        begin(i,'live',.18,.18,hit.dx,undefined,.58);
      }
      p.points=hit?.points ?? [];
      p.look=active ? Math.sign(d.target-i) : 0;
      p.surprise=target && ready ? clamp(1-d.age*2) : 0;
      p.wave=i===1 && d.screen==='menu' ? Math.max(0,Math.sin(t*2.4)) : 0;
      p.jump=active && target && d.phase==='flight' ? Math.sin(Math.PI*clamp(d.age/.35)) : 0;
      if (show && d.time>4) p.jump=Math.sin(Math.PI*clamp((d.time-4-i*.13)/.53));
      if (i===0 && falling) p.nod=.26*sneeze;
    }
  };
}
