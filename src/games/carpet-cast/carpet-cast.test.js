import test from 'node:test';
import assert from 'node:assert/strict';
import { Bone, Box3, BufferAttribute, Group, Skeleton, SkinnedMesh, Vector3 } from 'three';
import { opening, survey, pathPoint, safe, plan, finite, clear, coves } from './placement.js';
import { scoopHand } from './hand.js';
import { handMask } from './hand-mask.js';
import { anatomy, lengths } from './creatures.js';
import game from './game.js';
import { floodGrid, shoreDistance } from './spill.js';

const V=(...xyz)=>new Vector3(...xyz);
const eye=V(0,.24,1.62);
const room={glassZ:-.025};
const area={width:1.1,height:.66,floorY:-1.35,ceilY:1.12,x0:-2,x1:2,z0:.15,z1:3};

test('stable positional mapping for either hand, controller, seated and standing',()=>{
  for(const id of ['left','right'])for(const hand of [true,false])for(const floor of [-.68,-1.55]){
    const anchor={id,hand,x:.05,y:-.11,z:.84}, h=scoopHand(), p=V();
    const hole=opening(survey(new Group(),room,{...area,floorY:floor}),eye);
    h.read([anchor],eye,floor,.05);
    h.steer(p,hole,hole.r);const start=p.clone();
    for(let i=0;i<45;i++){
      anchor.dir={x:Math.sin(i),y:Math.cos(i),z:0};anchor.shape={normal:anchor.dir};
      h.read([anchor],eye,floor,.03);h.steer(p,hole,hole.r);
      assert.ok(start.distanceTo(p)<1e-7);
    }
    anchor.y+=.05;
    for(let i=0;i<14;i++)h.read([anchor],eye,floor,.02);
    h.steer(p,hole,hole.r);
    assert.ok(h.lift>h.threshold);
    h.spend();assert.ok(!h.armed);
    anchor.x=4;anchor.z=6;anchor.y=floor+.1;
    h.read([anchor],eye,floor,.05);h.steer(p,hole,hole.r);
    assert.ok(h.armed&&Math.hypot(p.x-hole.x,p.z-hole.z)<=hole.r+.00001);
    anchor.x=NaN;h.read([anchor],eye,floor,.05);
    assert.ok(!h.tracked && finite(h.anchor));
  }
});

test('hand loss, alternating hands and reacquisition cannot create lift',()=>{
  const h=scoopHand(),a={id:'left',hand:true,x:.1,y:-.2,z:.7},b={...a,id:'right',y:.21};
  h.read([a],eye,-1,.05);
  for(let i=0;i<10;i++)h.read([b,a],eye,-1,.05);
  h.resetStroke();
  for(let i=0;i<7;i++)h.read([b],eye,-1,.05);
  assert.equal(h.owner,'left');
  h.read([{...a,y:.4}],eye,-1,.05);assert.equal(h.lift,0);
  for(let i=0;i<20;i++)h.read([b],eye,-1,.05);
  assert.equal(h.owner,'right');assert.equal(h.lift,0);
});

test('floor clearance and room splines adapt to close, small and narrow play spaces',()=>{
  for(const z of [.79,1.12,2.3])for(const width of [.73,1.2,2.8]){
    const head=V(0,.2,z),s=survey(new Group(),room,{...area,width,x0:-.84,x1:.84});
    const h=opening(s,head);
    assert.ok(h);
    assert.ok(h.z+h.r<area.z1 && h.z-h.r>area.z0 && Math.hypot(h.x,z-h.z)>h.r);
    for(const size of [.23,.37,.74]){
      const trip=plan(s,head,h,size,1);assert.ok(trip);
      for(let i=0;i<=100;i++){
        const p=pathPoint(V(),trip.path,i/100);
        assert.ok(finite(p));
        if(p.z>=s.glass)assert.ok(safe(s,head,p,trip.length*.55));
        else assert.ok(Math.abs(p.x)<s.width/2 && Math.abs(p.y)<s.height/2);
      }
    }
  }
});

