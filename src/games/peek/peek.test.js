import test from 'node:test';
import assert from 'node:assert/strict';
import { AlwaysStencilFunc, EqualStencilFunc, Group, Vector3 } from 'three';
import { headingOf, choose, crossing, deal, layout, round, tag } from './hunt.js';
import { roomEdges } from './placement.js';
import { hidingSpot } from './escape.js';
import { earFlyer } from './peek.js';
import game from './game.js';
import { disposeGame } from '../kit.js';

const space={scanned:true,x0:-4,z0:-4,x1:4,z1:5};
const eye={x:0,y:0,z:1.7};
const forward={x:0,y:0,z:-1};

test('ten spaced openings when clear, and no entrance through furniture',()=>{
  const gates=layout(eye,space);
  assert.equal(gates.length,10);
  for(const a of gates)for(const b of gates)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.68);
  const box={min:{x:-.23,y:-1,z:.12},max:{x:.23,y:.1,z:.44}};
  const safe=layout(eye,space,[box]);
  assert.ok(!safe.some(g=>g.yaw===0));
  // A big room can still fit ten around a blocked route.
  for(const g of safe){
    const r=Math.hypot(g.x-eye.x,g.z-eye.z);
    for(let t=.5;t<=r+.55;t+=.05){
      const x=eye.x-t*Math.sin(g.yaw),z=eye.z-t*Math.cos(g.yaw);
      assert.ok(Math.abs(x)>=.68 || z>=.89 || z<=-.33);
    }
  }
  for(const bad of [null,{...space,tooClose:true},{...space,scanned:false}]){
    const small=layout(eye,bad);
    assert.equal(small.length,3);
    assert.ok(small.every(g=>g.windowOnly));
  }
});

test('openings face safe approaches, with clearance even at a blocked starting heading',()=>{
  const gates=layout(eye,{...space,x0:-.2},[],headingOf({x:-1,y:0,z:0}));
  assert.ok(gates.length>=2 && gates.length<=10);
  assert.ok(gates.every(g=>g.x>=.56 && !g.windowOnly));
  const first=round(gates,deal(gates.length,new Set()),null,()=>.92);
  assert.equal(first.target,0);
  assert.equal(first.themes[first.target],0);
});

test('varied openings spread across the room and respect a diagonal scan edge',()=>{
  const gates=layout(eye,space);
  assert.ok(new Set(gates.map(g=>g.halfWidth)).size>=3);
  assert.ok(new Set(gates.map(g=>g.halfHeight)).size>=3);
  assert.ok(gates.some(g=>Math.hypot(g.x,g.z-eye.z)>1.6));
  for(const g of gates)for(const h of gates)
    if(g!==h)assert.ok(Math.hypot(g.x-h.x,g.z-h.z)>.94);
  const wall=new Group(),stage=new Group();
  stage.position.set(3,2,-1);stage.rotation.y=.84;
  stage.add(wall);
  wall.rotation.y=-Math.PI/4;
  const polygon=[-5,5,5,-5].map((x,i)=>({x,y:i<2?0:2,z:0}));
  const entity={object3D:wall,getValue:()=>({orientation:'vertical',polygon})};
  const world={getSystem:()=>({queries:{planeEntities:{entities:[entity]}}})};
  const edges=roomEdges(world,stage);
  assert.ok(edges.length);
  const safe=layout(eye,space,[],0,edges);
  assert.ok(safe.length>=2);
  for(const g of safe)assert.ok((g.z-g.x)/Math.SQRT2>=.9999);
});

test('large and off-centre scans use the far side while keeping the first hunt close',()=>{
  const centre={x:0,y:0,z:0};
  const big=layout(centre,{scanned:true,x0:-4,x1:4,z0:-4,z1:4});
  assert.equal(big.length,10);
  assert.ok(Math.abs(big[0].x)<.01 && Math.abs(big[0].z+1.32)<.06);
  for(const sign of [-1,1]){
    assert.ok(big.some(g=>sign*g.x>2.8));
    assert.ok(big.some(g=>sign*g.z>2.8));
  }
  const front={scanned:true,x0:-2,x1:2,z0:.15,z1:6};
  const start={x:0,y:0,z:1.4};
  const long=layout(start,front);
  assert.ok(long.some(g=>g.z>4.9));
  assert.ok(long.every(g=>g.z>=.91 && g.z<=5.24 && Math.abs(g.x)<=1.24));
  const wall=[[{x:-2,z:3.8},{x:2,z:3.8}]];
  const cut=layout(start,front,[],0,wall);
  assert.ok(cut.length>=2 && cut.every(g=>!g.windowOnly && g.z<=2.8));
});

