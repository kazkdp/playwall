import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Vector3 } from 'three';
import { opening, survey, pathPoint, safe, plan, finite, clear } from './placement.js';
import { handline } from './hand.js';
import { anatomy, lengths } from './creatures.js';
import game from './game.js';

const V=(...xyz)=>new Vector3(...xyz);
const eye=V(0,.24,1.62);
const room={glassZ:-.025};
const area={width:1.1,height:.66,floorY:-1.35,ceilY:1.12,x0:-2,x1:2,z0:.15,z1:3};

test('stable positional mapping for either hand, controller, seated and standing',()=>{
  for(const id of ['left','right'])for(const hand of [true,false])for(const floor of [-.68,-1.55]){
    const anchor={id,hand,x:.05,y:-.11,z:.84}, h=handline(), p=V();
    const hole=opening(survey(new Group(),room,{...area,floorY:floor}),eye);
    h.read([anchor],eye,floor,.05);
    h.steer(p,hole);const start=p.clone();
    for(let i=0;i<45;i++){
      anchor.dir={x:Math.sin(i),y:Math.cos(i),z:0};anchor.shape={normal:anchor.dir};
      h.read([anchor],eye,floor,.03);h.steer(p,hole);
      assert.ok(start.distanceTo(p)<1e-7);
    }
    anchor.y-=.031;
    for(let i=0;i<14;i++)h.read([anchor],eye,floor,.02);
    h.steer(p,hole);
    assert.ok(p.y<hole.y);
    anchor.x=4;anchor.z=6;anchor.y=floor+.1;
    h.read([anchor],eye,floor,.05);h.steer(p,hole);
    assert.ok(p.y>floor-1.3 && Math.abs(p.x-hole.x)<hole.r);
    anchor.x=NaN;h.read([anchor],eye,floor,.05);
    assert.ok(!h.tracked && finite(h.anchor));
  }
});

test('hand loss, alternating hands and reacquisition cannot create lift',()=>{
  const h=handline(),a={id:'left',hand:true,x:.1,y:-.2,z:.7},b={...a,id:'right',y:.21};
  h.read([a],eye,-1,.05);
  for(let i=0;i<10;i++)h.read([b,a],eye,-1,.05);
  h.bite();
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

function fixture(z=1.62){
  const group=new Group(),head=new Group();
  head.position.copy(eye);head.position.z=z;
  const sim=game.create({group,head,PW:1.1,PH:.66,room,space:()=>area});
  const h={x:.2,y:-.24,z:z-.3,id:'right',hand:true};
  const state=sim.state, tick=(n=1,hands=[h])=>{for(let i=0;i<n;i++)sim.update(1/40,0,[],hands);};
  const until=(fn,limit=500)=>{
    for(let i=0;i<limit;i++){if(fn())return;tick();}
    assert.fail(JSON.stringify(state));
  };
  const hook=()=>state.fish[state.hook]?.state;
  tick(42);
  return {group,sim,state,tick,h,hook,until};
}

test('no automatic rescue during idle, tracking loss or recovery, relative slow lift',()=>{
  const {h,hook,tick,state,until}=fixture();
  tick(90);assert.equal(state.hook,null);
  h.y-=.043;until(()=>hook()==='bite');
  tick(60,[]);h.y+=.29;tick(60);assert.equal(hook(),'bite');
  for(let i=0;i<100;i++){h.y+=.001;tick();}
  until(()=>state.rescued===1);
  assert.equal(state.fish[0].state,'free');
});

test('moving interception, rapid lifts, overlapping visits, whale, procession and reuse',()=>{
  const {group,hook,tick,state,h}=fixture(.79);
  const resources=()=>{const objects=new Set();group.traverse(o=>objects.add(o));return objects;};
  const start=resources(),phases=new Set();
  let max=0,expanded=false,normal=false;
  const puffer=group.getObjectByName('puff');
  for(let i=0;i<12000 && state.cycle<3;i++){
    h.y=hook()==='bite'||hook()==='rise'?-.19:-.34;
    h.x=.19+.25*Math.sin(i*.71);
    tick(); phases.add(state.phase);
    max=Math.max(max,state.visitorCount);
    assert.ok(state.fish.filter(f=>f.state==='bite').length<=1);
    assert.equal(state.rescued,state.fish.filter(f=>['free','parade'].includes(f.state)).length);
    if(state.phase==='call')assert.equal(state.rescued,state.total);
    const puff=puffer.material.uniforms.motion.value.z;
    if(puff>.95)expanded=true;
    if(expanded&&puff===0)normal=true;
    for(const m of puffer.parent.children)if(m.material?.uniforms?.motion){
      assert.ok(finite(m.position)&&finite(m.quaternion)&&finite(m.scale));
      assert.ok(Math.abs(m.quaternion.length()-1)<.001);
      assert.ok(m.material.uniforms.motion.value.toArray().every(Number.isFinite));
    }
  }
  assert.equal(state.cycle,3,JSON.stringify(state));
  assert.ok(expanded&&normal);
  assert.equal(max,2);assert.equal(phases.size,4);
  assert.deepEqual(resources(),start);
});

test('shutdown is idempotent during fishing, bite, room visit, whale and parade',()=>{
  for(const stage of ['reef','bite','visit','whale','parade']){
    const {group,sim,state,tick,h,hook}=fixture();
    for(let i=0;i<5000;i++){
      if(state.phase===stage || state.fish[0].state===stage)break;
      h.y=['bite','rise'].includes(hook())?-.18:-.38;tick();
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