test('world boxes on a rotated wall, delayed planes, obstructed and completely blocked floor',()=>{
  const group=new Group();group.rotation.y=Math.PI/2;group.position.set(2,1.35,1);
  const s=survey(group,{...room,furniture:()=>[{min:[2.4,0,.84],max:[3.2,.7,1.16]}]},area);
  assert.equal(clear(s,0,-1,.65,.24,true),false);
  const h=opening(s,eye);
  assert.ok(h && Math.abs(h.x)>h.r);
  const trip=plan(s,eye,h,.32,-1);
  assert.ok(trip);
  s.boxes.push(new Box3(V(-3,-2,0),V(3,.22,3)));
  assert.equal(opening(s,eye),null);
  const planes=[[group,{orientation:'vertical',polygon:[V(-2,0,.6),V(2,0,.6)]}]];
  const late=survey(group,room,area,planes);
  assert.ok(!clear(late,0,-1,.6,.3,true));
});

test('indexed surfaces contain finite data and valid attributes',()=>{
  for(const kind of Object.keys(lengths)){
    const g=anatomy(kind);
    for(const attr of Object.values(g.attributes)){
      assert.ok(attr.array.every(Number.isFinite));
      assert.equal(attr.count,g.attributes.position.count);
    }
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
    assert.ok(g.boundingSphere.radius<.86);
    g.dispose();
  }
});

function fixture(z=1.62,context=room,space=area,useBowl=false){
  const group=new Group(),head=new Group();
  head.position.copy(eye);head.position.z=z;
  const sim=game.create({group,head,useBowl,PW:1.1,PH:.66,room:context,space:()=>space});
  const h={x:.2,y:-.24,z:z-.3,id:'right',hand:true};
  const state=sim.state, tick=(n=1,hands=[h])=>{for(let i=0;i<n;i++)sim.update(1/40,0,[],hands);};
  const until=(fn,limit=500)=>{
    for(let i=0;i<limit;i++){if(fn())return;tick();}
    assert.fail(JSON.stringify(state));
  };
  const steer=p=>{
    h.x=.2+(p.x-state.opening.x)*.21/state.reach;
    h.z=z-.3+(p.z-state.opening.z)*.21/state.reach;
  };
  const animals=[];
  group.traverse(o=>{if(o.material?.uniforms?.motion)animals.push(o);});
  const play=()=>{
    const s=state;
    h.y=-.24;
    if(s.phase==='spill'){h.x=.2;h.z=z-.3;}
    if(s.phase==='shallows'||s.phase==='reef'||s.phase==='whale'){
      const i=s.fish.findIndex(f=>f.state==='pool'||f.state==='reef');
      if(i>=0&&animals[i].visible){
        const p=animals[i].position;
        const t=(head.position.y-s.opening.y)/(head.position.y-p.y);
        steer(s.phase==='shallows'?p:V().lerpVectors(head.position,p,t));
      }
      if(s.ready!==null||s.carrying!==null)h.y=-.14;
    }
    tick();
  };
  tick();
  return {group,head,sim,state,tick,h,until,steer,play,animals};
}

test('three separate rock pools leave the brass rim and scanned furniture clear',()=>{
  for(const z of [1.45,1.62,2.3]){
    const e=V(0,.24,z),s=survey(new Group(),room,area),h=opening(s,e);
    const pools=coves(s,e,h);
    assert.equal(pools.length,3);
    for(const p of pools){
      assert.ok(Math.hypot(h.x-p.x,h.z-p.z)>h.r*1.074+p.r);
      assert.ok(clear(s,p.x,p.y+.48,p.z,p.r,true));
      assert.ok(plan(s,e,p,.21,1));
      for(const b of pools)if(b!==p)assert.ok(Math.hypot(b.x-p.x,b.z-p.z)>b.r+p.r);
    }
    s.boxes.push(new Box3(V(.63,-1.35,0),V(2,0,2)));
    for(const p of coves(s,e,h))assert.ok(clear(s,p.x,p.y+.48,p.z,p.r,true));
  }
});