test('the extended lean allows a turn at 30 cm and disarms just beyond it',()=>{
  const cross=crossing();
  cross({x:0,y:0,z:.13},true);
  for(const z of [-.032,-.24,-.27,-.30])assert.ok(cross({x:0,y:0,z},true));
  assert.ok(cross({x:.13,y:0,z:-.30},true,{x:1,z:0}));
  assert.equal(cross({x:.13,y:0,z:-.301},true,{x:1,z:0}),false);
  assert.equal(cross({x:0,y:0,z:-.1},true),false);
});

test('gaze alone cannot open any gate, including compact windows',()=>{
  for(const scan of [space,null]){
    const gates=layout(eye,scan);
    for(const gate of gates){
      const look={x:-Math.sin(gate.yaw),y:0,z:-Math.cos(gate.yaw)};
      assert.equal(choose(gates,eye,look,-1),-1);
    }
  }
  const windows=layout(eye,null);
  assert.equal(choose(windows,eye,forward,-1,[{x:0,y:0,z:1.33}]),0);
  assert.equal(choose(windows,{...eye,z:windows[0].z+.28},forward,0),-1);
});

test('front approach stays selected across the near plane, back approach cannot enter',()=>{
  const gates=layout(eye,space);
  const cross=crossing();
  for(const z of [-.15,-.05,0])assert.equal(cross({x:0,y:0,z},true),false);
  for(const z of [.4,.13,.042,.001,-.009]){
    assert.equal(choose(gates,{...eye,z:gates[0].z+z},forward,0),0);
    assert.equal(cross({x:.02,y:.035,z},true),false);
  }
  for(const z of [-.02,.014,-.08,.045])assert.equal(cross({x:.02,y:.035,z},true),true);
  assert.equal(cross({x:0,y:0,z:.075},true),false);
});

test('invalid pose, lost readiness, deep or sideways travel disarm the opening',()=>{
  for(const p of [null,{x:NaN,y:0,z:0},{x:.4,y:0,z:-.02},{x:0,y:.5,z:0},{x:0,y:0,z:-.301},false]){
    const cross=crossing(),inside={x:0,y:0,z:-.025};
    cross({...inside,z:.2},true);
    assert.equal(cross(inside,true),true);
    assert.equal(cross(p===false?inside:p,p!==false),false);
    assert.equal(cross(inside,true),false);
  }
});

test('a shallow visit tolerates eye movement during a head turn, but not walking out',()=>{
  for(const side of [-1,1]){
    const cross=crossing();
    cross({x:0,y:0,z:.2},true);
    assert.ok(cross({x:0,y:0,z:-.024},true));
    const turn={x:side,z:0};
    assert.ok(cross({x:side*.24,y:.04,z:.1},true,turn));
    assert.equal(cross({x:side*.24,y:.04,z:.2},true,turn),false);
  }
});

test('expeditions from one to ten gates never repeat a catch and fill the loft',()=>{
  for(let capacity=1;capacity<=10;capacity++){
    const earned=new Set();
    for(let trip=0;trip<10;trip++){
      const n=Math.min(5+trip,capacity),gates=Array.from({length:n},()=>({}));
      const themes=deal(n,earned);
      assert.equal(new Set(themes).size,n);
      let hunt;
      for(let i=0;i<n;i++){
        hunt=round(gates,themes,hunt,()=>i%2 ? .999 : 0);
        assert.ok(!gates[hunt.target].sealed);
        gates[hunt.target].sealed=true;
        earned.add(themes[hunt.target]);
      }
    }
    assert.equal(earned.size,10);
  }
});

