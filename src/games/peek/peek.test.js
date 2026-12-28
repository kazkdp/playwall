import { personality,react,mischief } from './personality.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { Box3, BoxGeometry, Group, Matrix4, Mesh, Vector3 } from 'three';
import { LINES } from './lines.js';
import { THEMES, HILL, MESA, KEEP, PALM, CORAL, SNOW, HOLLOW, WOOD, MOON, CLOUD, headingOf, choose, crossing, layout, portals, round, openingRound, refill, tag } from './hunt.js';
import { clearReach, clutter, furnitureBoxes, roomEdges, MAX_LEAN, RECESS, TAG_DEPTH } from './placement.js';
import { arrangements,nooks,places,tucked } from './nooks.js';
import { inRoom,pushes } from './search.js';
import { landscape, scenery } from './scenery.js';
import { earFlyer } from './peek.js';
import game from './game.js';
import { disposeGame } from '../kit.js';

const space={scanned:true,x0:-4,z0:-4,x1:4,z1:5};
const eye={x:0,y:0,z:1.7};
const forward={x:0,y:0,z:-1};

test('five spaced openings when clear, and no entrance through furniture',()=>{
  const gates=layout(eye,space);
  assert.equal(gates.length,5);
  for(const a of gates)for(const b of gates)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.68);
  const box={min:{x:-.23,y:-1,z:.12},max:{x:.23,y:.1,z:.44}};
  const safe=layout(eye,space,[box]);
  assert.ok(!safe.some(g=>g.yaw===0));
  // A big room can still fit five around a blocked route.
  for(const g of safe){
    const r=Math.hypot(g.x-eye.x,g.z-eye.z);
    for(let t=.5;t<=r+.55;t+=.05){
      const x=eye.x-t*Math.sin(g.yaw),z=eye.z-t*Math.cos(g.yaw);
      assert.ok(Math.abs(x)>=.68 || z>=.89 || z<=-.33);
    }
  }
  for(const bad of [null,{...space,tooClose:true},{...space,scanned:false}]){
    const small=layout(eye,bad);
    assert.equal(small.length,5);
    assert.ok(small.every(g=>g.windowOnly));
  }
});

test('openings face safe approaches, with clearance even at a blocked starting heading',()=>{
  const gates=layout(eye,{...space,x0:-.2},[],headingOf({x:-1,y:0,z:0}));
  assert.ok(gates.length>=2 && gates.length<=5);
  assert.ok(gates.every(g=>g.x>=.56 && !g.windowOnly));
});

