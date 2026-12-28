import { Vector3, Quaternion } from 'three';
import { aim, clamp, colors, drop, pits, sectionAt, slope, surface, tread } from './layout.js';
import { matter, pieces, rainbow, secondary } from './palette.js';
import { wedges } from './fracture.js';
import { cutAt, cuts, sector } from './remains.js';
import { capacity, physics, tick } from './physics.js';
import { marbles } from './marbles-sim.js';
import { slosh, resetLiquid, reactLiquid } from './slosh.js';
import { debrisField } from './debris.js';

function body(){
  return {mode:'idle',p:new Vector3(),q:new Quaternion(),v:new Vector3(),w:new Vector3(),
    properties:[[0,0,0],0,[0,0,0],[0,0,0,1]],localCOM:new Vector3(),com:new Vector3(),spin:new Vector3(),normal:new Vector3(),strike:new Vector3(),
    from:new Vector3(),fromQ:new Quaternion(),seen:new Vector3(),seenQ:new Quaternion(),
    compression:new Vector3(),hit:new Vector3(),crack:new Vector3(),incoming:new Vector3(),axis:new Vector3()};
}
const mute=()=>{};
const impactInterval=.070, carryTime=.16;
const vertical=new Vector3(0,1,0);
const sideways=new Quaternion(0,0,Math.SQRT1_2,Math.SQRT1_2);
const standard=type=>type==='paint-bottle'||type==='cola';
// Havok supplies the outward normal of this body. Positive relative
// speed along it means closing. A static surface has no incoming motion.
export function contactVelocity(out,b,p){
  return out.subVectors(p,b.com).cross(b.spin).negate().add(b.incoming);
}
// Ease toward full energy so a mug, a bottle and a jug still differ after
// the same fall instead of all reaching the ceiling.
export function impactEnergy(mass,speed){
  return clamp(1-Math.exp(-mass*speed*speed/45),.15,1);
}
export function simulation(L,play=mute,random=Math.random) {
  const pool=Array.from({length:capacity},body);
  const bars=new Float32Array(2), opening=new Float32Array(2);
  const s={L,pool,play,random,bars,clock:0,lag:0,budget:1,wash:-1,waveType:'paint-bottle',
    pitTarget:'bare',stairMode:'open',pop:0,stats:{sent:0,breaks:0,stepHits:0,clangs:0,washed:0,
      spilled:0,thrusts:0,rockets:0,sweeps:0,chips:0,splits:0,cracks:0,eggs:0,impacts:0},engine:null};
  const turn=new Quaternion(),inv=new Quaternion(), point=new Vector3(), force=new Vector3();
  let debt=0,serial=0,hue=0,stepping=false;
  function retire(b) {s.engine.remove(b); b.mode='idle'; if(stepping)b.changedAt=s.clock;}
  function spawn(type,x,y,z,color,role='loose') {
    let b=null,best=Infinity;
    for(const a of pool){
      if(stepping&&a.changedAt===s.clock)continue;
      if(a.mode==='idle'){b=a;break;}
      if(a.mode!=='free'||a.role==='pit'||a.role==='bowling'||a.broken) continue;
      if(!a.piece && (role==='piece'||a.v.lengthSq()>.015)) continue;
      const rank=!a.piece?3:a.v.lengthSq()<.001&&a.w.lengthSq()<.01?0:a.m.part?.wall?1:2;
      if(rank<best||rank===best&&a.serial<b.serial){b=a;best=rank;}
    }
    if(!b) return null;
    if(b.live) retire(b);
    if(stepping)b.changedAt=s.clock;
    b.type=type; b.m=matter[type]; b.mass=b.m.mass; b.material=b.m.material; b.piece=secondary(type);
    b.role=role; b.serial=++serial; b.mode='free'; b.age=0;
    b.color=color??(rainbow(type)?colors[hue++%6]:b.m.color);
    resetLiquid(b);
    b.chip=-1;b.seam=0;b.cut=0;b.part=-1;
    b.zone=sectionAt(L,x);b.entered=false;
    b.p.set(x,y,z); b.q.identity(); b.v.setScalar(0); b.w.setScalar(0);
    b.normal.setScalar(0);b.strike.setScalar(0);
    b.crack.setScalar(0); b.hit.copy(b.p); b.incoming.setScalar(0);
    // Some shells carry a flaw and go early, others reach the lawn.
    b.strength=.45+1.05*random();
    b.sloshAt=0;b.supported=false;
    b.sweepAfter=0;b.lastImpactTime=-Infinity; b.broken=false; b.impactSpeed=b.energy=0;
    // Every vessel keeps its own note from the first knock to the last.
    b.voice=.88+.26*random();b.rumble=0;
    b.hardest=b.boost=b.grown=0;b.placed=true;
    b.damage=b.impulse=b.breakAt=b.rocket=b.jet=b.wet=0;
    b.nextTrail=0; b.carry=false; b.unsealed=false; b.neckChecked=false; b.hitMaterial=''; b.squash=b.recoil=0; b.compression.set(0,-1,0); b.fill=.67+random()*.19;
    return b;
  }
  function launch(b) {
    b.placed=true;
    if(b.mode==='held')b.grown=1;
    b.zone=sectionAt(L,b.p.x);
    if(b.m.neck && b.zone===L.stairs && b.p.x<L.edge && b.p.z>=0 && b.p.z<=L.front){
      if(b.mode==='held' && b.v.lengthSq()<1.1 && b.p.y<=slope*b.p.z+b.m.half+.09){
        // A gentle set-down catches against the same stop as a wave.
        opening[1]=bars[1]=0;
        b.p.x=clamp(b.p.x,L.stairs.min+b.m.half+.01,L.stairs.max-b.m.half-.01);
        b.p.z=.075+b.m.r;
        b.p.y=slope*b.p.z+b.m.r*Math.hypot(1,slope)+.004;
        b.v.setScalar(0);b.w.setScalar(0);b.incoming.setScalar(0);b.q.copy(sideways);
        b.mode='row';b.side=1;b.sweepAfter=s.clock+.18;
        return;
      }
      if(b.mode!=='held'||b.p.y<=slope*b.p.z+b.m.half+.09){
        const yaw=(random()<.5?-1:1)*(6+6*random())*Math.PI/180;
        b.q.setFromAxisAngle(vertical,yaw).multiply(sideways);
      }
    }
    if(b.mode==='held' && b.p.z>=0 && Math.abs(b.p.x)<=L.edge)press(b.zone===L.pit?'leftBar':'rightBar');
    if(b.mode==='row'){
      // A row never lets go perfectly together. The stagger also separates
      // the knocks on the first steps.
      b.v.z-=.2*random();b.v.x+=.08*(random()-.5);
    }
    b.mode='free'; b.carry=b.p.z>-.03;
    s.engine.launch(b); s.stats.sent++;
  }
  function wave(side) {
    const i=side>0?1:0, type=s.waveType, m=matter[type];
    opening[i]=bars[i]=0;
    for(const b of pool) if(b.mode==='row' && b.side===side) retire(b);
    const count=type==='jug'?2:type==='egg-carton'?1:6;
    const roll=side>0 && m.neck>0;
    const zone=side>0?L.stairs:L.pit, span=zone.max-zone.min-.014;
    const cols=Math.min(count,Math.floor(span/((roll?m.half:m.r)*2+.008)));
    for(let j=0;j<count;j++){
      const row=Math.floor(j/cols), n=Math.min(cols,count-row*cols);
      const x=zone.mid+span*(((j%cols)+.5)/n-.5);
      const first=m.r+(roll ? .075 : .052);
      const z=first+row*(m.r*2+(roll ? .058 : .01));
      const stacked=row>0 && z>L.front-.044;
      const back=stacked?first:z;
      const b=spawn(type,x,slope*back+(roll?m.r:m.half)*(stacked?3.08:1)+.008,back,undefined,'wave');
      if(!b) break;
      b.mode='row'; b.side=side;
      if(roll) b.q.copy(sideways);
      else b.q.set(-.18,0,0,Math.sqrt(1-.18**2));
    }
  }
  function release(side,sweep=false){
    const i=side>0?1:0;
    if(opening[i]) return;
    opening[i]=1.1;
    if(sweep) s.stats.sweeps++;
    for(const b of pool) if(b.mode==='row' && b.side===side) launch(b);
  }
  function hand(i,p){
    s.engine.hand(i,p);
    if(!p) return;
    for(const b of pool) if(b.mode==='row' && s.clock>=b.sweepAfter && b.p.distanceToSquared(p)<(b.m.r+.066/L.size)**2)
      release(b.side,true);
  }
  function targets(role) {
    for(const b of pool) if(b.mode!=='idle'&&b.role===role) retire(b);
    const {mid,width}=L.stairs;
    if(role==='bowling'){
      if(s.stairMode==='bowling') for(let j=0;j<10;j++){
        const g=L.steps[(j%8)*2+1];
        const x=mid+(width-.36)*(((j*7)%10)/9-.5);
        const b=spawn('paint-bottle',x,g.y+.155,-g.near-tread/2,colors[j%6],role);
        if(b) s.engine.launch(b,true);
      }
    } else {
      s.pop=0;
      if(s.pitTarget==='balloons') for(let j=0;j<25;j++){
        const b=spawn('cluster',L.pit.mid+(j%5-2)*.189,-drop+.095,-aim+(Math.floor(j/5)-2)*.198,colors[j%6],role);
        if(b) s.engine.launch(b,true);
      }
      if(s.pitTarget==='tower') for(let tier=0;tier<3;tier++)for(let j=0;j<5-tier;j++){
        const b=spawn(tier===2?'paint-bottle':'mug',L.pit.mid+(j-2+tier*.5)*.165,
          -drop+tier*.178+(tier===2?.155:.089),-aim,colors[(tier+j)%6],role);
        if(b) s.engine.launch(b,true);
      }
    }
  }
  function press(key) {
    switch(key){
      case 'leftWave':wave(-1);break;
      case 'rightWave':wave(1);break;
      case 'leftBar':release(-1);break;
      case 'rightBar':release(1);break;
      case 'pit':s.pitTarget=pits[(pits.indexOf(s.pitTarget)+1)%4];targets('pit');break;
      case 'stairs':s.stairMode=s.stairMode==='open'?'bowling':'open';targets('bowling');break;
      case 'rinse':
        if(s.wash>=0) return;
        s.wash=0; s.stats.washed++; s.play('wash',point.set(0,0,-.45),.63);return;
    }
    play('wood',point.copy(L.handles[key]).sub(L.origin).divideScalar(L.size),.56);
  }
  function contact(b,other,p,impulse,normal) {
    if(impulse&&!b.piece&&!other.m&&other.material!=='hand'&&normal.y<-.7)b.supported=true;
    if(!impulse || b.broken || other.piece || other.material==='hand')return;
    // A falling vessel can graze the upper tier before the main blow.
    // Still collect a fast descent during the contact cooldown.
    if(s.clock-b.lastImpactTime<impactInterval &&
       (b.piece||b.incoming.y>=-3||other.material==='wood_ramp'))return;
    // A graze between co-falling props must not mask their floor strike.
    if(other.m && b.incoming.y< -4 && other.incoming.y< -4)return;
    if(other.material==='wood_ramp'){
      if(!b.piece && impulse>.5){b.lastImpactTime=s.clock;play('wood',p,.3);}
      return;
    }
    // Merge one manifold before charging damage. Use velocity along its
    // strongest normal, ignoring the large tangential velocity of a roll.
    if(impulse>b.peak){
      b.hit.copy(p);b.peak=impulse;b.hitMaterial=other.type==='cluster'?'cluster':other.material;
      b.normal.copy(normal);
      contactVelocity(b.strike,b,p);
      if(other.m)contactVelocity(force,other,p);
      else if(other.incoming)force.copy(other.incoming);
      else force.setScalar(0);
      b.normalSpeed=Math.max(0,b.strike.dot(normal)-force.dot(normal));
    }
    b.impulse+=impulse;
  }
  function rupture(b,nail=false) {
    if(b.broken||b.piece)return;
    b.broken=true;
    if(b.hitMaterial==='concrete'&&b.normal.y<-.7&&b.type!=='egg-carton'){
      // The solver reports a fast contact up to a step early. Close the
      // gap so the shell bursts on the stone, not just above it.
      const g=surface(L,b.hit.x,-b.hit.z), gap=g?clamp(b.hit.y-g.y,0,.08):0;
      b.p.y-=gap;b.hit.y-=gap;
    }
    const E=b.energy=impactEnergy(b.mass,b.impactSpeed);
    if(b.material==='balloon'){b.breakAt=s.clock+.033; b.squash=.27*E;}
    s.stats.breaks++;
    s.engine.remove(b);
    s.fx.impact(b,nail,E);
    const key=b.type==='melon'?'split':b.type==='egg-carton'?'egg':b.material==='balloon'?'pop':
      b.type==='mug'?'ceramic':'fracture';
    play(key,b.hit,.42+.56*Math.sqrt(E),(b.type==='jug'?.78:b.type==='marble-jar'?.93:1)*(.94+.12*random()));
    if(E>.45&&b.material!=='balloon')play('thud',b.hit,.94*E);
    if(b.type==='cola')play('fizz',b.hit,.89*E);

    if(b.type==='cluster')return;
    if(b.zone===L.pit && b.p.y<-drop+.56)popTargets(b.impactSpeed);
    if(!b.breakAt)fragment(b);
  }
  function popTargets(speed){
    if(s.pitTarget!=='balloons')return;
    for(const a of pool)if(a.type==='cluster' && a.live){
      a.hit.copy(a.p);a.hit.y=-drop;
      a.impactSpeed=speed*.4;rupture(a);
    }
  }
  function damage(b) {
    const mat=b.hitMaterial, impulseSpeed=b.impulse/b.mass;
    if(b.normalSpeed<.15 || impulseSpeed<.12 || b.p.z>.09 || b.broken)return;
    // Static stacks exert persistent impulses. Bound prop-on-prop damage
    // by transferred momentum so light contacts cannot break a heavy body.
    const speed=mat==='concrete'||mat==='nail'||mat==='steel_rail'
      ? Math.max(b.normalSpeed,impulseSpeed*.72)
      : Math.min(impulseSpeed,Math.max(b.normalSpeed,impulseSpeed*.65));
    // Do not double-charge a bounce. Only a fresh, destructive hit on
    // a fixed surface can override a lighter contact with another prop.
    if(s.clock-b.lastImpactTime<impactInterval){
      const threshold=standard(b.type)?6.3:b.m.strength*b.strength;
      if((mat!=='concrete'&&mat!=='nail')||speed<Math.max(3,threshold)||speed<=b.impactSpeed)return;
    }
    if(speed<.48 || b.incoming.distanceToSquared(b.v)<.08**2)return;
    // A yielding pad tears and spends some of the fall. The solver treats
    // it as solid for one step, so hand back what the latex cannot stop.
    if(mat==='cluster'&&!b.piece&&b.role!=='pit'&&b.incoming.y<-3){
      popTargets(-b.incoming.y);
      b.v.copy(b.incoming).multiplyScalar(.8);
      s.engine.velocity(b);
      return;
    }
    b.lastImpactTime=s.clock;
    if(b.piece){
      if(b.type==='fruit'){
        if(speed>.8)play('thud',b.hit,clamp(speed*.055,.07,.26),.75);
        return;
      }
      play('skitter',b.hit,clamp(.05*speed**1.25,.03,.32),(b.m.part?.whole?.78:b.material==='lid'?1.32:1.12)*(.85+.3*random()));
      // Keep the connected panel instead of adding secondary bodies
      // when the host is already missing its display deadline.
      if(b.m.part?.whole && b.age>.07 && speed>3.3 && s.budget>=.8)splitPanel(b);
      return;
    }
    const g=surface(L,b.p.x,-b.p.z);
    if(g?.id>=0)s.stats.stepHits++;
    s.stats.impacts++;
    point.subVectors(b.hit,b.p).applyQuaternion(inv.copy(b.q).invert());
    const neck=b.m.neck>0 && point.y>b.m.half*.32;
    if(mat==='steel_rail'){s.stats.clangs++;play('clang',b.hit,clamp(speed*.28,.2,.85));}
    if(b.rocket)return;
    b.impactSpeed=speed;
    const nail=mat==='nail', stress=speed*(neck?1.08:1)*(mat==='steel_rail'?1.08:mat==='cluster'?.4:1);
    // Wear weakens a shell. The blow that finishes it must still be about
    // as hard as any it has already survived.
    const telling=stress>=.95*b.hardest;
    b.hardest=Math.max(b.hardest,stress);
    const worn=()=>telling&&b.damage>=b.strength;
    if(b.type==='melon'){
      // A heavy rind bruises on a step and fails through a deep split.
      // A spike concentrates the load even on a short drop.
      if(stress>.85){
        b.crack.copy(point);
        b.damage+=.06*(stress-.55)**2;
      }
      if(nail||stress>=b.m.strength*b.strength||worn())rupture(b,nail);
      else play('thud',b.hit,clamp(speed*.22,.1,.7),.69);
      return;
    }
    if(b.material==='balloon'){
      // Tension builds on successive hard bounces. Small impacts store
      // elastic deformation without leaving permanent glass cracks.
      b.compression.copy(b.normal);
      b.damage+=.12*Math.max(0,stress-1.05)**2;
      if(nail||stress>=b.m.strength*b.strength||worn())rupture(b,nail);
      else{
        b.squash=Math.min(.21,stress*.086);
        b.recoil=Math.min(5,stress*2.4);
        play('slosh',b.hit,clamp(speed*.12,.07,.4),.84);
      }
      return;
    }
    if(b.type==='egg-carton'){
      // The fibre tray creases on a soft landing and opens under load.
      b.damage+=.16*Math.max(0,stress-.6);
      if(nail||stress>=b.m.strength*b.strength||worn())rupture(b,nail);
      else{
        b.squash=Math.min(.12,stress*.06);
        play('thud',b.hit,clamp(speed*.15,.06,.32),1.25);
      }
      return;
    }
    const bottle=standard(b.type);
    if(stress>.68){
      b.damage+=(.55+.9*random())*(bottle ? .028*stress*stress : .17*stress/b.m.strength);
      b.crack.copy(point);s.stats.cracks++;
    }
    const fatal=stress>=(bottle?6.3:b.m.strength*b.strength)||worn();
    const neckCrack=neck&&stress>.68&&!fatal&&g?.id>=2&&g.id<=13;
    const firstNeckCrack=b.type==='cola'&&neckCrack&&!b.neckChecked;
    if(firstNeckCrack)b.neckChecked=true;
    if(b.type==='cola'&&!b.unsealed&&(nail||(firstNeckCrack&&random()<.35))){
      play('snap',b.hit,.52,1.18);
      detach(b,0,0,true);
      b.unsealed=true; b.rocket=.55+random()*.4; s.stats.rockets++;
      play('fizz',b.hit,.72);s.fx.jet(b,true);
    }else if(fatal){
      rupture(b,nail);
    }else{
      // A deep, nonfatal crack sheds one section. The rest stays
      // connected until the next fatal impact, with its stopper intact.
      if(bottle && b.chip<0 && stress>1.3 && b.damage>.56*b.strength){
        chooseSeam(b);
        const index=2+b.cut*2+(cuts[b.cut]>0?1:0);
        if(detach(b,index,b.seam)){
          b.chip=index;s.stats.chips++;
          play('snap',b.hit,.47,neck?1.25:1.08-.22*b.fill);
          s.fx.breach(b,false,impactEnergy(b.mass,speed),true);
          s.engine.weigh(b);
        }
      }
      if(mat!=='steel_rail'){
        // Loudness follows the blow. A full bottle rings lower than an
        // empty one, the neck higher than the belly. Stone adds a thump.
        play('clink',b.hit,clamp(.16*speed**1.4,.05,.9),
          b.voice*(neck?1.2:1)*(1.22-.27*b.fill)*(b.type==='jug'?.71:1));
        if(speed>1.2&&mat==='concrete')play('knock',b.hit,clamp(.1*speed**1.4,.05,.5),b.voice*(b.type==='jug'?.7:.95));
      }
    }
  }
  function chooseSeam(b){
    b.cut=cutAt(b.crack.y/b.m.half);
    b.seam=Math.atan2(b.crack.x,b.crack.z);
  }
  function detach(b,index,angle=0,pop=false){
    const parent=b.m.part?.parent??b.type;
    const key=pieces[parent][index], part=matter[key].part;
    const a=spawn(key,b.p.x,b.p.y,b.p.z,part.color??b.color,'piece');
    if(!a)return false;
    a.zone=b.zone;a.part=index;
    a.q.copy(b.q).multiply(turn.setFromAxisAngle(vertical,angle));
    point.copy(part.pivot);
    if(b.piece)point.sub(b.m.part.pivot);
    point.applyQuaternion(a.q);
    a.p.add(point);
    // Inherit the solved velocity at the new centre, including the
    // offset between the bottle origin and its physical centre of mass.
    force.copy(b.localCOM).applyQuaternion(b.q);
    a.v.crossVectors(b.w,point.sub(force));
    a.w.copy(b.w);
    if(pop){
      a.v.add(b.v).addScaledVector(a.axis.set(0,1,0).applyQuaternion(b.q),5);
    }else{
      // Fracture absorbs much of the solver's rebound. Keep travel along
      // the striking surface, with only a small part of the parent's spin.
      a.v.multiplyScalar(.38).addScaledVector(b.v,.56);
      const normalSpeed=a.v.dot(b.normal);
      if(b.hitMaterial==='concrete'||b.hitMaterial==='nail'){
        // Predictive contacts can still be closing. Remove the blocked
        // motion either way and account for skidding on the hard face.
        a.v.addScaledVector(b.normal,-normalSpeed);
        const skid=Math.min(.53,.15*b.normalSpeed/Math.max(.01,a.v.length()));
        a.v.multiplyScalar(1-skid).addScaledVector(b.normal,.28*Math.min(0,normalSpeed));
      }else a.v.addScaledVector(b.normal,-.72*Math.min(0,normalSpeed));
      a.w.multiplyScalar(.46);
      // Hard ground throws light chips and the stopper a little way back
      // up. The heavy panels mostly topple where they broke.
      const light=index!==1, hop=Math.min(1.15,b.impactSpeed*(light?.04+.1*random():.01+.05*random()));
      a.v.addScaledVector(b.normal,-hop);
      if(!part.wall&&parent==='mug'){
        // The handle projects through the wall proxy at its attachments.
        // Let the lower joint peel away and tip onto the broad face.
        const hinge=a.axis.set(1,0,0).applyQuaternion(a.q);
        a.p.addScaledVector(hinge,.026);
        a.v.addScaledVector(hinge,.32);
        a.w.addScaledVector(hinge,5);
      }
      if(part.wall){
        const axis=a.axis.set(0,0,1).applyQuaternion(a.q);
        // Give cut faces space to separate without a second launch.
        // No two walls leave alike, or the pieces settle in a neat star.
        const release=b.piece?.04:(.13+Math.min(.54,b.impactSpeed*.073))*(.45+1.15*random());
        a.v.addScaledVector(axis,release);
        a.p.addScaledVector(axis,b.piece?.002:b.broken?.012:.042);
        if(index>1)a.v.addScaledVector(axis.set(0,1,0).applyQuaternion(a.q),index%2?.09:-.09);
        a.w.x+=random()*8-4;a.w.y+=random()*5-2.5;a.w.z+=random()*8-4;
      }
    }
    s.engine.launch(a);
    return true;
  }
  function splitPanel(b){
    // Only uncut panels can split. Reserve both slots before retirement.
    let slots=0;
    for(const a of pool)if(a!==b && a.changedAt!==s.clock && (a.mode==='idle'||a.live&&a.piece))slots++;
    if(slots<2)return;
    const part=b.m.part;
    point.subVectors(b.hit,b.p).applyQuaternion(inv.copy(b.q).invert()).add(part.pivot);
    const cut=cutAt(point.y/matter[part.parent].half);
    b.broken=true;
    detach(b,2+cut*2);detach(b,3+cut*2);
    play('snap',b.hit,.26,1.28);
    retire(b);s.stats.splits++;
  }
  function fragment(b) {
    if(b.type==='marble-jar'||b.type==='mug') s.marbles.spill(b,b.type==='mug'?18:216);
    if(pieces[b.type]){
      if(b.chip<0)chooseSeam(b);
      if(!b.unsealed)detach(b,0);
      for(let i=2+b.cut*2;i<=3+b.cut*2;i++)if(i!==b.chip)detach(b,i,b.seam);
      for(let i=1;i<6;i++)detach(b,1,b.seam+sector*i);
    }else if(b.type==='melon'){
      for(let j=0;j<wedges.length;j++){
        const a=spawn('fruit',b.p.x,b.p.y,b.p.z,b.color,'piece');
        if(!a)break;
        a.zone=b.zone;a.q.copy(b.q);a.part=j;
        point.copy(wedges[j].pivot).multiplyScalar(b.m.r).applyQuaternion(b.q);
        a.p.add(point);
        a.v.crossVectors(b.w,point).multiplyScalar(.35).addScaledVector(b.v,.57);
        a.v.addScaledVector(b.normal,-.83*a.v.dot(b.normal));
        a.v.addScaledVector(point,3+6*b.energy);
        a.w.copy(b.w).multiplyScalar(.42);
        s.engine.launch(a);
      }
    }
    retire(b);
  }
  function advance(b) {
    if(b.breakAt) {
      b.squash=.67*b.energy*clamp(2-(b.breakAt-s.clock)/.018);
      if(s.clock>=b.breakAt) fragment(b);
      return;
    }
    b.age+=tick;
    if(!b.piece){
      // Surface speed while touching, silent in the air.
      const speed=b.supported&&b.material!=='balloon'&&b.type!=='egg-carton'?Math.min(b.w.length()*b.m.r,b.v.length()*1.2):0;
      b.rumble+=(speed-b.rumble)*(speed>b.rumble?.3:.14);
    }
    if(b.material==='balloon'){
      // Damped spring, in the direction of the last contact.
      b.recoil-=(1150*b.squash+18*b.recoil)*tick;
      b.squash+=b.recoil*tick;
    }else b.squash*=.82;
    if(b.liquid){
      slosh(b,tick);
      reactLiquid(b,tick,s.engine);
    }
    if(b.p.y<-drop-1){retire(b);return;}
    // Only the left spring plank supplies carry across the blind strip.
    // The stair lane has no launch velocity or downhill correction.
    if(b.carry && b.p.z<.03){
      b.carry=false;
      if(b.zone===L.pit){
        // The stacked tower needs a truer throw than the wide pads.
        const spread=s.pitTarget==='tower'?.03:.11;
        b.boost=carryTime;b.reach=aim+(random()*2-1)*spread;
      }
    }
    if(b.boost>0){
      // Build the throw over a short push. A one-tick change of speed
      // reads as an invisible shove.
      const t=(b.v.y+Math.sqrt(b.v.y*b.v.y+19.62*Math.max(.1,b.p.y+drop)))/9.81;
      const need=Math.min(b.v.z,-(b.reach+b.p.z)/t);
      b.v.z+=(need-b.v.z)*Math.min(1,tick/b.boost);
      b.boost-=tick;
      s.engine.velocity(b);
    }
    if(b.impulse)damage(b);
    if(b.broken) return;
    if(b.liquid){
      const pitch=(b.type==='jug'?.71:1.08)*(1.19-.29*b.fill);
      if(b.ripple>.31 && b.age>b.sloshAt && b.rateX*b.rateX+b.rateZ*b.rateZ>12){
        play('slosh',b.p,.22*b.ripple,pitch);
        b.sloshAt=b.age+.48;
      }
    }
    if(b.rocket>0){
      b.axis.set(0,1,0).applyQuaternion(b.q);
      point.copy(b.p).addScaledVector(b.axis,b.m.half);
      point.x+=.016;point.z+=.01;
      force.copy(b.axis).multiplyScalar(-b.mass*14*tick);
      s.engine.impulse(b,point,force);s.stats.thrusts++;
      if((b.jet-=tick)<=0){s.fx.jet(b);b.jet=.014;}
      if((b.rocket-=tick)<=0){b.hit.copy(b.p);b.normal.copy(b.axis);b.strike.copy(b.v);rupture(b);return;}
    }
    const g=surface(L,b.p.x,-b.p.z);
    if(g&&b.p.y-g.y<b.m.half+.026 && b.v.lengthSq()>.02){
      if(b.wet<=0){b.ink=s.fx.pigment(b.p.x,b.p.z,g);if(b.ink)b.wet=.48;}
      else {b.wet-=tick;if(b.age>=b.nextTrail){s.fx.trail(b.p.x,b.p.z,g,b.ink);b.nextTrail=b.age+.025;}}
    }
  }
  function step() {
    s.clock+=tick;
    for(let j=0;j<2;j++){
      bars[j]=clamp(bars[j]+(opening[j]?1:-1)*tick*14);
      opening[j]=Math.max(0,opening[j]-tick);
    }
    s.pop=clamp(s.pop+tick*4);
    for(const b of pool) if(b.live){
      b.from.copy(b.p);b.fromQ.copy(b.q);b.placed=false;
      b.supported=false;b.peak=b.impulse=b.normalSpeed=0;
      b.incoming.copy(b.v);b.spin.copy(b.w);
      b.com.copy(b.localCOM).applyQuaternion(b.q).add(b.p);
    }
    s.engine.step(bars,s.pitTarget==='nails'?s.pop:0);
    // A fracture may fill a slot ahead of the iterator. New bodies
    // cannot advance or be reclaimed until the next solver step.
    stepping=true;
    for(const b of pool){
      if(b.changedAt===s.clock)continue;
      if(b.live||b.mode==='free'&&b.breakAt)advance(b);
      else if(b.mode==='row'&&b.liquid&&b.sweepAfter)slosh(b,tick);
    }
    stepping=false;
    s.fx.update(tick);

    if(s.wash>=0 && (s.wash+=tick)>1.25){
      s.wash=-1;
      for(const b of pool)if(b.mode==='free') retire(b);
      s.marbles.clear();s.fx.clear();targets('pit');targets('bowling');
    }
  }
  // Draw between the last two solver states. 120 Hz steps on a 72 or 90 Hz
  // display otherwise alternate short and long moves. Solver poses are
  // never written back. A fresh or handled body shows its actual pose.
  function present(dt){
    s.lag=clamp(tick-debt,0,tick);
    const t=1-s.lag/tick;
    for(const b of pool)if(b.grown>0)b.grown=Math.max(0,b.grown-dt*5);
    for(const b of pool)if(b.live&&!b.placed){
      b.seen.lerpVectors(b.from,b.p,t);b.seenQ.slerpQuaternions(b.fromQ,b.q,t);
    }
  }
  function update(dt){
    const delta=Math.min(6*tick,dt);
    debt+=delta;
    while(debt+1e-10>=tick){debt-=tick;step();}
    present(dt);
    // Independent 180 Hz accumulator: two steps per 90 Hz frame.
    if(s.marbles.count)s.marbles.update(delta);
  }
  s.fx=debrisField(s);s.marbles=marbles(s);
  return Object.assign(s,{spawn,launch,retire,update,press,hand,
    init(H){s.engine=physics(H,L,pool,contact);},
    dispose(){s.engine?.dispose();s.engine=null;s.fx.clear();s.marbles.clear();}});
}
