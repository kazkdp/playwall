// Metres in the model, before fitting the whole diorama to the wall.
// s increases downriver. Only presentation scrolls, never the simulation.
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export const sat = x => clamp(x, 0, 1);
export const smooth = x => (x = sat(x), x * x * (3 - 2 * x));
export const R = .063;
export const START = .105;
export const LIP = .325;
export const playerZ = s => START - .37 * (1 - Math.exp(-s / .37));
export const scroll = race => race.ducks[0].s + playerZ(race.ducks[0].s);

// x is relative to the centreline. A fork is a tapered island, with a
// narrow straight spillway on one side and a slower detour on the other.
const buoy = (s,x) => ({type:'buoy',s,x,r:.046});
const mill = (s,x) => ({type:'mill',s,x,r:.095});
const gate = s => ({type:'gate',s,x:0,r:.074});
const fork = (s,side) => ({type:'fork',s,x:side*.064,side,r:.058});
const fall = s => ({type:'fall',s,x:0});
const vortex = (s,x) => ({type:'vortex',s,x,r:.165});
export const courses = [
  { length:6.4, count:2, bend:.055, freq:1.6, squeeze:.028, flow:.154, pace:.363,
    props:[buoy(2.12,-.153), buoy(3.8,.14), buoy(5.15,-.219)] },
  { length:8.9, count:2, bend:.108, freq:2, squeeze:.104, flow:.168, pace:.431,
    props:[buoy(1.1,.102), mill(2.3,-.183), fork(4,1), buoy(5.3,-.08), mill(6.45,.18), gate(7.65)] },
  { length:10.6, count:3, bend:.123, freq:1.74, squeeze:.104, flow:.186, pace:.486,
    props:[gate(1.42), fall(2.47), mill(3.6,.18), vortex(4.71,-.064), fork(6.1,-1), gate(7.4), fall(8.55), buoy(9.56,.116)] },
  { length:12.8, count:4, bend:.132, freq:2.18, squeeze:.112, flow:.207, pace:.532,
    props:[mill(1.17,-.175), gate(2.29), fork(3.6,1), fall(4.84), vortex(5.94,.083), mill(7.09,.17), fork(8.54,-1), gate(9.9), fall(10.88), vortex(11.97,-.09)] },
];

export function center(race,s) {
  const c = race.course;
  return race.mirror * c.bend * Math.sin(c.freq*s) * smooth(s/1.3) * smooth((c.length-s)/1.2);
}
export function width(race,s) {
  const c = race.course;
  let mix = smooth((s-.5)/.85)*smooth((c.length-s)/1.25);
  for (const p of c.props) if (p.type === 'fork') mix *= smooth((Math.abs(s-p.s)-.5)/.45);
  return .359 - (c.squeeze * (.5+.5*Math.sin(s*2.21)) + .044) * mix;
}
export function propX(race,p,delay=0) {
  const u = p.type === 'gate' ? .113*Math.sin((race.time+delay)*2.55+p.s)
    : p.type === 'buoy' ? p.x+.018*Math.sin((race.time+delay)*2+p.s) : p.x;
  return center(race,p.s) + u*race.mirror;
}
// A short crest before the cascade drops away; the ensuing arc is ballistic.
export function surface(race,s) {
  let y = 0;
  for (const p of race.course.props) if (p.type === 'fall') {
    y += .055*smooth((s-p.s+.36)/.31) * smooth((p.s+.04-s)/.055);
  }
  return y;
}
export function forkRadius(p,s) {
  return p.r * Math.sqrt(Math.max(0,1-((s-p.s)/.47)**2));
}
export function newRace(round=0) {
  const level = round%courses.length, course = courses[level];
  const ducks = Array.from({length:course.count}, (_,i) => ({
    i, x:([[-.113,.113],[-.113,.113],[0,.184,-.184],[-.088,.088,-.253,.253]][level])[i],
    s:0,v:0,vx:0,y:0,vy:0,air:false,hit:0,splash:0,look:0,boost:0,spin:0,
    lane:[0,.1,-.13,.18][i], ahead:false, place:0, pass:0, thrust:0,
  }));
  return {round, level, course, ducks, mirror:round%8<4?1:-1, phase:'ready',
    time:0, celebration:0, placed:0, winner:-1, accumulator:0};
}

