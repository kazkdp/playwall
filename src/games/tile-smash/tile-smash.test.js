import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Bone, BoxGeometry, Group, MeshBasicMaterial, Skeleton, SkinnedMesh, Vector3,
} from 'three';
import { play } from './simulation.js';
import { chamber } from './chamber.js';
import { makeRally } from './rally.js';
import { BUBBLE, RADIUS, SUPER, sweepBox, aim, palm, swept, track } from './physics.js';
import {
  BLAST, ICE, MIRROR, JELLY, GOLD, RAINBOW, WALL, STAR, BACK, advance, strike, sweepStage, tickStage,
} from './formations.js';
import { wear } from './hands.js';
import { orb } from './orb.js';
import { regions } from './fracture.js';
import { CAPACITY, MOTES, debris } from './debris.js';
import { soundscape, LIMIT } from './audio.js';

const dt=1/72;
function hand(id='left',x=-.18,y=-.17,z=.9) {
  return {id,hand:true,shape:{palm:{x,y,z:z-.018},normal:{x:0,y:0,z:-1},curl:.28}};
}
function game(w=1.1,h=.66,eye=1.35) {
  const events=[], broken=[];
  const fx={sound:name=>events.push(name),burst:t=>broken.push(t)};
  const g=makeRally(w,h,-.018,fx,eye);
  return {...g,events,broken,fx,s:g.state.stage,b:g.state.orb};
}
function until(g,predicate,hands,seconds=6) {
  for(let i=0;i<seconds*72;i++) {
    if(predicate()) return;
    g.update(dt,hands);
  }
  assert.fail(JSON.stringify([g.state.phase,g.b.p,g.s.number,g.s.remaining,g.state.returns]));
}

test('one continuous orb in front of vertical faces, through glass and back with either hand',()=>{
  for(const id of ['left','right']) {
    const g=game(), b=g.b, p=new Vector3();
    assert.ok(BACK<STAR && STAR<WALL && WALL<-1.5);
    assert.ok(g.s.tiles.length>=65);
    assert.ok(g.s.tiles.some(t=>t.z<WALL-.4));
    assert.ok(new Set(g.s.tiles.map(t=>t.y)).size>=8);
    let room=false;
    const hands=[hand(id)];
    for(let i=0;i<225;i++) {
      p.copy(b.p);
      g.update(dt,hands);
      assert.equal(g.state.orb,b);
      assert.ok(b.p.distanceTo(p)<.12);
      assert.ok(b.p.distanceTo(g.state.head)>=BUBBLE+b.r-1e-7);
      room ||= b.p.z>.36;
      if(g.state.returns && b.p.z<0) break;
    }
    assert.ok(room);
    assert.equal(g.state.returns,1);
    assert.ok(b.v.z<0);
    assert.ok(g.state[id].contact.z>0);
  }
});

test('earliest swept contact wins once, including simultaneous contacts and fast relative motion',()=>{
  assert.ok(swept(new Vector3(0,0,-.2),new Vector3(0,0,.2),
    new Vector3(-.25,0,0),new Vector3(.25,0,0),.09)<.5);
  const g=game();
  until(g,()=>g.state.returns,[hand(),hand('right')]);
  assert.ok(g.state.left.pulse>0);
  assert.ok(g.state.right.pulse>0);
  assert.equal(g.events.filter(n=>n==='duo').length,1);
  for(let i=0;i<25;i++) g.update(dt,[hand(),hand('right')]);
  assert.equal(g.state.returns,1);
});

test('reflection follows palm yaw, pitch and lateral motion, without force rewards',()=>{
  const g=game(), h=palm('left'), out=new Vector3();
  g.b.p.set(0,0,.7); h.p.copy(g.b.p); g.b.v.set(0,0,1);
  for(const sign of [-1,1]) {
    h.n.set(.23*sign,.16,-1).normalize();
    aim(out,g.s,g.b,h);
    assert.ok(out.x*sign>0 && out.y>0 && out.z<0);
    h.n.set(0,0,-1); h.v.set(.53*sign,0,0);
    aim(out,g.s,g.b,h);
    assert.ok(out.x*sign>0);
    h.v.setScalar(0);
  }
  h.n.set(0,0,-1);
  aim(out,g.s,g.b,h);
  assert.equal(out.x,0);
  assert.equal(out.y,0);
});

