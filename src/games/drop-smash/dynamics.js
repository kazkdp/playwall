import { Vector3, Quaternion } from 'three';
import { clamp, colors, controls, count, landingY, slope, surface } from './layout.js';
import { matter, pieces, rainbow, secondary } from './palette.js';
import { wedges } from './fracture.js';
import { capacity, physics, tick } from './physics.js';
import { marbles } from './marbles-sim.js';
import { slosh, resetLiquid, reactLiquid } from './slosh.js';
import { debrisField } from './debris.js';

function body(){
  return {mode:'idle',p:new Vector3(),q:new Quaternion(),v:new Vector3(),w:new Vector3(),
    properties:[[0,0,0],0,[0,0,0],[0,0,0,1]],localCOM:new Vector3(),com:new Vector3(),spin:new Vector3(),normal:new Vector3(),strike:new Vector3(),
    from:new Vector3(),fromQ:new Quaternion(),seen:new Vector3(),seenQ:new Quaternion(),goal:new Vector3(),goalQ:new Quaternion(),
    compression:new Vector3(),hit:new Vector3(),crack:new Vector3(),incoming:new Vector3(),axis:new Vector3()};
}
const mute=()=>{};
const impactInterval=.07;
const vertical=new Vector3(0,1,0);
const sideways=new Quaternion(0,0,Math.SQRT1_2,Math.SQRT1_2);
// Real bottles clatter down stairs at a walking pace, because every step
// takes a bite out of their speed. A perfect cylinder in a solver loses far
// less and runs away. `pace` is where that loss starts, `top` is a hard stop.
export const pace=1.05, top=2.1;
// Seconds a prop waits on the ledge, a whole survivor lies at the bottom and
// broken pieces stay before they melt away.
export const linger={ledge:5,whole:12,piece:13,fade:.5};

