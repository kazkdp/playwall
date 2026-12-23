import test from 'node:test';
import assert from 'node:assert/strict';
import { FINISH, START, HALF, REST, R, layout, random, targets } from './layout.js';
import { machine } from './rolling.js';
import { raceway } from './race.js';
import { challenge } from './challenge.js';

const eye={x:0,y:.24,z:.772};
const bounds={floorY:-1.36,z1:3};
const deck=layout(1.1,.66,-.018,eye,bounds);
const dt=1/72;
function hand(push,ratio=0,id='right',s=deck) {
  const palm={x:s.x+ratio*push*s.scale,y:s.y+.055,z:s.near-(.08+push)*s.scale};
  return {id,shape:{palm}};
}
function stroke(m,ratio,length=.115,id='right') {
  for(let i=0;i<30;i++) m.update(dt,[hand(Math.min(i/18,1)*length,ratio,id)]);
}
function shoot(ratio,length) {
  const events=[];
  const m=machine(deck,name=>events.push(name));
  stroke(m,ratio,length);
  for(let i=0;i<230;i++) m.update(dt,[]);
  return {...m.state,events};
}

test('child and adult layouts keep the cup reachable and five projected finish points aligned',()=>{
  for(const [w,h] of [[.6,.4],[1.1,.66],[2.8,1.8],[.6,1.8],[2.8,.4]]) {
    for(const height of [.92,1.32,1.62,1.91]) for(const depth of [.5,.772,1.25,2.2]) {
      const e={x:.05,y:.24,z:depth};
      const s=layout(w,h,-.018,e,{...bounds,floorY:e.y-height});
      const cupZ=s.near-s.scale*(REST*Math.cos(s.angle)-R*Math.sin(s.angle));
      const cupY=s.y+s.scale*(REST*Math.sin(s.angle)+R*Math.cos(s.angle));
      assert.ok(e.z-cupZ>.163 && e.z-cupZ<.32);
      assert.ok(e.y-cupY>.22 && e.y-cupY<.64);
      assert.ok(s.near-s.length*s.scale*Math.cos(s.angle)>-.018);
      const holes=targets(s.length);
      for(const a of holes) {
        assert.ok(Math.abs(a.x)+a.r+.013<HALF && a.s+a.r+.013<s.length);
        for(const b of holes) if(a!==b)
          assert.ok(Math.hypot(a.x-b.x,a.s-b.s)>a.r+b.r+.028);
      }
      for(const f of s.lanes) {
        assert.ok(f.z<0);
        for(const x of [START,0,FINISH]) {
          const projected=s.view.x+(f.x+x*f.scale-s.view.x)*s.view.d/(s.view.d-f.z);
          assert.ok(Math.abs(x-projected)<1e-6);
          assert.ok(Math.abs(projected*s.unit)<w*.4);
        }
      }
    }
  }
});

test('scanned table under the starting cup raises the interaction surface',()=>{
  const table={min:{x:-.4,y:-1,z:.3},max:{x:.4,y:-.285,z:.78}};
  const s=layout(1.1,.66,-.018,eye,bounds,[table]);
  assert.ok(s.y>table.max.y+.04 && s.y>deck.y);
});

test('either palm can roll through the middle, left and right wells',()=>{
  for(const [ratio,index] of [[-.83,0],[.83,1],[0,2],[-.266,3],[.266,4]]) {
    const m=machine(deck);
    stroke(m,ratio,.115,ratio<0?'left':'right');
    for(let i=0;i<180;i++) m.update(dt,[]);
    const b=m.state.balls[0];
    assert.equal(b.hole,index);
    assert.equal(m.state.hits[m.state.holes[index].kind],1);
    assert.equal(m.state.returns,1);
  }
});

test('short strokes roll back, long angled misses rebound and return',()=>{
  const weak=shoot(0,.029), bank=shoot(.4,.12);
  assert.equal(weak.shots,1); assert.ok(!weak.events.includes('rail'));
  assert.ok(bank.events.includes('rail'));
  for(const s of [weak,bank]) {
    assert.deepEqual(s.hits,[0,0,0]);
    assert.equal(s.returns,1);
    assert.ok(s.events.indexOf('return')>s.events.indexOf('drain'));
    assert.ok(s.events.indexOf('cup')<s.events.indexOf('rack'));
  }
});

test('glancing rim contacts can escape or drop without a forced score',()=>{
  const caught=shoot(.266,.115);
  assert.ok(caught.contacts && caught.hits[2]);
  let escapes=0;
  for(let i=0;i<120;i++) {
    const shot=shoot(.1+i*.003,.112);
    if(shot.contacts && !shot.events.includes('hit')) escapes++;
  }
  assert.ok(escapes>0);
});

