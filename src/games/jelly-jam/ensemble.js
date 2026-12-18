import { choreography } from './choreography.js';
import { clamp, gestureAt, phraseBook, spring, tops } from './play.js';
import { arrange } from './encore.js';
import { antics } from './antics.js';
import { invitation } from './invitation.js';
import { concert } from './concert.js';
import { styles,memories } from './styles.js';

// Distances down from C3, G3, E4 to the other notes of a C major chord.
// The voices can still slide continuously when playing alone.
const steps = [[0,5,8,12], [0,3,7,12], [0,4,9,12]];
const tone = [0,7,4];
function harmonise(players, guest) {
  const used = new Set();
  players.forEach((p,i) => {
    if (i === guest) return;
    const bend = 12*p.depth;
    // A little hysteresis keeps a trembly palm from toggling notes.
    let best = p.step ?? 0;
    for (const step of steps[i]) {
      if (Math.abs(step-bend)+.45 < Math.abs(best-bend)) best = step;
    }
    p.step = best;
    used.add((tone[i]-best+12)%12);
  });
  players[guest].step = steps[guest].find(step => !used.has((tone[guest]-step+12)%12));
}

function player(top,i) {
  return { name:['Bumbo','Wiggle','Pip'][i], top, held:false, squish:0, speed:0, dx:0, depth:0, song:0, gaze:0,
    points:[], grips:[], prop:'', pull:0, stretch:0, cheeks:0, squeezed:false,
    five:0, fiveSide:0, rocks:0, lastTouch:0, lastWave:0, conduct:0, pat:false, spin:0, tickled:false,
    spinAt:-5, rippleAt:-5, ripple:0, gazeY:0, midi:null, syllable:'', dance:0,
    near:0, sleepy:0, blink:0, hop:0, flash:0, onset:0, end:0, mode:'rest',
    release:0, glance:0, lift:0, step:null, pitch:0, gesture:null, pokeY:0, front:false,
    direction:0, turn:0, lastTurn:0, tickle:0, trill:0 };
}

// Measure a reversal, not speed. A slow stroke works as well as a quick one.
// Count travel from the last extreme to ignore tiny input wobbles.
function stroke(p,t) {
  const delta = p.dx - p.turn;
  if (Math.sign(delta) === p.direction) p.turn = p.dx;
  else if (Math.abs(delta) > .16) {
    if (p.direction && t-p.lastTurn < 1.25) { p.tickle = 1; p.tickled=true; p.rocks++; }
    p.direction = Math.sign(delta);
    p.turn = p.dx;
    p.lastTurn = t;
  }
}

