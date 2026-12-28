import { Vector3, Quaternion } from 'three';
import { aim, clamp, colors, drop, far, pits, slope, surface, tread } from './layout.js';
import { matter, rainbow, secondary } from './palette.js';
import { capacity, physics, tick } from './physics.js';
import { marbles } from './marbles-sim.js';
import { debrisField } from './debris.js';

function body(){
  return {mode:'idle',p:new Vector3(),q:new Quaternion(),v:new Vector3(),w:new Vector3(),
    hit:new Vector3(),crack:new Vector3(),incoming:new Vector3(),axis:new Vector3()};
}
const mute=()=>{};
export function simulation(L,play=mute,random=Math.random) {
  const pool=Array.from({length:capacity},body);
  const bars=new Float32Array(2), opening=new Float32Array(2);
  const s={L,pool,play,random,bars,clock:0,budget:1,slow:false,speed:1,wash:-1,waveType:'paint-bottle',
    pitTarget:'bare',stairMode:'open',pop:0,stats:{sent:0,breaks:0,stepHits:0,clangs:0,washed:0,
      spilled:0,thrusts:0,rockets:0,sweeps:0,cracks:0,eggs:0,impacts:0},engine:null};
  const inv=new Quaternion(), point=new Vector3(), force=new Vector3();
  let debt=0,serial=0,hue=0;
  function retire(b) {s.engine.remove(b); b.mode='idle';}
  function spawn(type,x,y,z,color,role='loose') {
    let b=null;
    for(const a of pool){
      if(a.mode==='idle'){b=a;break;}
      if(a.mode!=='free'||a.role==='pit'||a.role==='bowling'||a.breakAt) continue;
      if(!a.piece && (role==='piece'||a.v.lengthSq()>.015)) continue;
      if(!b||a.piece&&!b.piece||a.piece===b.piece&&a.serial<b.serial) b=a;
    }
    if(!b) return null;
    if(b.live) retire(b);
    b.type=type; b.m=matter[type]; b.material=b.m.material; b.piece=secondary(type);
    b.role=role; b.serial=++serial; b.mode='free'; b.age=0;
    b.color=color??(rainbow(type)?colors[hue++%6]:b.m.color);
    b.p.set(x,y,z); b.q.identity(); b.v.setScalar(0); b.w.setScalar(0);
    b.crack.setScalar(0); b.hit.copy(b.p); b.incoming.setScalar(0);
    b.strength=b.m.strength*(.68+.77*random()); b.damage=b.impulse=b.breakAt=b.rocket=b.jet=b.wet=0;
    b.nextTrail=0; b.carry=false; b.unsealed=false; b.hitMaterial=''; b.squash=0; b.fill=.67+random()*.19;
    return b;
  }
  function launch(b) {
    b.mode='free'; b.carry=b.p.z>-.03;
    s.engine.launch(b); s.stats.sent++;
  }
  function wave(side) {
    const i=side>0?1:0, type=s.waveType, m=matter[type];
    opening[i]=bars[i]=0;
    for(const b of pool) if(b.mode==='row' && b.side===side) retire(b);
    const count=type==='jug'?2:type==='egg-carton'?1:6;
    const roll=side>0 && (type==='paint-bottle'||type==='cola');
    const cols=Math.min(count,Math.floor((L.lane-.06)/((roll?m.half:m.r)*2+.008)));
    for(let j=0;j<count;j++){
      const row=Math.floor(j/cols), n=Math.min(cols,count-row*cols);
      const x=side*(.03+(L.lane-.06)*((j%cols)+.5)/n);
      const z=Math.min(L.front-.044,.052+m.r+row*(m.r*2+.01));
      const stacked=row>0 && z<.052+m.r*3;
      const back=stacked?.052+m.r:z;
      const b=spawn(type,x,slope*back+(roll?m.r:m.half)*(stacked?3.08:1)+.008,back,undefined,'wave');
      if(!b) break;
      b.mode='row'; b.side=side;
      if(roll) b.q.set(0,0,.70710678,.70710678);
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
    for(const b of pool) if(b.mode==='row' && b.p.distanceToSquared(p)<(b.m.r+.066/L.size)**2)
      release(b.side,true);
  }
  function targets(role) {
    for(const b of pool) if(b.mode!=='idle'&&b.role===role) retire(b);
    const mid=L.lane/2;
    if(role==='bowling'){
      if(s.stairMode==='bowling') for(let j=0;j<10;j++){
        const g=L.steps[(j%8)*2+1], x=mid+(j>=8?.232:j<2?-.145:.11*Math.sin(j*3.7));
        const b=spawn('paint-bottle',x,g.y+.155,-g.near-tread/2,colors[j%6],role);
        if(b) s.engine.launch(b,true);
      }
    } else {
      s.pop=0;
      if(s.pitTarget==='balloons') for(let j=0;j<25;j++){
        const b=spawn('cluster',-mid+(j%5-2)*.198,-drop+.095,-aim+(Math.floor(j/5)-2)*.198,colors[j%6],role);
        if(b) s.engine.launch(b,true);
      }
      if(s.pitTarget==='tower') for(let tier=0;tier<3;tier++)for(let j=0;j<5-tier;j++){
        const b=spawn(tier===2?'paint-bottle':'mug',-mid+(j-2+tier*.5)*.165,
          -drop+tier*.178+(tier===2?.155:.089),-aim,colors[(tier+j)%6],role);
        if(b) s.engine.launch(b,true);
      }
    }
  }
  function press(key) {
    switch(key){
      case 'slow':s.slow=!s.slow;break;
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
  function contact(b,other,p,impulse) {
    if(!impulse || b.breakAt || other.material==='hand') return;
    if(other.material==='wood_ramp') {if(impulse>.5) play('wood',p,.3);return;}
    if(impulse>b.peak){b.hit.copy(p);b.peak=impulse;b.hitMaterial=other.material;}
    b.impulse+=impulse;
  }
  function rupture(b,nail=false) {
    if(b.breakAt) return;
    b.breakAt=s.clock+.033; b.squash=.27; s.stats.breaks++;
    s.engine.remove(b);
    s.fx.impact(b,nail);
    const key=b.type==='melon'?'split':b.type==='egg-carton'?'egg':b.material==='balloon'?'pop':
      b.type==='mug'?'ceramic':'fracture';
    play(key,b.hit,.98,b.type==='jug'?.74:1);
    play('thud',b.hit,clamp(b.m.mass*.35,.32,.94));
    if(b.type==='cola') play('fizz',b.hit,.89);
    else if(b.type!=='mug'&&b.type!=='marble-jar')play('splash',b.hit,.7);
    if(b.type==='cluster') return;
    if(s.pitTarget==='balloons' && b.p.x<0 && b.p.y<-drop+.56){
      for(const a of pool) if(a.type==='cluster' && a.live) {
        a.hit.copy(a.p); a.hit.y=-drop; rupture(a);
      }
    }
  }
  function damage(b) {
    const speed=b.impulse/b.m.mass, mat=b.hitMaterial;
    // Persistent manifolds include the static weight of stacked targets.
    // Only charge fatigue when the body actually gains or loses momentum.
    if(speed<.19||b.p.z>.09||b.incoming.distanceToSquared(b.v)<.08**2) return;
    const g=surface(L,b.p.x,-b.p.z);
    if(g?.id>=0) s.stats.stepHits++;
    s.stats.impacts++;
    point.subVectors(b.hit,b.p).applyQuaternion(inv.copy(b.q).invert());
    const neck=point.y>b.m.half*.32;
    if(mat==='steel_rail'){s.stats.clangs++;play('clang',b.hit,clamp(speed*.38,.32,.95));}
    else play(b.piece?'skitter':'clink',b.hit,clamp(speed*.29,.17,.87),
      (neck?1.27:.9)*(1.22-.27*b.fill)*(b.type==='jug'?.71:1));
    if(b.piece||b.rocket) return;
    const nail=mat==='nail';
    if(nail && b.material==='balloon'){rupture(b,true);return;}
    const stress=speed*(neck?1.15:1)*(mat==='steel_rail'?1.23:1);
    if(stress>.58) {
      b.damage+=stress*(b.type==='paint-bottle'?.095:.17);
      b.crack.copy(point);s.stats.cracks++;
    }
    const fatal=stress+b.damage>=b.strength;
    if(b.type==='cola'&&!b.unsealed&&(nail||(!fatal&&g?.id>=0&&(neck||b.damage>.44)))){
      b.unsealed=true; b.rocket=.6+random()*.6; s.stats.rockets++;
      play('fizz',b.hit,.92);s.fx.jet(b,true);
    } else if(fatal||mat==='balloon' && b.role!=='pit' && b.incoming.y<-3) rupture(b,nail);
    else b.squash=Math.min(.29,stress*.085);
  }
  function fragment(b) {
    if(b.type==='marble-jar'||b.type==='mug') s.marbles.spill(b,b.type==='mug'?18:216);
    if(b.material==='glass'||b.type==='mug'||b.type==='melon'){
      const cut=b.type==='melon'?'fruit':b.type==='mug'?'china':null;
      for(let j=0;j<(cut?3:2);j++){
        const a=spawn(cut??(j?'neck':'base'),b.p.x,b.p.y,b.p.z,b.color,'piece');
        if(!a) break;
        a.q.copy(b.q); a.axis.set(0,1,0).applyQuaternion(a.q);
        if(!cut) a.p.addScaledVector(a.axis,(j?1:-1)*(b.m.half-a.m.half));
        else {a.p.x+=.087*(j-1);a.p.y+=j===1?.094:0;}
        a.part=j;
        a.v.copy(b.v);a.v.x+=random()*2-1; a.v.y+=.4+random();a.v.z+=random()-.5;
        a.w.copy(b.w);a.w.x+=random()*7-3; a.w.z+=random()*9-4;
        s.engine.launch(a);
      }
    }
    retire(b);
  }
  function advance(b) {
    if(b.breakAt) {
      b.squash=.67*clamp(2-(b.breakAt-s.clock)/.018);
      if(s.clock>=b.breakAt) fragment(b);
      return;
    }
    b.age+=tick; b.squash*=.82;
    if(b.p.y<-drop-1||Math.abs(b.p.x)>L.lane+1||b.p.z>L.front+.55||b.p.z<-far-.5){retire(b);return;}
    // Only the left spring plank supplies carry across the blind strip.
    // The stair lane has no launch velocity or downhill correction.
    if(b.carry && b.p.z<.012){
      b.carry=false;
      if(b.p.x<0){
        const t=(b.v.y+Math.sqrt(b.v.y*b.v.y+19.62*Math.max(.1,b.p.y+drop)))/9.81;
        b.v.z=Math.min(b.v.z,-(aim+b.p.z)/t);
        s.engine.velocity(b);
      }
    }
    if(b.impulse) damage(b);
    if(b.breakAt) return;
    if(b.rocket>0){
      b.axis.set(0,1,0).applyQuaternion(b.q);
      point.copy(b.p).addScaledVector(b.axis,b.m.half);
      point.x+=.016;point.z+=.01;
      force.copy(b.axis).multiplyScalar(-b.m.mass*21*tick);
      s.engine.impulse(b,point,force);s.stats.thrusts++;
      if((b.jet-=tick)<=0){s.fx.jet(b);b.jet=.014;}
      if((b.rocket-=tick)<=0){b.hit.copy(b.p);rupture(b);}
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
    for(const b of pool) if(b.live) {b.peak=b.impulse=0;b.incoming.copy(b.v);}
    s.engine.step(bars,s.pitTarget==='nails'?s.pop:0);
    for(const b of pool) if(b.live||b.mode==='free'&&b.breakAt) advance(b);
    s.fx.update(tick);

    if(s.wash>=0 && (s.wash+=tick)>1.25){
      s.wash=-1;
      for(const b of pool)if(b.mode==='free') retire(b);
      s.marbles.clear();s.fx.clear();targets('pit');targets('bowling');
    }
  }
  function update(dt){
    s.speed+=((s.slow?.2:1)-s.speed)*(1-Math.exp(-dt*11));
    const delta=Math.min(6*tick,dt*s.speed);
    debt+=delta;
    while(debt+1e-10>=tick){debt-=tick;step();}
    // Independent 180 Hz accumulator: two steps per 90 Hz frame.
    if(s.marbles.count)s.marbles.update(delta);
  }
  s.fx=debrisField(s);s.marbles=marbles(s);
  return Object.assign(s,{spawn,launch,retire,update,press,hand,
    init(H){s.engine=physics(H,L,pool,contact);},
    dispose(){s.engine?.dispose();s.engine=null;s.fx.clear();s.marbles.clear();}});
}