test('hands, tip depth, deliberate remote aim and seated reach',()=>{
  const p={x:0,y:0,z:.6},h={x:0,y:0,z:1.1};
  assert.ok(tag(p,eye,[],[{x:0,y:0,d:.61}],false));
  assert.ok(tag(p,eye,[{...h,shape:{palm:p}}],[],false));
  assert.ok(tag(p,eye,[h],[],true));
  assert.equal(tag(p,eye,[{...h,x:.26}],[],false),null);
  assert.ok(tag(p,eye,[{...h,x:.26,start:true,dir:{x:-.46,y:0,z:-.89}}],[],true));
});

function fixture(scan=space){
  const head=new Group(),group=new Group(),events=[];
  head.position.copy(eye);
  const inst=game.create({group,head,room:{setPortal:b=>events.push(b)},space:()=>scan,fx:{burst(){}}});
  function ticks(n,hands=[]){for(let i=0;i<n;i++)inst.update(.02,0,[],hands);}
  function close(){inst.dispose();disposeGame(group);assert.deepEqual(events,[false,true]);}
  function approach(i,front=.18){
    const g=inst.state.gates[i];
    head.rotation.y=g.yaw;
    const to=new Vector3(g.x+Math.sin(g.yaw)*front,eye.y,g.z+Math.cos(g.yaw)*front);
    const steps=Math.ceil(head.position.distanceTo(to)/.12);
    for(let j=steps;j>0;j--){head.position.lerp(to,1/j);ticks(4);}
  }
  return {head,group,ticks,state:inst.state,close,approach};
}

test('game opens once, records an empty visit, reveals Peek, tags once and re-hides',()=>{
  const {group,state,ticks,close,approach}=fixture();
  ticks(180);state.search.target=1;ticks(90);
  assert.equal(state.active,-1);
  assert.equal(state.search.seen.size,0);
  approach(0);ticks(90);
  assert.equal(state.active,0);
  assert.equal(state.found,0);
  assert.ok(state.search.seen.has(0));
  assert.equal(group.getObjectByName('Peek paw trail').visible,false);
  approach(1);ticks(170);
  assert.equal(state.active,1);
  const toy=group.getObjectByName('Peek');
  assert.ok(toy.visible);
  const hand=toy.position.clone();
  ticks(1,[hand]);assert.equal(state.phase,'caught');
  ticks(110,[hand]);assert.equal(state.round,2);
  assert.equal(state.found,1);assert.notEqual(state.search.target,1);
  close();
});

test('a real Three transform can enter and withdraw, missing room data never enters',()=>{
  for(const scan of [space,null]){
    const {head,state,ticks,close}=fixture(scan);
    ticks(240);
    const gate=state.gates[0];
    while(head.position.z>gate.z+.09){head.position.z-=.04;ticks(2);}
    head.position.z=gate.z+.003;ticks(1);
    head.position.z=gate.z-.026;ticks(2);
    assert.equal(state.inside,!!scan);
    head.position.z=gate.z+.085;ticks(2);
    assert.equal(state.inside,false);
    close();
  }
});

test('stationary mode supports a complete hunt without moving the head',()=>{
  const {head,group,state,ticks,close}=fixture(null);
  ticks(182);
  const target=state.search.target;
  head.rotation.y=state.gates[target].yaw;
  ticks(40);
  assert.equal(state.active,-1);
  ticks(1,[{x:0,y:0,z:eye.z-.32}]);
  ticks(140);
  const toy=group.getObjectByName('Peek');
  assert.equal(state.active,target);
  assert.ok(toy.visible);
  const reach=head.position.clone().lerp(toy.position,.42);
  ticks(1,[reach]);
  assert.equal(state.phase,'caught');
  assert.equal(state.inside,false);
  assert.equal(state.found,1);
  close();
});

test('a discovered toy is still taggable after looking away and back',()=>{
  const {state,ticks,close,group,approach}=fixture();
  ticks(210);approach(0);ticks(135);
  assert.equal(state.search.revealed,true);
  approach(1);ticks(40);
  assert.equal(state.active,1);
  approach(0);ticks(14);
  const hand=group.getObjectByName('Peek').position.clone();
  ticks(1,[hand]);
  assert.equal(state.found,1);
  ticks(110);
  assert.equal(state.search.revealed,false);
  close();
});