function bump(d,sign,cost) {
  if (d.hit<=0) {
    d.v *= cost;
    d.hit=.38;
    d.splash=1;
  }
  d.vx=sign*Math.max(.18,Math.abs(d.vx)*.48);
}

// Rivals look a short distance ahead and commit to a lane. Wind-downs
// and steering errors run on each key's clock, independent of the leader.
function pilot(race,d,dt) {
  const t=race.time, i=d.i, me=race.ducks[0];
  if (me.s>d.s+.03 && !d.ahead) {
    d.ahead=true; d.look=.72; d.pass=Math.sign(d.x-me.x)||1;
    d.lane=d.pass*.12;
  } else if (me.s<d.s-.06) d.ahead=false;
  const phase=(t+i*1.73+race.round*.51)%(5.1+i*.5);
  const wobble=phase<.89 ? Math.sin(phase*3.53) : 0;
  const future=d.s+.23, rail=width(race,future)-R;
  let target=center(race,future)+clamp(d.lane+.056*Math.sin(t*1.82+i)+wobble*.122,-rail,rail);
  for (const p of race.course.props) {
    const delta=p.s-d.s;
    if (p.type==='fall' || delta>(p.side?1:.53) || delta<(p.side?-.52:-.09)) continue;
    const x=propX(race,p,.35);
    const side=p.side ? (i===2?1:-1)*p.side*race.mirror : x>center(race,p.s)?-1:1;
    target=p.side ? center(race,future)+side*(i===2 ? .235 : .131) : x+side*(p.r+R+.04);
  }
  d.vx+=clamp((target-d.x)*8,-1.8,1.8)*dt;
  return race.course.pace*(1+.065*Math.sin(3*t+i)+.026*(i-1)-.44*wobble);
}

