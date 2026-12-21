// Metres in the model, before fitting the whole diorama to the wall.
// s increases downriver. Only presentation scrolls, never the simulation.
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
export const sat = x => clamp(x, 0, 1);
export const smooth = x => (x = sat(x), x * x * (3 - 2 * x));
export const DUCK_SCALE = .89;
export const R = .063*DUCK_SCALE;
export const START = .105;
export const LIP = .325;
export const playerZ = s => START - .37 * (1 - Math.exp(-s / .37));
export const scroll = race => race.ducks[0].s + playerZ(race.ducks[0].s);
export const PARTY = 4.25;
export const podiumY = t => .079*smooth((t-.46)/.48)*(1-smooth((t-3.34)/.59));

// A fork is an island with a straight spillway and a longer outside channel.
// Space encounters for an approaching duck, not at fixed time intervals.
const buoy = (s,x) => ({type:'buoy',s,x,r:.046});
const mill = (s,x) => ({type:'mill',s,x,r:.095});
const gate = (s,side) => ({type:'gate',s,side});
const fork = (s,side) => ({type:'fork',s,x:side*.064,side,r:.058});
const fall = s => ({type:'fall',s});
const vortex = (s,x) => ({type:'vortex',s,x,r:.185});
const bucket = (s,side) => ({type:'bucket',s,side});

export const courses = [
  { name:'Sunny Harbour', length:16.4, count:2, bend:.073, freq:1.6, squeeze:.035, flow:.183, pace:.594,
    props:[buoy(2.12,-.153), buoy(3.8,.135), buoy(5.2,-.13), bucket(7.45,1),
      buoy(9.2,.13),fork(10.95,-1), buoy(12.34,-.16),fall(15.45)] },
  { name:'Waterwheel Village', length:21.1, count:2, bend:.108, freq:2, squeeze:.099, flow:.206, pace:.729,
    props:[buoy(1.1,.102),mill(2.3,-.17),fork(4,1),buoy(5.3,-.08),mill(6.4,.16),gate(7.7,-1),
      bucket(9.94,-1),fork(11.72,-1),gate(13.12,1),mill(14.43,.15),buoy(15.74,-.094),fall(20.16)] },
  { name:'Cascade Canyon', length:24.9, count:3, bend:.123, freq:1.74, squeeze:.104, flow:.22, pace:.783,
    props:[gate(1.42,1),fall(2.47),mill(3.6,.16),vortex(4.71,-.064),fork(6.1,-1),gate(7.4,-1),
      fall(8.55),bucket(10.66,1),vortex(12.17,.053),mill(13.46,-.154),fork(15.1,1),
      gate(16.63,1),fall(17.83),vortex(19.08,-.05),fall(23.96)] },
  { name:'Grand Regatta', length:29.5, count:4, bend:.132, freq:2.18, squeeze:.112, flow:.233, pace:.804,
    props:[mill(1.17,-.167),gate(2.29,1),fork(3.6,1),fall(4.84),vortex(5.94,.068),mill(7.09,.15),
      fork(8.54,-1),gate(9.9,-1),fall(10.88),bucket(13.1,-1),vortex(14.53,-.055),gate(15.85,1),
      mill(17.01,.15),fork(18.46,1),vortex(19.88,.045),gate(21.28,-1),fork(22.68,-1),mill(24.28,-.163),fall(28.56)] },
];

function attractions(length) {
  const list=[];
  // The starting wharf is also a little spray playground before the race.
  for(let i=0,s=.13;s<length-1;s+=i===0 ? .58:i===1 ? .68:1.73,i++) {
    list.push({type:['flower','bell','fountain'][i%3],s, side:i%2?-1:1, scenic:true});
  }
  return list;
}

export function newRace(round=0) {
  const level=round%courses.length, layout=courses[level];
  // Each physical target owns its reaction timer. Never mutate the template.
  const props=layout.props.map(p=>({...p, response:0, angle:0, open:0}));
  const targets=props.filter(p=>p.type==='mill'||p.type==='gate');
  for (const a of attractions(layout.length)) {
    if (targets.every(p=>Math.abs(a.s-p.s)>.34)) targets.push({...a,response:0});
  }
  const course={...layout, props, forks:props.filter(p=>p.type==='fork'), falls:props.filter(p=>p.type==='fall')};
  const ducks = Array.from({length:course.count}, (_,i) => ({
    i, x:[[-.113,.113],[-.113,.113],[0,.184,-.184],[-.088,.088,-.253,.253]][level][i],
    s:0,v:0,vx:0,y:0,vy:0,air:false,hit:0,splash:0,look:0,boost:0,spin:0,
    lane:[0,.1,-.13,.18][i], ahead:false, place:0, pass:0, thrust:0,
    pressure:0, charge:0, gold:0, surge:0, slow:0, twirl:0, surfed:false,
  }));
  return {round, level, course, ducks, targets, mirror:round%8<4?1:-1, phase:'ready',
    bucket:props.find(p=>p.type==='bucket'), wave:-10, pour:-1, clock:0,
    time:0, celebration:0, placed:0, winner:-1, accumulator:0};
}

