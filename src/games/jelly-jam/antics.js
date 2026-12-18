import { clamp } from './play.js';

const skits = ['wake','hat','sneeze','opera'];
const oddities = ['visitor','hiccup','imitation','hide','swap','baby','birthday','rainbow'];
const length = { wake:2.65, hat:3.78, sneeze:1.92, opera:2.84, roll:.98, wave:1.2,
  sleep:3.9, visitor:3.5, hiccup:2.4, imitation:2.65, hide:2.93, swap:3.17,
  baby:2.82, birthday:3.18, rainbow:3.35, finale:3.72 };
const ease = t => { const x=clamp(t); return x*x*(3-2*x); };
const pulse = (t,start,duration) => Math.sin(Math.PI*clamp((t-start)/duration));

// Every gesture is evaluated against the same clock as the music. No
// timeouts, even for a gag that is interrupted halfway through a note.
export function antics(state, begin, finish, memory) {
  const {players} = state;
  let idleAt=9, skit=0, actor=0, started=0, cue=0, requested=null;
  let lastAsk=-Infinity, surprise=0;
  const deck=[...oddities].sort((a,b)=>Number(memory.known.includes(a))-Number(memory.known.includes(b)));
  function nextSecret() { return deck[surprise++%deck.length]; }
  state.act = '';
  state.hat = 0;
  state.hatArc = 0;
  function stop() {
    for (const [i,p] of players.entries()) if (p.mode==='skit') finish(i);
    state.act='';
  }
  function start(name,t) {
    stop();
    state.act=name;
    memory.find(name);
    if (name==='finale') memory.find('rainbow');
    started=t;
    cue=0;
  }
  return {
    cancel(t) {
      if (state.act) stop();
      requested=null;
      idleAt=t+10;
    },
    request(name) { requested=name; },
    surprise() { requested=nextSecret(); },
    update(t,dt,busy,sound) {
      if (!busy && requested) {
        start(requested,t);
        idleAt=Math.max(idleAt,t+length[requested]+4.5);
        requested=null;
      }
      if (state.act && t-started >= length[state.act]) stop();
      if (!busy && !state.act && t>=idleAt) {
        // Rotate the invitation, leaving at least two comedy spots between
        // waves even when the player keeps returning to one favourite.
        let waiting=15, volunteer=-1;
        players.forEach((p,i)=>{
          const age=t-Math.max(p.lastTouch,p.lastWave);
          if (age>waiting) { volunteer=i; waiting=age; }
        });
        if (volunteer>=0 && state.hits && t-lastAsk>28) {
          actor=volunteer;
          lastAsk=t;
          players[actor].lastWave=t;
          start('wave',t);
        } else {
          start(skit<4 || skit%2 ? skits[skit%4] : nextSecret(),t);
          skit++;
        }
        idleAt=t+11;
      }
      const act=state.act, u=t-started;
      state.age=act ? u : 0;
      state.inhale=0;
      state.peek=act==='visitor' ? pulse(u,0,3.5) : 0;
      state.baby=act==='baby' ? ease((u-.14)/.45)-ease((u-1.92)/.53) : 0;
      state.hide=act==='hide' ? ease((u-.46)/.42)-ease((u-1.8)/.46) : 0;
      state.rainbow=act==='rainbow' ? pulse(u,0,3.35) : act==='finale' ? pulse(u,0,3.72) : 0;
      state.party=act==='birthday' ? pulse(u,0,3.18) : 0;
      if (state.challenge?.phase==='cheer' && state.wins%3===0) {
        state.party=state.cheer;
        if (state.party>.5) memory.find('birthday');
      }
      const hat=act==='hat' || act==='hide', sneeze=act==='sneeze', wake=act==='wake';
      const opera=act==='opera', roll=act==='roll';
      // The hat is a single prop. It flies over the lead and lands on Pip.
      const fly = act==='hide' ? ease(u/.62)-ease((u-2.07)/.74) :
        hat ? ease((u-.32)/.78)-ease((u-2.44)/.8) : 0;
      state.hat = hat ? fly : Math.max(0,state.hat-dt*3.7);
      state.hatArc = Math.sin(state.hat*Math.PI);
      const [bass,lead,pip] = players;
      for (const p of players) {
        p.look=0; p.jump=0; p.surprise=0; p.wave=0; p.roll=0;
        p.melt=opera ? ease((u-1.46)/.23)-ease((u-2.04)/.38) : 0;
        p.nod=0; p.doze=0;
      }
      if (hat) {
        bass.look=1; pip.look=-1; lead.look=fly*2-1;
        bass.surprise=ease((u-.62)/.24)-ease((u-3.14)/.27);
        pip.jump=(pulse(u,.95,.35)+pulse(u,1.52,.3))*(1-state.hide);
        pip.melt=state.hide*.79;
        lead.wave=state.hatArc;
        if (!cue && u>=1.21) { begin(2,'skit',.24,.06,0,'hee'); cue++; }
        if (cue===1 && u>=2.12) { begin(0,'skit',.3,.17,0,'dum'); cue++; }
      }
      if (wake) {
        bass.doze = 1-ease((u-1.37)/.18);
        lead.look=-1; pip.look=-1;
        lead.wave = pulse(u,.36,.46)+pulse(u,1,.46);
        bass.jump = pulse(u,1.4,.5);
        bass.surprise = pulse(u,1.4,1.1);
        if (!cue && u>.5) { begin(1,'skit',.17,.21,0,'woo'); cue++; }
        if (cue===1 && u>1.05) { begin(1,'skit',.24,.02,0,'wa'); cue++; }
        if (cue===2 && u>1.44) { begin(0,'skit',.4,.18,0,'boom'); cue++; }
      }
      if (sneeze) {
        bass.look=1; pip.look=-1;
        lead.nod=-.13*pulse(u,.05,.73)+.23*pulse(u,.78,.32);
        lead.surprise=pulse(u,.04,.77);
        if (!cue && u>.78) {
          sound?.voices[1].sneeze();
          begin(1,'skit',.24,.71,0,'wa');
          cue++;
        }
        bass.jump=pulse(u,.89,.49); pip.jump=pulse(u,.97,.45);
        bass.surprise=pip.surprise=pulse(u,.84,.96);
      }
      if (roll) {
        pip.roll=ease(u/.91);
        pip.jump=pulse(u,0,.91)*.56;
        bass.look=lead.look=1;
        if (cue<3 && u>=.07+cue*.225) {
          begin(2,'skit',.155,[.15,.04,.21][cue],0,'hee'); cue++;
        }
      }
      if (opera) {
        if (!cue && u>.1) {
          for(let i=0;i<3;i++) begin(i,'skit',1.32,0,0,['baa','la','hee'][i]);
          cue++;
        }
        for (const p of players) {
          p.jump=pulse(u,2.29,.39);
          p.surprise=pulse(u,2.18,.61);
        }
      }
      if (act==='sleep') {
        bass.doze=1-ease((u-3.35)/.38);
        bass.nod=.16*Math.sin(u*4);
        pip.look=lead.look=-1;
        if (cue<2 && u>.33+cue*1.42) {
          begin(0,'skit',.85,.52,0,'snore',.62);
          cue++;
        }
      }
      if (act==='visitor' || act==='baby') {
        lead.look=pip.look=-1;
        bass.look=act==='baby' ? 0 : -1;
        bass.surprise=state.baby;
        if (!cue && u>.77) { sound?.chime?.('baby'); cue++; }
        pip.wave=pulse(u,1.1,1.28);
      }
      if (act==='hiccup') {
        bass.look=lead.look=1;
        const beats=[.19,.92,1.38,1.99];
        if (cue<beats.length && u>=beats[cue]) {
          begin(2,'skit',.116,.24,0,'hic',.78);
          pip.midi=cue%2 ? 69 : 64;
          cue++;
        }
        if (cue) pip.jump=pulse(u,beats[cue-1],.28);
        pip.surprise=pip.jump;
      }
      if (act==='imitation' || act==='swap') {
        const cast=act==='swap' ? [0,1,2,0,2] : [0,2,0,2];
        if (cue<cast.length && u>=cue*.55+.14) {
          const index=cast[cue++];
          const other=act==='swap' ? (index+2)%3 : 0;
          begin(index,'skit',.4,.13,0,['boom','la','hee'][other],1,other);
          players[index].midi=[48,55,64][other];
        }
        bass.look=1; pip.look=-1;
        lead.surprise=pulse(u,.42,2.18);
      }
      if (act==='birthday' || act==='rainbow') {
        if (cue<6 && u>=cue*.36+.24) {
          const i=[0,1,2,1,2,0][cue];
          begin(i,'skit',.32,.06);
          players[i].midi=[48,52,55,57,60,48][cue++];
          sound?.backing?.({midi:48,k:cue,grand:true});
        }
        players.forEach((p,i)=>p.wave=pulse(u,i*.26,2.3));
      }
      if (act==='finale') {
        state.inhale=ease(u/.51)-ease((u-1.73)/.24);
        if (!cue && u>.52) {
          for(let i=0;i<3;i++) begin(i,'skit',1.35,0,0,['baa','ah','hee'][i]);
          sound?.chime?.('win');
          cue++;
        }
        for (const p of players) {
          p.surprise=pulse(u,0,.53);
          p.melt=ease((u-1.87)/.22)-ease((u-2.69)/.48);
          p.jump=pulse(u,3.03,.56);
        }
        if (cue>0 && cue<=5 && u>2.12+(cue-1)*.21) {
          begin((cue+1)%3,'skit',.145,.11,0,'hee',.82);
          cue++;
        }
      }
      if (act==='wave') {
        const p=players[actor];
        p.wave=pulse(u,.02,1.1);
        p.jump=pulse(u,.15,.32)+pulse(u,.54,.32);
        if (!cue && u>.24) { begin(actor,'skit',.21,.09); cue++; }
      }
    },
  };
}