test('missing, stale, invalid and discontinuous samples cannot synthesize a swing',()=>{
  const h=palm('left'), a=hand();
  track(h,[a],dt,-.018);
  assert.ok(h.valid && !h.ready);
  track(h,[hand('left',.6)],dt,-.018);
  assert.ok(!h.valid);
  for(const input of [[],[{...a,hand:false}],[hand('left',NaN)],[a]]) {
    track(h,input,dt,-.018,input[0]===a);
    assert.ok(!h.ready);
    track(h,[a],dt,-.018);
    assert.equal(h.v.length(),0);
    assert.ok(!h.ready);
  }
  const g=game();
  until(g,()=>g.b.p.z>.16,[a]);
  const before=g.b.p.clone();
  for(let i=0;i<150;i++) g.update(dt,[]);
  assert.equal(g.state.phase,'waiting');
  assert.ok(g.b.p.equals(before));
  g.update(dt,[hand('left',before.x,before.y,before.z)]);
  assert.equal(g.state.returns,0);
  until(g,()=>g.state.returns,[a]);
});

test('miss curves back, retains tile damage and accepts a gentle touch',()=>{
  const g=game(), far=hand('left',-.66);
  strike(g.s,g.s.tiles[0],g.fx);
  until(g,()=>g.events.includes('recover'),[far]);
  assert.equal(g.s.remaining,g.s.tiles.length-1);
  until(g,()=>g.state.returns,[hand()]);
  assert.equal(g.b.power,0);
});

test('a centre opening deflects from the closed reactor and cannot initiate a finisher',()=>{
  const g=game();
  g.state.phase='arena';
  g.b.p.set(0,0,WALL+.24);
  g.b.v.set(0,0,-4);
  until(g,()=>g.events.includes('shield'),[hand()]);
  assert.ok(g.b.p.z<WALL-.8 && g.b.v.z>0);
  assert.equal(g.s.collected,0);
  assert.equal(g.s.wave,false);
  assert.equal(play(0,'still',1.1,.66,1.35,12).launches,0);
  assert.equal(play(0,'central',1.1,.66,1.35,12).launches,0);
});

test('one activation per key, all three unlock, held charge requires another gentle touch',()=>{
  const g=game(), far=[hand('left',-.86)];
  until(g,()=>g.state.phase==='recover',far);
  for(let i=0;i<3;i++) {
    const t=g.s.keys[i];
    assert.ok(strike(g.s,t,g.fx));
    assert.equal(strike(g.s,t,g.fx),false);
    until(g,()=>!t.alive,far);
    assert.equal(g.s.collected,i+1);
    if(i<2) assert.equal(g.state.phase,'recover');
  }
  until(g,()=>g.state.phase==='ready',far);
  for(let i=0;i<160;i++) g.update(dt,far);
  assert.equal(g.state.phase,'ready');
  assert.ok(g.b.r>RADIUS*2);
  until(g,()=>g.state.phase==='launch',[hand()]);
  assert.equal(g.b.power,1);
  assert.ok(g.b.r<=SUPER);
  until(g,()=>g.state.phase==='wave',[hand()]);
  assert.ok(g.s.remaining>0 && g.b.p.z<WALL-.8);
  until(g,()=>g.state.phase==='celebrate',[hand()]);
  assert.equal(g.s.remaining,0);
  assert.equal(new Set(g.broken).size,g.s.tiles.length);
  until(g,()=>g.s.number===2,[hand()]);
  assert.equal(g.s.collected,0);
  assert.equal(g.s.remaining,g.s.tiles.length);
});

test('all nine materials fracture once, bounded waves, blast, ice and rainbow chains terminate',()=>{
  const kinds=new Set();
  for(let n=0;n<8;n++) {
    const g=game();
    for(let i=0;i<n;i++) advance(g.s);
    for(const t of g.s.tiles) kinds.add(t.kind);
    const first=g.s.tiles.find(t=>[BLAST,ICE,RAINBOW].includes(t.kind))??g.s.tiles[0];
    strike(g.s,first,g.fx);
    strike(g.s,first,g.fx);
    for(let i=0;i<100;i++) tickStage(g.s,dt,g.fx);
    if(first.kind===ICE) {
      const neighbor=g.s.tiles.find(t=>t!==first && t.kind===ICE &&
        Math.abs(t.z-first.z)<.16 && Math.hypot((t.x-first.x)/g.s.dx,(t.y-first.y)/g.s.dy)<1.1);
      if(neighbor) assert.ok(g.broken.includes(neighbor));
    }
    if(first.kind===BLAST || first.kind===RAINBOW) assert.ok(g.broken.length>1);
    sweepStage(g.s,first);
    for(let i=0;i<150;i++) tickStage(g.s,dt,g.fx);
    assert.equal(g.s.remaining,0);
    assert.equal(g.broken.length,g.s.tiles.length);
    assert.equal(new Set(g.broken).size,g.broken.length);
    assert.ok(g.broken.length<=CAPACITY && MOTES<=400);
  }
  assert.equal(kinds.size,9);
});

