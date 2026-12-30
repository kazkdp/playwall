import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Bone, BoxGeometry, Group, MeshBasicMaterial, Skeleton, SkinnedMesh, Vector3,
} from 'three';
import { play } from './simulation.js';
import { impact, RAIL, tunnel } from './chamber.js';
import { makeRally, SPEED } from './rally.js';
import { BUBBLE, aim, palm, swept, track } from './physics.js';
import {
  WALL, BACK, strike, tickStage,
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
function tap(g,hands) {
  if(g.state.phase==='incoming' && g.b.p.z>.43)
    for(const h of hands) h.shape.palm.z-=.002;
  g.update(dt,hands);
}
function until(g,predicate,hands,seconds=6) {
  for(let i=0;i<seconds*72;i++) {
    if(predicate()) return;
    tap(g,hands);
  }
  assert.fail(JSON.stringify([g.state.phase,g.b.p,g.s.number,g.s.remaining,g.state.returns]));
}

test('one continuous orb in front of vertical faces, through glass and back with either hand',()=>{
  for(const id of ['left','right']) {
    const g=game(), b=g.b, p=new Vector3();
    assert.ok(BACK<WALL && WALL<0);
    assert.ok(g.s.tiles.length===96);
    assert.ok(g.s.tiles.every(t=>t.z===WALL));
    assert.ok(new Set(g.s.tiles.map(t=>t.y)).size>=8);
    let room=false;
    const hands=[hand(id)];
    for(let i=0;i<225;i++) {
      p.copy(b.p);
      tap(g,hands);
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
  assert.equal(g.state.right.pulse,0);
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
  g.update(dt,[]);
  assert.ok(Math.abs(g.b.p.distanceTo(before)-dt*SPEED)<1e-7);
  for(let i=0;i<149;i++) g.update(dt,[]);
  assert.ok(g.events.includes('recover'));
  assert.equal(g.s.remaining,96);
  g.update(dt,[hand('left',before.x,before.y,before.z)]);
  assert.equal(g.state.returns,0);
  until(g,()=>g.state.returns,[a]);
});

test('a resting palm can block once and a miss never changes the wall',()=>{
  const r=play(1.1,.66,1.35,true);
  assert.equal(r.returns,1);
  assert.ok(r.broken>0 && r.broken<7);
  assert.ok(r.misses>2);
  const g=game();
  strike(g.s,g.s.tiles[0],g.fx);
  until(g,()=>g.events.includes('recover'),[hand('left',-.66)]);
  assert.equal(g.s.remaining,95);
  until(g,()=>g.state.returns,[hand()]);
});

test('a swept front hit cannot tunnel or trigger a second fracture',()=>{
  const g=game(),t=g.s.tiles[33];
  g.b.prev.set(t.x+.01,t.y,0);
  g.b.p.set(t.x+.01,t.y,BACK);
  g.b.v.set(0,0,-99);
  assert.ok(impact(g.s,g.b,g.fx));
  assert.ok(t.u>0);
  assert.equal(strike(g.s,t,g.fx),false);
  for(let i=0;i<72;i++) tickStage(g.s,dt,g.fx);
  assert.ok(g.broken.length>=3 && g.broken.length<=6);
  assert.equal(g.broken.length,new Set(g.broken).size);
});

test('no slowdown at the glass or palm and no disappearing shots in any corner',()=>{
  for(const [x,y] of [[1,1],[1,-1],[-1,1],[-1,-1]]) {
    const g=game(),h=hand();
    h.shape.normal={x:x*.76,y:y*.65,z:-1};
    for(let i=0;i<155;i++) {
      if(g.state.phase==='incoming' && g.b.p.z>.43) {
        h.shape.palm.z-=.002;
      }
      const before=g.b.p.clone(),phase=g.state.phase;
      g.update(dt,[h]);
      if(g.b.p.z<=0) {
        assert.ok(Math.abs(g.b.p.x)+g.b.r<=g.s.half);
        assert.ok(Math.abs(g.b.p.y)+g.b.r<=g.s.roof);
      }
      if(phase==='incoming' && g.state.phase==='incoming') {
        assert.ok(Math.abs(g.b.v.length()-SPEED)<1e-6);
        assert.ok(before.distanceTo(g.b.p)>SPEED*dt*.85);
      }
      if(g.broken.length) break;
    }
    assert.ok(g.broken.some(t=>t.x*x>g.s.half*.8 && t.y*y>g.s.roof*.8));
  }
});

test('a cleared lane banks and returns without awarding extra tiles',()=>{
  const g=game();
  for(const t of g.s.tiles) if(Math.abs(t.x)<g.s.dx && Math.abs(t.y)<g.s.dy) strike(g.s,t,g.fx);
  until(g,()=>g.s.banks===1,[hand()]);
  until(g,()=>g.state.phase==='incoming',[hand()]);
  assert.equal(g.s.remaining,92);
  assert.equal(g.state.returns,1);
});

test('side, floor, ceiling and corner banks reflect at contact and use the rest of the frame',()=>{
  for(const [x,y] of [[-1,0],[1,0],[0,-1],[0,1],[1,-1],[-1,1]]) {
    const {s,b,fx,events}=game();
    const hit=new Vector3(x*(s.half-b.r-RAIL),y*(s.roof-b.r-RAIL),-.3);
    b.v.set(x,y,-2).setLength(SPEED);
    b.p.copy(hit).addScaledVector(b.v,-dt*.25);
    const reflected=b.v.clone().multiply(new Vector3(x?-1:1,y?-1:1,1));
    tunnel(s,b,fx,dt);
    assert.deepEqual(events,['bank']);
    assert.ok(b.v.distanceTo(reflected)<1e-8);
    assert.ok(b.p.distanceTo(hit.addScaledVector(reflected,dt*.75))<1e-8);
  }
});

test('an angled block can bank before breaking a tile and comes back at playing speed',()=>{
  const g=game(),h=hand();
  h.shape.normal.x=.55;
  for(let i=0;i<200;i++) {
    g.update(dt,[h]);
    if(g.state.phase!=='assemble') assert.ok(Math.abs(g.b.v.length()-SPEED)<1e-6);
    if(g.s.remaining<96 && g.state.phase==='incoming') break;
  }
  assert.ok(g.events.indexOf('bank')>0 && g.events.indexOf('bank')<g.events.indexOf('hit'));
  assert.equal(g.state.phase,'incoming');
  assert.ok(g.b.v.z>0);
  assert.equal(g.state.returns,1);
  for(let i=0;i<45 && g.state.returns===1;i++) {
    if(i<10) h.shape.palm.x+=.02;
    g.update(dt,[h]);
  }
  assert.equal(g.state.returns,2);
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

test('only a fully cleared wall advances and its pool is reused',()=>{
  const g=game(), first=g.s.tiles[0];
  for(const t of g.s.tiles.slice(1)) strike(g.s,t,g.fx);
  for(let i=0;i<40;i++) g.update(dt,[hand()]);
  assert.equal(g.s.remaining,1);
  assert.equal(g.s.number,1);
  strike(g.s,first,g.fx);
  until(g,()=>g.s.number===2,[hand()]);
  assert.equal(g.s.remaining,96);
  assert.equal(g.s.tiles[0],first);
  assert.ok(g.s.tiles.every(t=>t.alive && !t.crack));
});

test('one-hand clearance and full wall replay at different sizes',()=>{
  for(const size of [[.6,.4,.88],[1.1,.66,1.35],[2.8,1.8,2.2],[2.8,.4,1.4],[.6,1.8,1.4]]) {
    const result=play(...size);
    assert.equal(result.cleared,true,JSON.stringify(result));
    assert.equal(result.broken,96);
    assert.ok(result.returns>4);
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
  assert.equal(audio.count,2);
  for(let i=0;i<50;i++) audio.sound('touch');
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

test('overlapping cascades reuse the same bounded shard and chip buffers and drain completely',()=>{
  const g=game(), root=new Group();
  const pool=debris(root,g.s,null,{value:0},()=>{});
  const buffers=root.children.map(m=>m.instanceMatrix);
  for(let i=0;i<CAPACITY*4;i++) pool.burst(g.s.tiles[i%g.s.tiles.length]);
  pool.draw(dt);
  const [a,b,c,chips]=root.children;
  assert.equal(a.count+b.count+c.count,CAPACITY);
  assert.equal(chips.count,MOTES);
  for(let i=0;i<95;i++) pool.draw(dt);
  root.children.forEach((m,i)=>{
    assert.equal(m.instanceMatrix,buffers[i]);
    assert.equal(m.count,0);
  });
});