test('the wall surge goes around furniture, stops at partitions and clears on a rescan',()=>{
  const s=survey(new Group(),room,area);
  const cols=80,rows=60,n=(cols+1)*(rows+1);
  const positions=new BufferAttribute(new Float32Array(n*3),3);
  const wet=new Float32Array(n),queue=new Uint16Array(n);
  const update=()=>floodGrid(s,positions,wet,queue,cols,rows);
  const centre=j=>j*(cols+1)+cols/2;
  const seat=new Box3(V(-.25,-1.35,.61),V(.25,-.91,1.08));
  s.boxes.push(seat);update();
  assert.ok(wet[centre(14)]<0);
  assert.ok(wet[centre(40)]>0);
  s.edges.push([V(-2,0,1.4),V(2,0,1.4)]);update();
  assert.ok(wet[centre(40)]<=0);
  for(let i=0;i<n;i++)if(wet[i]>0){
    const p=V().fromBufferAttribute(positions,i);
    assert.ok(p.z<1.4&&clear(s,p.x,s.floor+.30,p.z,.015,true));
  }
  s.edges.length=s.boxes.length=0;update();
  assert.ok(wet[centre(14)]>0&&wet[centre(40)]>0);
});

test('the first surge carries the babies from the wall, recedes and never banks a lift',()=>{
  const {state:s,tick,h,animals,until}=fixture();
  assert.ok(s.flood);
  const babies=animals.slice(0,3);
  assert.ok(babies.every(m=>m.position.z<room.glassZ));
  until(()=>s.elapsed>=2.55);
  assert.ok(s.level>.15);
  assert.ok(babies.every(m=>m.visible&&m.position.z>room.glassZ&&m.position.y>area.floorY+.13));
  h.y+=.13;
  until(()=>s.elapsed>=5.3);
  assert.equal(s.level,0);
  assert.ok(s.pools.every(p=>p.fill===1));
  for(const [i,m] of babies.entries()){
    const b=s.pools[i];
    assert.ok(m.visible&&Math.hypot(m.position.x-b.x,m.position.z-b.z)<b.r);
  }
  until(()=>s.phase==='shallows');
  tick(10);
  assert.ok(!s.flood&&s.armed);
  assert.equal(s.carrying,null);assert.equal(s.rescued,0);
});

test('spill, idle, missed scoop, tracking recovery and gentle lift in a chosen pool',()=>{
  const {h,steer,tick,state:s,until}=fixture();
  assert.equal(s.phase,'spill');assert.ok(s.pools.every(p=>!p.fill));
  until(()=>s.phase==='shallows');assert.ok(s.pools.every(p=>p.fill===1));
  h.y+=.09;tick(25);assert.ok(!s.armed);assert.equal(s.carrying,null);
  steer(s.pools[1]);tick(60);
  assert.equal(s.rescued,0);assert.equal(s.ready,null);
  h.y-=.09;until(()=>s.ready===1);
  tick(320);assert.equal(s.carrying,null);
  tick(60,[]);h.y+=.29;tick(60);assert.equal(s.carrying,null);
  // Park just inside the wide turn. A slow lift needn't chase the fish.
  const b=s.pools[1];
  steer({...b,x:b.x+.52*b.r});
  tick(12);until(()=>s.ready===null);until(()=>s.ready===1);
  for(let i=0;i<56;i++){h.y+=.001;tick();}
  assert.equal(s.carrying,1);assert.equal(s.rescued,0);
  tick(160,[]);
  assert.equal(s.rescued,1);assert.equal(s.fish[1].state,'free');
  assert.equal(s.phase,'shallows');assert.equal(s.pools[1].fill,0);
  assert.equal(s.pools[0].fill,1);
});

test('centre has real openings and misses, while a deliberate lift can choose any baby first',()=>{
  const windows=[];
  for(let i=0;i<3;i++){
    const {state:s,tick,steer,h,animals,until}=fixture();
    until(()=>s.phase==='shallows');
    assert.equal(s.guide,0);
    const b=s.pools[i];
    steer(b);tick(15);
    let lit=0;
    for(let j=0;j<480;j++){
      tick();
      if(s.ready===i)lit++;
      assert.ok(animals[i].position.distanceTo(V(b.x,b.y,b.z))<b.r*.56);
    }
    assert.equal(s.carrying,null);
    assert.ok(lit>0&&lit<455);
    windows.push(lit);
    // Lift at centre with the swimmer well out at the edge, then lower.
    until(()=>s.ready===null&&Math.abs(animals[i].position.x-b.x)>b.r*.41);
    h.y+=.06;tick(8);
    assert.equal(s.carrying,null);assert.ok(!s.armed);
    h.y-=.06;tick(8);
    for(let j=0;j<60&&s.carrying===null;j++){
      steer(animals[i].position);
      if(s.ready===i)h.y=-.18;
      tick();
    }
    assert.equal(s.carrying,i);assert.equal(s.rescued,0);
  }
  assert.ok(windows[0]>windows[1]&&windows[1]>windows[2],String(windows));
});