test('irregular cells reassemble the entire bevel outline without missing area',()=>{
  for(let i=0;i<3;i++) {
    const cells=regions(i);
    assert.equal(cells.length,8);
    let area=0;
    for(const poly of cells) {
      assert.ok(poly.length>=3);
      poly.forEach(([x,y],k)=>{
        const [a,b]=poly[(k+1)%poly.length];
        area+=(x*b-y*a)/2;
      });
    }
    assert.ok(Math.abs(area-(.94*.94-2*.06*.06))<1e-5);
  }
});

test('separated sockets, unique IDs, finite locations and bounded counts over four cycles',()=>{
  const {s}=game();
  for(let n=0;n<32;n++) {
    assert.equal(s.tiles.filter(t=>t.kind===GOLD).length,3);
    assert.ok(s.tiles.length>=65 && s.tiles.length<=CAPACITY);
    assert.deepEqual(s.keys.map(t=>t.index),[0,1,2]);
    assert.ok(s.keys.some(t=>t.x<0) && s.keys.some(t=>t.x>0));
    assert.ok(s.tiles.every(t=>t.alive && t.delay===Infinity && Number.isFinite(t.x+t.y+t.z+t.color)));
    advance(s);
  }
});

test('one-hand loops on every layout and repeat, with aspect, height, reach and clearance checks',()=>{
  const sizes=[[.6,.4,.88],[1.1,.66,1.35],[2.8,1.8,2.2],[2.8,.4,1.4],[.6,1.8,1.4]];
  for(let i=0;i<16;i++) {
    const result=play(i,i%5===0?'seated':'accurate',...sizes[i%5]);
    assert.equal(result.reason,'complete',JSON.stringify(result));
    assert.equal(result.keys,3);
    assert.equal(result.launches,1);
  }
});

test('overlay borrows a live skeleton and restores both SDK silhouettes across re-entry',()=>{
  const model=new Group(), skin=new SkinnedMesh(new BoxGeometry(),new MeshBasicMaterial());
  skin.bind(new Skeleton([new Bone()]));
  const outline=skin.clone();
  outline.renderOrder=999;
  model.add(skin,outline);
  for(let i=0;i<3;i++) {
    const glove=wear(model,new MeshBasicMaterial());
    assert.equal(glove.overlay.skeleton,skin.skeleton);
    assert.equal(glove.overlay.geometry,skin.geometry);
    assert.ok(!skin.visible && !outline.visible);
    glove.restore();
    assert.ok(skin.visible && outline.visible);
    assert.equal(model.children.length,2);
  }
});

test('audio protects important voices and stops all sources on exit',()=>{
  let active=0;
  const param={setTargetAtTime(){}};
  function node() {
    return {connect:n=>n,disconnect(){},start(){active++;},stop(){active--;},pan:{},gain:{},
      playbackRate:{},frequency:{...param},threshold:{},knee:{},ratio:{},attack:{},release:{}};
  }
  const ctx={currentTime:0,sampleRate:22050,createGain:node,createOscillator:node,
    createBufferSource:node,createDynamicsCompressor:node,createStereoPanner:node,
    createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)})};
  const audio=soundscape(()=>({ctx,master:node()}));
  audio.open();
  for(let i=0;i<60;i++) audio.sound('break',0,i%7);
  assert.equal(audio.count,8); // one per material, plus startup
  for(let i=0;i<50;i++) audio.sound('super');
  assert.equal(audio.count,LIMIT);
  audio.dispose();
  assert.equal(active,0);
  audio.open(); audio.open();
  assert.equal(audio.count,1);
  audio.dispose(); assert.equal(active,0);
});