export function slide(race,s) {
  const left=race.course.length-s;
  return smooth((4-left)/.7)*smooth((left-.93)/.54);
}
export function center(race,s) {
  const c=race.course, k=slide(race,s);
  const bend=c.bend*Math.sin(c.freq*s);
  return race.mirror*(bend+k*(.153*Math.sin((c.length-s)*3.65)-bend))*smooth(s/1.3)*smooth((c.length-s)/1.2);
}
export function width(race,s) {
  const c=race.course;
  let mix=smooth((s-.5)/.85)*smooth((c.length-s)/1.25);
  for(const p of c.forks) mix*=smooth((Math.abs(s-p.s)-.5)/.45);
  const w=.359-(c.squeeze*(.5+.5*Math.sin(s*2.21))+.044)*mix;
  return w+(.244-w)*slide(race,s);
}
export function propX(race,p) {
  const x=center(race,p.s);
  if (p.type==='gate') return x;
  if (p.scenic) return x+race.mirror*p.side*(width(race,p.s)+.024);
  const u=p.type==='buoy' ? p.x+.018*Math.sin(race.clock*2+p.s) : p.x;
  return x+u*race.mirror;
}

export function bank(race,s) {
  return -.225*race.mirror*slide(race,s)*Math.sin((race.course.length-s)*3.65);
}
// A rotating bank, the short crest of a weir and a travelling bow wave.
// The mesh, water jet intersection and duck springs sample the same field.
export function surface(race,s,x) {
  const left=race.course.length-s;
  let y=.136*smooth((4.36-left)/.76)*smooth((left-.97)/2.63);
  for (const p of race.course.falls) if (s>p.s-.4 && s<p.s+.05) {
    y+=.064*smooth((s-p.s+.36)/.31)*smooth((p.s+.04-s)/.055);
  }
  const wave=s-race.wave;
  if (race.pour>=.56 && Math.abs(wave)<.46) {
    y+=.104*smooth(1-Math.abs(wave)/(wave<0 ? .44:.208))*smooth((2.1-race.pour)/.63);
  }
  if (x!==undefined) y+=bank(race,s)*(x-center(race,s));
  return y;
}
export function forkRadius(p,s) {
  return p.r*Math.sqrt(Math.max(0,1-((s-p.s)/.47)**2));
}

function bump(d,sign,cost) {
  if(d.hit<=0) {
    d.v*=cost;
    d.hit=.38;
    d.splash=1;
    if(cost<.7) d.slow=.52;
  }
  d.vx=sign*Math.max(.18,Math.abs(d.vx)*.48);
}

// The red toy races to win, mint gets dizzy on a clock, purple deliberately
// lines up with the faster spillway. Being passed changes pose and lane only.
function pilot(race,d,dt) {
  const t=race.time, i=d.i, me=race.ducks[0];
  if(me.s>d.s+.03 && !d.ahead) {
    d.ahead=true; d.look=.84; d.pass=Math.sign(d.x-me.x)||1;
    d.lane=d.pass*.12;
  } else if(me.s<d.s-.06) d.ahead=false;
  const phase=(t+i*1.73+race.round*.51)%(5.1+i*.5);
  const wobble=phase<.89?Math.sin(phase*3.53):0;
  if (i===2 && phase<dt) {d.twirl=.79; d.splash=1;}
  const future=d.s+.19, rail=width(race,future)-R;
  let target=center(race,future)+clamp(d.lane+.05*Math.sin(t*1.82+i)+wobble*.122,-rail,rail);
  for (const p of race.course.props) {
    const delta=p.s-d.s, fork=p.type==='fork';
    if(p.type==='fall'||p.type==='bucket'||delta>(fork?1.26:.72)||delta<(fork?-.52:-.09)) continue;
    if(fork) {
      target=center(race,future)+p.side*race.mirror*(i===3 ? .248:-.128);
    } else if(p.type==='gate') {
      target=center(race,future);
    } else {
      target=propX(race,p)-Math.sign(p.x)*race.mirror*(p.r+R+.048);
    }
  }
  d.vx+=clamp((target-d.x)*(i===3?19:12),-2.34,2.34)*dt;
  const drive=i===2 ? (d.twirl>0 ? .39:.98) : i===3?1.013:1;
  const launch=smooth((t-1.4)/1.2);
  const pace=.38+(race.course.pace-.38)*launch;
  return pace*drive*(1+.065*Math.sin(3*t+i)-.38*wobble);
}