test('three misses lengthen the next turn without a pickup or a permanent slowdown',()=>{
  const {state:s,tick,steer,h,animals,until}=fixture();
  until(()=>s.phase==='shallows');
  const b=s.pools[1];
  steer({...b,z:b.z+.98*b.r});tick(10);
  for(let n=0;n<3;n++){
    h.y+=.065;tick(6);assert.ok(!s.armed);
    h.y-=.065;tick(6);assert.ok(s.armed);
  }
  const right=()=>animals[1].position.x>b.x;
  const halfStroke=()=>{
    const side=right(),start=s.elapsed;
    until(()=>right()!==side);
    return s.elapsed-start;
  };
  halfStroke();
  const assisted=halfStroke(),normal=halfStroke();
  assert.ok(assisted>normal+.5);
  assert.ok(Math.abs(normal-2.95)<.05);
  assert.equal(s.carrying,null);assert.equal(s.rescued,0);
});

test('shared pools allow out-of-order rescues, greet arrivals and send a wave before opening the reef',()=>{
  for(const z of [1.62,.79]){
    let boxes=[];
    const {state:s,tick,steer,h,animals,until}=fixture(z,{...room,furniture:()=>boxes},
      z===1.62?{...area,x0:-.75,x1:.75}:area);
    until(()=>s.phase==='shallows');
    assert.equal(s.pools.length,z===1.62?1:2);
    assert.ok(s.pools[0].shared);
    if(z===1.62)assert.ok(s.pools[0].compact);
    const original=s.opening;
    let home=0;
    for(const i of [2,0,1]){
      h.y=-.24;
      for(let j=0;j<200&&s.carrying===null;j++){
        steer(animals[i].position);
        if(s.ready===i)h.y=-.18;
        tick();
      }
      assert.equal(s.carrying,i);
      until(()=>s.fish[i].state==='visit');
      assert.equal(s.greeting,null);
      assert.equal(s.rescued,home);
      if(i===1){
        // Block just the glass approach after launch, leaving the floor clear.
        boxes=[{min:[-2,-1.35,.01],max:[2,.5,.06]}];
        tick(170,[]);
        assert.equal(s.fish[i].state,'enter');
        assert.equal(s.phase,'shallows');assert.equal(s.rescued,2);
        assert.equal(s.greeting,null);assert.equal(s.wave,0);
        boxes=[];
      }
      until(()=>s.fish[i].state==='free');
      assert.ok(animals[i].position.z<room.glassZ);
      assert.equal(s.greeting,i);
      assert.equal(s.rescued,++home);
      if(i===2)assert.equal(s.pools[0].fill,1);
      if(i!==1)until(()=>s.greeting===null);
    }
    assert.equal(s.phase,'reunion');assert.equal(s.wave,0);
    until(()=>s.wave>.4);
    assert.equal(s.phase,'reunion');
    assert.ok(s.fish.every(f=>f.state!=='reef'));
    until(()=>s.wave===1);
    until(()=>s.phase==='reef');
    assert.equal(s.opening,original);
    assert.ok(s.fish.some(f=>f.state==='reef'));
  }
});

test('losing head pose cancels a pending lift, losing the floor preserves a secured baby',()=>{
  let boxes=[];
  const {head,h,state:s,tick,steer,until}=fixture(1.62,{...room,furniture:()=>boxes});
  until(()=>s.phase==='shallows');
  steer(s.pools[0]);until(()=>s.ready===0);
  head.position.y=NaN;tick(3);
  assert.equal(s.tracked,false);assert.equal(s.ready,null);
  // Reacquire before the next room scan so the blockage lands during rise.
  h.y+=.15;head.position.y=eye.y;tick(6);
  assert.equal(s.carrying,null);
  until(()=>s.ready===0);
  h.y+=.06;until(()=>s.carrying===0);
  boxes=[{min:[-3,-2,0],max:[3,.5,3]}];
  until(()=>s.opening===null);
  tick(160,[]);
  assert.equal(s.carrying,0);assert.equal(s.rescued,0);
  boxes=[];tick(250,[]);
  assert.equal(s.fish[0].state,'free');assert.equal(s.rescued,1);
});

