import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Vector3} from 'three';
import {layout,axis,track,knob,fits,headClear} from './lift/layout.js';
import {mechanism,drumRadius} from './lift/mechanism.js';
import {crosses,sag} from './lift/shoal.js';
import {createLift} from './lift/game.js';

const V=(...v)=>new Vector3(...v);
const eye=V(0,.24,1.8);
const area={floor:-1.35,floorY:-1.35,ceilY:1.14,width:1.1,height:.66,glass:-.018,
  x0:-2,x1:2,z0:.15,z1:3,boxes:[],edges:[]};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

test('lift | sitting, standing and hub spacing clear the full swing, floor rim and pane',()=>{
  for(const head of [eye,V(0,.24,.772),V(0,-.23,1.55),V(.32,.24,2.32),V(0,.24,1.12)]){
    const l=layout(area,head),p=V();
    assert.ok(l&&fits(area,l)&&headClear(l,head));
    assert.ok(l.half*Math.SQRT2+.03<.94*l.hole.r);
    assert.ok(l.inlet.y>l.exit.y&&l.exit.z<area.glass-.09);
    let last=Infinity;
    for(let i=0;i<=100;i++){
      const t=i/100;
      track(p,l,t);
      assert.ok(p.y<last&&p.y>l.hole.y);
      last=p.y;
      if(p.z<area.glass+.025){
        assert.ok(Math.abs(p.y)+.067<area.height/2&&Math.abs(p.x)+l.trough+.04<area.width/2);
      }
      axis(p,l,t);
      near(Math.hypot(p.x-l.base.x,p.z-l.base.z),l.arm);
      assert.ok(p.z>l.half+.024);
      assert.ok(knob(p,l,t,0).distanceTo(head)<.7);
    }
    axis(p,l,1);near(p.x,l.inlet.x);near(p.z,l.inlet.z+.025);
    near(knob(p,l,1,0).y-knob(V(),l,0,0).y,.19);
  }
});

test('lift | mirror around furniture and reject a late obstruction anywhere on the arc or flume',()=>{
  const l=layout(area,eye);
  const furniture=new Box3(V(.20,-1.4,1.02),V(.57,.35,1.27));
  const mirrored=layout({...area,boxes:[furniture]},eye);
  assert.ok(mirrored&&mirrored.side===-l.side);
  for(const p of [axis(V(),l,.48).setY(l.high),track(V(),l,.65),l.base,l.pivot]){
    const block=new Box3().setFromCenterAndSize(p,V(.11,.17,.11));
    assert.equal(fits({...area,boxes:[block]},l),false);
  }
  assert.equal(fits({...area,floor:NaN},l),false);
  assert.equal(headClear(l,l.pivot),false);
  assert.equal(layout({...area,ceilY:-.34},eye),null);
});

function rig(){
  const l=layout(area,eye),r=mechanism(l,()=>{});
  const go=(h,n=1)=>{for(let i=0;i<n;i++)r.step(.01,h?[h]:[],eye,area);};
  return {...r,go,l};
}
function fist(s,id='left'){
  return {id,hand:true,shape:{curl:.7,palm:s.lever.clone()}};
}

test('lift | either fist or controller can brake midway and transfer without snapping',()=>{
  const {s,l,go}=rig();
  for(const id of ['left','right']){
    const a=fist(s,id);
    go(a);assert.equal(s.owner,id);
    a.shape.palm.y-=.095;go(a,60);near(s.lift,.5);
    near(s.drum*drumRadius,s.net.y-l.high);
    a.shape.curl=.08;go(a);assert.equal(s.owner,null);
    go(null,55);near(s.lift,.5);
    const b={id:id==='left'?'right':'left',hand:false,active:true,...s.lever};
    go(b);near(s.lift,.5);
    b.y+=.095;go(b,70);near(s.lift,1);
    b.active=false;go(b);assert.equal(s.owner,null);
  }
});