test('each trick leads to a tag, including the room escape and return to hunt five',()=>{
  const {group,state,ticks,close,approach,head}=fixture();
  const toy=group.getObjectByName('Peek'),hat=group.getObjectByName('Runaway hat');
  const trail=group.getObjectByName('Peek paw trail');
  ticks(194);
  for(let n=1;n<=4;n++){
    const hunt=state.search;
    assert.equal(state.round,n);
    assert.equal(hunt.escape,n===4);
    approach(hunt.target);
    ticks(16);
    assert.ok(trail.visible);
    // A fingertip on a concealed toy must not skip the hiding sequence.
    ticks(1,[toy.position.clone()]);
    assert.equal(state.found,n-1);
    ticks(152);
    if(n===2){
      const gate=state.gates[hunt.target];
      const x=toy.position.clone().sub(gate).applyAxisAngle(new Vector3(0,1,0),-gate.yaw).x;
      assert.equal(Math.sign(x),-hunt.side);
      assert.equal(trail.geometry.drawRange.count,13*6);
    }
    if(n===3)assert.ok(hunt.sneezed);
    if(n===4){
      assert.equal(state.phase,'room');
      assert.ok(hat.visible && !state.inside && state.active===-1);
      ticks(1,[toy.position.clone()]);
      assert.equal(state.found,3);
      ticks(140);
      head.rotation.y=Math.atan2(head.position.x-toy.position.x,head.position.z-toy.position.z);
      const reach=head.position.clone().lerp(toy.position,.52);
      ticks(1,[reach]);
    }else{
      assert.equal(hunt.revealed,true);
      ticks(1,[toy.position.clone()]);
    }
    assert.equal(state.phase,'caught');
    assert.equal(state.found,n);
    assert.equal(hat.visible,false);
    assert.equal(state.sealed,n);
    assert.ok(state.gates[hunt.target].sealed);
    ticks(110);
    if(n%2===0){
      assert.equal(state.phase,'flight');
      ticks(46);
      assert.ok(toy.visible);
      ticks(1,[toy.position.clone()]);
      assert.equal(state.found,n);
      ticks(100);
    }
    assert.equal(state.phase,'search');
    assert.ok(!state.gates[state.search.target].sealed);
    assert.deepEqual(state.search.themes,hunt.themes);
  }
  assert.equal(state.round,5);
  assert.equal(state.phase,'search');
  assert.ok([9,10].includes(state.search.escapeAt));
  close();
});

test('room escapes prefer a clear surface, fall back to another gate or skip the trick',()=>{
  const table={label:'TABLE',min:{x:-.4,y:-1.45,z:-.4},max:{x:.4,y:-.8,z:.4}};
  const blocked={label:'SCREEN',min:{x:-.08,y:-.8,z:-.1},max:{x:.08,y:-.32,z:.1}};
  const gates=[{x:0,z:1.6},{x:1,z:1.3}];
  const spot=hidingSpot(eye,[table],gates,0);
  assert.ok(spot.surface && spot.y>table.max.y);
  assert.deepEqual(hidingSpot(eye,[table,blocked],gates,0),{x:1,y:-.49,z:1.3,surface:false});
  const wall=[[{x:-2,z:.8},{x:2,z:.8}]];
  assert.equal(hidingSpot(eye,[table],gates,0,wall).surface,false);
  assert.equal(hidingSpot(eye,[],[gates[0]],0),null);
});

test('widely separated gates keep a visible hat on the checked approach',()=>{
  const gates=layout(eye,space);
  const far=gates.find(g=>Math.hypot(g.x-eye.x,g.z-eye.z)>3.5);
  const here={x:far.x,y:eye.y,z:far.z};
  const spot=hidingSpot(here,[],[far,gates[0]],0);
  assert.ok(!spot.surface);
  assert.ok(Math.abs(Math.hypot(spot.x-here.x,spot.z-here.z)-1.5)<.001);
  assert.ok(Math.hypot(spot.x-eye.x,spot.z-eye.z)<far.approachLength);
});

test('compact room escape accepts a directed pinch without leaving the starting position',()=>{
  const {head,group,state,ticks,close}=fixture(null);
  ticks(192);
  state.search.escape=true;
  ticks(1,[{x:0,y:0,z:eye.z-.33}]);
  ticks(245);
  assert.equal(state.phase,'room');
  const toy=group.getObjectByName('Peek');
  const dir=toy.position.clone().sub(head.position).normalize();
  head.rotation.y=headingOf(dir);
  ticks(1,[{...eye,dir,start:true}]);
  assert.equal(state.found,1);
  assert.equal(state.phase,'caught');
  close();
});