test('later obstacles relocate pools without losing a secured rescue',()=>{
  let boxes=[];
  const {state:s,tick,play}=fixture(1.62,{...room,furniture:()=>boxes});
  for(let i=0;i<320&&s.carrying===null;i++)play();
  assert.equal(s.carrying,0);
  const p=s.pools[0];
  boxes=[{min:[p.x-.1,p.y,p.z-.1],max:[p.x+.1,.1,p.z+.1]}];
  tick(210);
  assert.equal(s.rescued,1);
  assert.ok(s.pools.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>q.r));
});

test('pool arrivals unlock the original reef, overlapping visits, whale, procession and reuse',()=>{
  const {group,state,play,animals}=fixture(.79);
  const resources=()=>{const objects=new Set();group.traverse(o=>objects.add(o));return objects;};
  const start=resources(),phases=new Set();
  let max=0,expanded=false,normal=false;
  const puffer=group.getObjectByName('puff');
  for(let i=0;i<12000&&state.cycle<3;i++){
    play();phases.add(state.phase);
    if(state.cycle>1||state.phase!=='spill')assert.ok(!state.flood&&state.level===0);
    max=Math.max(max,state.visitorCount);
    assert.ok(state.fish.filter(f=>['held','rise'].includes(f.state)).length<=1);
    assert.equal(state.rescued,state.fish.filter(f=>['free','parade'].includes(f.state)).length);
    if(state.rescued<3)assert.ok(!state.fish.some(f=>f.state==='reef'));
    if(state.phase==='reunion')assert.equal(state.rescued,3);
    if(state.phase==='call')assert.equal(state.rescued,state.total);
    const puff=puffer.material.uniforms.motion.value.z;
    if(puff>.95)expanded=true;
    if(expanded&&puff===0)normal=true;
    for(const m of animals){
      assert.ok(finite(m.position)&&finite(m.quaternion)&&finite(m.scale));
      assert.ok(Math.abs(m.quaternion.length()-1)<.001);
      assert.ok(m.material.uniforms.motion.value.toArray().every(Number.isFinite));
    }
  }
  assert.equal(state.cycle,3,JSON.stringify(state));
  assert.equal(state.wave,0);assert.equal(state.greeting,null);
  assert.equal(state.ready,null);assert.equal(state.rescued,0);
  assert.ok(state.pools.every(p=>p.misses===0));
  assert.ok(expanded&&normal);
  assert.equal(max,2);assert.equal(phases.size,7);
  assert.deepEqual(resources(),start);
});

test('shutdown is idempotent during the spill, scoop, room visit, reef, whale and parade',()=>{
  for(const stage of ['spill','held','visit','reef','whale','parade']){
    const {group,sim,state,tick,play}=fixture();
    for(let i=0;i<5000;i++){
      if(state.phase===stage||state.fish[0].state===stage)break;
      play();
    }
    assert.ok(state.phase===stage||state.fish[0].state===stage,JSON.stringify(state));
    group.traverse(o=>{
      if(o.material?.stencilWrite)assert.equal(o.material.stencilWriteMask&0x7f,0);
    });
    const snapshot=JSON.stringify(state);
    sim.dispose();sim.dispose();tick(20);
    assert.equal(JSON.stringify(state),snapshot);
    assert.ok(!group.children[0].visible);
  }
});

test('the surge rounds off inside the room and leaves 6 cm at mapped edges',()=>{
  const s=survey(new Group(),room,area);
  assert.ok(shoreDistance(s,0,2.93)>0);
  assert.ok(shoreDistance(s,0,2.95)<0);
  assert.ok(shoreDistance(s,1.21,2.62)<0);
  assert.ok(shoreDistance(s,-1.95,.22)<0);
  assert.ok(shoreDistance(s,-1.93,.22)>0);
  s.edges.push([V(-1,0,1),V(1,0,2)]);
  assert.ok(shoreDistance(s,0,1.45)<0);
  assert.ok(shoreDistance(s,0,1.42)>0);
});