function advance(race,d,jet,dt) {
  const c=race.course, x0=center(race,d.s), old=d.s;
  d.hit=Math.max(0,d.hit-dt); d.look=Math.max(0,d.look-dt);
  d.splash=Math.max(0,d.splash-dt*4);
  d.boost=Math.max(0,d.boost-dt); d.spin*=Math.exp(-dt*4);
  let target=c.flow, steer=0;
  if (d.i) target=pilot(race,d,dt);
  else {
    // Behind the tail is the strongest push. A glancing hit on either
    // cheek spends more of its momentum on steering. A little overspray
    // still counts, especially at the edge of the wake.
    const dx=jet.on ? d.x-jet.x : 0, rear=jet.on ? jet.z-playerZ(d.s) : 0;
    const weight=jet.on ? smooth((.146-Math.abs(dx))/.067)*smooth((.245-rear)/.12)*smooth((rear+.099)/.085) : 0;
    const side=Math.sign(dx)*sat((Math.abs(dx)-.014)/.059);
    steer=side*weight*2.95;
    d.thrust=weight;
    target+=.475*weight*(1-.38*side*side)*(.81+.19*smooth((rear+.01)/.064));
  }
  let route=1;
  for (const p of c.props) {
    const delta=d.s-p.s;
    if (Math.abs(delta)>.56 || p.type==='fall') continue;
    const dx=d.x-propX(race,p);
    if (p.type==='fork') {
      const side=race.mirror*p.side, ax=d.x-x0-p.x*race.mirror;
      if (Math.abs(delta)<.47) {
        const radius=forkRadius(p,d.s)+R*smooth((.47-Math.abs(delta))/.088);
        if (Math.abs(ax)<radius) {
          const dir=ax>0?1:-1;
          d.x+=dir*radius-ax;
          if (Math.abs(delta)>.412 || d.vx*dir<-.12) bump(d,dir,.72);
          else if (d.vx*dir<0) d.vx=0;
        }
        if (ax*side>0) { route=1.29; d.boost=.24; }
        else route=.83;
      }
    } else if (p.type==='vortex') {
      const k=sat(1-Math.hypot(dx,delta)/.225);
      steer+=k*(-dx*12+delta*29*race.mirror);
      d.spin+=dt*k*6; route=1-.54*k;
    } else {
      // Resolve the upstream contact sideways, even on a dead-centre hit.
      // No solid may stop downstream drift or pin a duck against a rail.
      const reach=R+p.r, rr=reach*reach-delta*delta;
      if (dx*dx<rr) {
        const obstacle=propX(race,p), side=dx>0?1:-1;
        const clearance=width(race,d.s)-R;
        const dir=side*(obstacle-x0)+reach>clearance ? -side : side;
        // A closing gate can squeeze into the rail. Deflect progressively
        // instead of teleporting from one side of its paddle to the other.
        const correction=dir*Math.sqrt(rr)-dx;
        d.x+=clamp(correction,-dt*1.35,dt*1.35);
        bump(d,dir,p.type==='mill' ? .42 : .58);
        if (p.type==='mill') d.spin=dir*.72;
      }
    }
  }
  // Water entrainment, quadratic slip at high speed and a soft restoring
  // force near the banks. Even an unattended toy ultimately drifts out.
  if (d.boost>0) target+=.097;
  d.v+=(target-d.v)*(3.65+Math.abs(target-d.v))*dt;
  d.s+=Math.max(.082,d.v)*dt*route;
  const bend=(center(race,d.s)-x0);
  d.vx+=(steer-(d.x-x0)*1.09-d.vx*5.5)*dt;
  d.x+=d.vx*dt+bend*.81;
  for (const p of c.props) if (p.type==='fall' && old<p.s && d.s>=p.s) {
    d.vy=.67+.4*d.v; d.air=true; d.splash=1;
  }
  const water=surface(race,d.s), chop=.004*Math.sin(7*race.time+d.i*2+d.s*3);
  if (d.air) {
    d.vy-=5.7*dt;
    if (d.y<=water) { d.air=false; d.splash=1; d.vy*=.3; d.boost=.37; }
  } else d.vy+=((water+chop-d.y)*255-18*d.vy)*dt;
  d.y+=d.vy*dt;
  if (d.s>=c.length) {
    d.s=c.length; d.place=++race.placed;
    if (d.place===1) race.winner=d.i;
    if (!d.i) { race.phase='party'; d.thrust=0; }
  }
}

function tick(race,jet,dt) {
  if (race.phase==='ready') {
    if (!jet.on || Math.abs(jet.x-race.ducks[0].x)>.153 || Math.abs(jet.z-START)>.187) return;
    race.phase='racing';
    for (const d of race.ducks) d.v=d.i ? .365 : .125;
  }
  if (race.phase==='party') { race.celebration+=dt; return; }
  race.time+=dt;
  for (const d of race.ducks) if (!d.place) advance(race,d,jet,dt);
  for (const a of race.ducks) for (const b of race.ducks) {
    if (a.i>=b.i || a.place || b.place || Math.abs(a.y-b.y)>.08) continue;
    const dx=b.x-a.x, ds=b.s-a.s;
    if (dx*dx+ds*ds>=4*R*R) continue;
    const dir=dx>0?1:-1, shift=(Math.sqrt(4*R*R-ds*ds)-Math.abs(dx))*.5;
    a.x-=dir*shift; b.x+=dir*shift;
    bump(a,-dir,.88); bump(b,dir,.88);
  }
  for (const d of race.ducks) {
    const x=center(race,d.s), w=width(race,d.s)-R;
    if (Math.abs(d.x-x)>w) {
      const sign=d.x>x?1:-1;
      d.x=x+w*sign; bump(d,-sign,.68);
    }
  }
}

// Fixed integration keeps steering and collision response independent of
// 72/90 Hz and prevents jumps after tracking stalls.
const STEP=1/120;
export function stepRace(race,jet,dt) {
  race.accumulator+=clamp(dt,0,.1);
  while (race.accumulator>=STEP-1e-9) {
    tick(race,jet,STEP);
    race.accumulator-=STEP;
  }
  return race.phase==='party' && race.celebration>=3.65;
}
