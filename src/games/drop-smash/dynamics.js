import { Vector3, Quaternion } from 'three';
import { clamp, colors, count, eggColors, far, landingY, layers, near, surface, tread } from './layout.js';
import { matter, palettes, pieces, secondary } from './palette.js';
import { wedges } from './fracture.js';
import { capacity, physics, tick } from './physics.js';
import { grains, loads } from './grains.js';
import { slimes } from './slime.js';
import { confetti } from './confetti.js';
import { paintFilm } from './film.js';
import { ledgeBoard } from './ledge.js';
import { slosh, resetLiquid, reactLiquid } from './slosh.js';
import { debrisField } from './debris.js';
import { wallStains } from './stains.js';

function body(){
  return {mode:'idle',p:new Vector3(),q:new Quaternion(),v:new Vector3(),w:new Vector3(),
    properties:[[0,0,0],0,[0,0,0],[0,0,0,1]],localCOM:new Vector3(),com:new Vector3(),spin:new Vector3(),normal:new Vector3(),strike:new Vector3(),
    from:new Vector3(),fromQ:new Quaternion(),seen:new Vector3(),seenQ:new Quaternion(),goal:new Vector3(),goalQ:new Quaternion(),before:new Vector3(),drift:new Vector3(),
    coat:new Float32Array(4),after:new Vector3(),afterSpin:new Vector3(),compression:new Vector3(),hit:new Vector3(),crack:new Vector3(),incoming:new Vector3(),axis:new Vector3()};
}
const mute=()=>{};
// What a full vessel says when it is knocked.
const filling=load=>loads[load].jar;
const impactInterval=.07;
// Seconds the cracks take to run round a vessel before it lets go. A blow far
// past what it can bear leaves less time.
export const race={knock:.12,blow:.06};
// Real bottles clatter down stairs at a walking pace, because every step
// takes a bite out of their speed. A perfect cylinder in a solver loses far
// less and runs away. `pace` is where that loss starts, `top` is a hard stop.
export const pace=1.05, top=2.1;
// The mess stays until the player washes it. These are the most pieces and
// whole survivors kept at full detail. Past that the oldest melt away.
export const keep={litter:170,whole:10}, fade=.5, washSpeed=3.2;
// Broken glass goes by itself, the colourful mess stays for the wash. Seconds
// a piece lies there: lids go first, then the big necks and bases, then the
// shards. On the landing glass stays twice as long.
const lingers={closure:[.8,1.4],neck:[4,6],base:[4,6]}, shardLingers=[8,14];

