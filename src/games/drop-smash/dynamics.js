import { Vector3, Quaternion } from 'three';
import { span, floorY, limits, surface, clamp } from './layout.js';
import { support, weigh, strikePoint, rotateBottle, rollContact, glassStress, contactVector } from './rolling.js';
import { pocket, pack, tumble } from './cargo.js';
import { loader } from './loader.js';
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
  return { p:new Vector3(), v:new Vector3(), w:new Vector3(), q:new Quaternion(), rollStart:new Quaternion(),
    contact:new Vector3(), pressed:new Vector3(), incoming:new Vector3(), slosh:new Vector3(), tilt:new Vector3(),
    loadout:pocket(),mode:'idle' };
}

export function simulation(L, play = () => {}, random = Math.random) {
  const pool = Array.from({ length: 36 }, body);
  const stats = { breaks:0, contacts:0, pairs:0, sent:0, refills:0, stepHits:0, washed:0 };
  const s = { L, pool, play, random, stats, budget:1, clock:0, speed:1, lift:0, liftTarget:0,
    slow:false, wash:-1 };
  const fx = s.fx = debrisField(s);
  function spawn(type, mode, x, y, z, color = matter[type].color) {
    let b = pool.find(b => b.mode === 'idle');
    if (!b) b = pool.filter(b => b.mode === 'free' && !b.breaking).sort((a,b) => b.age-a.age)[0];
    // Keep a whole rack available even during simultaneous ruptures.
    if (!b && mode==='loaded') b=pool.find(b=>b.mode==='free');
    if (!b) return null;
    b.p.set(x,y,z);
    b.v.set(0,0,0); b.w.set(0,0,0); b.q.identity();
    b.contact.set(0,-1,0); b.pressed.set(0,-1,0); b.slosh.set(0,0,0); b.tilt.set(0,0,0);
    Object.assign(b, { type, mode, color, m:matter[type], entering:false, swept:false, age:0, ink:0, trackFloor:null, damage:0, crack:0, uncapped:false, surge:0, squash:0,
      rolling:false,rockRate:0,rebound:0, load:0, dent:0, soundAt:0, rollAt:0, breaking:0, delay:0, sleep:false, rest:0,
      mass:matter[type].mass, tone:1, strength:.94 + random()*.13, floor:null, firstHit:null, slot:-1, feed:false, scale:1, fill:.47+random()*.32 });
    weigh(b);
    pack(b);
    return b;
  }

  function hit(b, speed, ground, impulse, other = 0) {
    if (b.breaking || speed < .36) return;
    const {m,p} = b;
    if (m.glass && b.damage<.08) {
      b.contact.set(0,-1,0);
      if(other) b.contact.copy(n).multiplyScalar(other);
      b.contact.applyQuaternion(spin.copy(b.q).invert());
      strikePoint(b);
    }
    const glancing = Math.min(1,b.w.length()*m.r*.32);
    const severity = (speed+.14*glancing)/(m.threshold*b.strength);
    const stress=m.glass && !other ? glassStress(b,ground):1;
    // Shorter flights for a lower eye reduce the energy available on
    // each stair. Match the original break response to the available fall.
    const dropScale=other || !ground ? 1 : ground.id===-2 ?
      1+(1-s.lift)*((2.003-.25)/(-L.bottom-.25)-1) :
      b.firstHit && (ground.id>0 || ground.id===-1) ? .118/L.rise : 1;
    // A sideways rolling bottle spreads the first impact over its body.
    const firstRoll=b.rolling && ground?.id>=0 && !b.firstHit;
    const cushion=firstRoll ? (b.feed ? .43:.54) : 1;
    // Thicker walls distribute impact. Extra load increases energy and
    // existing cracks concentrate stress on subsequent strikes.
    const load=m.glass ? b.mass/m.mass*(2.45/b.gauge)**.43*(1+.17*b.damage):1;
    const energy = (severity*stress)**2*dropScale*cushion*load;
    if (m.glass) {
      // The liquid continues moving after the wall of the bottle stops.
      b.surge=clamp(b.surge+speed*.21);
      b.slosh.x+=impulse.x*.94;
      b.slosh.z+=impulse.z*.94;
      if(!b.uncapped && (b.type==='soda' && speed>1.55 ||
        (b.type==='flask'||b.type==='bottle') && speed>2.45 && b.strength<1)) {
        fx.popLid(b,impulse);
        play('uncork',p,clamp(speed*.135,.22,.65));
      }
    }
    if (s.clock > b.soundAt) {
      play(b.type,p,clamp(speed*.22,.16,1),false,ground?.id,false,b.tone);
      b.soundAt=s.clock+.048;
    }
    b.rebound-=m.softness*Math.min(13,speed*2.9);
    b.slosh.addScaledVector(impulse,.63);
    if (energy + b.damage >= 1 && p.z <= -limits.near+.04) {
      b.incoming.copy(impulse);
      b.delay = m.glass ? (b.uncapped ? .103:.072) : .017 + m.softness*.053;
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
    // Never steer a throw in the air. The low side bumpers only act
    // once it has entered the play surface, including throws across x=0.
    if (-p.z<limits.near) return;
    const side=b.rolling?m.half:m.r;
    const bound=span(L,-p.z)-side;
    if (Math.abs(p.x)>bound && (b.firstHit || p.y<L.top+.18)) {
      const sign=Math.sign(p.x);
      p.x=sign*bound;
      if(v.x*sign>0) v.x*=-.27;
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
    b.entering=false;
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
    if (b.rolling && ground.id!==-2) rollContact(b,speed,ground,dt);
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
    fx.film.touch(b,ground,dt);
    if (ground.id<0 && v.y===0) {
      const friction=dt*(b.type==='ice' ? .31:1.42);
      v.multiplyScalar(Math.max(0,1-friction/(v.length()+.0001)));
      if (v.lengthSq()<.004 && (b.rest+=dt)>.18) {
        b.sleep=true; v.setScalar(0); w.setScalar(0);
      }
    }
    hit(b,speed,ground,travel);
    if(!b.firstHit) b.firstHit={x:p.x,d:-p.z,id:ground.id};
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
    const f=b.mass/(a.mass+b.mass);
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
    b.surge*=Math.exp(-dt*4.6);
    if(b.m.glass) {
      const progress=b.breaking ? 1-b.breaking/b.delay:0;
      b.crack=Math.max(progress,Math.min(b.crack+dt*7.8,b.damage));
      // Keep the surface normal above the horizontal even at high g.
      b.slosh.y=0;
    }
    b.slosh.addScaledVector(b.tilt,-dt*82).multiplyScalar(Math.exp(-dt*(b.type==='honey'?10:5)));
    b.tilt.addScaledVector(b.slosh,dt).clampLength(0,.64);
    if (b.breaking) {
      if ((b.breaking-=dt)<=0) {
        stats.breaks++;
        play(b.type,p,clamp(b.strike/5,.45,1),true,b.floor?.id,false,b.tone);
        fx.burst(b);
        b.mode='idle';
      }
      return;
    }
    if (b.mode==='loaded') return;
    if (b.m.glass?.count && !b.sleep) tumble(b,dt);
    if (b.mode==='held') return;
    if (b.floor?.id===-2) p.y+=s.deckDy;
    if (b.sleep) return;
    b.load=0;
    delta.copy(p);
    v.y-=9.81*dt;
    p.addScaledVector(v,dt);
    groundContact(b,delta,dt);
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
    feed.update(dt);
    active.length=0;
    for (const b of pool) {
      if (b.mode==='idle' || b.swept) continue;
      advance(b,dt);
      if (b.mode!=='free') continue;
      for (const a of active) collide(a,b);
      active.push(b);
    }
    fx.step(dt);
  }
  let bank=0;
  function update(dt) {
    s.speed+=((s.slow ? .158:1)-s.speed)*(1-Math.exp(-dt*7));
    bank+=Math.min(.055,dt)*s.speed;
    for (let i=0;bank>=stepTime && i<8;i++) { step(stepTime); bank-=stepTime; }
  }
  Object.assign(s,{spawn,step,update});
  const feed=loader(s);
  feed.fill({type:'water',fill:.58},1,true);
  return Object.assign(s,{rack:feed.rack,fill:feed.fill,fire:feed.fire});
}