function rig(z=1.62,context=room,space=area){
  const run=fixture(z,context,space,true);
  const {state:s,tick}=run,b=s.bowl;
  tick(260,[]);
  assert.equal(s.phase,'shallows');
  assert.deepEqual(s.pools,[]);
  assert.ok(b.visible);
  const grab=(count=2,hand=true)=>{
    const hands=b.handles.slice(2-count).map(({id,p})=>hand?
      {id,hand,shape:{palm:p.clone(),curl:.76,normal:V(0,-1,0)}}:
      {id,hand,x:p.x,y:p.y,z:p.z,active:true});
    tick(5,hands);
    assert.equal(b.grips,count);
    return hands;
  };
  const lift=(hands,dy,n=35)=>{
    for(const h of hands)(h.shape?.palm||h).y+=dy;
    tick(n,hands);
  };
  const take=h=>{
    if(h.hand){
      h.shape.palm.copy(b.p);
      h.shape.normal.y=1;h.shape.curl=.03;
    }else Object.assign(h,{x:b.p.x,y:b.p.y,z:b.p.z,active:true});
    tick(10,[h]);
    assert.equal(b.carrier,h.id);
  };
  return {...run,b,grab,lift,take};
}

test('a grip on the glass is distinct from a fresh reach for the fish',()=>{
  const {tick,b,lift,state:s}=rig();
  const h={id:'left',hand:true,shape:{palm:b.p.clone(),curl:.01,normal:V(0,-1,0)}};
  tick(85,[h]);
  assert.equal(b.grips,0);
  h.shape.curl=.82;tick(4,[h]);
  const start=b.p.clone();
  h.shape.palm.x+=.06;
  lift([h],.08,12);
  assert.ok(b.p.x>start.x+.05&&b.p.y>start.y+.07);
  assert.equal(b.depth,0);
  h.shape.palm.x-=.06;
  lift([h],-.15,70);
  assert.equal(b.cargo,null);
  lift([h],-.10,90);
  assert.equal(b.stage,'full');
  lift([h],.17);
  lift([h],.16);
  h.shape.curl=0;tick(6,[h]);
  const cord=b.handles[0],a=cord.path[0];
  h.shape.palm.lerpVectors(a,cord.p,(start.y-.17-a.y)/(cord.p.y-a.y));
  h.shape.curl=.8;tick(3,[h]);
  for(let j=4;j>0;j--){h.shape.palm.lerp(start,1/j);tick(5,[h]);}
  tick(25,[h]);
  assert.equal(b.stage,'raised');
  assert.equal(s.rescued,0);
  // Turning a closed fist upward still holds the rim. Opening it in
  // place should receive the fish without a retreat or second grasp.
  h.shape.normal.y=1;tick(5,[h]);
  assert.equal(b.stage,'raised');
  h.shape.curl=.04;tick(4,[h]);
  assert.equal(b.carrier,h.id);
  tick(60,[h]);
  assert.equal(b.stage,'palm');
  assert.equal(s.rescued,0);
});

test('two grips share travel and preserve the catch across missing poses and hand changes',()=>{
  const {tick,b,grab,lift,take,state:s,head}=rig();
  const hands=grab();
  hands[0].shape.palm.y-=.16;
  tick(18,hands);
  assert.ok(Math.abs(b.depth-.5)<.001);
  hands[1].shape.palm.y-=.16;
  tick(26,hands);
  assert.equal(b.stage,'boarding');
  const index=b.cargo;
  tick(50,[]);
  assert.equal(b.stage,'boarding');
  const [h]=grab(1);
  tick(50,[h]);
  assert.equal(b.stage,'full');
  tick(6,[]);
  lift([h],.09,15);
  assert.equal(b.depth,1);
  head.position.x=NaN;lift([h],.06);
  assert.equal(b.depth,1);
  head.position.x=0;tick(3,[]);
  const [other]=grab(1);
  for(let i=0;i<3;i++)lift([other],.16);
  assert.equal(b.stage,'raised');
  take(other);
  other.shape.palm.z-=.13;tick(10,[other]);
  tick(6,[]);other.shape.palm.z-=.17;tick(50,[other]);
  assert.equal(b.reach,0);
  tick(40,[]);
  assert.equal(b.stage,'raised');
  assert.equal(b.cargo,index);
  assert.equal(s.rescued,0);
  take(hands[0]);
});

