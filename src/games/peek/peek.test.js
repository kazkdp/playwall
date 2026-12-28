import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { BoxGeometry, Group, Mesh, Vector3 } from 'three';
import { LINES } from './lines.js';
import { headingOf, choose, crossing, layout, portals, round, tag } from './hunt.js';
import { clutter, furnitureBoxes, roomEdges } from './placement.js';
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

test('hands, tip depth, deliberate remote aim and seated reach',()=>{
  const p={x:0,y:0,z:.6},h={x:0,y:0,z:1.1};
  assert.ok(tag(p,eye,[],[{x:0,y:0,d:.61}],false));
  assert.ok(tag(p,eye,[{...h,shape:{palm:p}}],[],false));
  assert.ok(tag(p,eye,[h],[],true));
  assert.equal(tag(p,eye,[{...h,x:.26}],[],false),null);
  assert.ok(tag(p,eye,[{...h,x:.26,start:true,dir:{x:-.46,y:0,z:-.89}}],[],true));
});

function fixture(scan=space,extra={}){
  const head=new Group(),group=new Group(),events=[];
  head.position.copy(eye);
  const inst=game.create({group,head,room:{setPortal:b=>events.push(b),furniture:()=>extra.boxes||[]},space:()=>scan,fx:{burst(){}},...extra});
  function ticks(n,hands=[]){for(let i=0;i<n;i++)inst.update(.02,0,[],hands);}
  // Wait out Peek's two lines, then let every portal open.
  function untilSearch(){
    for(let i=0;i<900 && state.phase!=='search';i++)ticks(1);
    assert.equal(state.phase,'search');ticks(110);
  }
  const {state}=inst;
  // Nothing is said while the wall is still opening.
  ticks(300);assert.equal(state.phase,'hello');inst.opened();
  function close(){inst.dispose();disposeGame(group);assert.deepEqual(events,[false,true]);}
  function approach(i,front=.18){
    const g=inst.state.gates[i];
    head.rotation.y=g.yaw;
    const to=new Vector3(g.x+Math.sin(g.yaw)*front,eye.y,g.z+Math.cos(g.yaw)*front);
    const steps=Math.ceil(head.position.distanceTo(to)/.12);
    for(let j=steps;j>0;j--){head.position.lerp(to,1/j);ticks(4);}
  }
  return {head,group,ticks,state,close,approach,untilSearch};
}