function pump(d,jet,dt) {
  const spraying=jet.on && !jet.target;
  const dx=spraying?d.x-jet.x:0, rear=spraying?jet.z-playerZ(d.s):0;
  const weight=spraying ? smooth((.146-Math.abs(dx))/.067)*smooth((.245-rear)/.12)*smooth((rear+.099)/.085) : 0;
  d.thrust=weight;
  d.pressure=sat(d.pressure+dt*(weight*1.73-(1-weight)*1.35));
  const perfect=weight>.84 && Math.abs(dx)<.029 && rear>.018 && rear<.134;
  // Forgive a little hand jitter. A pulse has to finish before recharging.
  if(d.gold<=0) {
    d.charge=sat(d.charge+dt*(perfect?1.02:-1.48));
    if(d.charge>=1) { d.gold=.72; d.charge=0; }
  }
  return Math.sign(dx)*sat((Math.abs(dx)-.014)/.059);
}

function advance(race,d,jet,dt) {
  const c=race.course, x0=center(race,d.s), old=d.s;
  d.hit=Math.max(0,d.hit-dt); d.look=Math.max(0,d.look-dt);
  d.splash=Math.max(0,d.splash-dt*4);
  d.boost=Math.max(0,d.boost-dt); d.spin*=Math.exp(-dt*4);
  d.gold=Math.max(0,d.gold-dt); d.surge=Math.max(0,d.surge-dt);
  d.slow=Math.max(0,d.slow-dt); d.twirl=Math.max(0,d.twirl-dt);
  let target, steer=0;
  if(d.i) target=pilot(race,d,dt);
  else {
    const side=pump(d,jet,dt);
    steer=side*d.thrust*3.33;
    // The current gathers speed beyond the start even after a missed shot.
    const current=c.flow+.146*smooth((d.s-.94)/1.84);
    target=current+(.406+.123*d.pressure)*d.thrust*(1-.35*side*side)*(1-.35*smooth(d.s/2));
    if(d.gold>0) target+=.174;
  }
  let route=1;
  for (const p of c.props) {
    const delta=d.s-p.s;
    if(Math.abs(delta)>.56 || p.type==='fall') continue;
    if(p.type==='bucket') {
      // All ducks catch the same current even if they pass out of view.
      if(!d.surfed && (race.wave>=d.s-.1 || delta>=.092)) {
        d.surfed=true; d.surge=1.07; d.splash=1; d.vy=.43;
      }
      continue;
    }
    const dx=d.x-propX(race,p);
    if(p.type==='fork') {
      const side=race.mirror*p.side, ax=d.x-x0-p.x*race.mirror;
      if(Math.abs(delta)<.47) {
        const radius=forkRadius(p,d.s)+R*smooth((.47-Math.abs(delta))/.088);
        if(Math.abs(ax)<radius) {
          const dir=ax>0?1:-1;
          d.x+=dir*radius-ax;
          if(Math.abs(delta)>.412 || d.vx*dir<-.12) bump(d,dir,.72);
          else if(d.vx*dir<0) d.vx=0;
        }
        if(ax*side>0) {route=1.48; d.boost=.47;}
        else route=.72;
      }
    } else if(p.type==='gate') {
      // Two leaves retract towards the banks. The paddle holds them open.
      const gap=width(race,p.s)*(.11+.87*p.open);
      if(Math.abs(delta)<.079 && Math.abs(dx)+R>gap) {
        bump(d,dx>0?-1:1,.35);
        route=.33;
      }
    } else if(p.type==='vortex') {
      const k=sat(1-Math.hypot(dx,delta)/.254);
      // Push on the side facing the centre to escape the eddy early.
      steer+=k*(-dx*9+delta*24*race.mirror);
      d.spin+=dt*k*9; route=1-.81*k;
    } else {
      const reach=R+p.r, rr=reach*reach-delta*delta;
      if(dx*dx<rr) {
        const obstacle=propX(race,p), side=dx>0?1:-1;
        const clearance=width(race,d.s)-R;
        const dir=side*(obstacle-x0)+reach>clearance ? -side : side;
        d.x+=clamp(dir*Math.sqrt(rr)-dx,-dt*1.35,dt*1.35);
        bump(d,dir,p.type==='mill' ? .42:.58);
        if(p.type==='mill') d.spin=dir*.72;
      }
    }
  }
  if(d.boost>0) target+=.12;
  if(d.surge>0) target+=.37;
  if(d.slow>0) target*=.65;
  target+=.246*slide(race,d.s);
  d.v+=(target-d.v)*(3.65+Math.abs(target-d.v))*dt;
  d.s+=Math.max(.1,d.v)*dt*route;
  const bend=center(race,d.s)-x0;
  d.vx+=(steer-(d.x-x0)*1.09-d.vx*5.5)*dt;
  d.x+=d.vx*dt+bend*.81;
  for(const p of c.falls) if(old<p.s && d.s>=p.s) {
    d.vy=.72+.4*d.v; d.air=true; d.splash=1;
  }
  const water=surface(race,d.s,d.x), chop=.004*Math.sin(7*race.time+d.i*2+d.s*3);
  if(d.air) {
    d.vy-=5.7*dt;
    if(d.y<=water) {d.air=false; d.splash=1; d.vy*=.3; d.boost=.37;}
  } else {
    d.vy+=((water+chop-d.y)*255-18*d.vy)*dt;
  }
  d.y+=d.vy*dt;
  if(d.s>=c.length) {
    d.s=c.length; d.place=++race.placed;
    if(d.place===1) race.winner=d.i;
    if(!d.i) {race.phase='party'; d.thrust=0; d.gold=0;}
  }
}

