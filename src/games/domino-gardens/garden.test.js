import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Matrix4 } from 'three';
import { families, random, LIMIT, handForRound } from './settings.js';
import { shape } from './structures.js';
import { habitat, furnitureBounds } from './room.js';
import { garden, plan, plant, extend, connected } from './planner.js';
import { cascade, strike, fallPose } from './cascade.js';
import { grip, input, launch, fly } from './interaction.js';
import { roundController } from './round.js';

const bounds={scanned:true,mode:'front',x0:-2.45,x1:2.45,z0:.15,z1:4,floorY:-1.15,ceilY:1.25};
const eye=new Vector3(0,.28,.84);
const rooms=[
  habitat(bounds),
  habitat({...bounds,x0:-.44,x1:.44,z1:.94}),
  habitat({...bounds,x0:-.38,x1:.38,ceilY:.27}),
  habitat({...bounds,mode:'around',z0:-2,floorY:-.83},[
    {x0:-.45,x1:.6,z0:.38,z1:2.3,bottom:0,top:.85},{x0:.5,x1:1.9,z0:-1.4,z1:.65,bottom:0,top:1.35}]),
  habitat(null),
  habitat({...bounds,mode:'front'},[{x0:-1.7,x1:-.4,z0:1.1,z1:3,bottom:0,top:.95}])
];
function separate(t,b){
  if(t.y+t.h<=b.y+1e-6||b.y+b.h<=t.y+1e-6)return true;
  for(const axis of [t.yaw,t.yaw+Math.PI/2,b.yaw,b.yaw+Math.PI/2]){
    const span=v=>.5*(v.d*Math.abs(Math.cos(v.yaw-axis))+v.w*Math.abs(Math.sin(v.yaw-axis)));
    if(Math.abs((t.x-b.x)*Math.sin(axis)+(t.z-b.z)*Math.cos(axis))>=span(t)+span(b)-.00001)return true;
  }
  return false;
}

test('full and compact sculptures have nonintersecting stock, bounded footprints and reachable contact angles',()=>{
  for(const k of families)for(let i=0;i<32;i++){
    const m=shape(k,i*152837,i%2===0);
    assert.ok(connected(m));
    for(const t of [...m.tiles,...m.parts]){
      assert.ok(Number.isFinite(t.x+t.y+t.z+t.yaw+t.w+t.h+t.d+t.birth));
      assert.ok(Math.hypot(t.x,t.z)<m.radius);
    }
    for(const t of m.tiles){
      for(let j=0;j<t.id;j++)assert.ok(separate(t,m.tiles[j]),k+' contact '+t.id+' '+j);
      for(const edge of t.edges){
        if(edge.delay)continue;
        const u=m.tiles[edge.to],d=Math.hypot(t.x-u.x,t.z-u.z);
        assert.ok(d>.77&&d<1.42);
        assert.ok(Math.hypot(d-t.d,u.y-t.y)<t.h);
      }
      if(t.stack&&t.y)assert.ok(t.supports.some(id=>Math.abs(m.tiles[id].y+t.h-t.y)<1e-6));
      if(t.y&&!t.stack)assert.ok(m.parts.some(b=>Math.abs(b.y+b.h/2-t.y)<.001),'missing tread');
    }
    if(k==='helix'){
      const steps=m.tiles.filter(t=>t.y);
      assert.ok(steps.at(-1).y>7);
      for(const a of steps)for(const b of steps){
        if(Math.abs(a.id-b.id)>5&&Math.hypot(a.x-b.x,a.z-b.z)<1.5)assert.ok(Math.abs(a.y-b.y)>a.h+1);
      }
    }
    if(k==='bridge'){
      assert.ok(m.tiles.some(t=>!t.y&&Math.abs(t.z)<.01&&Math.abs(t.x)<1));
      assert.ok(m.parts.filter(v=>Math.abs(v.z)<1.1).every(v=>v.y-v.h/2>2.1));
    }
  }
});

test('world boxes rotate into the stage, nonrectangular floor and changing scene limits are respected',()=>{
  const transform=new Matrix4().makeRotationY(-Math.PI/2).setPosition(0,-1.36,0);
  const list=furnitureBounds([{min:[.45,0,.6],max:[.95,.8,1.2]},null,{label:'floor',min:[0,0,0],max:[2,0,1]}],transform,-1.36);
  assert.equal(list.length,1);
  const pts=[[-2,0],[2,0],[2,1],[0,1],[0,3],[-2,3]].map(([x,z])=>({x,z,y:-1.36}));
  const s=habitat(bounds,list,[{label:'floor',pts}]);
  assert.ok(!s.clear(-.94,.7,.05));assert.ok(!s.clear(1,2,.05));assert.ok(s.clear(-1.6,1.7,.2));
  assert.equal(rooms[4].measured,false);
  assert.equal(habitat({scanned:true,x0:NaN,floorY:Infinity}).floor,-1.35);
  const g=garden();
  plant(g,plan(g,rooms[4],'tree',{x:0,z:1},6),0);
  const before=JSON.stringify(g.tiles[0]);
  const p=plan(g,rooms[5],'wall',{x:-1,z:2},8);
  assert.ok(p&&rooms[5].clear(p.x,p.z,p.r));
  assert.equal(before,JSON.stringify(g.tiles[0]));
});

