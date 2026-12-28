import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Quaternion, Raycaster, Vector3 } from 'three';
import { OneHandGrabbable, PokeInteractable, RayInteractable } from '@iwsdk/core';
import game from '../src/games/drop-smash/game.js';
import { colors, controls, count, far, landingY, near, plan, project, stock, surface, tread } from '../src/games/drop-smash/layout.js';
import { loadHavok, capacity, tick } from '../src/games/drop-smash/physics.js';
import { matter, pieces } from '../src/games/drop-smash/palette.js';
import { instances } from '../src/games/drop-smash/optics.js';
import { liquidView } from '../src/games/drop-smash/liquids.js';
import { dry } from '../src/games/drop-smash/debris.js';
import { linger, simulation, top } from '../src/games/drop-smash/dynamics.js';
import { slosh, fillLevel, volumeTable } from '../src/games/drop-smash/slosh.js';
import { stage } from '../src/games/drop-smash/stage.js';
import { machinery } from '../src/games/drop-smash/machinery.js';
import { voiceCount, rollVoices, delayBetween, courtyardSound } from '../src/games/drop-smash/audio.js';
import { marbleLimit, marbleRadius, packed, perJar } from '../src/games/drop-smash/marbles-sim.js';

const H=await loadHavok();
const kinds=[...new Set(stock)];
function layout(width=1.4,height=1.62,centre=1.38) {
  return plan({PW:width,PH:width*.6,glassZ:-.018,space:{floorY:-centre},
    eye:new Vector3(0,height-centre,.79-.018)});
}
function rig(t,seed=17131,L=layout()) {
  const s=simulation(L,undefined,()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
  s.init(H);
  t.after(()=>s.dispose());return s;
}
function run(s,seconds,each) {for(let i=0;i<Math.round(seconds*120);i++){s.update(tick);each?.();}}
function send(s,type,x=0,fate){
  const b=s.spawn(type,x,.3,.12);
  if(fate!==undefined)b.fate=fate;
  s.perch(b,x,.12,.05);
  return b;
}
function create(world){
  const group=new Group(),head=new Group();
  head.position.set(0,.24,.772);
  const app=game.create({group,world,head,PW:1.4,PH:.84,room:{glassZ:-.018,setPortal(open){assert.equal(open,false);}},
    space:()=>({floorY:-1.38})});
  function frame(h=null,n=1){for(let i=0;i<n;i++)app.update(1/72,i/72,[],h?[h]:[]);}
  return {app,group,head,frame,state:app.state};
}
const hand=(p,extra={})=>({id:'right',x:p[0],y:p[1],z:p[2],...extra});
const open=p=>hand(p,{hand:true,shape:{tip:new Vector3(...p),palm:new Vector3(...p),curl:0,pinch:0}});
const pinch=p=>{const h=open(p);h.shape.pinch=1;return h;};

test('private WASM worlds release all Havok resources after re-entry',()=>{
  const before=H.HP_GetStatistics()[1];
  for(let i=0;i<3;i++){
    const s=simulation(layout());s.init(H);
    send(s,'jug',0,2);run(s,2);
    assert.equal(H.HP_GetStatistics()[1][4],before[4]+1);
    assert.equal(s.stats.breaks,1);
    s.dispose();s.dispose();
    assert.deepEqual(H.HP_GetStatistics()[1],before);
  }
});
test('all batches exist before ready, and late or repeated exit is safe',async()=>{
  const early=create();early.app.dispose();await early.app.ready;
  assert.equal(early.state.view.ready,false);
  const {app,state,group,frame}=create();
  let total=0,freed=0;
  group.traverse(o=>{if(o.isInstancedMesh){total++;o.addEventListener('dispose',()=>freed++);}});
  frame();await app.ready;
  assert.equal(state.motion.clock,0);
  for(const key of controls){frame(open(state.targets[key]));frame(null,20);}
  frame(null,500);
  assert.ok(state.stats.breaks);
  const mask=group.getObjectByName('Staircase opening');
  assert.equal(mask.material.stencilWriteMask,128);
  assert.equal(mask.renderOrder,-90);
  let after=0;group.traverse(o=>{if(o.isInstancedMesh)after++;});
  assert.equal(after,total);
  app.dispose();app.dispose();assert.equal(freed,total);
});

test('the wall splits 50/50, one scale everywhere and a narrow flight at every size',()=>{
  for(const width of [.8,1.1,1.4,1.85,2.8])for(const height of [1,1.3,1.62]){
    const L=layout(width,height);
    // Opening and rack share the unit equally, on the wall.
    assert.ok(L.unit<=width/2+1e-9);
    assert.ok(L.origin.x-L.half*L.size>=L.left-1e-9&&L.origin.x+L.half*L.size<=L.unit+1e-9);
    assert.ok(L.max-L.min<.93,'narrow');
    assert.ok(L.max-L.min>.6,'a bottle still fits across');
    for(const p of L.slots)assert.ok(p.x<0&&p.x>-L.unit);
    // Same uniform scale on the dock and in the flight.
    for(const m of [L.dock,L.matrix]){
      const v=new Vector3().setFromMatrixScale(m);
      for(const k of v.toArray())assert.ok(Math.abs(k-L.size)<1e-9);
    }
    const pitch=L.handles.red.x-L.handles.yellow.x;
    assert.ok(pitch>2.3*L.pad);
    // The home ring sits at the wall's right edge, clear of every target.
    const ringX=width/2+.045,ringY=Math.min(1.4,Math.max(.85,1.38))-1.38;
    for(const [key,p] of Object.entries(L.handles))
      assert.ok(Math.hypot(p.x-ringX,p.y-ringY)>.22+1.15*L.pad,key+width+height);
  }
  const L=layout();
  assert.equal(L.steps.length,16);
  assert.equal(surface(L,.01),L.steps[0]);assert.equal(surface(L,near+.1),L.landing);assert.equal(surface(L,far+.1),null);
});

test('every step edge and the landing are seen over the ledge from both eyes',()=>{
  for(const width of [1.1,1.8])for(const height of [1.06,1.62]){
    const L=layout(width,height), root=new Group(), court=new Group(),dock=new Group();
    court.matrixAutoUpdate=dock.matrixAutoUpdate=false;court.matrix.copy(L.matrix);dock.matrix.copy(L.dock);
    root.add(court,dock);
    const s=simulation(L);s.pressed={};
    stage(root,court,s);machinery(root,dock,s)();root.updateMatrixWorld(true);
    const ray=new Raycaster();
    for(const x of [.35*L.origin.x,L.origin.x])for(const eyes of [-.033,.033]){
      const eye=new Vector3(x+eyes,L.eye.y,L.glassZ+.85);
      let last=-Infinity;
      for(const g of [...L.steps,L.landing]){
        const d=g===L.landing?near+.8:g.far-.013, p=project(L,eye,0,g.y,d);
        assert.ok(p.x>L.left&&p.x<L.unit&&p.y>L.bottom&&p.y<L.top);
        assert.ok(p.y>last);last=p.y;
        const target=new Vector3(0,g.y,-d).applyMatrix4(L.matrix);
        ray.set(eye,target.clone().sub(eye).normalize());
        const blocker=ray.intersectObjects(root.children).find(a=>a.object.name!=='Staircase opening'
          &&a.distance<target.distanceTo(eye)-.006);
        assert.ok(!blocker,JSON.stringify({width,height,x,d,name:blocker?.object.name}));
      }
    }
  }
});

test('liquid height follows volume and a sloshing bottle settles',t=>{
  const cylinder=volumeTable([[1,-1],[1,1]]);
  for(const fill of [.12,.4,.67,.82]){
    for(const y of [-1,1])assert.ok(Math.abs((fillLevel(cylinder,y,fill)+1)/2-fill)<.02);
    const x=fillLevel(cylinder,0,fill);
    const fraction=.5+(x*Math.sqrt(1-x*x)+Math.asin(x))/Math.PI;
    assert.ok(Math.abs(fraction-fill)<.02);
  }
  const s=rig(t);
  for(const type of ['jug','paint-bottle','cola']){
    const b=s.spawn(type,0,.14,.15);
    b.v.set(.65,1,-.5);slosh(b,tick);
    assert.ok(b.tiltX>0&&b.tiltZ<0&&b.ripple>.2);
    b.incoming.copy(b.v);
    for(let i=0;i<600;i++)slosh(b,tick);
    assert.ok(Math.hypot(b.tiltX,b.tiltZ,b.ripple)<.002);
    s.retire(b);
  }
});

test('every prop goes down the whole flight at a walking pace and never runs away',t=>{
  for(const type of kinds)for(const seed of [1,22,333,4444,55555,666]){
    const s=rig(t,seed),b=send(s,type,0,Infinity);
    let reached=0,last=0;
    run(s,9,()=>{
      if(reached||b.mode!=='free')return;
      const speed=-b.v.z;
      assert.ok(speed<=top+.35,type+' '+speed);
      assert.ok(b.v.length()<4.2,type+' '+b.v.length());
      // No kick: downhill speed never jumps within one step of the solver.
      if(last&&b.entered)assert.ok(speed-last<.8,type+' kick '+(speed-last));
      last=speed;
      if(-b.p.z>near)reached=s.clock;
    });
    assert.ok(reached>2.8&&reached<8.5,type+' '+seed+' '+reached);
    assert.equal(s.stats.breaks,0);
    assert.ok(s.stats.stepHits>=9);
  }
});

test('glass, mugs, melons and balloons break on the step they are fated to',t=>{
  for(const type of kinds)if(type!=='cola')for(const fate of [3,7,11]){
    const s=rig(t,fate*991),b=send(s,type,0,fate),serial=b.serial;
    let at=-1;
    run(s,7,()=>{if(at<0&&s.stats.breaks)at=b.strikes;});
    assert.ok(at>=fate&&at<=fate+3,type+' fate '+fate+' broke at '+at);
    assert.equal(s.stats.breaks,1);
    assert.ok(!s.pool.some(a=>a.live&&a.serial===serial));
  }
});

test('most breakables smash on the way down, a few survive to keep it exciting',t=>{
  const s=rig(t,77);
  let sent=0,whole=0;
  for(let i=0;i<400;i++){
    const b=s.spawn('paint-bottle',0,.3,.1);
    sent++;if(b.fate===Infinity)whole++;else assert.ok(b.fate>=2&&b.fate<=14);
    s.retire(b);
  }
  assert.ok(whole/sent>.01&&whole/sent<.13,String(whole/sent));
});

test('a hard throw breaks at once whatever the fate',t=>{
  const s=rig(t),b=s.spawn('paint-bottle',0,.6,-.4);
  b.fate=Infinity;b.entered=true;b.v.set(0,-3.4,-1);s.launch(b);
  run(s,.5);
  assert.equal(s.stats.breaks,1);
});

test('broken glass is small pieces, slow, contained, and gone after a while',t=>{
  for(const type of ['paint-bottle','jug','marble-jar','mug']){
    for(const key of pieces[type]){
      const {name,size}=matter[key].part;
      if(name.startsWith('shard'))assert.ok(Math.max(size.x,size.y,size.z)<.12,key+' '+size.toArray());
    }
    const s=rig(t),born=new Map(),parts=new Set();
    send(s,type,0,3);
    run(s,4,()=>{for(const a of s.pool)if(a.live&&a.piece){
      parts.add(a.type);
      if(!born.has(a.serial))born.set(a.serial,a.p.z);
      assert.ok(Math.hypot(a.v.x,a.v.z)<2.4,type+' '+a.type);
      assert.ok(a.p.x>=s.L.min&&a.p.x<=s.L.max&&a.p.y>landingY-.05&&-a.p.z<far);
    }});
    assert.equal(parts.size,pieces[type].length);
    // Pieces come to rest within a few steps of the break.
    for(const a of s.pool)if(a.live&&a.piece){
      assert.ok(a.v.length()<.35,type+' still moving '+a.type+a.v.length());
      assert.ok(born.get(a.serial)-a.p.z<6*tread);
    }
    run(s,linger.piece+3);
    assert.equal(s.pool.filter(a=>a.mode!=='idle').length,0);
  }
});

test('a cola never shatters or flies: it pops once, foams, empties and rolls on',t=>{
  for(const seed of [3,14,159]){
    const s=rig(t,seed),b=send(s,'cola');
    let fastest=0,foam=0,wet=1;
    run(s,8,()=>{
      if(b.mode!=='free')return;
      fastest=Math.max(fastest,Math.hypot(b.v.x,b.v.z));wet=Math.min(wet,b.fill);
      foam=Math.max(foam,s.fx.foam.life.filter(x=>x>0).length);
    });
    assert.equal(s.stats.breaks,0);assert.equal(s.stats.popped,1);
    assert.ok(b.unsealed&&wet<.2&&foam>5);
    assert.ok(fastest<2.6,String(fastest));
    assert.equal(s.pool.filter(a=>a.live&&a.type==='cola-closure').length,1);
    assert.ok(-b.p.z>near);
  }
});

test('spilled marbles keep the size they had in the jar and patter down at a walk',t=>{
  const m=matter['marble-jar'],p=new Vector3();
  for(let i=0;i<perJar;i++){
    packed(p,i,m);
    assert.ok(Math.hypot(p.x,p.z)+marbleRadius<m.r+.002&&Math.abs(p.y)<m.half);
  }
  const s=rig(t);send(s,'marble-jar',0,3);
  let peak=0,furthest=0;
  run(s,7,()=>{const {count:n,vel,pos,life}=s.marbles;for(let i=0;i<n;i++)if(life[i]>0){
    const run=Math.hypot(vel[3*i],vel[3*i+2]);
    peak=Math.max(peak,run);furthest=Math.max(furthest,-pos[3*i+2]);
    assert.ok(pos[3*i+1]>=surface(s.L,-pos[3*i+2]).y+marbleRadius-1e-5);
    assert.ok(pos[3*i]>=s.L.min&&pos[3*i]<=s.L.max);
  }});
  assert.equal(s.stats.spilled,perJar);
  assert.ok(peak<=1.75,String(peak));
  assert.ok(furthest>near,'some reach the landing');
  run(s,8);
  assert.equal(s.marbles.count,0,'and they are cleared away');
});

test('three jars, five bottles and a melon stay inside the pools and the lane',t=>{
  const s=rig(t);
  for(let round=0;round<3;round++){
    send(s,'marble-jar',.1*round-.1);run(s,.5);
    for(const key of controls){s.press(key);run(s,.35);}
    send(s,'melon');run(s,1.2);
  }
  assert.ok(s.marbles.count<=marbleLimit);
  run(s,2,()=>{for(const a of s.pool)if(a.live&&a.entered)
    assert.ok(a.p.x>s.L.min&&a.p.x<s.L.max&&-a.p.z<far&&a.p.y>landingY-.1);});
  assert.ok(s.pool.filter(a=>a.live).length<=capacity);
  assert.ok(s.stats.breaks>=10);
});

test('puddles stay on their tread, hold their slot, run down and dry up',t=>{
  const s=rig(t),court=new Group(),draw=liquidView(court,s,instances);
  const films=court.getObjectByName('Wet spills'),g=s.L.steps[4],z=-g.near-.12;
  assert.equal(films.material.depthWrite,false);
  for(let i=0;i<4;i++)s.fx.puddle(0,z,0xff0000,.2,0,.3);
  assert.equal(s.fx.marks.filter(a=>a.active).length,1);
  const m=s.fx.marks[0];
  assert.ok(m.r<=.24&&m.rz<=.49*tread);
  assert.ok(s.fx.flows.some(a=>a.active));
  draw();
  const at=films.instanceMatrix.array.slice(12,15);
  run(s,2.5);draw();
  assert.deepEqual(films.instanceMatrix.array.slice(12,15),at);
  assert.ok(s.fx.marks.some(a=>a.active&&a.g.id>4),'it reached the next steps');
  run(s,dry.paint+dry.fade+3);draw();
  assert.equal(films.count,0);
});

test('a prop set on the ledge waits for a push, then leaves at the speed of the hand',t=>{
  const s=rig(t),{L}=s,b=s.spawn('paint-bottle',.05,.22,.13);
  b.mode='held';
  assert.ok(s.drop(b));assert.equal(b.mode,'perch');
  run(s,1.5);assert.equal(b.mode,'perch');
  // A still hand beside it does nothing.
  const p=new Vector3(b.goal.x,b.goal.y,b.goal.z+.04);
  for(let i=0;i<20;i++){s.hand(0,p);run(s,1/60);}
  assert.equal(b.mode,'perch');
  for(let i=0;i<20&&b.mode==='perch';i++){p.z-=.015;s.hand(0,p);run(s,1/60);}
  assert.equal(b.mode,'free');assert.equal(s.stats.pushes,1);
  assert.ok(-b.v.z>.4&&-b.v.z<1.4);
  // Nobody pushes: it goes by itself in the end.
  const c=s.spawn('mug',0,.2,.13);c.mode='held';s.drop(c);
  run(s,linger.ledge+.2);assert.notEqual(c.mode,'perch');
  assert.ok(L.front>.2);
});

test('throws from the room go through the opening, a prop let go elsewhere returns to the rack',t=>{
  for(const [x,y,z,vx,vy,vz] of [[-.9,.5,.9,.6,.6,-2.2],[.3,.8,1.3,0,.2,-3.4],[0,.3,.7,-.3,1,-1.6]]){
    const s=rig(t),b=s.spawn('melon',x,y,z);
    b.mode='held';b.v.set(vx,vy,vz);
    assert.ok(s.drop(b));
    run(s,1.2);
    assert.ok(b.entered||s.stats.breaks,'in the flight');
  }
  const s=rig(t),b=s.spawn('jug',-.7,.1,.3);
  b.mode='held';
  assert.equal(s.drop(b),false);assert.equal(b.mode,'idle');
});

test('each round button sends one bottle of its own colour',t=>{
  const s=rig(t);
  controls.forEach((key,i)=>{
    s.press(key);
    const b=s.pool.find(a=>a.mode==='perch');
    assert.equal(b.color,colors[i]);assert.equal(b.type,'paint-bottle');
    run(s,.45);
  });
  assert.equal(s.stats.sent,5);
});

test('buttons, grab, place and refill work with hands and through the SDK',async()=>{
  const created=[];
  const world={createTransformEntity(o){
    const tags=new Map(),e={o,tags,addComponent(k,v){tags.set(k,v);return e;},
      hasComponent:k=>tags.has(k),dispose(){e.freed=true;}};
    created.push(e);return e;
  }};
  const {app,state,group,head,frame}=create(world);await app.ready;
  assert.equal(created.filter(e=>e.tags.has(PokeInteractable)&&e.tags.has(RayInteractable)).length,controls.length);
  assert.equal(created.filter(e=>e.tags.has(OneHandGrabbable)).length,stock.length);
  const targets=state.targets,cap=group.getObjectByName('blue'),rest=cap.position.z;
  assert.equal(Object.keys(targets).length,stock.length+controls.length);
  head.position.set(.23,-.11,1.01);frame();
  assert.deepEqual(state.targets,targets);
  frame(open(targets.blue),4);
  assert.ok(cap.position.z<rest-.008);
  frame(null,24);assert.equal(cap.position.z,rest);
  assert.equal(state.stats.sent,1);
  // Pinch at the rack, carry over the ledge, let go.
  const a=targets.jug,b=[targets.green[0],targets.green[1]+.2,.1];
  frame(open(a));frame(pinch(a));assert.deepEqual(state.held,['jug']);
  for(let i=1;i<=20;i++)frame(pinch(a.map((v,k)=>v+(b[k]-v)*i/20)));
  frame(pinch(b),15);frame(open(b));
  assert.equal(state.counts.waiting,1);assert.deepEqual(state.held,[]);
  // Tracking loss while holding drops nothing.
  frame(null,60);const sent=state.stats.sent;
  frame(open(a));frame(pinch(a));assert.deepEqual(state.held,['jug']);
  frame(null,13);assert.deepEqual(state.held,[]);assert.equal(state.counts.waiting,1);
  assert.equal(state.stats.sent,sent);
  app.dispose();assert.ok(created.every(e=>e.freed));
});
test('recurring late frames reduce detail and recovery restores it',async()=>{
  const session={frameRate:90};
  const {app,state}=create({renderer:{xr:{getSession:()=>session}}});
  await app.ready;
  const frames=(n,dt)=>{for(let i=0;i<n;i++)app.update(dt,0,[]);};
  frames(1,2/90);frames(29,1/90);
  assert.equal(state.motion.budget,1);
  frames(30,2/90);assert.ok(state.motion.budget<1);
  assert.equal(state.performance.late,31);
  session.frameRate=72;
  frames(90,1/72);assert.equal(state.motion.budget,1);
  app.dispose();
});

test('a steady body moves evenly on 72 and 90 Hz displays and solver poses stay untouched',t=>{
  for(const hz of [72,90]){
    const s=rig(t),b=s.spawn('mug',0,0,-1);
    s.engine.launch(b);b.v.set(0,0,-1);s.engine.velocity(b);
    s.update(1/hz);s.update(1/hz);
    let last=b.seen.z;
    for(let i=0;i<14;i++){
      s.update(1/hz);
      assert.ok(Math.abs(last-b.seen.z-1/hz)<.0004,String(last-b.seen.z));
      assert.ok(b.seen.z>=b.p.z);
      last=b.seen.z;
    }
  }
});
test('rolling rumble follows contact and stops in the air',t=>{
  const s=rig(t),b=send(s,'paint-bottle',0,Infinity);
  let loud=0,quiet=0;
  run(s,3,()=>{if(b.live){if(b.rumble>.3)loud++;if(b.rumble<.15)quiet++;}});
  assert.ok(loud>10&&quiet>20,loud+' '+quiet);
});

test('the sound graph starts, staggers smashes, falls back without files and cleans up',async()=>{
  const nodes=[],starts=[];
  function node(kind) {
    const n={kind,gain:{},delayTime:{},pan:{},playbackRate:{},connect(target){return target;},
      disconnect(){this.gone=true;},setPosition(){},setOrientation(){},start(t){starts.push([t,this.buffer]);},stop(){}};
    nodes.push(n);return n;
  }
  const context={currentTime:1,state:'running',createBuffer(ch,n,rate){
    const data=new Float32Array(n);return {getChannelData:()=>data,duration:n/rate,sampleRate:rate};
  },createGain:()=>node('gain'),createPanner:()=>node('panner'),createStereoPanner:()=>node('pan'),
    createDelay:()=>node('delay'),createWaveShaper:()=>node('limit'),createBufferSource:()=>node('source')};
  const root=new Group(),L=layout(),listener={context,getInput:()=>({})};
  const sound=courtyardSound(root,()=>listener,L);await sound.ready;
  assert.equal(root.children.length,voiceCount+rollVoices);
  assert.ok(delayBetween.fracture<=.025);
  for(let i=0;i<5;i++)sound.play('fracture',new Vector3(),.9);
  assert.equal(starts.length,5);
  for(const key of ['clink','plastic','ceramic','pop','split','fizz','splash','snap','marble','thud','wood','slosh','drip','skitter']){
    const n=starts.length;context.currentTime+=3;sound.play(key,new Vector3(),.5);
    assert.equal(starts.length,n+1,key);
    assert.ok(starts.at(-1)[1].getChannelData(0).some(v=>Math.abs(v)>.1),key);
  }
  const p=new Vector3(0,-.74,-1.6);
  context.currentTime+=3;sound.play('clink',p,.3);
  const expected=p.clone().applyMatrix4(L.matrix);
  assert.equal(root.children.filter(o=>o.position.distanceTo(expected)<1e-6).length,1);
  sound.dispose();assert.equal(root.children.length,0);assert.ok(nodes.every(n=>n.gone));
});