test('lift | short loss, jumps and a missing palm cannot create travel or drop a catch',()=>{
  const {s,go}=rig(),a=fist(s);
  go(a);a.shape.palm.y-=.085;go(a,26);
  s.captured.push(2);
  go(null,10);
  assert.equal(s.tracked,false);
  const depth=s.lift;
  a.shape.palm.y+=.10;go(a,6);near(s.lift,depth);
  a.shape.palm.y-=.17;go(a,13);near(s.lift,depth);
  a.shape=null;go(a,80);assert.equal(s.owner,null);
  assert.deepEqual(s.captured,[2]);near(s.lift,depth);
});

test('lift | swept belly crossing accepts one or many, excludes the edge and never attaches by waiting',()=>{
  const {s,l}=rig(),h=l.half;
  const body=x=>({age:3,size:.16,belly:.03,p:s.net.clone().add(V(x,.085,0)),prev:V(),gap:-1});
  const a=body(0),b=body(-.5*h),c=body(h*1.06);
  for(const f of [a,b,c]){
    f.prev.copy(f.p);assert.equal(crosses(f,s,h),false);
  }
  s.net.y+=.26;s.speed=2;
  assert.ok(crosses(a,s,h));assert.ok(crosses(b,s,h));assert.ok(!crosses(c,s,h));
  near(sag(s,h,-1,.5),0);
  assert.ok(sag(s,h,0,0)<0);
});

test('lift | empty lifts are repeatable and sideways noise cannot swing the basket',()=>{
  const {s,go}=rig();
  for(let i=0;i<2;i++){
    const a=fist(s);go(a);
    for(const dy of [-.095,-.095,.095,.095]){
      a.shape.palm.y+=dy;a.shape.palm.x-=.021;go(a,52);
    }
    a.shape.curl=0;go(a);
    assert.equal(s.phase,'ready');near(s.turn,0);
  }
  assert.equal(s.misses,2);assert.equal(s.rescued,0);
});

function play(z=1.8,space={...area}){
  const head=new Group(),group=new Group(),boxes=[];
  head.position.copy(eye).z=z;
  const ctx={head,group,room:{glassZ:area.glass,furniture:()=>boxes},PW:1.1,PH:.66,space:()=>space};
  const g=createLift(ctx),s=g.state;
  let input;
  function go(n=1,dy=0,dx=0){
    for(let i=0;i<n;i++){
      if(input){input.y+=dy/n;input.x+=dx/n;}
      g.update(1/60,0,[],input?[input]:[]);
    }
  }
  function take(){
    input={id:'right',active:true,hand:false,...s.lever};go(2);
  }
  function lift(){
    take();go(40,-.201);go(24);go(40,.201);go(12);
  }
  function release(){input=null;go();}
  return {g,s,go,take,lift,release,head,space,boxes,group};
}

test('lift | re-immersing a catch releases it only below the waterline',()=>{
  const {s,g,go,lift}=play();
  go(145);lift();
  assert.ok(s.captured.length);
  const count=s.captured.length;
  go(25,-.117);assert.equal(s.captured.length,count);
  go(42,-.081);assert.equal(s.captured.length,0);
  assert.ok(s.fish.every(f=>f.state==='swim'));
  g.dispose();
});

test('lift | blocked delivery freezes, crosses the actual pane, reunites five and replays',()=>{
  const {s,g,go,lift,release,boxes,head,space}=play();
  const phases=new Set();
  let blocked=false;
  go(145);
  for(let lap=0;lap<15&&s.cycle===1;lap++){
    lift();
    if(!s.captured.length){release();continue;}
    go(4,0,-.01);near(s.turn,0);
    go(24,0,-.103);
    for(let j=0;j<60&&s.phase!=="docked";j++)go();
    assert.equal(s.phase,"docked");release();
    for(let i=0;i<1000&&s.phase!=='ready';i++){
      phases.add(s.phase);
      if(!blocked&&s.phase==='tipping'){
        blocked=true;
        // Cut the delivery off with an updated room scan.
        boxes.push({min:[-.28,-.46,.08],max:[.28,.36,.36]});
        go(70);assert.ok(!s.placementValid);
        const t=s.time,ids=s.captured.slice(),n=s.rescued;
        go(40);near(s.time,t);assert.deepEqual(s.captured,ids);assert.equal(s.rescued,n);
        boxes.length=0;space.floorY=NaN;go(40);near(s.time,t);
        space.floorY=area.floor;head.position.x=NaN;go(36);near(s.time,t);
        head.position.copy(eye);
      }
      go();
      const home=s.fish.filter(f=>f.state==='home');
      assert.equal(s.rescued,home.length);
      assert.ok(home.every(f=>f.p.z<area.glass));
      if(s.phase==='reunion')assert.equal(s.rescued,5);
    }
  }
  for(const p of ['docked','tipping','delivering','returning','reunion'])assert.ok(phases.has(p),p);
  assert.ok(blocked);assert.equal(s.cycle,2);assert.equal(s.rescued,0);
  assert.equal(s.fish.length,5);assert.ok(s.fish.every(f=>f.state==='arrive'));
  g.dispose();
});