// Havok supplies the outward normal of this body. Positive relative
// speed along it means closing. A static surface has no incoming motion.
export function contactVelocity(out,b,p){
  return out.subVectors(p,b.com).cross(b.spin).negate().add(b.incoming);
}
// Ease toward full energy so an egg, a bottle and a jug still differ after
// the same fall instead of all reaching the ceiling.
export function impactEnergy(mass,speed){
  return clamp(1-Math.exp(-mass*speed*speed/14),.2,1);
}
export function simulation(L,play=mute,random=Math.random) {
  const pool=Array.from({length:capacity},body);
  const s={L,pool,play,random,clock:0,lag:0,budget:1,
    litter:[],rinse:null,
    stats:{sent:0,breaks:0,stepHits:0,whole:0,spilled:0,pushes:0,washes:0},engine:null};
  const turn=new Quaternion(),inv=new Quaternion(),point=new Vector3(),force=new Vector3();
  let debt=0,tidy=0,serial=0,hue=0,stepping=false,mob=0,mobAt=0;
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
    if(b.live){if(b.piece)bake(b);else retire(b);}
    if(stepping)b.changedAt=s.clock;
    b.type=type;b.m=matter[type];b.mass=b.m.mass;b.material=b.m.material;b.piece=secondary(type);
    b.serial=++serial;b.mode='free';b.age=0;b.part=-1;
    b.color=color??palettes[type]?.[hue++%palettes[type].length]??b.m.color;
    b.fill=between(.7,.85);
    resetLiquid(b);
    b.p.set(x,y,z);b.q.identity();b.v.setScalar(0);b.w.setScalar(0);
    b.normal.set(0,-1,0);b.strike.setScalar(0);b.incoming.setScalar(0);b.spin.setScalar(0);
    b.crack.setScalar(0);b.hit.copy(b.p);b.com.copy(b.p);b.localCOM.setScalar(0);b.compression.set(0,-1,0);
    // Every shell has a step it will not get past. A few have none and make
    // it down whole, which is what keeps you watching.
    const fate=b.m.fate;
    b.fate=!fate?Infinity:random()<.06&&type!=='gold-bottle'?Infinity:Math.round(between(...fate));
    // Every vessel keeps its own note from the first knock to the last.
    b.voice=between(.88,1.14);b.gait=between(.8,1.5);
    b.entered=b.broken=b.whole=false;b.placed=true;
    b.lastImpactTime=-Infinity;b.cracking=b.raced=b.raceTime=0;b.impactSpeed=b.energy=b.damage=b.impulse=b.breakAt=0;
    b.squash=b.recoil=b.sloshAt=b.still=b.rest=0;
    b.fade=1;b.expires=Infinity;b.stained=false;
    // Paint picked up on the outside, and the row where it last touched.
    b.coat.fill(0);b.rolled=0;
    return b;
  }
  // A broken piece that has come to rest gives its solver body back and lies
  // there as scenery, so a whole load of bottles can stay smashed.
  function bake(b){
    const {part}=b.m, low=-b.p.z>near?2:1;
    const end=b.expires<Infinity||!part?b.expires
      :s.clock+between(...lingers[part.name]??shardLingers)*(part.name==='closure'?1:low);
    if(b.p.y>landingY-.5&&b.p.z<0)s.litter.push({type:b.type,m:b.m,color:b.color,stained:b.stained,part:b.part,parent:b.parent,fade:b.fade,
      end,slide:0,p:b.p.clone(),q:b.q.clone()});
    retire(b);
  }
  // A bottle coming through knocks a few of them loose again.
  function stir(b,speed){
    let woken=0;
    for(let i=s.litter.length-1;i>=0&&woken<3;i--){
      const a=s.litter[i];
      if(a.slide||a.end<s.clock+1||a.p.distanceToSquared(b.hit)>.024)continue;
      const c=spawn(a.type,a.p.x,a.p.y+.004,a.p.z,a.color,true);
      if(!c)return;
      s.litter.splice(i,1);woken++;
      c.part=a.part;c.parent=a.parent;c.stained=a.stained;c.q.copy(a.q);
      c.v.set(between(-.4,.4),between(.2,.5)*speed,.5*b.v.z);c.w.set(between(-7,7),between(-5,5),between(-7,7));
      s.engine.launch(c);
    }
  }
  // Six loose eggs take the place of the tray.
  function hatch(b,each){
    for(let i=0;i<6;i++){
      point.set((i%3-1)*.073,.012,(Math.floor(i/3)-.5)*.073).applyQuaternion(b.q);
      const e=spawn('egg',b.p.x+point.x,b.p.y+point.y,b.p.z+point.z,eggColors[i]);
      if(!e)break;
      e.q.copy(b.q);each(e,point.x,point.z);
    }
    b.mode='ghost';b.v.setScalar(0);
  }
  function perch(b,x,z){
    if(b.type==='eggs'){hatch(b,(e,ox,oz)=>board.place(e,x+ox,z+oz));play('wood',b.p,.25);return;}
    board.place(b,x,z);
    play('wood',b.goal,b.m.shape==='balloon'?.12:.35);
    if(b.m.neck)play('clink',b.goal,.06,b.voice);
    if(b.m.load)play(filling(b.m.load),b.goal,.12,1.1);
  }
  function launch(b,thrown=false){
    if(b.type==='eggs'){
      hatch(b,e=>{e.v.copy(b.v);e.v.x+=between(-.25,.25);e.v.z+=between(-.2,.2);launch(e,thrown);});
      return;
    }
    b.placed=true;b.mode='free';
    // A throw was already bent to go through the opening.
    if(!thrown){b.v.x=clamp(b.v.x,-1.4,1.4);b.v.y=clamp(b.v.y,-4,2.4);b.v.z=Math.max(b.v.z,-4.2);}
    s.engine.launch(b);s.stats.sent++;
  }
  const board=ledgeBoard(s,b=>launch(b));
  // Let go of a held prop. Position and velocity are in ledge coordinates.
  function drop(b){
    const {p,v,m}=b, tall=m.neck?m.half:m.r;
    b.q.normalize();
    const over=Math.abs(p.x)<L.half+.1&&p.z>-.06&&p.z<L.front+.14&&p.y>-.12;
    if(over&&p.y<.62&&v.lengthSq()<.9){perch(b,p.x,p.z);return true;}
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
        launch(b,true);
        return true;
      }
    }
    retire(b);
    return false;
  }
  // Water runs down the flight and takes the whole mess with it. Props on
  // the ledge or still on their way down are left alone.
  function wash(){
    if(s.rinse)return;
    s.rinse={d:-.1,step:-1,next:0,end:0};s.stats.washes++;
  }
  function flush(){
    const w=s.rinse;
    if(w.end){if(s.clock>w.end){s.film.wash(null);s.rinse=null;}return;}
    w.d+=washSpeed*tick;
    const d=Math.max(.001,Math.min(w.d,far)), g=surface(L,d);
    s.film.wash(d);s.fx.sweep(d);s.stains.wash(d);
    if(g.id!==w.step||s.clock>=w.next){
      w.next=s.clock+.06;
      if(g.id!==w.step)play('splash',point.set(0,g.y,-d),.2+.1*random(),between(1.15,1.5));
      w.step=g.id;s.fx.rinse(d);
      for(const a of piles)a.wash(d);
      s.slimes.wash(d);s.party.wash(d);
      for(const b of pool)if(b.live&&(b.piece||b.whole)&&-b.p.z<d)b.expires=Math.min(b.expires,s.clock+fade+.2);
    }
    for(const a of s.litter)if(!a.slide&&-a.p.z<d){a.end=s.clock+.25+.35*random();a.slide=between(.9,1.6);}
    if(w.d>far+.4)w.end=s.clock+2.4;
  }
  // Keep the pile inside what the headset can draw. Paint costs nothing
  // extra however much there is, so it always waits for the wash.
  function housekeep(){
    tidy=s.clock+.25;
    let extra=-Math.round(keep.litter*(.35+.65*s.budget));
    const soon=s.clock+fade;
    for(const a of s.litter)if(a.end>soon)extra++;
    // Glass before fruit, the oldest first.
    for(const glass of [true,false])for(let i=0,n=0;i<s.litter.length&&n<Math.min(8,extra);i++){
      const a=s.litter[i];
      if(a.end>soon&&!!a.m.part===glass){a.end=soon;n++;extra--;}
    }
    if(s.budget<.55)for(const a of piles)a.trim(a.spec.limit*s.budget*.7);
    let whole=-keep.whole,first=null;
    for(const b of pool)if(b.live&&b.whole&&b.expires===Infinity){whole++;if(!first||b.serial<first.serial)first=b;}
    if(whole>0)first.expires=s.clock+fade;
  }
  function clean(){
    let n=0;
    for(const a of s.litter){
      if(a.end<Infinity){
        a.fade=clamp((a.end-s.clock)/.3);
        if(!a.fade)continue;
        if(a.slide){
          const old=surface(L,-a.p.z);a.p.z=Math.max(a.p.z-a.slide*tick,-far+.02);
          a.p.y+=surface(L,-a.p.z).y-old.y;
        }
      }
      s.litter[n++]=a;
    }
    s.litter.length=n;
  }
  function contact(b,other,p,impulse,normal) {
    if(!impulse||b.broken||b.cracking||other.piece||other.material==='ledge')return;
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
  // The last knock. The shell stays in one piece for a moment, pinned where it
  // struck, while the cracks run from that spot all the way round.
  function shatter(b,speed){
    if(!['glass','rind'].includes(b.material)){rupture(b);return;}
    b.raceTime=speed>=b.m.limit?race.blow:race.knock;
    b.cracking=s.clock+b.raceTime;
    b.crack.copy(point);
    b.after.copy(b.v);b.afterSpin.copy(b.w);
    b.v.addScaledVector(b.normal,-b.v.dot(b.normal)).multiplyScalar(.5);b.w.multiplyScalar(.45);
    s.engine.velocity(b);
    if(b.type!=='melon')play('snap',b.hit,clamp(.1+.07*speed,.1,.35),b.voice*(b.m.shape==='jug'?.8:1.1));
    if(b.m.load)play(filling(b.m.load),b.hit,clamp(.2*speed,.08,.5),b.voice);
  }
  function crackle(b){
    b.hit.add(b.p).sub(b.from);
    const left=clamp((b.cracking-s.clock)/b.raceTime);
    b.raced=1-left*left;
    if(left>0)return;
    b.v.copy(b.after);b.w.copy(b.afterSpin);
    rupture(b);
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
    const skin=b.m.shape==='balloon', jug=b.m.shape==='jug';
    const key=skin?'pop':{melon:'split',egg:'egg'}[b.type]??'fracture';
    play(key,b.hit,.45+.5*Math.sqrt(E),(jug?.78:b.m.load?.93:1)*between(.94,1.06));
    let crowd=0;for(const a of pool)if(a!==b&&falling(a))crowd++;
    pileup(b,key,crowd);
    if(E>.4&&!skin&&b.type!=='egg')play('thud',b.hit,.8*E);
    if(b.m.load)s.loads[b.m.load].spill(b);
    if(b.m.slime)play('slime',b.hit,.6,.85);
    if(b.type==='gold-bottle')play('fanfare',b.hit,1);
    if(skin){b.breakAt=s.clock+.03;b.squash=.24;return;}
    fragment(b);
    if(b.material==='glass')jolt(b,crowd);
  }
  // Bottles that go down in a crowd take each other with them: a burst weakens
  // the ones around it, further out the bigger the load, so that a full ledge
  // ends in one great smash and not in a queue. Those that were born to
  // arrive whole still do.
  const falling=a=>a.live&&a.entered&&!a.piece&&!a.whole&&a.m.fate;
  function jolt(b,crowd){
    const step=Math.floor(-b.p.z/tread), reach=Math.min(.95,.3+.09*crowd);
    for(const a of pool)if(a!==b&&falling(a)&&!a.cracking&&a.fate<Infinity
      &&a.p.distanceToSquared(b.p)<reach**2&&random()<.8)a.fate=Math.min(a.fate,step+1);
  }
  // How much has burst in the last second or so. Three together set off the
  // big crash, the louder the more there is still coming.
  function pileup(b,key,crowd){
    mob*=Math.exp(-(s.clock-mobAt)/.9);mobAt=s.clock;
    mob+={fracture:b.m.shape==='jug'?1.5:1,split:.9,pop:.5}[key]??.1;
    if(mob>2.35)play('crash',b.hit,clamp((mob+.4*crowd-1.8)/4,.2,1));
    // What is big enough to scare the birds.
    if(mob>2.35||b.m.shape==='jug'||b.type==='gold-bottle')s.bangs=(s.bangs||0)+1;
  }
  function knock(b,speed,neck){
    // Loudness follows the blow. A full bottle rings lower than an empty
    // one, the neck higher than the belly. Stone adds a thump.
    if(b.type==='egg'){play('knock',b.hit,clamp(.1*speed,.04,.2),1.5*b.voice);return;}
    if(b.type==='melon'){play('thud',b.hit,clamp(speed*.26,.1,.7),.69);return;}
    if(b.m.shape==='balloon'){
      play('slosh',b.hit,clamp(speed*.14,.07,.4),.84);
      return;
    }
    play('clink',b.hit,clamp(.17*speed**1.4,.05,.9),
      b.voice*(neck?1.2:1)*(1.22-.27*b.fill)*(b.m.shape==='jug'?.71:1));
    // What is inside answers a moment later: that rattle is half the fun.
    if(b.m.load)play(filling(b.m.load),b.hit,clamp(.2*speed,.08,.6),between(.9,1.12)*(b.m.shape==='jug'&&b.m.load!=='duck'?.84:1));
    if(speed>1.2)play('knock',b.hit,clamp(.12*speed**1.4,.05,.5),b.voice*(b.m.shape==='jug'?.7:.95));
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
      shatter(b,speed);return;
    }
    if(flat&&step>=0){s.fx.paddle(b,speed);if(speed>.7)stir(b,speed);}
    // Cracks spread over the last few steps before the end.
    if(b.material==='glass'||b.type==='melon'){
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
  function shed(b,index){
    const key=pieces[b.m.shape][index],{part}=matter[key];
    const a=spawn(key,b.p.x,b.p.y,b.p.z,part.color??(b.m.rainbow?layers[index%4]:b.color),true);
    if(!a)return;
    // A lid that keeps rolling does not get to stay either.
    if(part.name==='closure')a.expires=s.clock+between(2.6,3.4);
    a.part=index;a.parent=b.type;a.stained=b.m.ml>0&&!b.m.slime||b.type==='gold-bottle';a.q.copy(b.q);
    point.copy(part.pivot).applyQuaternion(b.q);
    a.p.add(point);
    // Breaking spends most of the energy. What is left carries the pieces
    // on down the stairs in the direction the bottle was going.
    a.v.crossVectors(b.w,point).multiplyScalar(.3).addScaledVector(b.v,between(.35,.8));
    a.v.addScaledVector(b.normal,-Math.max(0,a.v.dot(b.normal)));
    // It bursts from the spot that struck: what is next to it flies, what is
    // furthest away hardly notices and comes down on top.
    a.axis.copy(point).add(b.p).sub(b.hit);
    const near=Math.exp(-a.axis.length()/(.8*b.m.half));
    a.v.addScaledVector(a.axis.normalize(),between(.3,1.25)*(.5+.5*b.energy)*(.15+near));
    a.v.addScaledVector(b.normal,-between(.1,.8)*b.energy*(.3+near));
    a.w.copy(b.w).multiplyScalar(.3);
    a.w.x+=between(-6,6);a.w.y+=between(-4,4);a.w.z+=between(-6,6);
    a.v.clampLength(0,1.7);
    s.engine.launch(a);
  }
  function fragment(b){
    if(b.type==='melon'){
      for(let j=0;j<wedges.length;j++){
        const a=spawn('fruit',b.p.x,b.p.y,b.p.z,b.color,true);
        if(!a)break;
        a.q.copy(b.q);a.part=j;
        point.copy(wedges[j].pivot).multiplyScalar(b.m.r).applyQuaternion(b.q);
        a.p.add(point);
        a.v.crossVectors(b.w,point).multiplyScalar(.3).addScaledVector(b.v,.55);
        a.v.addScaledVector(b.normal,-.83*a.v.dot(b.normal)).addScaledVector(point,3+5*b.energy).clampLength(0,1.8);
        a.w.copy(b.w).multiplyScalar(.4);
        s.engine.launch(a);
      }
    }else if(pieces[b.m.shape]){
      // In a big pile-up every other small shard is left out.
      let loose=0;for(const a of pool)if(a.live&&a.piece)loose++;
      for(let i=0;i<pieces[b.m.shape].length;i++)if(i<3||loose<48||i%2)shed(b,i);
    }
    retire(b);
  }
  // Rolling through wet paint coats a prop, and the coat prints on the dry
  // stone after it until it has worn off.
  function print(b){
    if(!b.entered||Math.abs(b.p.z-b.rolled)<.011)return;
    const g=surface(L,-b.p.z);
    if(!g)return;
    const {m}=b, long=m.neck>0;
    b.axis.set(0,1,0).applyQuaternion(b.q);
    const low=long?m.r*Math.hypot(b.axis.x,b.axis.z)+m.half*Math.abs(b.axis.y):m.r;
    if(b.p.y-g.y>low+.012)return;
    b.rolled=b.p.z;
    const reach=(long?.8*m.half*Math.abs(b.axis.x):0)+.3*m.r;
    s.film.roll(b.p.x-reach,b.p.x+reach,b.p.z,b.coat);
  }
  function advance(b) {
    if(b.breakAt){
      b.squash=.24*clamp(2-(b.breakAt-s.clock)/.018);
      if(s.clock>=b.breakAt)retire(b);
      return;
    }
    b.age+=tick;
    if(s.clock>b.expires-fade){
      b.fade=clamp((b.expires-s.clock)/fade);
      if(!b.fade){retire(b);return;}
    }
    if(b.p.y<landingY-1||b.p.z>L.front&&b.p.y<-.7){retire(b);return;}
    if(b.cracking){crackle(b);return;}
    if(b.piece){
      if(b.impulse)damage(b);
      b.still=b.v.lengthSq()<.0025&&b.w.lengthSq()<.4&&b.p.z<0?b.still+tick:0;
      if(b.still>.3&&b.expires===Infinity)bake(b);
      return;
    }
    if(b.m.shape==='balloon'){
      // Damped spring, in the direction of the last contact.
      b.recoil-=(1150*b.squash+18*b.recoil)*tick;
      b.squash+=b.recoil*tick;
    }
    if(b.liquid){
      slosh(b,tick);
      reactLiquid(b,tick,s.engine);
      if(b.ripple>.31&&b.age>b.sloshAt&&b.rateX*b.rateX+b.rateZ*b.rateZ>12){
        play('slosh',b.p,.2*b.ripple,(b.m.shape==='jug'?.71:1.08)*(1.19-.29*b.fill));
        b.sloshAt=b.age+.48;
      }
    }
    if(b.impulse)damage(b);
    if(b.broken||b.mode!=='free')return;
    print(b);
    if(b.entered&&(-b.v.z>top||b.v.z>.9||Math.abs(b.v.x)>1.1)){
      b.v.z=clamp(b.v.z,-top,.9);b.v.x=clamp(b.v.x,-1.1,1.1);
      s.engine.velocity(b);
    }
    const g=surface(L,-b.p.z), slow=b.v.lengthSq()<.02||b.entered&&b.v.z>-.12&&Math.abs(b.v.y)<.15;
    b.still=slow?b.still+tick:0;
    if(!g&&b.still>.4){b.v.set(0,.1,-.7);s.engine.velocity(b);b.still=0;}
    if(g&&g.id<count&&b.still>.55){
      // Resting on a tread. Tip it over the edge, turning a lengthways
      // bottle across the stairs so that it can roll again.
      b.axis.set(0,1,0).applyQuaternion(b.q);
      b.v.set(b.v.x,.25,Math.max(-.6,b.v.z-.6));b.w.set(-.6/b.m.r,Math.abs(b.axis.z)>.5?3*Math.sign(b.axis.x*b.axis.z||1):0,0);
      s.engine.velocity(b);b.still=0;
    }else if(g===L.landing&&!b.whole&&(b.still>.4||b.age>14)){
      // The golden one never keeps its secret.
      if(b.type==='gold-bottle'){b.hit.copy(b.p);b.normal.set(0,-1,0);b.impactSpeed=2;rupture(b);return;}
      b.whole=true;s.stats.whole++;
    }
  }
  function step(){
    s.clock+=tick;
    board.step(tick);
    for(const b of pool){
      if(b.mode==='perch'&&b.liquid){b.incoming.copy(b.v);b.v.copy(b.drift);slosh(b,tick);}
      else if(b.mode==='ghost'&&(b.fade-=tick/.22)<=0)retire(b);
      if(!b.live)continue;
      b.from.copy(b.p);b.fromQ.copy(b.q);b.placed=false;
      b.peak=b.impulse=b.normalSpeed=0;
      if(!b.cracking){b.incoming.copy(b.v);b.spin.copy(b.w);}
      b.com.copy(b.localCOM).applyQuaternion(b.q).add(b.p);
    }
    s.engine.step();
    // A fracture may fill a slot ahead of the iterator. New bodies
    // cannot advance or be reclaimed until the next solver step.
    stepping=true;
    for(const b of pool)if(b.changedAt!==s.clock&&(b.live||b.mode==='free'&&b.breakAt))advance(b);
    stepping=false;
    s.fx.update(tick);
    if(s.rinse)flush();
    if(s.clock>=tidy)housekeep();
    clean();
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
    for(const a of piles)a.update(delta);
    s.slimes.update(delta);s.party.update(delta);s.film.update(delta);
  }
  s.film=paintFilm(s);s.stains=wallStains(s);s.fx=debrisField(s);s.slimes=slimes(s);s.party=confetti(s);
  s.loads=Object.fromEntries(Object.entries(loads).map(([name,spec])=>[name,grains(s,spec)]));
  const piles=Object.values(s.loads);
  return Object.assign(s,{spawn,launch,drop,perch,retire,update,wash,hand:board.hand,
    init(H){s.engine=physics(H,L,pool,contact);},
    dispose(){s.engine?.dispose();s.engine=null;s.fx.clear();s.stains.clear();for(const a of piles)a.clear();s.slimes.clear();s.party.clear();s.film.clear();s.litter.length=0;}});
}
