import { Vector3, Quaternion } from 'three';
import { rampY, floorY, limits, surface, clamp } from './layout.js';
import { support, startRoll, rotateBottle, rollContact, glassStress, contactVector } from './rolling.js';
import { pocket, pack, tumble } from './cargo.js';
import { bottles } from './bottles.js';
import { colors } from './palette.js';
import { debrisField } from './debris.js';

// Tuned proxies. Mass, restitution, rolling drag, normal fracture speed,
// fatigue and compliance remain independent. Glass also has axial support.
function material(r, mass, bounce, drag, threshold, fatigue, softness, color, half = r) {
  return { r, mass, bounce, drag, threshold, fatigue, softness, color, half };
}
export const matter = {
  water: material(.056,.38,.44,.68,4.13,.59,.98,0x098aff),
  dye: material(.06,.54,.33,.83,3.7,.29,.86,0xec1479),
  bottle: material(.042,.55,.48,.49,3.89,.64,.06,0x16cabb,.095),
  flask: material(.049,.63,.42,.53,4.27,.52,.05,0x9358ff,.082),
  marbles: material(.057,.83,.31,.48,3.87,.8,.035,0x32debd,.089),
  soda: material(.037,.38,.39,.41,2.93,.71,.035,0xff244d,.09),
  dice: material(.054,.46,.36,.72,4.39,.68,.045,0x3660ea,.082),
  spring: material(.064,.41,.55,.62,4.64,.55,.04,0x97ec32,.079),
  melon: material(.081,1.84,.34,.79,4.63,.66,.34,0x478336),
  paint: material(.056,.81,.27,.78,3.74,.49,.19,0xff5319,.062),
  beads: material(.056,.49,.49,.46,4.84,.61,.06,0x94d4ea,.071),
  jelly: material(.068,.43,.67,1.4,5.38,.28,1.32,0xe31b63),
  ice: material(.059,.61,.36,.12,3.49,.61,.08,0x9bedff),
  egg: material(.049,.19,.21,1,2.3,.72,.19,0xffefd1,.067),
  honey: material(.053,.72,.32,.92,3.43,.54,.15,0xffa506,.067),
  cake: material(.07,.4,.2,1.52,3.11,.32,.82,0xffb24e),
};
for (const [key,vessel] of Object.entries(bottles)) matter[key].glass=vessel;
export { colors };
export const stepTime = 1 / 144;
const n = new Vector3(), delta = new Vector3(), axis = new Vector3(), spin = new Quaternion();
const travel = new Vector3();
function body() {
  return { release:new Vector3(), p:new Vector3(), v:new Vector3(), w:new Vector3(), q:new Quaternion(), rollStart:new Quaternion(),
    contact:new Vector3(), pressed:new Vector3(), incoming:new Vector3(), slosh:new Vector3(), tilt:new Vector3(),
    loadout:pocket(),mode:'idle' };
}