test('a real Three transform can enter and withdraw, missing room data never enters',()=>{
  for(const scan of [space,null]){
    const {head,state,untilSearch,ticks,close}=fixture(scan);
    untilSearch();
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

test('three portals at first, up to eight later, and Peek never repeats a world until all ten are used',()=>{
  assert.deepEqual([0,1,4,5,20].map(portals),[3,4,7,8,8]);
  const used=new Set(),worlds=[];
  let hunt;
  for(let i=0;i<25;i++){
    const n=1+i%8;
    hunt=round(n,used,hunt);
    assert.equal(new Set(hunt.themes).size,n);
    assert.ok(hunt.target>=0 && hunt.target<n);
    worlds.push(hunt.themes[hunt.target]);
    assert.notEqual(worlds[i],worlds[i-1]);
  }
  assert.equal(new Set(worlds.slice(0,10)).size,10);
});

test('no portal stands on, above or against furniture, whichever way Quest reports it',()=>{
  const sys=(planes,meshes)=>({getSystem:()=>({queries:{planeEntities:{entities:planes},meshEntities:{entities:meshes}}})});
  const group=new Group(),floor=-1.6;
  const spots=[[.9,.5],[-1.2,2.4],[0,-1]];
  const over=(g,x,z)=>[-.35,0,.35].some(t=>Math.abs(g.x+t*Math.cos(g.yaw)-x)<.4 && Math.abs(g.z-t*Math.sin(g.yaw)-z)<.4);
  // A table known only by its flat top, and an unlabelled chair that only
  // exists in the scanned room mesh.
  const planes=spots.map(([x,z])=>{
    const object3D=new Group();object3D.position.set(x,floor+.7,z);
    const polygon=[[-.4,-.4],[.4,-.4],[.4,.4],[-.4,.4]].map(([a,b])=>({x:a,y:0,z:b}));
    return {object3D,getValue:()=>({orientation:'horizontal',semanticLabel:'table',polygon})};
  });
  const floorPatch={object3D:new Group(),getValue:()=>({orientation:'horizontal',polygon:[{x:-4,z:-4},{x:4,z:-4},{x:4,z:4}]})};
  floorPatch.object3D.position.y=floor;
  const meshes=spots.map(([x,z])=>{
    const object3D=new Mesh(new BoxGeometry(.8,.7,.8));object3D.position.set(x,floor+.35,z);
    return {object3D,getValue:()=>false};
  });
  const area={...space,floorY:floor};
  // Also for a child: a floor patch must not count as furniture.
  for(const y of [0,-.6]){
    const at={...eye,y};
    const boxes=furnitureBoxes(sys([...planes,floorPatch],[]),group,{},floor,y+.4);
    assert.equal(boxes.length,3);
    const mess=clutter(sys([],meshes),group,floor,y+.4);
    for(let i=0;i<20;i++)for(const [b,m] of [[boxes,null],[[],mess]]){
      const gates=layout(at,area,b,i,[],{mess:m,shuffle:Math.random,count:8});
      assert.ok(gates.length>=2 && !gates[0].windowOnly);
      for(const g of gates)for(const [x,z] of spots)assert.ok(!over(g,x,z));
      // The same holds when there is only room for windows.
      for(const g of layout(at,{...area,tooClose:true},b,i,[],{mess:m}))
        for(const [x,z] of spots)assert.ok(!over(g,x,z));
    }
  }
});

test('Peek talks, hides, is found and tagged, then hides behind new portals',()=>{
  const {group,state,ticks,close,approach,untilSearch}=fixture();
  const toy=group.getObjectByName('Peek');
  ticks(60);
  assert.equal(state.phase,'hello');
  assert.ok(toy.visible);
  untilSearch();
  assert.ok(!toy.visible);
  const worlds=new Set();
  for(let n=1;n<=7;n++){
    assert.equal(state.round,n);
    // Corners fit fewer, but it never drops to a single choice.
    assert.ok(state.gates.length>=3 && state.gates.length<=Math.min(8,2+n));
    assert.ok(state.gates.every(g=>!g.windowOnly));
    const before=state.gates.map(g=>({...g})),target=state.search.target;
    worlds.add(state.search.themes[target]);
    // An empty world is only an empty world.
    const empty=(target+1)%before.length;
    approach(empty);ticks(60);
    assert.equal(state.active,empty);
    assert.ok(state.search.seen.has(empty) && !toy.visible);
    approach(target);ticks(16);
    assert.ok(toy.visible);
    // Touching him while he is still hidden doesn't skip the reveal.
    ticks(1,[toy.position.clone()]);assert.equal(state.found,n-1);
    ticks(170);
    assert.equal(state.search.revealed,true);
    ticks(1,[toy.position.clone()]);
    assert.equal(state.found,n);assert.equal(state.phase,'caught');
    untilSearch();
    const moved=state.gates.filter(g=>before.every(b=>Math.hypot(b.x-g.x,b.z-g.z)>.3));
    assert.ok(moved.length>=state.gates.length/2);
  }
  assert.equal(worlds.size,7);
  close();
});

test('a found Peek can still be tagged after looking away and back',()=>{
  const {state,ticks,close,group,approach,untilSearch}=fixture();
  untilSearch();
  const i=state.search.target;
  approach(i);ticks(170);
  assert.ok(state.search.revealed);
  approach((i+1)%3);ticks(40);
  approach(i);ticks(20);
  ticks(1,[group.getObjectByName('Peek').position.clone()]);
  assert.equal(state.found,1);
  close();
});

test('compact windows play whole rounds without walking',()=>{
  const {head,group,state,ticks,close,untilSearch}=fixture(null);
  for(let n=1;n<=3;n++){
    untilSearch();
    const gate=state.gates[state.search.target];
    assert.ok(gate.windowOnly);
    head.rotation.y=gate.yaw;ticks(2);
    assert.equal(state.active,-1);
    ticks(2,[head.position.clone().lerp(gate,.65)]);ticks(170);
    const toy=group.getObjectByName('Peek');
    assert.ok(toy.visible);
    ticks(1,[head.position.clone().lerp(toy.position,.5)]);
    assert.equal(state.found,n);
  }
  close();
});

test('nothing is left of the guides, the seals or the home, and every line has its sound',()=>{
  const {group,untilSearch,ticks,close}=fixture();
  untilSearch();ticks(900);
  for(const name of ['Peek paw trail','Peek’s loft','Expedition star','Runaway hat'])
    assert.equal(group.getObjectByName(name),undefined);
  close();
  assert.ok(existsSync(new URL('./peek-voice.ogg',import.meta.url)));
  for(const kind of ['hello','hide','ready','call','nope','spot','tag','again'])
    assert.ok(LINES[kind].length>1 && LINES[kind].every(([at,length])=>at>=0 && length>.5 && length<8));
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