test('seated controller, early release, blocked placement and actual arrival at the tank',()=>{
  let boxes=[];
  const {b,tick,grab,lift,take,state:s,animals}=rig(.88,
    {...room,furniture:()=>boxes},{...area,x0:-.75,x1:.75,floorY:-.67});
  const [h]=grab(1,false);
  lift([h],-.17,90);
  assert.equal(b.stage,'full');
  const index=b.cargo;
  lift([h],.17);lift([h],.17);
  take(h);
  h.active=false;tick(8,[h]);
  assert.equal(b.stage,'raised');
  assert.equal(b.cargo,index);
  take(h);
  boxes=[{min:[-.6,-.2,.06],max:[.6,.2,.12]}];
  tick(50,[h]);
  h.z-=.14;tick(9,[h]);h.z-=.14;tick(70,[h]);
  assert.ok(b.blocked);
  assert.equal(s.rescued,0);
  assert.equal(s.greeting,null);
  boxes=[];tick(65,[h]);
  assert.equal(s.rescued,1);
  assert.equal(s.greeting,index);
  assert.ok(animals[index].position.z<room.glassZ);
});

test('one bowl through family, ripple, deep reef, whale and replay',()=>{
  const {tick,grab,lift,take,b,state:s,animals}=rig();
  const order=[];
  for(let n=0;n<=s.total;n++){
    if(n===3){
      assert.equal(s.phase,'reunion');
      tick(92,[]);
      assert.ok(s.wave>0&&s.wave<1&&!b.visible);
      tick(54,[]);
      assert.equal(s.phase,'reef');
    }else if(n===s.total){
      assert.equal(s.phase,'call');
      tick(125,[]);
      assert.equal(s.phase,'whale');
    }
    tick(6,[]);
    const hands=grab();
    lift(hands,-.17,120);
    for(let i=0;i<500&&b.stage!=='full';i++)tick(1,hands);
    assert.equal(b.stage,'full',JSON.stringify(s.fish));
    const id=b.cargo;
    assert.ok(!order.includes(id));order.push(id);
    for(let i=0;i<3;i++)lift(hands,.16);
    assert.equal(b.stage,'raised');
    const h=hands[n%2];
    take(h);
    h.shape.palm.z-=.16;tick(20,[h]);
    assert.ok(b.reach>0&&b.reach<1);
    h.shape.palm.z+=.16;tick(15,[h]);
    assert.equal(b.reach,0);
    assert.equal(s.rescued,n);
    h.shape.palm.z-=.14;tick(5,[h]);h.shape.palm.z-=.15;
    for(let i=0;i<60&&b.cargo!==null;i++)tick(1,[h]);
    assert.equal(s.rescued,n+1);
    assert.ok(animals[id].position.z<room.glassZ);
    if(n<3)assert.equal(s.greeting,id);
  }
  assert.equal(s.phase,'parade');
  tick(350,[]);
  assert.equal(s.cycle,2);
  assert.ok(!s.flood&&!b.visible);
  tick(125,[]);
  assert.equal(b.stage,'rest');
  assert.ok(b.visible&&b.cargo===null&&s.rescued===0);
});

test('a missing floor never lifts a loaded bowl or leaves a stranded fish',()=>{
  let boxes=[];
  const {tick,grab,lift,b,state:s,animals}=rig(1.62,{...room,furniture:()=>boxes});
  const hands=grab();
  lift(hands,-.17,90);
  const index=b.cargo;
  assert.equal(b.stage,'full');
  boxes=[{min:[-4,-2,0],max:[4,.45,4]}];
  tick(55,[]);
  assert.equal(s.opening,null);
  boxes=[];tick(55,[]);
  assert.ok(b.visible&&animals[index].visible);
  assert.equal(b.depth,1);
  assert.equal(b.cargo,index);
  assert.equal(s.rescued,0);
  const again=grab();
  for(let i=0;i<3;i++)lift(again,.16);
  assert.equal(b.stage,'raised');
});