// All note ownership lives here. Neither a reply nor the extra harmony
// voice ever writes to the player's recording.
export function ensemble(layout, music, memory=memories()) {
  const phrase = phraseBook(), players = tops.map(player);
  const state = { layout, players, hits:0, replies:0, answering:false, guest:-1, blend:0 };
  let t = 0, sound, intro = 0, completed = 0;
  let lead = -1, lookUntil = 0, pats=0, audioStyle=-1;
  state.style=memory.favourite;
  state.found=memory.known;
  state.turns=0;
  state.nearBox=0;
  state.flourish=0;
  const coach=invitation(state,phrase,begin,finish);
  const show=concert(state);
  const theatre = antics(state,begin,finish,memory);
  state.encore = null;
  state.takes = 0;
  state.energy = 0;
  state.beat = 0;
  const syllables = [['boom','dum','baa'],['la','woo','wa'],['meep','hee','boop']];
  const count = [0,0,0];

  function begin(i, mode, duration, depth, dx = 0, syllable, strength=1, voice=i) {
    const p = players[i];
    p.voice=voice;
    p.onset = t;
    p.end = t + duration;
    p.mode = mode;
    p.depth = depth;
    p.gesture = null;
    p.midi = null;
    p.tickled = false;
    p.rocks=0;
    p.pat = false;
    const k=count[i]++%3;
    const line=[syllables[i],['da','doo','ba'],['hey','wa','oh'],['ah','oh','la'],['mm','oo','mm']];
    p.syllable = syllable ?? line[state.style][k];
    p.rippleAt=mode==='live' || mode==='reply' ? t : t-1;
    p.front = false;
    p.turn = p.dx = dx;
    p.direction = p.tickle = p.trill = 0;
    p.flash = 1;
    p.release = 0;
    lead = i;
    lookUntil = t + .65;
    sound?.voices[i].begin(strength*(mode === 'live' ? 1 : mode === 'harmony' ? .59 : .73),p.syllable,p.voice);
    if (mode !== 'hello') music.pop(i,p.top+.015,mode==='encore');
  }

  function finish(i) {
    const p = players[i];
    if (p.mode === 'rest') return;
    sound?.voices[i].release(p.depth,p.mode === 'live');
    p.release = .5 + .5*p.squish;
    p.mode = 'rest';
    p.end = 0;
    p.gesture = null;
    p.tickle = 0;
    p.points = [];
    p.midi = null;
  }

  function playNote(note,offset) {
    if (note.part==='band') { sound?.backing?.(note); return; }
    const p = players[note.i];
    if (note.midi != null) {
      begin(note.i,'encore',note.duration-offset,note.depth,0,note.syllable,note.strength);
      p.midi = note.midi;
      if (note.accent) { state.replies++; state.beat=1; }
    } else {
      state.replies++;
      const start=note.path[0];
      begin(note.i,'reply',note.duration-offset,start.depth,start.dx);
      p.gesture=note;
    }
    p.onset -= offset;
  }
  function score(notes,grand=false) {
    const plan=arrange(notes,state.takes,state.style,grand);
    if (plan) {
      state.takes++;
      state.encore={start:t,grand,fast:plan.fast,pulse:plan.pulse,length:plan.length};
      if (grand) memory.find('audience');
    }
    return plan;
  }

  const dance=choreography(state,begin,finish,playNote);
  let lastScreen, favourite=state.style;
  function switchStage({screen,act}) {
    if (lastScreen==='free') favourite=state.style;
    lastScreen=screen;
    state.style=screen==='free' ? favourite :
      screen==='play' || screen==='concert' ? [0,2,4][act] : 0;
    state.encore=null;
    state.answering=false;
    state.guest=-1;
    state.blend=state.cheer=state.energy=state.buildup=state.flourish=0;
    state.hat=state.hatArc=0;
    intro=3;
    phrase.clear();
    coach.cancel(t);
    theatre.cancel(t);
    show.reset();
    players.forEach((p,i)=>{
      finish(i);
      Object.assign(p,player(p.top,i),{scaleBend:0});
    });
  }

  function listen(pressed,frame) {
    const live=pressed.some(Boolean);
    if (live) {
      intro = 3;
      if (state.encore || state.act || state.challenge?.applause) sound?.hush?.();
      theatre.cancel(t);
      state.encore=null;
      players.forEach((p,i) => {
        if (p.mode !== 'live' && p.mode !== 'harmony') finish(i);
      });
    }
    players.forEach((p,i) => {
      const hit = pressed[i];
      if (hit) {
        if (!p.held) {
          coach.note(i,t);
          begin(i,'live',.14,hit.depth,hit.dx);
          state.hits++;
          if (state.challenge?.phase!=='cheer') phrase.begin(i,t,hit.depth,hit.dx);
          show.note(i,t,hit.depth);
          memory.play(state.style);
          if (hit.prop==='five') {
            p.five=1; p.fiveSide=hit.side;
            sound?.chime?.('five');
          }
          if (state.buildup>.25 || state.style) {
            sound?.backing?.({midi:[48,43,45][i],k:state.hits,live:true,power:state.buildup});
          }
        }
        show.hold(i,t,hit.depth);
        p.grips=hit.grips ?? [];
        p.prop=hit.prop ?? '';
        p.pull=hit.pull ?? 0;
        p.squeezed=!!hit.cheeks;
        if (p.prop==='hat' || p.prop==='curl') p.scaleBend=p.pull;
        else p.scaleBend=0;
        p.dx = hit.dx;
        p.lastTouch=t;
        p.points=hit.points ?? [];
        if (!i && hit.tuft && hit.depth<.2 && t-p.onset<.1) p.pat=true;
        if (hit.depth>.28) p.pat=false;
        if (Math.abs(p.depth-hit.depth)>.12 && t-p.rippleAt>.17) p.rippleAt=t;
        p.depth = hit.depth;
        p.front = hit.down === false;
        p.pokeY = hit.y ?? 0;
        phrase.hold(i,hit.depth,t,hit.dx);
      } else if (p.held) {
        phrase.end(i,t);
        p.points=[];
        p.rippleAt=t;
        if (p.prop==='curl' && p.pull>.1) sound?.chime?.('spring');
        if (!i && !live && p.rocks>=3 && t-p.onset>1.1) theatre.request('sleep');
        else if (!i && p.pat && t-p.onset<.85 && Math.abs(p.pull)<.075) {
          p.spinAt=t;
          if (++pats%3===0 && !live) theatre.request('baby');
        }
        p.grips=[]; p.prop=''; p.pull=p.scaleBend=0; p.squeezed=false;
        if (i===2 && p.tickled && !live) theatre.request('roll');
      }
      p.held = !!hit;
      if (!p.held && p.mode !== 'harmony' && t >= p.end) finish(i);
    });
    const motif=show.update(t,frame,live);
    if (motif) {
      coach.cancel(t);
      theatre.cancel(t);
      phrase.clear();
      phrase.launch(score(motif,true),t);
    }
    if (!state.challenge) phrase.step(t,playNote,score);
    if (state.encore && !phrase.answering) {
      const grand=state.encore.grand;
      state.encore=null;
      if (grand) theatre.request('finale');
      else if (++completed%3===0) theatre.request('opera');
      else if (completed%2===0 || completed===5) theatre.surprise();
    }
    state.answering = phrase.answering;
    for (const p of players) {
      if (p.gesture) {
        const held = gestureAt(p.gesture,t-p.onset);
        p.depth = held.depth;
        p.dx = held.dx;
      }
      if (p.held || p.gesture) stroke(p,t);
    }
  }

  function trio(dt) {
    // Two held notes invite the third singer. A tap or a quick sweep
    // across the line still plays exactly what was touched.
    let pair = 0, guest = -1, duetAge=Infinity;
    players.forEach((p,i) => {
      p.conduct=0;
      if (p.held || p.gesture) {pair++; duetAge=Math.min(duetAge,t-p.onset);}
      else guest = i;
    });
    if (pair===2 && duetAge<.48) players[guest].conduct=Math.sin(duetAge/.48*Math.PI);
    if (pair !== 2 || duetAge<.48) guest = -1;
    if (guest !== state.guest) {
      const last = state.guest;
      if (last >= 0 && players[last].mode === 'harmony') finish(last);
      for (const p of players) p.step = null;
      state.guest = guest;
      if (guest >= 0) begin(guest,'harmony',0,0);
    }
    if (guest >= 0) harmonise(players,guest);
    state.blend += ((guest >= 0 ? 1 : 0)-state.blend)*(1-Math.exp(-dt*9));
  }

  function perform(p,i,dt,tips) {
    const { x,y,z,s } = layout;
    let closest = 1.5, toward = 0, up=0;
    for (const q of tips) {
      const dx = (q.x-x)/s - (i-1);
      const dist = Math.hypot(dx,(q.y-y)/s-p.top*.6,(q.d-z)/s);
      if (dist < closest) {
        closest=dist; toward=clamp(2*dx,-1,1);
        up=clamp(((q.y-y)/s-p.top*.62)*1.7,-1,1);
      }
    }
    const age = t-p.onset, on = p.mode !== 'rest';
    const listening = !on && lead >= 0 && (t<lookUntil || players[lead].held);
    // After the last release, the outside two check in with Wiggle. The
    // lead looks back before calling the opening note.
    const waiting=state.challenge?.phase==='listen';
    const cue = phrase.waiting && !on && !state.act && !waiting;
    const look=waiting && state.hint>=0 ? Math.sign(state.hint-i) : 0;
    const attention = p.look || (cue ? (i===1 ? (lead===0 ? -1 : 1) : 1-i)
      : waiting ? look : listening ? Math.sign(lead-i) : 0);
    const ease = 1-Math.exp(-dt*18);
    p.glance += (attention-p.glance)*(1-Math.exp(-dt*9));
    p.gaze += ((closest<.88 ? toward : attention || toward)-p.gaze)*ease;
    p.gazeY += ((state.hatArc || up)-p.gazeY)*ease;
    p.near += (1-clamp(closest-.46)-p.near)*ease;
    p.flash = Math.max(0,p.flash-dt*3.6);
    p.release *= Math.exp(-dt*6);
    p.tickle = Math.max(0,p.tickle-dt*1.45);
    p.five=Math.max(0,p.five-dt*2.6);
    p.stretch+=((p.scaleBend || 0)-p.stretch)*ease;
    p.cheeks+=((p.squeezed ? 1 : 0)-p.cheeks)*ease;
    p.sleepy += (Math.max(p.doze, state.style===4 && !on ? .36 : 0)-p.sleepy)*ease;
    p.spin=clamp((t-p.spinAt)/.68);
    p.ripple=t-p.rippleAt;
    p.blink = clamp(1-Math.abs(((t+i*.84)%(3.8+i*.45))-2.1)*13);

    const trill = Math.min(1,p.tickle*2);
    p.trill = trill*(.5+.5*Math.sin(age*[42,31,38][i]));
    const target = on ? .12+.84*p.depth+.04*p.trill : 0;
    spring(p,target,dt,[1.39,1,.76][i]);
    const mouth = .89+.084*Math.sin(age*(18+i*4)) - p.trill*[.24,.12,.56][i];
    p.song += ((on ? mouth : 0)-p.song)*(1-Math.exp(-dt*29));
    p.lift = on && p.mode !== 'live' ? Math.sin(Math.PI*clamp(age/.32)) : 0;
    const song=state.encore;
    const dance = song?.fast ? Math.sin((t-song.start)*Math.PI/song.pulse) : 0;
    const groove=Math.sin(t*Math.PI/styles[state.style].pulse);
    const intensity=Math.max(p.song,state.buildup,state.energy);
    const signature=[0,.52*groove,.93*groove,.39*Math.sin(t*2.4),.25*Math.sin(t*1.6)][state.style];
    p.dance=clamp(dance+intensity*(signature+.52*state.buildup*groove)
      +p.grips.length*.37*Math.sin(t*13),-1,1);
    p.hop = p.lift*(p.mode === 'harmony' ? .158 : .089) + .022*p.trill +
      .12*p.jump + .085*Math.max(0,p.dance) + .044*p.conduct +
      .105*state.cheer + .084*p.five + (waiting && state.hint===i ? .035*state.glow : 0);
    p.pitch = p.step === null ? p.depth : p.step/12;
    if (on) sound?.voices[i].sound(p.pitch,p.trill,p.step !== null,p.midi,p.stretch,p.cheeks);
  }

  return {
    state,
    save:memory.save,
    update(dt,pressed,tips,output,control) {
      t += dt;
      sound = output;
      state.beat=Math.max(0,state.beat-dt*3.8);
      const dive=control?.dive;
      if (dive && lastScreen!==dive.screen) switchStage(dive);
      const turn=control?.turn || 0;
      state.nearBox=control?.near || 0;
      state.flourish=Math.max(0,state.flourish-1.28*dt);
      if (turn && (!dive || dive.screen==='free')) {
        state.style=(state.style+turn+styles.length)%styles.length;
        state.turns+=turn;
        state.flourish=1;
        state.encore=null;
        intro=3;
        sound?.hush?.();
        coach.cancel(t);
        theatre.cancel(t);
        phrase.clear();
        show.reset();
        players.forEach((p,i)=>{ if (!p.held) finish(i); });
        state.guest=-1;
        players.forEach(p=>p.step=null);
      }
      if (sound && audioStyle!==state.style) {
        sound.style?.(state.style);
        audioStyle=state.style;
      }
      if (dive && dive.screen!=='free') {
        theatre.update(t,dt,true,sound);
        dance(dive,pressed,t);
        players.forEach((p,i) => perform(p,i,dt,tips));
        return t;
      }
      if (turn) sound?.chime?.('turn');
      listen(pressed,dt);
      trio(dt);
      if (intro < 3 && t >= .18 + intro*.175) begin(intro++,'hello',.48,0);
      if (state.answering && state.act) theatre.cancel(t);
      const held=pressed.some(Boolean);
      coach.update(t,held,state.answering || phrase.waiting || state.flourish>0,sound);
      theatre.update(t,dt,state.answering || held || !!state.challenge,sound);
      const performing = state.encore || state.act==='opera' || state.act==='finale' || state.cheer>.2;
      state.energy += ((performing ? 1 : 0)-state.energy)*(1-Math.exp(-dt*8));
      players.forEach((p,i) => perform(p,i,dt,tips));
      return t;
    },
  };
}