function tick(race,jet,dt) {
  if(race.phase==='party') {race.celebration+=dt; return;}
  race.clock+=dt;
  for(const p of race.targets) {
    p.response=Math.max(0,p.response-dt);
    if(jet.on && jet.target===p) p.response=p.type==='gate'?2.36:1.05;
    if(p.type==='mill') p.angle+=dt*(3+10*p.response);
    if(p.type==='gate') {
      p.angle+=dt*(2+4*p.response);
      const open=p.response>0?1:smooth(.53+.76*Math.sin(2.46*race.clock+p.s));
      p.open+=(open-p.open)*dt*14;
    }
  }
  if(race.phase==='ready') {
    if(!jet.on || jet.target || Math.abs(jet.x-race.ducks[0].x)>.146 || Math.abs(jet.z-START)>.187) return;
    race.phase='racing';
    for(const d of race.ducks) d.v=d.i ? .365 : .125;
  }
  race.time+=dt;
  if(race.pour<0 && race.ducks[0].s>=race.bucket.s-.76) race.pour=0;
  if(race.pour>=0) {
    race.pour+=dt;
    if(race.pour>=.56) race.wave=race.bucket.s-.54+(race.pour-.56)*1.83;
  }
  for(const d of race.ducks) if(!d.place) advance(race,d,jet,dt);
  for(const a of race.ducks) for(const b of race.ducks) {
    if(a.i>=b.i || a.place || b.place || Math.abs(a.y-b.y)>.08) continue;
    const dx=b.x-a.x, ds=b.s-a.s;
    if(dx*dx+ds*ds>=4*R*R) continue;
    const dir=dx>0?1:-1, shift=(Math.sqrt(4*R*R-ds*ds)-Math.abs(dx))*.5;
    a.x-=dir*shift; b.x+=dir*shift;
    bump(a,-dir,.88); bump(b,dir,.88);
  }
  for(const d of race.ducks) {
    const x=center(race,d.s), w=width(race,d.s)-R;
    if(Math.abs(d.x-x)>w) {
      const sign=d.x>x?1:-1;
      d.x=x+w*sign; bump(d,-sign,.68);
    }
  }
}

const STEP=1/120;
export function stepRace(race,jet,dt) {
  race.accumulator+=clamp(dt,0,.1);
  while(race.accumulator>=STEP-1e-9) {
    tick(race,jet,STEP);
    race.accumulator-=STEP;
  }
  return race.phase==='party' && race.celebration>=PARTY;
}

// Single source of truth for spray collision centres and their models.
export function targetPoint(out,race,p) {
  const w=width(race,p.s);
  out.x=propX(race,p);
  if(p.type==='gate') out.x+=p.side*race.mirror*(w-.031);
  out.z=scroll(race)-p.s;
  out.y=surface(race,p.s,out.x)+(p.type==='gate' ? .178:p.type==='mill' ? .088:.126);
  out.r=p.type==='mill' ? .098:.073;
  return out;
}