test('either hand can take the same rope below the other, hold progress and finish the rescue',()=>{
  for(const hand of [true,false]){
    const {b,tick,grab,lift,take,state:s}=rig();
    const [right]=grab(1,hand);
    const pos=h=>h.shape?.palm||h;
    const close=(h,active)=>{if(hand)h.shape.curl=active?.8:0;else h.active=active;};
    const left=hand?{id:'left',hand,shape:{palm:V(),normal:V(0,-1,0)}}:{id:'left',hand};
    lift([right],-.17,90);
    const cargo=b.cargo,cord=b.handles[1];
    assert.equal(b.stage,'full');
    lift([right],.175,18);
    assert.ok(b.depth>.6&&b.depth<.7);
    for(const [upper,lower] of [[right,left],[left,right]]){
      const depth=b.depth;
      assert.ok(cord.showOffer);
      assert.ok(cord.offer.y<pos(upper).y-.09);
      Object.assign(pos(lower),cord.offer);
      close(lower,false);tick(3,[upper,lower]);
      close(lower,true);tick(4,[upper,lower]);
      assert.equal(b.grips,2);
      assert.ok(b.holds.every(h=>h.cord===cord));
      assert.ok(cord.path[1].distanceTo(pos(lower))<.001);
      assert.equal(b.depth,depth);
      close(upper,false);tick(4,[upper,lower]);
      assert.equal(b.grips,1);
      assert.equal(b.depth,depth);
      // The old hand can reach back down without undoing the new pull.
      pos(upper).y-=.12;
      pos(lower).y+=.175;
      tick(19,[lower,upper]);
      assert.ok(b.depth<depth-.25);
    }
    assert.equal(b.stage,'raised');
    assert.equal(b.cargo,cargo);
    assert.equal(s.rescued,0);
    take(left);
    pos(left).z-=.15;tick(12,[left]);pos(left).z-=.15;tick(48,[left]);
    assert.equal(s.rescued,1);
    assert.equal(b.cargo,null);
  }
});

test('pulls resist noisy holds, simultaneous grips, backsliding and tracking jumps',()=>{
  const {b,tick,grab,lift}=rig();
  const hands=grab();
  lift(hands,-.17,90);
  for(let i=0;i<60;i++)lift(hands,i%2?-.005:.005,1);
  assert.equal(b.depth,1);
  lift(hands,.17);
  const saved=b.depth;
  assert.ok(saved>.64&&saved<.68);
  for(let i=0;i<4;i++){lift(hands,-.1);lift(hands,.1);}
  assert.equal(b.depth,saved);
  tick(6,[]);
  lift(hands,.12);
  assert.equal(b.depth,saved);
  tick(42,[]);
  assert.ok(!b.grips&&b.depth===saved);
  const far={id:'left',hand:true,shape:{curl:.9,palm:V(-.55,-.19,1.32)}};
  tick(5,[far]);lift([far],.15);
  assert.ok(!b.grips&&b.depth===saved);
  const [h]=grab(1);
  lift([h],.17);
  assert.ok(b.depth<saved-.3);
  lift([h],.17);
  assert.equal(b.stage,'raised');
});

test('hand tracking can start late, switch devices and exit without changing SDK resources',()=>{
  const hand={},overlay=handMask({input:{xr:{visualAdapters:{hand}}}});
  const hands=[{id:'right',hand:true,shape:{}}];
  overlay.update(hands);
  function connect(){
    const model=new Group(),skin=new SkinnedMesh();
    skin.bind(new Skeleton([new Bone()]));
    model.add(skin);
    hand.right={visual:{model}};
    return model;
  }
  const first=connect(),[skin]=first.children;
  let freed=false;
  for(const item of [skin.geometry,skin.material])item.addEventListener('dispose',()=>{freed=true;});
  overlay.update(hands);overlay.update(hands);
  const mask=first.children[1];
  assert.equal(first.children.length,2);
  assert.ok(mask.visible&&mask.skeleton===skin.skeleton);
  overlay.update([]);
  assert.ok(!mask.visible);
  overlay.update([{id:'right',hand:false}]);
  assert.ok(!mask.visible);
  const second=connect();
  overlay.update(hands);
  assert.ok(!mask.parent&&second.children.length===2);
  overlay.dispose();
  assert.equal(second.children.length,1);
  assert.ok(!freed&&skin.visible);
});