test('tracking loss, reacquisition jumps and the other hand cannot launch a held stroke',()=>{
  const m=machine(deck);
  m.update(dt,[hand(0)]); m.update(dt,[hand(.045)]);
  m.update(dt,[hand(.12,0,'left')]); m.update(dt,[hand(.34)]);
  m.update(dt,[hand(0)]); m.update(dt,[hand(.031)]); m.update(dt,[]);
  m.update(dt,[hand(0)]); m.update(dt,[hand(.33)]);
  assert.equal(m.state.shots,0);
  assert.equal(m.state.balls[0].mode,'ready');
  stroke(m,0,.11,'left');
  assert.equal(m.state.shots,1);
});

test('fast repeat rolling reuses a bounded pool, including concurrent balls',()=>{
  const m=machine(deck);
  let max=0;
  for(let i=0;i<84;i++) {
    stroke(m,[.4,.266,-.83,0][i%4]);
    for(let j=0;j<39;j++) {
      m.update(dt,[]);
      const moving=m.state.balls.filter(b=>b.mode!=='store' && b.mode!=='ready');
      max=Math.max(max,moving.length);
      for(const b of moving) assert.ok(Number.isFinite(b.x+b.y+b.s));
    }
  }
  for(let i=0;i<500;i++) m.update(dt,[]);
  assert.ok(max>=2);
  assert.equal(m.state.shots,84);
  assert.equal(m.state.balls.length,5);
  assert.equal(m.state.returns,m.state.shots);
  assert.ok(m.state.ready>=0);
});

test('no clock until launch, then pause on loss or inactivity and resume naturally',()=>{
  const r=raceway();
  r.update(10,true); assert.equal(r.state.clock,0);
  r.launch(); r.update(1,false); assert.equal(r.state.phase,'paused');
  const before=r.state.clock;
  r.update(2,false); assert.equal(r.state.clock,before);
  r.update(1,true); assert.equal(r.state.phase,'racing');
  r.update(9,true); assert.equal(r.state.phase,'paused');
  r.launch(); r.update(dt,true); assert.equal(r.state.phase,'racing');
});

test('movement matches distance, gold jumps anticipate and settle, rewards increase',()=>{
  const scores=[];
  for(const k of [0,1,2]) {
    const r=raceway(), p=r.state.runners[0];
    r.launch(); r.hit(0,k);
    r.update(.03,true);
    assert.ok(p.windup>0 && p.progress===0);
    let height=0;
    for(let i=0;i<88;i++) {
      const last=p.travel;
      r.update(dt,true);
      assert.ok(p.travel>=last && Math.abs(p.travel-p.progress*(FINISH-START))<1e-6);
      height=Math.max(height,p.leap);
    }
    assert.equal(p.kind,-1);
    assert.equal(height>.9,k===2);
    scores.push(p.travel);
  }
  assert.ok(scores[2]>scores[1] && scores[1]>scores[0]);
});

test('both an easy-shot player and opponents can win, with one finish and automatic reset',()=>{
  for(const shoot of [true,false]) {
    const events=[];
    const r=raceway(name=>events.push(name),random(88));
    for(let j=0;j<80 && r.state.winner<0;j++) {
      r.launch();
      if(shoot) r.hit(0,0);
      r.update(1,true);
    }
    const id=r.state.winner;
    assert.ok(id>=0 && (id===0)===shoot);
    assert.ok(r.state.runners[id].progress>=1);
    assert.equal(events.filter(e=>e==='finish').length,1);
    r.update(5,false);
    assert.equal(r.state.round,1); assert.equal(r.state.phase,'waiting');
    assert.ok(r.state.runners.every(p=>p.progress===0 && p.pending===0));
  }
});

test('opponent shot schedules do not depend on the player lead',()=>{
  const a=raceway(()=>{},random(305)), b=raceway(()=>{},random(305));
  for(let i=0;i<8;i++) {
    a.launch(); b.launch(); b.hit(0,2);
    a.update(1.8,true); b.update(1.8,true);
  }
  assert.deepEqual(a.state.runners.slice(1),b.state.runners.slice(1));
});

test('a ball in flight retains its reward through a tracking pause',()=>{
  const r=raceway();
  r.launch(); r.update(1,false);
  r.hit(0,2); r.update(1,false);
  assert.equal(r.state.runners[0].progress,0);
  r.update(1.2,true);
  assert.ok(r.state.runners[0].progress>0);
});

test('a fast string of gold shots cannot end the 75-second heat early',()=>{
  const events=[];
  const r=raceway(name=>events.push(name),random(34));
  for(let i=0;i<75;i++) {
    r.launch(); r.hit(0,2);
    r.update(1,true);
    assert.equal(r.state.winner,-1);
    assert.ok(r.state.runners[0].progress<1);
  }
  assert.equal(r.state.clock,75);
  assert.equal(r.state.phase,'closing');
  r.update(1,true,true);
  assert.equal(r.state.phase,'closing');
  const before=r.state.runners[0].distance;
  r.hit(0,1);
  r.update(2.1,true);
  assert.equal(r.state.runners[0].distance,before+39);
  assert.equal(r.state.winner,0);
  assert.equal(events.filter(e=>e==='bell').length,1);
  assert.equal(events.filter(e=>e==='finish').length,1);
});