// Havok supplies the outward normal of this body. Positive relative
// speed along it means closing. A static surface has no incoming motion.
export function contactVelocity(out,b,p){
  return out.subVectors(p,b.com).cross(b.spin).negate().add(b.incoming);
}
// Ease toward full energy so a mug, a bottle and a jug still differ after
// the same fall instead of all reaching the ceiling.
export function impactEnergy(mass,speed){
  return clamp(1-Math.exp(-mass*speed*speed/14),.2,1);
}
export function simulation(L,play=mute,random=Math.random) {
  const pool=Array.from({length:capacity},body);
  const s={L,pool,play,random,clock:0,lag:0,budget:1,
    stats:{sent:0,breaks:0,stepHits:0,whole:0,popped:0,spilled:0,pushes:0},engine:null};
  const turn=new Quaternion(),inv=new Quaternion(),point=new Vector3(),force=new Vector3();
  const palms=Array.from({length:4},()=>({p:new Vector3(),v:new Vector3(),on:false,at:0}));
  let debt=0,serial=0,hue=0,stepping=false;
  const between=(a,b)=>a+(b-a)*random();
  function retire(b) {s.engine?.remove(b); b.mode='idle'; if(stepping)b.changedAt=s.clock;}
  function spawn(type,x,y,z,color,piece=false) {
    let b=null,best=Infinity;
    for(const a of pool){
      if(stepping&&a.changedAt===s.clock)continue;
      if(a.mode==='idle'){b=a;break;}
      if(a.mode!=='free'||a.broken)continue;
      if(!a.piece&&(piece||a.v.lengthSq()>.015))continue;
      const rank=!a.piece?2:a.v.lengthSq()<.001?0:1;
      if(rank<best||rank===best&&a.serial<b.serial){b=a;best=rank;}
    }
    if(!b)return null;
    if(b.live)retire(b);
    if(stepping)b.changedAt=s.clock;
    b.type=type;b.m=matter[type];b.mass=b.m.mass;b.material=b.m.material;b.piece=secondary(type);
    b.serial=++serial;b.mode='free';b.age=0;b.part=-1;
    b.color=color??(rainbow(type)?colors[hue++%colors.length]:b.m.color);
    b.fill=type==='cola'?.86:between(.7,.85);
    resetLiquid(b);
    b.p.set(x,y,z);b.q.identity();b.v.setScalar(0);b.w.setScalar(0);
    b.normal.set(0,-1,0);b.strike.setScalar(0);b.incoming.setScalar(0);b.spin.setScalar(0);
    b.crack.setScalar(0);b.hit.copy(b.p);b.com.copy(b.p);b.localCOM.setScalar(0);b.compression.set(0,-1,0);
    // Every shell has a step it will not get past. A few have none and make
    // it down whole, which is what keeps you watching.
    const fate=b.m.fate;
    b.fate=!fate?Infinity:type!=='cola'&&random()<.06?Infinity:Math.round(between(...fate));
    // Every vessel keeps its own note from the first knock to the last.
    b.voice=between(.88,1.14);b.gait=between(.8,1.5);b.rumble=0;
    b.entered=b.supported=b.broken=b.unsealed=false;b.placed=true;
    b.lastImpactTime=-Infinity;b.impactSpeed=b.energy=b.damage=b.impulse=b.breakAt=b.fizz=0;
    b.squash=b.recoil=b.sloshAt=b.still=b.wait=b.rest=0;
    b.fade=1;b.expires=Infinity;
    return b;
  }
  // Lay a prop on the ledge. It waits there until a hand sends it off.
  function perch(b,x,z,wait=linger.ledge){
    const {m}=b, round=m.neck>0||b.type==='mug', half=round?m.half:m.r;
    b.goal.set(clamp(x,L.min+half+.01,L.max-half-.01),0,clamp(z,m.r+.03,L.front-m.r-.015));
    b.goal.y=slope*b.goal.z+m.r+.003;
    b.goalQ.identity();
    if(round)b.goalQ.setFromAxisAngle(vertical,(random()<.5?-1:1)*between(.03,.14)).multiply(sideways);
    // Two props never share a place. The one already there goes first.
    for(const a of pool)if(a!==b&&a.mode==='perch'){
      const reach=(a.m.neck?a.m.half:a.m.r)+half;
      if(Math.abs(a.goal.x-b.goal.x)<reach&&Math.abs(a.goal.z-b.goal.z)<a.m.r+m.r+.01)roll(a,.7);
    }
    b.mode='perch';b.wait=wait;b.handled=s.clock+.4;b.v.setScalar(0);b.w.setScalar(0);
    play('wood',b.goal,.35);
  }
  function launch(b){
    b.placed=true;b.mode='free';
    b.v.x=clamp(b.v.x,-1.4,1.4);b.v.y=clamp(b.v.y,-4,2.4);b.v.z=Math.max(b.v.z,-4.2);
    s.engine.launch(b);s.stats.sent++;
  }
  function roll(b,speed){
    const u=clamp(speed,.55,1.3);
    b.p.copy(b.goal);b.q.copy(b.goalQ);
    b.v.set(.1*(random()-.5),0,-u);b.w.set(-u/b.m.r,0,0);
    launch(b);
  }
  // Let go of a held prop. Position and velocity are in ledge coordinates.
  function drop(b){
    const {p,v,m}=b, tall=m.neck?m.half:m.r;
    b.q.normalize();
    const over=Math.abs(p.x)<L.half+.1&&p.z>-.06&&p.z<L.front+.14&&p.y>-.12;
    if(over&&p.y<slope*p.z+tall+.2&&v.lengthSq()<.8){perch(b,p.x,p.z);return true;}
    if(over||p.z<=-.06&&Math.abs(p.x)<L.half){launch(b);return true;}
    // A throw from further back is bent gently so that it goes through the
    // opening. Anything else let go in the room returns to the rack.
    if(v.z<-.8){
      v.z=Math.max(v.z,-4.2);
      const t=-(p.z+.15)/v.z, x=p.x+v.x*t;
      if(t<.9&&Math.abs(x)<L.half+.5){
        const edge=L.max-tall;
        v.x=(clamp(x,-edge,edge)-p.x)/Math.max(.05,-(p.z-tall-.05)/v.z);
        const rise=clamp(p.y+v.y*t-4.905*t*t,tall+.08,.85);
        v.y=(rise-p.y+4.905*t*t)/t;
        b.mode='free';b.placed=true;
        s.engine.launch(b);s.stats.sent++;
        return true;
      }
    }
    retire(b);
    return false;
  }
  // Each round button sends one bottle of its own colour.
  function press(key){
    const color=colors[controls.indexOf(key)];
    if(color===undefined)return;
    for(const a of pool)if(a.mode==='perch'&&a.button)roll(a,.7);
    const b=spawn('paint-bottle',0,.22,L.front*.55,color);
    if(!b)return;
    b.q.copy(sideways);
    perch(b,between(-.5,.5)*(L.max-b.m.half),L.front*.5,.32);
    b.button=true;
  }
  // Open palms and fingertips push what is on the ledge. The prop leaves at
  // the speed of the hand, so there is no collision to kick it.
  function hand(i,p){
    const h=palms[i];
    if(!p){h.on=false;return;}
    const dt=s.clock-h.at;
    if(!h.on){h.v.setScalar(0);h.p.copy(p);h.at=s.clock;h.on=true;}
    else if(dt>0){
      force.subVectors(p,h.p).divideScalar(dt).clampLength(0,4);
      h.v.lerp(force,.5);h.p.copy(p);h.at=s.clock;
    }
    if(h.v.z>-.12)return;
    for(const b of pool)if(b.mode==='perch'&&s.clock>=b.handled){
      const reach=.05/L.size, dx=Math.max(0,Math.abs(p.x-b.goal.x)-(b.m.neck?b.m.half:b.m.r));
      if(Math.hypot(dx,p.y-b.goal.y,p.z-b.goal.z)<b.m.r+reach){roll(b,-h.v.z*.8);s.stats.pushes++;}
    }
  }
  function contact(b,other,p,impulse,normal) {
    if(impulse&&!b.piece&&!other.m&&normal.y<-.7)b.supported=true;
    if(!impulse||b.broken||other.piece||other.material==='ledge')return;
    if(s.clock-b.lastImpactTime<impactInterval&&(b.piece||b.incoming.y>=-3))return;
    // Merge one manifold. Use velocity along its strongest normal, ignoring
    // the large tangential velocity of a roll.
    if(impulse>b.peak){
      b.hit.copy(p);b.peak=impulse;b.hitMaterial=other.m?'prop':other.material;
      b.normal.copy(normal);
      contactVelocity(b.strike,b,p);
      if(other.m)contactVelocity(force,other,p);else force.setScalar(0);
      b.normalSpeed=Math.max(0,b.strike.dot(normal)-force.dot(normal));
    }
    b.impulse+=impulse;
  }
  function rupture(b){
    if(b.broken||b.piece)return;
    b.broken=true;
    if(b.normal.y<-.7){
      // The solver reports a fast contact up to a step early. Close the
      // gap so the shell bursts on the stone, not just above it.
      const g=surface(L,-b.hit.z),gap=g?clamp(b.hit.y-g.y,0,.08):0;
      b.p.y-=gap;b.hit.y-=gap;
    }
    const E=b.energy=impactEnergy(b.mass,b.impactSpeed);
    s.stats.breaks++;
    s.engine.remove(b);
    s.fx.impact(b,E);
    const key={melon:'split',balloon:'pop',mug:'ceramic'}[b.type]??'fracture';
    play(key,b.hit,.45+.5*Math.sqrt(E),(b.type==='jug'?.78:b.type==='marble-jar'?.93:1)*between(.94,1.06));
    if(E>.4&&b.type!=='balloon')play('thud',b.hit,.8*E);
    if(b.type==='balloon'){b.breakAt=s.clock+.03;b.squash=.24;return;}
    fragment(b);
  }
  function knock(b,speed,neck){
    // Loudness follows the blow. A full bottle rings lower than an empty
    // one, the neck higher than the belly. Stone adds a thump.
    if(b.type==='cola'){
      play('plastic',b.hit,clamp(.2*speed**1.2,.05,.7),b.voice*(1.35-.45*b.fill));
      return;
    }
    if(b.type==='melon'){play('thud',b.hit,clamp(speed*.26,.1,.7),.69);return;}
    if(b.type==='balloon'){play('slosh',b.hit,clamp(speed*.14,.07,.4),.84);return;}
    play('clink',b.hit,clamp(.17*speed**1.4,.05,.9),
      b.voice*(neck?1.2:1)*(1.22-.27*b.fill)*(b.type==='jug'?.71:b.type==='mug'?.86:1));
    if(speed>1.2)play('knock',b.hit,clamp(.12*speed**1.4,.05,.5),b.voice*(b.type==='jug'?.7:.95));
  }
  function damage(b){
    const speed=b.hitMaterial==='prop'?Math.min(b.normalSpeed,b.impulse/b.mass):b.normalSpeed;
    if(speed<.3)return;
    if(s.clock-b.lastImpactTime<impactInterval&&speed<=b.impactSpeed)return;
    b.lastImpactTime=s.clock;
    if(b.piece){
      if(b.type==='fruit'){
        if(speed>.8)play('thud',b.hit,clamp(speed*.055,.07,.26),.75);
      }else play('skitter',b.hit,clamp(.05*speed**1.25,.03,.3),(b.m.part.mass>.06?.8:1.12)*between(.85,1.15));
      return;
    }
    const step=surface(L,-b.p.z)?.id??-1;
    if(step>=0&&step<count)s.stats.stepHits++;
    b.impactSpeed=speed;
    b.strikes=step;
    steady(b,speed);
    point.subVectors(b.hit,b.p).applyQuaternion(inv.copy(b.q).invert());
    const flat=b.hitMaterial!=='wall';
    if(speed>=b.m.limit||flat&&speed>.9&&step>=b.fate){
      if(b.type!=='cola'){rupture(b);return;}
      if(!b.unsealed)uncap(b);
    }
    // Cracks spread over the last few steps before the end.
    if(b.material==='glass'||b.type==='mug'||b.type==='melon'){
      if(speed>.8&&step>=b.fate-3){b.crack.copy(point);b.damage=clamp(1-(b.fate-step)*.25,.2,1);}
    }
    if(b.material==='balloon'){
      b.compression.copy(b.normal);
      b.squash=Math.min(.21,speed*.086);b.recoil=Math.min(5,speed*2.4);
    }
    knock(b,speed,b.m.neck>0&&point.y>b.m.half*.32);
  }
  // Every knock costs travel and spin, more the faster the prop runs.
  function steady(b,speed){
    // No two edges are alike either. One end lands first, the prop hops and
    // slews a little, and the rhythm never repeats.
    const run=-b.v.z, over=clamp((run-pace*b.gait)/.8), rough=clamp(speed/2);
    b.v.z*=1-.38*over;b.v.x=b.v.x*.8+rough*between(-.12,.12);
    b.v.y=Math.min(b.v.y+rough*random()**3*.95,1.5);
    b.w.multiplyScalar(1-.3*over);
    b.w.y+=rough*between(-4,4);b.w.z+=rough*between(-3.2,3.2);
    s.engine.velocity(b);
  }
  function uncap(b){
    b.unsealed=true;b.fizz=2.4;s.stats.popped++;
    play('snap',b.hit,.45,.8);play('fizz',b.hit,.6);
    shed(b,0,true);
  }
  function shed(b,index,pop=false){
    const key=pieces[b.type][index],{part}=matter[key];
    const a=spawn(key,b.p.x,b.p.y,b.p.z,part.color??b.color,true);
    if(!a)return;
    a.part=index;a.parent=b.type;a.q.copy(b.q);
    a.expires=s.clock+linger.piece+random()*2;
    point.copy(part.pivot).applyQuaternion(b.q);
    a.p.add(point);
    if(pop){
      a.v.copy(b.v).addScaledVector(a.axis.set(0,1,0).applyQuaternion(b.q),2.4);
    }else{
      // Breaking spends most of the energy. What is left carries the pieces
      // on down the stairs in the direction the bottle was going.
      a.v.crossVectors(b.w,point).multiplyScalar(.3).addScaledVector(b.v,between(.35,.8));
      a.v.addScaledVector(b.normal,-Math.max(0,a.v.dot(b.normal)));
      a.axis.copy(point).setY(0).normalize();
      a.v.addScaledVector(a.axis,between(.1,.55)*(.5+.5*b.energy));
      a.v.addScaledVector(b.normal,-between(.1,.9)*b.energy);
      a.w.copy(b.w).multiplyScalar(.3);
      a.w.x+=between(-6,6);a.w.y+=between(-4,4);a.w.z+=between(-6,6);
      a.v.clampLength(0,1.7);
    }
    s.engine.launch(a);
  }
  function fragment(b){
    if(b.type==='marble-jar')s.marbles.spill(b);
    if(b.type==='melon'){
      for(let j=0;j<wedges.length;j++){
        const a=spawn('fruit',b.p.x,b.p.y,b.p.z,b.color,true);
        if(!a)break;
        a.q.copy(b.q);a.part=j;a.expires=s.clock+linger.piece+random()*2;
        point.copy(wedges[j].pivot).multiplyScalar(b.m.r).applyQuaternion(b.q);
        a.p.add(point);
        a.v.crossVectors(b.w,point).multiplyScalar(.3).addScaledVector(b.v,.55);
        a.v.addScaledVector(b.normal,-.83*a.v.dot(b.normal)).addScaledVector(point,3+5*b.energy).clampLength(0,1.8);
        a.w.copy(b.w).multiplyScalar(.4);
        s.engine.launch(a);
      }
    }else if(pieces[b.type])for(let i=0;i<pieces[b.type].length;i++)shed(b,i);
    retire(b);
  }
  function advance(b) {
    if(b.breakAt){
      b.squash=.24*clamp(2-(b.breakAt-s.clock)/.018);
      if(s.clock>=b.breakAt)retire(b);
      return;
    }
    b.age+=tick;
    if(s.clock>b.expires-linger.fade){
      b.fade=clamp((b.expires-s.clock)/linger.fade);
      if(!b.fade){retire(b);return;}
    }
    if(b.p.y<landingY-1||b.p.z>L.front&&b.p.y<-.7){retire(b);return;}
    if(b.piece){if(b.impulse)damage(b);return;}
    // Surface speed while touching, silent in the air.
    const speed=b.supported&&b.type!=='balloon'?Math.min(b.w.length()*b.m.r,b.v.length()*1.2):0;
    b.rumble+=(speed-b.rumble)*(speed>b.rumble?.3:.14);
    if(b.type==='balloon'){
      // Damped spring, in the direction of the last contact.
      b.recoil-=(1150*b.squash+18*b.recoil)*tick;
      b.squash+=b.recoil*tick;
    }
    if(b.liquid){
      slosh(b,tick);
      reactLiquid(b,tick,s.engine);
      if(b.ripple>.31&&b.age>b.sloshAt&&b.rateX*b.rateX+b.rateZ*b.rateZ>12){
        play('slosh',b.p,.2*b.ripple,(b.type==='jug'?.71:1.08)*(1.19-.29*b.fill));
        b.sloshAt=b.age+.48;
      }
    }
    if(b.impulse)damage(b);
    if(b.broken||b.mode!=='free')return;
    if(b.entered&&(-b.v.z>top||b.v.z>.9||Math.abs(b.v.x)>1.1)){
      b.v.z=clamp(b.v.z,-top,.9);b.v.x=clamp(b.v.x,-1.1,1.1);
      s.engine.velocity(b);
    }
    if(b.fizz>0){
      b.fizz-=tick;b.fill=Math.max(.07,b.fill-tick*.34);
      s.fx.fizz(b);
      if(b.fizz<=0)s.engine.weigh(b);
    }
    const g=surface(L,-b.p.z), slow=b.v.lengthSq()<.02;
    b.still=slow&&g?b.still+tick:0;
    if(g&&g.id<count&&b.still>.55){
      // Resting on a tread. Tip it over the edge, turning a lengthways
      // bottle across the stairs so that it can roll again.
      b.axis.set(0,1,0).applyQuaternion(b.q);
      b.v.set(b.v.x,.25,-.6);b.w.set(-.6/b.m.r,Math.abs(b.axis.z)>.5?3*Math.sign(b.axis.x*b.axis.z||1):0,0);
      s.engine.velocity(b);b.still=0;
    }else if(g===L.landing&&b.expires===Infinity&&(b.still>.4||b.age>14)){
      b.expires=s.clock+linger.whole;s.stats.whole++;
    }
  }
  function step(){
    s.clock+=tick;
    for(const b of pool){
      if(b.mode==='perch'){
        b.p.lerp(b.goal,.16);b.q.slerp(b.goalQ,.16);
        if(b.liquid)slosh(b,tick);
        if((b.wait-=tick)<=0)roll(b,.7);
      }
      if(!b.live)continue;
      b.from.copy(b.p);b.fromQ.copy(b.q);b.placed=false;
      b.supported=false;b.peak=b.impulse=b.normalSpeed=0;
      b.incoming.copy(b.v);b.spin.copy(b.w);
      b.com.copy(b.localCOM).applyQuaternion(b.q).add(b.p);
    }
    s.engine.step();
    // A fracture may fill a slot ahead of the iterator. New bodies
    // cannot advance or be reclaimed until the next solver step.
    stepping=true;
    for(const b of pool)if(b.changedAt!==s.clock&&(b.live||b.mode==='free'&&b.breakAt))advance(b);
    stepping=false;
    s.fx.update(tick);
  }
  // Draw between the last two solver states. 120 Hz steps on a 72 or 90 Hz
  // display otherwise alternate short and long moves. Solver poses are
  // never written back. A fresh or handled body shows its actual pose.
  function present(){
    s.lag=clamp(tick-debt,0,tick);
    const t=1-s.lag/tick;
    for(const b of pool)if(b.live&&!b.placed){
      b.seen.lerpVectors(b.from,b.p,t);b.seenQ.slerpQuaternions(b.fromQ,b.q,t);
    }
  }
  function update(dt){
    const delta=Math.min(6*tick,dt);
    debt+=delta;
    while(debt+1e-10>=tick){debt-=tick;step();}
    present();
    if(s.marbles.count)s.marbles.update(delta);
  }
  s.fx=debrisField(s);s.marbles=marbles(s);
  return Object.assign(s,{spawn,launch,drop,perch,roll,retire,update,press,hand,
    init(H){s.engine=physics(H,L,pool,contact);},
    dispose(){s.engine?.dispose();s.engine=null;s.fx.clear();s.marbles.clear();}});
}