test('identical openings spread across the room and respect a diagonal scan edge',()=>{
  const gates=layout(eye,space);
  assert.ok(new Set(gates.map(g=>g.halfWidth)).size===1);
  assert.ok(new Set(gates.map(g=>g.halfHeight)).size===1);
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
  assert.equal(big.length,5);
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
  function ticks(n,hands=[],tips=[]){for(let i=0;i<n;i++)inst.update(.02,0,tips,hands);}
  // Wait for the greeting or celebration and every seam.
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
  function push(i){
    const p=inRoom(new Vector3(),state.gates[state.active],places(state.search.themes[state.active],state.search.visits[state.active])[i]);
    ticks(2,[p]);ticks(24);
  }
  return {head,group,ticks,state,close,approach,untilSearch,push};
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

test('five choices from the first hide, all distinct, with independent spot, world and escape draws',()=>{
  assert.deepEqual([0,1,4,5,20].map(portals),[5,5,5,5,5]);
  for(let n=1;n<=5;n++){
    const targets=new Set(),hiding=new Set();
    let bolts=0;
    for(let i=0;i<60;i++){
      // A constant RNG would always pick the last world shuffled into place.
      const draws=[...Array(n-1).fill(.5),(i+.5)/60,(i%3+.5)/3,(i+.5)/60];
      const hunt=round(n,()=>draws.shift()??.5);
      assert.equal(new Set(hunt.themes).size,n);
      assert.ok(hunt.themes.includes(WOOD));
      if(n>=3)assert.ok(hunt.themes.includes(MOON) && hunt.themes.includes(CLOUD));
      assert.ok(nooks[hunt.themes[hunt.target]][hunt.spot]);
      targets.add(hunt.target);hiding.add(hunt.spot);
      if(hunt.bolt)bolts++;
    }
    assert.equal(targets.size,n);assert.equal(hiding.size,3);assert.equal(bolts,15);
  }
});

test('offer all ten worlds in the first ten openings even when room capacity changes',()=>{
  const order=[WOOD,MOON,CLOUD,HOLLOW,SNOW,PALM,CORAL,HILL,MESA,KEEP];
  assert.equal(order.length,THEMES.length);
  for(const sizes of [[5,5],[4,5,5],Array(10).fill(1),[2,0,3,2,3],[3,1,5,1],[4,4,4]]){
    const offered=new Set();
    let hunt=null;
    for(const n of sizes){
      hunt=round(n,Math.random,hunt);
      assert.equal(new Set(hunt.themes).size,n);
      for(const id of order.slice(offered.size,offered.size+n))assert.ok(hunt.themes.includes(id));
      for(const [gate,theme] of hunt.themes.entries()){
        offered.add(theme);
        if(gate%2)hunt.seen.add(gate);
      }
    }
    assert.deepEqual(offered,new Set(order));
  }
});

test('all ten worlds are accessible in two rounds with one to five safe openings',()=>{
  for(let count=1;count<=5;count++){
    let hunt=null;
    const offered=new Set();
    for(let n=0;n<2;n++){
      hunt=openingRound(count,n,hunt);
      const target=hunt.themes[hunt.target];
      for(let step=0;step<5;step++){
        const gate=hunt.themes.findIndex((theme,i)=>i<count && !offered.has(theme));
        assert.ok(gate>=0);
        offered.add(hunt.themes[gate]);
        hunt.seen.add(gate);
        refill(hunt,count,gate);
      }
      assert.ok(hunt.target<count);
      assert.equal(hunt.themes[hunt.target],target);
      assert.ok(nooks[target][hunt.spot]);
    }
    assert.equal(offered.size,10);
  }
});

test('a glance ducks behind cover and tricks are spaced by successful finds',()=>{
  const p=personality('shy');
  for(let i=0;i<100;i++)react(p,.02,0,0,false);
  assert.equal(p.peek,1);
  for(let i=0;i<12;i++)react(p,.02,1,0,false);
  assert.equal(p.peek,0);
  react(p,.02,0,1,true);
  assert.ok(p.flinch && p.close);
  const next=mischief(()=>0);
  assert.deepEqual([0,1,2].map(next),[null,null,null]);
  const set=new Set();
  for(let n=3;n<15;n+=2){
    set.add(next(n));assert.equal(next(n),null);assert.equal(next(n+1),null);
  }
  assert.equal(set.size,6);
});

test('skipped portals come back ahead of visits and quick reveals, with no duplicate gates',()=>{
  const first=round(4);
  first.seen.add(0);
  first.target=1;
  first.revealed=true;
  const second=round(5,Math.random,first);
  second.seen=new Set([0,1,2]);
  const third=round(5,Math.random,second);
  assert.deepEqual(new Set(third.themes),new Set([KEEP,...first.themes.slice(2),...second.themes.slice(3)]));
  third.seen=new Set([0,1,2,3,4]);
  const fourth=round(5,Math.random,third);
  assert.deepEqual(new Set([...third.themes,...fourth.themes]).size,THEMES.length);
});

test('the full reach path fits the lean limit at every bearing, including the deepest tag',()=>{
  const centre=new Vector3(),shoulder=new Vector3(),tip=new Vector3();
  for(const gate of layout(eye,space)){
    centre.copy(gate);
    // 14 cm below eye level, allowing a forward reach of just 35 cm.
    shoulder.set(0,-.14,-MAX_LEAN+.02).applyAxisAngle(new Vector3(0,1,0),gate.yaw).add(centre);
    for(const spot of arrangements.flat(2)){
      assert.ok(inRoom(tip,gate,spot).distanceTo(shoulder)<.35);
      const p=spot.clone().setY(-.09).setZ(-TAG_DEPTH);
      assert.ok(inRoom(tip,gate,p).distanceTo(shoulder)<.38);
      assert.ok(RECESS-spot.z>MAX_LEAN+.14);
    }
  }
});

test('loading without a worker prepares all layouts and frees even unmounted geometry',()=>{
  const group=new Group(),land=landscape(group),first=THEMES.map((_,i)=>i%3);
  let frames=0;
  while(!land.warm(first))assert.ok(++frames<50,'warm-up stalled');
  assert.ok(land.warm(first));
  assert.equal(group.children.filter(o=>o.geometry.attributes.kind).length,THEMES.length);
  const pooled=new Set(),released=[];
  for(const [id,layouts] of arrangements.entries()){
    const visit={layout:first[id],moves:[0,0,0]};
    let initial;
    for(let j=0;j<=layouts.length;j++){
      visit.layout=(first[id]+j)%layouts.length;
      land.show(id,0,true,visit);
      const visible=group.children.filter(o=>o.visible);
      assert.equal(visible.length,3);
      const g=visible.find(o=>o.geometry.attributes.coverId).geometry;
      if(!j)initial=g;
      if(j===layouts.length)assert.equal(g,initial);
      else{
        pooled.add(g);
        g.addEventListener('dispose',()=>released.push(g));
      }
    }
  }
  assert.equal(pooled.size,30);
  assert.equal(released.length,0);
  land.dispose();disposeGame(group);
  assert.equal(released.length,pooled.size);
  assert.deepEqual(new Set(released),pooled);
});

test('each cover surrounds its push target and stays within its lane and lean clearance',()=>{
  const p=new Vector3();
  for(const theme of [PALM,CORAL,HOLLOW,WOOD,MOON,CLOUD,SNOW,HILL,MESA,KEEP]){
    for(const [version,spots] of arrangements[theme].entries()){
      const g=scenery(theme,version);
      const {position,coverId}=g.attributes;
      const bounds=spots.map(()=>new Box3());
      for(let i=0;i<position.count;i++){
        const part=coverId.getX(i);
        if(part>=1 && part<=3)bounds[part-1].expandByPoint(p.fromBufferAttribute(position,i));
      }
      bounds.forEach((box,i)=>{
        const at=spots[i];
        assert.ok(box.containsPoint(at));
        assert.ok(box.min.x>=at.x-at.width-.018 && box.max.x<=at.x+at.width+.018,at.style);
        assert.ok(tucked(p,at).z+.06<box.min.z,at.style);
        for(const other of spots)if(other!==at)assert.ok(!box.containsPoint(other));
        assert.ok(RECESS-box.max.z>MAX_LEAN+.07);
      });
      g.dispose();
    }
  }
});

for(const [region,pair] of [
  ['coastal',[[PALM,'Palm Cay crabs'],[CORAL,'Coral Garden fish']]],
  ['sky',[[MOON,'Moonrise planets'],[CLOUD,'Cloud Sea planes']]],
  ['woodland',[[HOLLOW,'Firefly Hollow swarm'],[WOOD,'Toadstool Wood mushrooms']]]
])test(region+' portals keep the same hidden spot on return and remove room visitors on close',()=>{
  const floorY=-1.14;
  const {state,untilSearch,approach,push,ticks,group,close,head}=fixture({...space,floorY});
  const toy=group.getObjectByName('Peek');
  const transform=new Matrix4(),pos=new Vector3();
  for(const [theme,name] of pair){
    untilSearch();
    const hunt=state.search;
    // Exercise both portals even when a previous pair is out of rotation.
    const [otherTheme,otherName]=pair.find(([id])=>id!==theme);
    const i=0,j=1;
    hunt.themes[i]=theme;hunt.themes[j]=otherTheme;
    Object.assign(hunt,{target:i,spot:0,bolt:false});
    const animal=group.getObjectByName(name),other=group.getObjectByName(otherName);
    approach(j);ticks(90);
    assert.ok(!toy.visible && other.visible && !animal.visible);
    approach(i);ticks(90);
    const variant=hunt.visits[i].variant;
    assert.ok(toy.visible && !other.visible && animal.visible);
    const spill=group.getObjectByName('World spill');
    assert.ok(spill.visible);
    push(1);approach(i,.62);ticks(4);
    assert.ok(!animal.visible && !other.visible && !spill.visible);
    approach(i);ticks(18);
    assert.notEqual(hunt.visits[i].variant,variant);
    assert.deepEqual(hunt.visits[i].moves,[0,1,0]);
    const headPos=head.position;
    for(let k=0;k<160;k++){
      ticks(2);
      for(let n=0;n<animal.count;n++){
        animal.getMatrixAt(n,transform);
        pos.setFromMatrixPosition(transform);
        assert.ok(pos.distanceTo(headPos)>.439);
        if(theme===WOOD)assert.ok(Math.abs(pos.y-floorY)<1e-5);
      }
    }
    assert.ok(!hunt.revealed && toy.visible);
    push(0);
    assert.ok(hunt.revealed && toy.visible);
    ticks(1,[toy.position.clone()]);
    assert.equal(state.phase,'caught');
    assert.ok(!animal.visible && !other.visible);
  }
  close();
});

test('gentle fingertip pushes and slow compact reaches work across the release threshold',()=>{
  for(const scan of [space,null]){
    const pick=pushes(),gate=layout(eye,scan)[0];
    for(const spots of arrangements.flat())for(let i=0;i<spots.length;i++){
      const to=inRoom(new Vector3(),gate,spots[i]);
      const v=to.clone().sub(eye);
      const hits=[];
      for(let step=0;step<=100;step++){
        const p=new Vector3().copy(eye).addScaledVector(v,step/100);
        const index=gate.windowOnly?pick(gate,eye,[p],[],true,spots):
          pick(gate,eye,[],[{x:p.x,y:p.y,d:p.z}],true,spots);
        if(index>=0)hits.push(index);
      }
      assert.deepEqual(hits,[i]);
    }
  }
});

test('early contact waits for the aperture, ignores spent covers and resets across portals',()=>{
  const pick=pushes(),gate=layout(eye,space)[0],spots=nooks[WOOD];
  const hand={id:'right',shape:{palm:inRoom(new Vector3(),gate,spots[0])}};
  const press=(ready,mask)=>pick(gate,eye,[hand],[],ready,spots,mask);
  assert.equal(press(false,7),-1);
  assert.equal(pick.held,false);
  assert.equal(press(true,6),-1);
  assert.equal(pick.held,false);
  assert.equal(press(true,7),0);
  assert.equal(press(true,7),-1);
  pick.reset();
  assert.equal(press(true,7),0);
  const other={id:'left',shape:{palm:inRoom(new Vector3(),gate,spots[1])}};
  assert.equal(pick(gate,eye,[hand,other],[],true,spots,6),1);
});

test('a light brush between samples hits once and a tracking jump cannot push',()=>{
  const pick=pushes(),gate=layout(eye,space)[0],spots=nooks[WOOD];
  const tip=dx=>{
    const pos=inRoom(new Vector3(),gate,spots[0].clone().add(new Vector3(dx,0,.081)));
    return pick(gate,eye,[],[{id:'left',x:pos.x,y:pos.y,d:pos.z}],true,spots,1);
  };
  assert.equal(tip(-.14),-1);
  assert.equal(tip(.14),0);
  assert.equal(tip(.02),-1);
  assert.equal(tip(-.25),-1);
  assert.equal(tip(.25),-1);
});

test('a boxed in player gets no unsafe fallback, and flight rejects a blocked arm path',()=>{
  const obstacle={min:{x:-1,y:-.6,z:1.1},max:{x:1,y:0,z:1.5}};
  const scene={area:space,edges:[],boxes:[],mess:null};
  const to={...eye,z:1.31};
  assert.ok(clearReach(eye,to,scene));
  assert.ok(!clearReach(eye,to,{...scene,boxes:[obstacle]}));
  assert.ok(!clearReach(eye,to,{...scene,mess:{has:()=>true}}));
  assert.ok(!clearReach(eye,to,{...scene,edges:[[{x:-1,z:1},{x:1,z:1}]]}));
  assert.deepEqual(layout(eye,null,[{min:{x:-1,y:-1,z:0},max:{x:1,y:.3,z:3}}]),[]);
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
      const gates=layout(at,area,b,i,[],{mess:m,shuffle:Math.random,count:5});
      assert.ok(gates.length>=2 && !gates[0].windowOnly);
      for(const g of gates)for(const [x,z] of spots)assert.ok(!over(g,x,z));
      // The same holds when there is only room for windows.
      for(const g of layout(at,{...area,tooClose:true},b,i,[],{mess:m}))
        for(const [x,z] of spots)assert.ok(!over(g,x,z));
    }
  }
});