test('core, shield and flight ribbon use complementary batches through translated, yawed glass',()=>{
  const g=game(), root=new Group(), draw=orb(root);
  root.position.set(.5,.7,-.018);
  root.rotation.y=.34;
  root.updateMatrixWorld(true);
  const [shell,outer,core,open,trail,tail]=root.children;
  for(let i=0;i<44;i++) {
    g.b.p.z=-.21+.01*i;
    draw(g.state,dt);
    if(i===0) assert.ok(!outer.visible && !open.visible && !tail.visible);
    if(i===21) {
      for(const [a,b] of [[shell,outer],[core,open],[trail,tail]]) {
        assert.ok(a.visible && b.visible);
        assert.equal(a.geometry,b.geometry);
        assert.equal(a.material.stencilRef,128);
        assert.equal(b.material.stencilWrite,false);
        assert.equal(a.material.uniforms.halfSpace.value,-1);
        assert.equal(b.material.uniforms.halfSpace.value,1);
        const z=root.localToWorld(g.b.p.clone()).applyMatrix4(a.material.uniforms.wall.value).z;
        assert.ok(Math.abs(z)<1e-6);
      }
    }
  }
  assert.ok(!shell.visible && !core.visible && outer.visible && open.visible && tail.visible);
});

test('an angled shot can bank while preserving forward progress',()=>{
  const g=game();
  g.state.phase='arena';
  g.b.p.set(g.s.half-.09,0,-.5);
  g.b.v.set(1.8,0,-3.1);
  g.update(dt,[hand()]);
  assert.ok(g.b.v.x<0 && g.b.v.z<0);
  assert.ok(g.events.includes('bank'));
  until(g,()=>g.state.phase!=='arena',[hand()]);
});

test('a prism propagates in its physical lane and a blast stays local',()=>{
  for(const kind of [BLAST,RAINBOW]) {
    const g=game(), t=g.s.tiles[1];
    t.kind=kind;
    strike(g.s,t,g.fx);
    for(let i=0;i<70;i++) tickStage(g.s,dt,g.fx);
    assert.ok(g.broken.length>1 && g.broken.length<g.s.tiles.length/2);
    if(kind===RAINBOW) assert.ok(g.broken.every(o=>o.y===t.y && Math.abs(o.z-t.z)<.32));
    else assert.ok(g.broken.every(o=>Math.hypot((o.x-t.x)/g.s.dx,(o.y-t.y)/g.s.dy)<2.17));
  }
});

test('swept oriented hits catch fast shots, distinguish rear strikes and change rebound angles',()=>{
  for(const kind of [MIRROR,JELLY,0]) {
    const g=game(),t=g.s.tiles[0],b=g.b;
    for(const o of g.s.tiles) o.alive=o===t;
    t.x=t.y=0;t.z=WALL;t.kind=kind;t.yaw=kind===MIRROR?.47:0;
    const sign=kind===0?1:-1;
    b.p.set(.022,.014,WALL-sign*.28); b.v.set(0,0,sign*105);
    const normal=new Vector3();
    assert.ok(sweepBox(b.p,b.v,b.r,t,.006,normal)<.004);
    assert.ok(normal.z*sign<0);
    chamber(g.s,b,g.fx).run(.006,0);
    assert.ok(t.crack && t.vz*sign>0 && (kind===MIRROR?t.u<0:t.u>0));
    if(kind===MIRROR) assert.ok(b.v.x>60);
    if(kind===JELLY) assert.ok(b.v.y>10 && b.v.z>0);
  }
});

test('holding both hands together cannot repeatedly fire power shots',()=>{
  const g=game();
  until(g,()=>g.state.returns>=5,[hand(),hand('right')],18);
  assert.equal(g.events.filter(n=>n==='duo').length,1);
});

test('a confined flight always returns even with grazing velocity',()=>{
  const g=game();
  g.state.phase='arena';
  g.b.p.set(0,0,-1);
  g.b.v.set(.13,0,0);
  until(g,()=>g.state.phase==='incoming',[hand()],1.8);
});

test('overlapping cascades reuse the same bounded shard and chip buffers and drain completely',()=>{
  const g=game(), root=new Group();
  const pool=debris(root,g.s,null,{value:0},()=>{});
  const buffers=root.children.map(m=>m.instanceMatrix);
  for(let i=0;i<CAPACITY*4;i++) pool.burst(g.s.tiles[i%g.s.tiles.length]);
  pool.draw(dt);
  const [a,b,c,soft,chips]=root.children;
  assert.equal(a.count+b.count+c.count,CAPACITY);
  assert.equal(soft.count+chips.count,MOTES);
  for(let i=0;i<95;i++) pool.draw(dt);
  root.children.forEach((m,i)=>{
    assert.equal(m.instanceMatrix,buffers[i]);
    assert.equal(m.count,0);
  });
});