export function simulation(L, play = () => {}, random = Math.random) {
  const {tray,ramp}=L;
  const pool = Array.from({ length: 36 }, body);
  const stats = { breaks:0, contacts:0, pairs:0, sent:0, refills:0, stepHits:0, washed:0 };
  const s = { L, pool, play, random, stats, budget:1, clock:0, speed:1, lift:0, liftTarget:0,
    gate:0, lever:0, tip:0, tipTarget:0, slow:false, wash:-1, refill:0, batch:0,
    quota:0, heldGate:false, full:false, tipping:0, holdOpen:0 };
  const fx = s.fx = debrisField(s);
  function spawn(type, mode, x, y, z, color = matter[type].color) {
    let b = pool.find(b => b.mode === 'idle');
    if (!b) b = pool.filter(b => b.mode === 'free' && !b.breaking).sort((a,b) => b.age-a.age)[0];
    if (!b) return null;
    b.p.set(x,y,z);
    b.v.set(0,0,0); b.w.set(0,0,0); b.q.identity();
    b.contact.set(0,-1,0); b.pressed.set(0,-1,0); b.slosh.set(0,0,0); b.tilt.set(0,0,0);
    Object.assign(b, { type, mode, color, m:matter[type], flight:0, age:0, damage:0, squash:0,
      rolling:false,rockRate:0,rebound:0, load:0, dent:0, soundAt:0, rollAt:0, breaking:0, delay:0, sleep:false, rest:0,
      strength:.94 + random()*.13, floor:null, slot:-1, feed:false, scale:1, fill:.47+random()*.32 });
    pack(b);
    return b;
  }

  function reload(first = false) {
    s.batch++;
    for (let i=0;i<9;i++) {
      const col = (i+1)%3, row = Math.floor(i/3), d=ramp.gate-.06-row*.113;
      const b = spawn('water','hopper',ramp.x+(col-1)*.106,
        rampY(d)+.056+(first ? 0 : .127+row*.054),-d,colors[i]);
      if (b) {
        b.q.setFromAxisAngle(axis.set(1,0,.4).normalize(),(random()-.5)*1.32);
        b.feed = true;
        b.load = .09;
      }
    }
    if (!first) stats.refills++;
  }

  // The first detent opens one bay. A second pawl holds back its queue.
  // Once committed, the cam finishes the stroke even on a very short pinch.
  function gate(amount, grabbed) {
    if (grabbed && !s.heldGate) {
      s.quota = 1;
      s.lane = pool.filter(b => b.mode === 'hopper').sort((a,b) => (a.p.z-b.p.z) + (Math.abs(a.p.x-ramp.x)-Math.abs(b.p.x-ramp.x))*.18)[0]?.lane ?? 1;
      play('wood',null,.68);
    }
    if (grabbed && amount > .6 && !s.full) {
      s.full = true;
      play('latch',null,.8);
    }
    s.heldGate = grabbed;
    s.lever = grabbed ? Math.max(.34,amount) : 0;
  }
  function boards(b, dt) {
    const { p,v,mode,m } = b;
    const d=-p.z;
    if (mode === 'hopper') {
      const lane=b.lane = clamp(Math.round((p.x-ramp.x)/.106)+1,0,2);
      const laneX=ramp.x+(lane-1)*.106;
      p.x = clamp(p.x,laneX-.009,laneX+.009);
      v.x += ((laneX-p.x)*190-v.x*21)*dt;
      const clear = s.gate > .8 && (s.full || (s.quota && lane === s.lane));
      if (!clear && d > ramp.gate-m.r && d < ramp.gate) {
        p.z = m.r-ramp.gate;
        v.z = Math.max(v.z,0);
      }
      if (clear && d >= ramp.gate) {
        b.mode='ramp'; stats.sent++; s.holdOpen=.22;
        if (!s.full) s.quota=0;
        play('stretch',p,.41);
      }
    }
    const onTray = mode === 'tray';
    if (onTray) {
      if (p.x < tray.x-tray.half+m.r || p.x > tray.x+tray.half-m.r) {
        p.x=clamp(p.x,tray.x-tray.half+m.r,tray.x+tray.half-m.r);
        v.x *= -.19;
      }
      if (d < tray.near+m.r) { p.z=-tray.near-m.r; v.z=Math.min(0,v.z); }
      if (s.tip < .13 && d > tray.pivot-m.r) { p.z=m.r-tray.pivot; v.z=0; }
    }
    const end=onTray ? tray.pivot : ramp.end;
    if (d >= end) {
      b.mode='free'; b.age=0;
      v.z = Math.min(v.z,onTray ? -1.44 : -.91);
      v.x += onTray ? .35 : -.124;
      b.w.z += (random()-.5)*4;
      b.release.copy(p);
      b.launchY=p.y;
      // The right fixture is mounted beside the frame. Aim for the first
      // tread in court coordinates, preserving the actual launch point.
      p.x=onTray ? .165+(p.x-tray.x) : .435+(p.x-ramp.x);
      b.flight=(v.y+Math.sqrt(v.y*v.y+19.62*Math.max(.04,p.y-L.top-m.r)))/9.81;
      if (onTray && m.glass) startRoll(b,b.flight);
      return;
    }
    const slope=onTray ? Math.tan(s.tip*.87) : .42;
    const ground=onTray ? tray.y+(tray.pivot-d)*slope : rampY(d);
    const r=support(b);
    if (p.y < ground+r) {
      p.y=ground+r;
      const speed = (v.y-v.z*slope)/(1+slope*slope);
      if (speed < 0) { v.y-=speed*1.05; v.z+=speed*slope*1.05; }
      if (onTray && s.tip < .08) v.multiplyScalar(Math.exp(-dt*8));
      b.load=Math.max(b.load,.1);
      b.w.x += (v.z/m.r-b.w.x)*dt*22;
      if (speed < -.7) { b.rebound+=speed*1.9; play('wood',p,.26); }
    }
  }

  function hit(b, speed, ground, impulse, other = 0) {
    if (b.breaking || speed < .36) return;
    const {m,p} = b;
    if (m.glass) {
      b.contact.set(0,-1,0);
      if(other) b.contact.copy(n).multiplyScalar(other);
      b.contact.applyQuaternion(spin.copy(b.q).invert());
    }
    const glancing = Math.min(1,b.w.length()*m.r*.32);
    const severity = (speed+.14*glancing)/(m.threshold*b.strength);
    const stress=m.glass && !other ? glassStress(b,ground):1;
    // Shorter flights for a lower eye reduce the energy available on
    // each stair. Match the original break response to the available fall.
    const dropScale=other || !ground ? 1 : ground.id===-2 ?
      1+(1-s.lift)*((2.003-.25)/(-L.bottom-.25)-1) :
      (ground.id>0 || ground.id===-1) ? .118/L.rise : 1;
    const energy = (severity*stress)**2*dropScale;
    if (s.clock > b.soundAt) {
      play(b.type,p,clamp(speed*.22,.16,1),false,ground?.id);
      b.soundAt=s.clock+.048;
    }
    b.rebound-=m.softness*Math.min(13,speed*2.9);
    b.slosh.addScaledVector(impulse,.63);
    if (energy + b.damage >= 1 && p.z <= -limits.near+.04) {
      b.incoming.copy(impulse);
      b.delay = m.glass ? .049 : .017 + m.softness*.053;
      b.breaking = b.delay;
      b.strike = speed;
      b.floor = ground;
      if (!other) b.v.multiplyScalar(.18);
    } else {
      b.damage=clamp(b.damage+m.fatigue*energy,0,.99);
    }
  }

  // Swept bottom against the tread traversed on this substep. Also resolve
  // uphill motion against a riser and the moving vertical side of the lift.
  function groundContact(b, old, dt) {
    const {p,v,w,m} = b, r=support(b);
    if (p.z < -limits.far+r) { p.z=-limits.far+r; v.z=Math.abs(v.z)*.27; }
    const inLane=b.rolling && -p.z>=limits.near;
    const side=inLane ? m.half:r, left=inLane ? limits.split : limits.left;
    if (p.x < left+side || p.x>limits.right-side) {
      p.x=clamp(p.x,left+side,limits.right-side); v.x*=-.27;
      if (b.rolling) b.heading*=-.59;
    }
    let ground=surface(L,p.x,-p.z,s.lift);
    const before=surface(L,old.x,-old.z,s.lift);
    if (!ground) return;
    if (before && before.id!==ground.id) {
      if (ground.y>old.y-r+.012 && before.y<ground.y) {
        if (p.x*old.x<0) { v.x*=-.42; p.x=old.x; }
        else { v.z*=-.42; p.z=old.z; }
        ground=before;
      } else if (before.y>ground.y && old.y-r>=before.y && p.y-r<before.y) {
        const t=(old.y-r-before.y)/(old.y-p.y);
        if (surface(L,old.x+(p.x-old.x)*t,-old.z+(old.z-p.z)*t,s.lift)?.id===before.id)
          ground=before;
      }
    }
    if (p.y > ground.y+r+.0001) { b.rest=0; b.floor=null; return; }
    b.flight=0;
    p.y=ground.y+r;
    const speed = Math.max(0,-v.y);
    b.load=.11;
    b.floor=ground;
    if (speed>.36) {
      stats.contacts++;
      if (ground.id>=0) stats.stepHits++;
    }
    travel.copy(v);
    v.y = speed>.38 ? speed*m.bounce : 0;
    if (b.rolling) rollContact(b,speed,ground,dt);
    else {
      const loss = Math.exp(-m.drag*dt) * (speed>.38 ? .88 : 1);
      v.x*=loss; v.z*=loss;
      if (ground.id>=0) v.z=Math.min(v.z,-.72);
      const rolling = speed>.38 ? .54 : .048;
      w.x += (v.z/m.r-w.x)*rolling; w.z += (-v.x/m.r-w.z)*rolling;
      w.y *= .96;
    }
    if (v.y===0 && b.age>.28 && v.lengthSq()>.28 && s.clock>b.rollAt && (m.glass||b.type==='ice')) {
      play(b.type==='beads'?'beads':b.type==='ice'?'tinkle':'roll',p,clamp(v.length()*.23,.11,.26));
      b.rollAt=s.clock+.165;
    }
    if (ground.id<0 && v.y===0) {
      const friction=dt*(b.type==='ice' ? .31:1.42);
      v.multiplyScalar(Math.max(0,1-friction/(v.length()+.0001)));
      if (v.lengthSq()<.004 && (b.rest+=dt)>.18) {
        b.sleep=true; v.setScalar(0); w.setScalar(0);
      }
    }
    hit(b,speed,ground,travel);
  }

  function collide(a,b) {
    if (a.breaking || b.breaking || (a.sleep && b.sleep)) return;
    contactVector(n,a,b);
    const r=a.m.r+b.m.r, len2=n.lengthSq();
    if (len2 >= r*r) return;
    const d=Math.sqrt(len2);
    if (d<1e-6) n.set(1,0,0); else n.divideScalar(d);
    const soft=(a.m.softness+b.m.softness)*.5;
    const gap=Math.max(0,r-d-r*.075*soft);
    const f=b.m.mass/(a.m.mass+b.m.mass);
    a.p.addScaledVector(n,gap*f); b.p.addScaledVector(n,-gap*(1-f));
    const dent=clamp((r-d)/r*1.6,0,.25);
    if (dent>a.dent) { a.pressed.copy(n).negate(); a.dent=dent; }
    if (dent>b.dent) { b.pressed.copy(n); b.dent=dent; }
    const closing=delta.subVectors(b.v,a.v).dot(n);
    if (closing<=0) return;
    if (closing>.22) { a.sleep=b.sleep=false; a.rest=b.rest=0; stats.pairs++; }
    const j=closing*(1+Math.min(a.m.bounce,b.m.bounce));
    if (closing>.53 && a.mode==='free' && b.mode==='free') {
      hit(a,closing*Math.sqrt(f),a.floor,a.v,-1);
      hit(b,closing*Math.sqrt(1-f),b.floor,b.v,1);
    }
    a.v.addScaledVector(n,j*f); b.v.addScaledVector(n,-j*(1-f));
  }

  function advance(b,dt) {
    const {p,v,w} = b;
    b.age+=dt;
    b.dent*=Math.exp(-dt*14);
    const target=b.breaking && !b.m.glass ? -.49 : -b.load*b.m.softness;
    b.rebound+=((target-b.squash)*470-b.rebound*(b.type==='jelly'?6:13))*dt;
    b.squash=clamp(b.squash+dt*b.rebound,-.53,.32);
    b.slosh.addScaledVector(b.tilt,-dt*82).multiplyScalar(Math.exp(-dt*5));
    b.tilt.addScaledVector(b.slosh,dt).clampLength(0,.64);
    if (b.breaking) {
      if ((b.breaking-=dt)<=0) {
        stats.breaks++;
        play(b.type,p,clamp(b.strike/5,.45,1),true);
        fx.burst(b);
        b.mode='idle';
      }
      return;
    }
    if (b.m.glass?.count && !b.sleep) tumble(b,dt);
    if (b.mode==='held') return;
    if (b.floor?.id===-2) p.y+=s.deckDy;
    if (b.sleep) return;
    b.load=0;
    delta.copy(p);
    v.y-=9.81*dt;
    p.addScaledVector(v,dt);
    if (b.mode==='free') groundContact(b,delta,dt);
    else boards(b,dt);
    const speed = w.length();
    if (b.rolling) rotateBottle(b,dt);
    else if (speed>.001) b.q.premultiply(spin.setFromAxisAngle(axis.copy(w).divideScalar(speed),speed*dt)).normalize();
    w.multiplyScalar(Math.exp(-.22*dt));
    if (p.y<L.bottom-1 || !Number.isFinite(p.y)) b.mode='idle';
    if (b.mode==='free' && b.age>19) {
      b.scale=Math.max(0,1-(b.age-19)*2);
      if (!b.scale) b.mode='idle';
    }
  }

  const active = [];
  function step(dt) {
    s.clock+=dt;
    const old=floorY(L,s.lift);
    s.lift += clamp(s.liftTarget-s.lift,-dt*.68,dt*.68);
    s.deckDy=floorY(L,s.lift)-old;
    L.deck.y=old+s.deckDy;
    s.tipping=Math.max(0,s.tipping-dt);
    s.holdOpen=Math.max(0,s.holdOpen-dt);
    s.tip += clamp((s.tipping?1:s.tipTarget)-s.tip,-dt*2.7,dt*3.4);
    s.gate+=clamp((s.full||s.quota||s.holdOpen?1:0)-s.gate,-dt*5,dt*6);
    let waiting=0, rolling=0;
    active.length=0;
    for (const b of pool) {
      if (b.mode==='idle') continue;
      advance(b,dt);
      if (b.mode==='hopper') waiting++;
      if (b.mode==='ramp' || (b.feed && b.mode==='free' && !b.sleep && b.age<4)) rolling++;
      if (b.mode!=='held' && b.mode!=='idle') {
        for (const a of active) collide(a,b);
        active.push(b);
      }
    }
    if (!waiting) {
      s.quota=0;
      if (!s.heldGate && !s.holdOpen) {
        s.full=false;
        if (!rolling && (s.refill+=dt)>.88) { reload(); s.refill=0; }
      }
    }
    fx.step(dt);
  }
  let bank=0;
  function update(dt) {
    s.speed+=((s.slow ? .158:1)-s.speed)*(1-Math.exp(-dt*7));
    bank+=Math.min(.055,dt)*s.speed;
    for (let i=0;bank>=stepTime && i<8;i++) { step(stepTime); bank-=stepTime; }
  }
  reload(true);
  return Object.assign(s,{spawn,step,update,gateInput:gate});
}