test('only an actual push reveals Peek, a separate tag scores and new gates keep the same clock',()=>{
  const {group,state,ticks,close,approach,untilSearch,push}=fixture();
  const toy=group.getObjectByName('Peek');
  ticks(60);assert.equal(state.phase,'hello');assert.ok(toy.visible);
  for(let n=1;n<=3;n++){
    untilSearch();
    assert.equal(state.round,n);
    assert.equal(state.gates.length,5);
    const before=state.gates.slice(),search=state.search;
    if(n===1)assert.deepEqual(new Set(search.themes),new Set([MOON,CLOUD,HOLLOW,WOOD,SNOW]));
    if(n===2)assert.deepEqual(new Set(search.themes),new Set([PALM,CORAL,HILL,MESA,KEEP]));
    const spots=places(search.themes[search.target],search.visits[search.target]);
    search.spot=(n-1)%spots.length;search.bolt=false;
    const empty=(search.target+1)%before.length;
    approach(empty);ticks(60);
    assert.ok(search.seen.has(empty) && !toy.visible);
    const count=nooks[search.themes[empty]].length;
    for(let i=0;i<count;i++)push(i);
    assert.ok(search.visits[empty].moves.slice(0,count).every(m=>m===1));
    assert.equal(state.found,n-1);
    approach(search.target);ticks(200);
    const hidden=inRoom(new Vector3(),before[search.target],tucked(new Vector3(),spots[search.spot]));
    assert.ok(toy.visible && !search.revealed && toy.position.distanceTo(hidden)<.135);
    push((search.spot+1)%spots.length);
    assert.ok(toy.visible && !search.revealed && toy.position.distanceTo(hidden)<.135);
    const size=toy.scale.x;
    const p=inRoom(new Vector3(),before[search.target],spots[search.spot]);
    ticks(10,[p]);assert.ok(toy.visible && !search.revealed && toy.scale.x===size);
    ticks(50,[p]);assert.ok(toy.visible && search.revealed);
    assert.ok(toy.position.distanceTo(hidden)>.06 && toy.scale.x===size);
    assert.equal(state.found,n-1);
    ticks(10);ticks(1,[toy.position.clone()]);
    assert.equal(state.found,n);assert.equal(state.phase,'caught');
    const time=state.remaining;
    untilSearch();
    assert.ok(state.remaining<=time && state.remaining>time-1);
    const moved=state.gates.filter(g=>before.every(b=>Math.hypot(b.x-g.x,b.z-g.z)>.3));
    assert.ok(moved.length>=state.gates.length/2);
  }
  close();
});