test('the high-five target tracks the skinned wrist through flight and a rotated portal',()=>{
  const stage=new Group(),toy=earFlyer(stage);
  const mesh=toy.mesh;
  stage.position.set(.72,-.1,1.4);stage.rotation.y=-.64;
  mesh.position.set(.12,-.24,-.6);mesh.rotation.set(.17,.91,-.13);
  mesh.scale.set(1,.85,1);
  for(const s of [-1,1]){
    const hand=mesh.skeleton.getBoneByName(s<0?'Paw_L':'Paw_R');
    for(const t of [.18,.85,1.13]){
      toy.pose(t,.4,.12,.4,1,0,0,false,s,1,{flight:.67});
      stage.updateMatrixWorld(true);
      const target=mesh.localToWorld(toy.paw.clone());
      const palm=hand.getWorldPosition(new Vector3());
      assert.ok(palm.distanceTo(target)<.008);
      assert.equal(tag(target,{x:0,y:0,z:0},[palm],[],false),palm);
    }
  }
  toy.dispose();disposeGame(stage);
});

test('clear five unique gates, visit the loft, high-five and unlock six worlds',()=>{
  const {group,state,ticks,approach,close,head}=fixture();
  const toy=group.getObjectByName('Peek');
  ticks(200);
  assert.equal(state.gates.length,5);
  const first=state.gates.slice();
  for(let n=1;n<=5;n++){
    const i=state.search.target;
    assert.ok(!first[i].sealed);
    state.search.escape=false; // The hat route is covered separately.
    approach(i);ticks(180);ticks(1,[toy.position.clone()]);
    assert.equal(state.found,n);
    assert.equal(choose(first,head.position,forward,-1),-1);
    ticks(110);
    if(n<5)ticks(150);
  }
  assert.equal(state.phase,'finale');
  assert.equal(state.completed,1);
  assert.ok(first.every(g=>g.sealed));
  ticks(130);
  assert.equal(state.phase,'gold');
  assert.equal(state.gates.length,1);
  assert.equal(state.souvenirs.size,5);
  assert.equal(state.active,-1);
  approach(0);ticks(25);
  assert.equal(state.active,0);
  const loft=group.getObjectByName('Peek’s loft');
  assert.ok(loft.visible);
  assert.equal(loft.material.stencilFunc,EqualStencilFunc);
  approach(0,-.04);ticks(2);
  assert.ok(state.inside);
  assert.equal(loft.material.stencilFunc,AlwaysStencilFunc);
  approach(0,.18);ticks(2);
  assert.equal(loft.material.stencilFunc,EqualStencilFunc);
  ticks(1,[toy.position.clone()]);
  assert.equal(state.phase,'gold');
  ticks(170);ticks(1,[toy.position.clone()]);
  assert.equal(state.phase,'depart');
  assert.equal(state.found,5);
  head.position.copy(eye);
  ticks(130);
  assert.equal(state.expedition,2);
  assert.equal(state.sealed,0);
  assert.equal(state.gates.length,6);
  assert.deepEqual(state.search.themes.slice(0,5),[5,6,7,8,9]);
  assert.ok(state.gates.every(g=>!g.sealed));
  close();
});

test('single remote window can complete the reward and start a fresh expedition',()=>{
  const {group,state,ticks,head,close}=fixture({...space,x0:0,x1:0,z0:0,z1:0});
  const toy=group.getObjectByName('Peek');
  function tap(){
    const gate=state.gates[0];
    head.rotation.y=gate.yaw;
    ticks(2,[head.position.clone().lerp(gate,.65)]);
    ticks(165);
    ticks(1,[head.position.clone().lerp(toy.position,.55)]);
  }
  ticks(230);
  assert.equal(state.gates.length,1);
  tap();ticks(210);
  assert.equal(state.phase,'gold');
  tap();ticks(115);
  assert.equal(state.phase,'search');
  assert.equal(state.expedition,2);
  assert.equal(state.found,1);
  assert.equal(state.inside,false);
  close();
});
