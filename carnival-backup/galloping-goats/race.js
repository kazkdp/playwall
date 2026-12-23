import { clamp, FINISH, START } from './layout.js';

export const HEAT_SECONDS = 75;
const HZ = 120;
const AWARD = [27, 39, 69]; // integer distances so equal runs tie exactly
const DURATION = [.53, .70, .84];
const profiles = [
  null,
  { pace:1.87, miss:.205, red:.53, blue:.94, stumble:.029 }, // steady
  { pace:1.71, miss:.375, red:.15, blue:.59, stumble:.067 }, // risk taker
  { pace:1.48, miss:.277, red:.70, blue:.95, stumble:.127 }, // quick, clumsy
  { pace:2.14, miss:.23, red:.22, blue:.85, stumble:.041 },  // late charge
];
const track = FINISH - START;

// A finite stage for an open-ended distance race. All lanes use the same
// scale. Leave the last part of the track clear for the victor's dash.
function position(distance) {
  // Linear through the tightly contested part of a typical race, with
  // a smooth falloff for fast players who would otherwise leave the stage.
  if (distance<=1200) return distance/1875;
  return .64 + .30 * (distance-1200)/(distance-1200+562.5);
}

function ahead(a, b) {
  return a.distance > b.distance ||
    (a.distance === b.distance && (a.lastHit < b.lastHit ||
      (a.lastHit === b.lastHit && a.id < b.id)));
}

export function raceway(onEvent = () => {}, rand = Math.random) {
  const runners = Array.from({length:5}, (_,id) => ({
    id, progress:0, travel:0, drive:0, windup:0, leap:0, pitch:0, land:0, trip:0,
    next:0, moves:new Uint8Array(12), pending:0, at:0, start:0, kind:-1, time:0,
    hits:0, misses:0, beats:0, distance:0, lastHit:0, goal:0, place:0,
  }));
  const state = {
    runners, round:0, phase:'waiting', clock:0, idle:0, party:0, winner:-1,
    shots:0, place:0, duration:HEAT_SECONDS,
  };
  let lost=0, debt=0, ticks=0, leader=null;
  function reset() {
    state.phase='waiting';
    state.clock=state.idle=state.party=state.shots=state.place=0;
    state.winner=-1;
    ticks=lost=0;
    leader=null;
    for (const r of runners) {
      r.progress=r.travel=r.drive=r.windup=r.leap=r.pitch=r.land=r.trip=0;
      r.hits=r.misses=r.pending=r.at=r.time=r.start=r.beats=0;
      r.distance=r.goal=r.place=r.lastHit=0;
      r.next=.73+rand()*1.18;
      r.kind=-1;
    }
  }
  reset();

  function rematch() {
    state.round++;
    reset();
    onEvent('rematch',0);
  }
  function launch() {
    if (state.phase==='closing' || state.phase==='dash') return;
    if (state.phase==='party') rematch();
    state.idle=lost=0;
    state.shots++;
    if (state.phase==='waiting') onEvent('start',0);
    state.phase='racing';
  }
  function hit(id,kind) {
    if (state.phase!=='racing' && state.phase!=='paused' &&
        !(id===0 && state.phase==='closing')) return;
    const r=runners[id];
    r.hits++;
    r.distance+=AWARD[kind];
    r.lastHit=ticks;
    if (r.pending<r.moves.length) r.moves[(r.at+r.pending++)%r.moves.length]=kind;
  }
  function opponent(r) {
    const p=profiles[r.id];
    const kick=r.id===4 && state.clock>HEAT_SECONDS*.64;
    const trip=rand()<p.stumble;
    r.next=p.pace*(.76+.52*rand())*(kick?.69:1)+(trip?.78:0);
    if (trip || rand()<p.miss) {
      r.misses++;
      if (trip) { r.trip=1; onEvent('trip',r.id); }
    } else {
      const aim=rand();
      hit(r.id,aim<p.red?0:aim<p.blue?1:2);
    }
  }
  function move(r, u, target) {
    const eased=u*u*(3-2*u);
    r.progress=r.start+eased*(target-r.start);
    r.travel=r.progress*track;
    r.drive=u===1 ? 0 : Math.sin(u*Math.PI);
    const beats=Math.floor(r.travel/(r.id===2?.345:.392));
    if (beats!==r.beats && r.leap<.15) onEvent('hoof',r.id);
    r.beats=beats;
  }
  function run(r,dt) {
    r.trip=Math.max(0,r.trip-dt*2.3);
    if (r.kind<0 && r.pending) {
      r.kind=r.moves[r.at++%r.moves.length];
      r.pending--;
      r.goal=r.pending ? r.goal+AWARD[r.kind] : r.distance;
      r.start=r.progress; r.time=0;
      onEvent('bound',r.id,r.kind);
    }
    if (r.kind<0) return;
    const big=r.kind===2;
    r.time+=dt*(r.pending?2:1);
    const t=clamp(r.time/DURATION[r.kind]), a=big?.158:.074;
    const u=clamp((t-a)/(.93-a));
    r.windup=Math.sin(clamp(t/a)*Math.PI);
    const fly=clamp((u-.14)/.72);
    r.leap=big?4*fly*(1-fly):0;
    r.pitch=big?Math.sin(fly*2*Math.PI):0;
    r.land=Math.sin(clamp((t-.83)/.17)*Math.PI)*(big?1:.46);
    move(r,u,position(r.goal));
    if (t>=1) r.kind=-1;
  }
  function rank() {
    for (const r of runners) {
      r.place=1;
      for (const other of runners) if (ahead(other,r)) r.place++;
      if (r.place===1) leader=r;
    }
    state.place=runners[0].place;
    leader.start=leader.progress;
    leader.time=0;
    state.phase='dash';
  }
  function step(dt,tracked,inFlight) {
    if (state.phase==='waiting') return;
    if (state.phase==='party') {
      state.party+=dt;
      if (state.party>=3.5) rematch();
      return;
    }
    if (state.phase==='dash') {
      leader.time+=dt;
      const u=clamp(leader.time/(.48+1.6*(1-leader.start)));
      move(leader,u,1.025);
      if (u===1) {
        state.phase='party';
        state.winner=leader.id;
        onEvent('finish',leader.id,state.place);
      }
      return;
    }
    if (state.phase==='closing') {
      // Nothing new fires after the bell. A last ball on the timber and
      // running strides still get to finish before the places are locked.
      let moving=inFlight;
      for (const r of runners) {
        run(r,dt);
        if (r.kind>=0 || r.pending) moving=true;
      }
      if (!moving) rank();
      return;
    }
    lost=tracked?0:lost+dt;
    state.idle+=dt;
    if (lost>.55 || state.idle>8) { state.phase='paused'; return; }
    state.phase='racing';
    state.clock=++ticks/HZ;
    for (const r of runners) {
      if (r.id && (r.next-=dt)<=0) opponent(r);
      run(r,dt);
    }
    if (ticks===HEAT_SECONDS*HZ) {
      state.phase='closing';
      onEvent('bell',0);
    }
  }
  return {
    state, launch, hit,
    update(dt,tracked,inFlight=false) {
      debt+=dt*HZ;
      while (debt>=1) { step(1/HZ,tracked,inFlight); debt--; }
    },
  };
}