test('a searched target dims like an empty portal, retains pushed props and clears the spill on exit',()=>{
  const {state,ticks,close,group,approach,untilSearch,push}=fixture();
  untilSearch();
  const {target,visits}=state.search;
  Object.assign(state.search,{spot:1,bolt:false});
  approach(target);ticks(55);push(0);
  assert.ok(group.getObjectByName('World spill').visible);
  approach(target,.65);ticks(10);
  assert.equal(state.active,-1);
  assert.ok(!group.getObjectByName('World spill').visible);
  let checked=0;
  group.traverse(o=>{if(o.material?.uniforms?.checked?.value)checked++;});
  assert.equal(checked,3);
  assert.deepEqual(visits[target].moves,[1,0,0]);
  approach(target);ticks(12);push(1);
  assert.ok(state.search.revealed);
  approach((target+1)%5);ticks(40);
  approach(target);ticks(20);
  ticks(1,[group.getObjectByName('Peek').position.clone()]);
  assert.equal(state.found,1);
  close();
});

test('compact reach and pinch can reveal and tag at every hiding place without auto-pushing',()=>{
  const {head,group,state,ticks,close,untilSearch}=fixture(null);
  let n=0;
  for(const [theme,spots] of nooks.entries())for(let i=0;i<spots.length;i++){
    n++;
    untilSearch();
    const hunt=state.search;
    // Force each cover in turn, independently of the shuffled locations.
    hunt.target=Math.max(0,hunt.themes.indexOf(theme));
    hunt.themes[hunt.target]=theme;
    const gate=state.gates[hunt.target];
    hunt.trick=null;hunt.bolt=false;hunt.spot=i;
    assert.ok(gate.windowOnly);
    head.rotation.y=gate.yaw;ticks(2);
    assert.equal(state.active,-1);
    const reach=p=>head.position.clone().lerp(p,.5);
    const pinch=p=>Object.assign(reach(p),{start:true,dir:p.clone().sub(head.position).normalize()});
    ticks(60,[reach(gate)]);ticks(5);
    assert.equal(state.active,hunt.target);
    assert.deepEqual(hunt.visits[hunt.target].moves,[0,0,0]);
    const p=inRoom(new Vector3(),gate,places(theme,hunt.visits[hunt.target])[hunt.spot]);
    ticks(1,[n%2===0?pinch(p):reach(p)]);ticks(35);
    const toy=group.getObjectByName('Peek');
    assert.ok(toy.visible && hunt.revealed);
    ticks(1,[n%2===0?pinch(toy.position):reach(toy.position)]);
    assert.equal(state.found,n);
  }
  close();
});