function replay(g,starts,dt){
  const seen=new Set(),sim=cascade(g,starts,(_,t)=>{assert.ok(!seen.has(t.id));seen.add(t.id);});
  assert.ok(sim.end<100);
  const out={};
  const draw=(t,u)=>{
    fallPose(t,u,out);
    assert.ok(Number.isFinite(out.y+out.x+out.z+out.yaw+out.tilt)&&out.y>=0);
  };
  for(let t=0;t<sim.end+.8;t+=dt)if(sim.step(t,draw))break;
  assert.equal(seen.size,g.tiles.length);
  assert.equal(sim.settled,g.tiles.length);
  assert.ok(sim.step(sim.end+2,draw));
  return sim.end;
}

test('seeded overlapping, furniture, edge and out-of-bounds throws always resolve and propagate',()=>{
  for(let trial=0;trial<144;trial++){
    const rng=random(trial*11891),room=rooms[trial%rooms.length],g=garden();
    try{
      const deck=handForRound(trial+1,room.area);
      for(const k of deck){
        const target=trial%4<2?{x:0,z:.4}:{x:rng()*7-3.5,z:rng()*7-2};
        const p=plan(g,room,k,target,Math.floor(rng()*1e8));
        if(p){
          assert.ok(room.clear(p.x,p.z,p.r,p.model.maxY*p.unit));
          for(const existing of g.plots)assert.ok(Math.hypot(existing.x-p.x,existing.z-p.z)>existing.r+p.r);
          plant(g,p,0);
        }else assert.ok(extend(g,room,k,0),'no extension for '+k);
        assert.ok(connected(g));
      }
      assert.ok(g.tiles.length<=LIMIT.tiles&&g.parts.length<=LIMIT.timber);
      for(const t of g.tiles){
        assert.ok(room.clear(t.x,t.z,.012,t.y+t.h));
        for(let i=0;i<t.id;i++){
          const a=g.tiles[i];
          if(Math.abs(t.x-a.x)<.08&&Math.abs(t.z-a.z)<.08)assert.ok(separate(t,a),'overlap '+JSON.stringify([t,a]));
        }
      }
      replay(g,[Math.floor(rng()*g.tiles.length)],.11);
    }catch(error){throw Error('Seed '+trial+' '+error.message,{cause:error});}
  }
});

test('strikes anywhere including connectors meet once and survive long frames and cycles',()=>{
  const g=garden();
  for(const [i,k] of ['spiral','helix','pyramid','wall','bridge'].entries()){
    const p=plan(g,rooms[0],k,{x:0,z:1.2},7+i);assert.ok(p);
    plant(g,p,0);
  }
  assert.equal(g.plots.length,5);
  const id=g.paths[0].id;
  for(const t of [0,id,Math.floor(g.tiles.length/2),g.tiles.length-1,...g.plots.map(p=>p.port)]){
    const d=replay(g,[t],1/36);
    assert.equal(replay(g,[t],.38),d);
  }
  replay(g,[id,id,id+1,0],1/90);
  const target=g.tiles[0];
  assert.equal(strike(g.tiles,{x:target.x,z:target.z,y:2},{x:target.x,z:target.z,y:0}).id,0);
  assert.equal(strike(g.tiles,{x:7,y:1,z:8},{x:8,y:1,z:8}),null);
  g.tiles[id].edges=[];assert.ok(!connected(g));
});