function heat(every,carnival) {
  const booth=challenge(deck,{rand:random(17),carnival});
  for(let i=0;i<72*84 && !booth.state.result;i++) {
    const j=i%every;
    const h=j<30?hand(.115*Math.min(j/18,1)):{id:'right',x:.3,y:.12,z:.17};
    booth.update(dt,[h]);
  }
  assert.equal(booth.state.race.phase,'party');
  assert.equal(booth.state.result.seconds,75);
  return booth;
}

test('podium finishes collect three distinct rosettes, repeats stay unique, other finishes stay playable',()=>{
  const history=[];
  const carnival={
    loadPrizes:()=>history.at(-1)?.collection,
    onResult:r=>history.push(r),
  };
  for(const [gap,place,prize] of [[190,3,'bronze'],[165,2,'silver'],[110,1,'gold'],[110,1,'gold'],[220,5,null]]) {
    const booth=heat(gap,carnival);
    const result=booth.state.result;
    assert.equal(result.gameId,'galloping-goats');
    assert.equal(result.place,place);
    assert.equal(result.prize,prize);
    assert.equal(result.fresh,history.length<=3);
    assert.equal(result.hits,result.shots);
    assert.equal(booth.state.collection.length,Math.min(history.length,3));
    for(let i=0;i<330;i++) booth.update(dt,[]);
    assert.equal(booth.state.result,null);
    assert.equal(booth.state.race.phase,'waiting');
  }
  assert.equal(history.length,5);
  assert.deepEqual(history[0].collection,['bronze']);
  assert.deepEqual(history.at(-1).collection,['gold','silver','bronze']);
});

test('next roll immediately starts a new course even if host storage fails',()=>{
  const fail=()=>{throw Error('device storage unavailable');};
  const booth=heat(110,{loadPrizes:fail,onResult:fail});
  assert.ok(booth.state.race.party<.05);
  stroke(booth,0);
  assert.equal(booth.state.race.phase,'racing');
  assert.equal(booth.state.race.round,1);
  assert.equal(booth.state.result,null);
  assert.equal(booth.state.race.shots,1);
  assert.ok(booth.state.race.clock<.5);
  assert.deepEqual(booth.state.collection,['gold']);
  for(let i=0;i<80;i++) booth.update(dt,[hand(0)]);
  assert.equal(booth.state.race.runners[0].hits,1);
});

test('only a prize creates a grip, which follows wrist rotation and cleans up on loss or replay',async()=>{
  const {pickup}=await import('./pickup.js');
  const {Group}=await import('@iwsdk/core');
  const root=new Group(), head=new Group();
  root.rotation.y=.74;
  root.position.set(.8,1.2,-1);
  root.add(head);
  head.position.set(eye.x,eye.y,eye.z);
  root.updateMatrixWorld();
  const toys=Array.from({length:3},()=>({mesh:new Group(),x:0,cy:.38}));
  let held=false, proxy, created=0, destroyed=0;
  const sdk={
    getSystem:()=>({getHolderHand:()=> 'left',forceRelease(){held=false;}}),
    createTransformEntity(mesh) {
      created++;
      proxy=mesh;
      return {addComponent(){return this;},hasComponent:()=>held,destroy(){destroyed++;}};
    },
  };
  const grip=pickup(root,sdk,head,deck,-.018,toys,.017,.10);
  grip.award(null);
  grip.draw(1,1,[],false);
  assert.equal(created,0);
  grip.award('silver');
  grip.draw(1,2,[],false);
  assert.equal(created,1);
  const medal=toys[1].mesh;
  assert.ok(medal.position.distanceTo(head.position)<.50);
  assert.ok(medal.position.z>.20 && medal.position.y>deck.y+.2);
  held=true;
  proxy.rotateX(1.1);
  proxy.position.y+=.1;
  proxy.updateMatrixWorld();
  grip.draw(dt,3,[{id:'left'}],false);
  assert.equal(grip.state.hand,'left');
  assert.ok(Math.abs(medal.rotation.x-1.1)<1e-6);
  assert.ok(Math.abs(medal.position.y-(eye.y-.105))<1e-6);
  grip.draw(dt,4,[],false);
  assert.equal(destroyed,1);
  grip.draw(1,5,[],false);
  assert.equal(grip.state.phase,'shelf');
  assert.equal(medal.position.y,.38);
  grip.award('bronze');
  grip.draw(1,6,[],false);
  grip.draw(dt,7,[],true);
  assert.equal(destroyed,2);
  grip.dispose();
  assert.equal(created,destroyed);
});