test('lift | fresh sessions remain isolated and short rooms use the same recessed crane',()=>{
  for(const z of [.772,1.8,.4]){
    const {g,s,go,group}=play(z);
    go(5);assert.equal(group.children.length,1);
    assert.equal(s.mode,'lift');
    assert.equal(s.compact,z===.4);assert.ok(s.placementValid);
    g.dispose();g.dispose();go();assert.ok(!group.children[0].visible);
  }
});

test('Carpet Cast opens the lift directly from the wall with no URL options',async()=>{
  const {default:entry}=await import('./index.js');
  const game=await entry.load(),head=new Group();
  head.position.copy(eye);
  const session=game.create({group:new Group(),head,room:{glassZ:area.glass},
    PW:area.width,PH:area.height,space:()=>area});
  try{
    session.update(1/72,0,[],[]);
    assert.equal(session.state.mode,'lift');
    assert.equal(session.state.phase,'ready');
    assert.equal(session.state.fish.length,5);
  }finally{session.dispose();}
});

test('Carpet Cast ignores a saved bowl link even with a completely blocked floor',async t=>{
  const previous=Object.getOwnPropertyDescriptor(globalThis,'location');
  Object.defineProperty(globalThis,'location',{configurable:true,value:{search:'?carpet=bowl'}});
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'location',previous);
    else delete globalThis.location;
  });
  const {default:entry}=await import('./index.js');
  const game=await entry.load(),head=new Group(),group=new Group();
  head.position.copy(eye);
  const room={glassZ:area.glass,furniture:()=>[{min:[-2,-1.35,0],max:[2,.9,3]}]};
  const session=game.create({group,head,room,PW:1.1,PH:.66,space:()=>area});
  t.after(()=>session.dispose());
  session.update(1/60,0,[],[{id:'left',active:true,x:0,y:0,z:1.48}]);
  assert.equal(session.state.mode,'lift');
  assert.ok(session.state.compact&&group.children[0].visible);
  assert.ok(group.getObjectByName('Swivelling derrick'));
  assert.equal(session.state.control,null);
  assert.equal(session.state.owner,null);
});

test('lift | small rooms keep a reachable control and a functioning lift and flume',()=>{
  const {s,g,go,lift,release}=play(.61);
  go(145);
  assert.ok(s.compact&&s.control);
  lift();
  const count=s.captured.length;
  assert.ok(count>0);
  go(28,0,-.11);go(35);release();go(420);
  assert.equal(s.rescued,count);
  assert.equal(s.phase,'ready');
  g.dispose();
});

test('lift | a persistent late obstruction relocates the same loaded crane once',()=>{
  const {s,g,go,take,lift,release,boxes,group}=play();
  go(145);lift();release();
  const ids=s.captured.slice(),crane=group.getObjectByName('Swivelling derrick');
  assert.ok(ids.length&&!s.compact);
  boxes.push({min:[-2,-1.35,0],max:[2,-.75,3]});
  go(250);
  assert.ok(s.compact&&s.control&&s.placementValid);
  assert.equal(group.getObjectByName('Swivelling derrick'),crane);
  assert.deepEqual(s.captured,ids);
  boxes.length=0;
  take();go(28,0,-.11);go(35);release();go(420);
  assert.equal(s.rescued,ids.length);
  assert.ok(s.compact);
  g.dispose();
});