test('a hidden swap uses untouched cover only once and a surprise still requires a tag',()=>{
  const {state,untilSearch,approach,ticks,group,close}=fixture();
  untilSearch();
  const h=state.search,original=h.spot;
  h.trick='swap';h.bolt=false;
  approach(h.target);ticks(55);approach(h.target,.65);ticks(5);
  assert.notEqual(h.spot,original);assert.equal(h.trick,null);
  h.trick='spring';
  approach(h.target);ticks(160);
  assert.ok(h.revealed);assert.equal(state.found,0);
  ticks(1,[group.getObjectByName('Peek').position.clone()]);
  assert.equal(state.found,1);
  close();
});

test('an escape leads to one available portal, and the high five still scores exactly once',()=>{
  const {state,untilSearch,approach,ticks,push,group,close}=fixture();
  untilSearch();
  const h=state.search,first=h.target;
  h.trick='escape';h.bolt=false;
  approach(first);ticks(50);push(h.spot);ticks(100);
  assert.notEqual(h.target,first);
  assert.equal(h.escape,null);assert.equal(state.found,0);
  approach(h.target);ticks(38);
  assert.ok(h.revealed);
  ticks(3,[group.getObjectByName('Peek').position.clone()]);
  assert.equal(state.found,1);
  close();
});