test('no pickup on a pass, exclusive hands, bounded throws, rest drops and conservative loss recovery',()=>{
  const item={mode:'ready',p:new Vector3(0,0,.54),age:0,v:new Vector3(),previous:new Vector3(),r:.044};
  const l=grip('left'),r=grip('right');
  let releases=0;
  function move(g,h,t){input(g,h,[item],t,.02,(o,v)=>{releases++;assert.ok(v.length()<=2.90001);launch(o,v,-1);},()=>{});}
  const palm={x:0,y:0,z:.54};
  move(l,palm,0);assert.equal(l.held,null);
  move(l,{...palm,active:true},.02);move(r,{...palm,active:true},.02);
  assert.equal(r.held,null);assert.equal(l.held,item);
  for(let i=0;i<12;i++)move(l,null,.04+i*.02);
  assert.equal(releases,0);assert.equal(item.mode,'return');
  item.mode='ready';move(r,palm,.33);
  for(let j=0;j<6;j++)move(r,{...palm,x:j*.12,active:true},.35+j*.02);
  move(r,{...palm,x:.58,end:true},.47);assert.equal(releases,1);
  for(const v of [item.v.clone(),new Vector3(),new Vector3(0,0,-2)]){
    launch(item,v,rooms[4].floor);
    for(let i=0;i<100&&item.mode==='flying';i++){
      item.age+=.02;fly(item,.02,rooms[4],null,()=>{});
      assert.ok(item.p.y>=rooms[4].floor&&item.p.z>=rooms[4].z0);
    }
    assert.equal(item.mode,'landed');
  }
});

function fixture(){
  const noop=()=>{};
  const v={reset:noop,rack:items=>items.length*.099+.052,register:noop,pulse:noop,display:noop,collect:noop,actuate:noop,
    drawTile:noop,grow:()=>0,recycle:t=>t>1.6};
  const ctl=roundController({portal:new Vector3(),scan:()=>rooms[0],view:v,audio:{play:noop,open:noop,dispose:noop}});
  const tick=(hands=[],dt=1/36)=>ctl.update(dt,hands,eye);
  const until=fn=>{for(let i=0;i<2500&&!fn();i++)tick();assert.ok(fn(),ctl.state.phase);};
  function drop(i,id='right'){
    const o=ctl.state.items[i];until(()=>o.mode==='ready');
    const {x,y,z}=o.p;
    tick([{id,x,y,z,active:true}]);assert.equal(o.mode,'held');
    tick([{id,x,y,z,end:true}]);assert.equal(o.mode,'flying');
  }
  return {ctl,tick,until,drop};
}
test('prewarm is silent, rapid drops overlap, gating, miss return, cascade, cleanup, replay and exit',()=>{
  const {ctl,tick,drop,until}=fixture(),s=ctl.state;
  tick();assert.equal(s.phase,'opening');ctl.opened();
  for(let i=0;i<6;i++){
    const count=s.items.length;
    assert.equal(count,i?5:3);
    for(let j=0;j<count;j++)drop(j,j%2?'left':'right');
    assert.equal(s.phase,'plant');until(()=>s.phase==='ball');
    assert.equal(s.placed,count);assert.ok(connected(ctl.garden));
    if(i===0){
      drop(0);s.items[0].p.set(2.32,-.6,3.8);
      until(()=>s.phase==='ball');assert.equal(s.fallen,0);
    }
    drop(0);
    until(()=>s.phase==='admire');
    assert.equal(s.fallen,s.tiles);until(()=>s.round===i+1);
    assert.equal(s.tiles,0);
  }
  ctl.dispose();tick();assert.equal(s.items.length,0);
  for(const phase of ['held','plant','cascade','return']){
    const f=fixture();f.ctl.opened();const st=f.ctl.state;
    if(phase==='held'){
      f.until(()=>st.items[0].mode==='ready');
      const {x,y,z}=st.items[0].p;f.tick([{id:'right',x,y,z,start:true}]);
    }else{
      for(let i=0;i<st.items.length;i++)f.drop(i);
      f.until(()=>st.placed>0);
      if(phase!=='plant'){f.until(()=>st.phase==='ball');f.drop(0);f.until(()=>st.phase===phase);}
    }
    f.ctl.dispose();f.tick();assert.equal(st.items.length,0);assert.equal(f.ctl.garden,null);
  }
});

test('a later bridge spans an existing green run and triggers it only at the side spur',()=>{
  const room=habitat({...bounds,x0:-3,x1:3}),g=garden();
  for(const [kind,x] of [['tree',-1.65],['pyramid',1.65]])plant(g,plan(g,room,kind,{x,z:2},38),0);
  const p=plan(g,room,'bridge',g.paths[Math.floor(g.paths.length/2)],7);
  assert.notEqual(p.crossing,undefined);
  const old=g.tiles[p.crossing],before=old.edges.length;
  const plot=plant(g,p,0);
  assert.equal(old.edges.length,before);
  const top=g.tiles.slice(plot.base).find(t=>Math.hypot(old.x-t.x,old.z-t.z)<.002);
  assert.ok(top.y>old.h+.055);
  assert.ok(connected(g));
  replay(g,[old.id],.054);replay(g,[top.id],.023);
});