test('a flutter stays in reach and scores on contact, or re-hides without subtracting a find',()=>{
  const {head,group,state,ticks,close,approach,untilSearch,push}=fixture();
  for(const catchIt of [true,false]){
    untilSearch();
    state.search.bolt=true;
    approach(state.search.target);ticks(16);push(state.search.spot);
    assert.equal(state.phase,'flutter');
    const toy=group.getObjectByName('Peek');
    ticks(50);
    for(let i=0;i<220;i++){
      ticks(1);
      assert.ok(toy.position.distanceTo(head.position)<.49);
    }
    if(catchIt){
      ticks(1,[toy.position.clone()]);
      assert.equal(state.phase,'caught');
    }else{
      ticks(30);assert.equal(state.phase,'laugh');
      ticks(30);assert.equal(state.phase,'search');
    }
    assert.equal(state.found,1);
  }
  close();
});

test('one 120 second clock pauses during speech and tracking loss, then shows the best and replays',()=>{
  let ms=0;
  const {head,group,state,ticks,close,untilSearch}=fixture(space,{trackingClock:{now:()=>ms}});
  assert.equal(state.remaining,120);
  untilSearch();
  const during=state.remaining;ticks(10);
  assert.equal(state.remaining,during);
  ticks(65);
  const running=state.remaining;
  assert.ok(running<during);
  ms+=300;ticks(1);assert.equal(state.remaining,running);
  head.position.x=NaN;ticks(90);head.position.x=0;
  assert.equal(state.remaining,running);
  state.found=3;
  ticks(Math.ceil(running/.02)+50);
  assert.equal(state.phase,'finish');assert.equal(state.remaining,0);
  assert.ok(state.best>=3);
  const toy=group.getObjectByName('Peek');
  assert.ok(toy.visible && group.getObjectByName('Peek stopwatch').visible);
  ticks(1,[toy.position.clone()]);
  assert.equal(state.phase,'search');assert.equal(state.round,1);
  assert.equal(state.found,0);assert.equal(state.remaining,120);
  assert.deepEqual(new Set(state.search.themes),new Set([WOOD,MOON,CLOUD,HOLLOW,SNOW]));
  assert.equal(state.search.visited.size,0);
  assert.ok(state.best>=3);
  close();
});

test('nothing is left of the guides, the seals or the home, and every line has its sound',()=>{
  const {group,untilSearch,ticks,close}=fixture();
  untilSearch();ticks(900);
  for(const name of ['Peek paw trail','Peek’s loft','Expedition star','Runaway hat'])
    assert.equal(group.getObjectByName(name),undefined);
  close();
  assert.ok(existsSync(new URL('./peek-voice.ogg',import.meta.url)));
  assert.deepEqual(LINES.again,[[0,2.02],[4.841,2.44]]);
  assert.ok(!LINES.hide && !LINES.call);
  for(const kind of ['hello','ready','nope','spot','tag','again'])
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
      toy.pose(t,.4,.12,1,0,0,false,s,1,{flight:.67});
      stage.updateMatrixWorld(true);
      const target=mesh.localToWorld(toy.paw.clone());
      const palm=hand.getWorldPosition(new Vector3());
      assert.ok(palm.distanceTo(target)<.008);
      assert.equal(tag(target,{x:0,y:0,z:0},[palm],[],false),palm);
    }
  }
  toy.dispose();disposeGame(stage);
});
