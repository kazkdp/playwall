import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from '@iwsdk/core';
import { crossing, launch, sampler, up, HOLE, G, RADIUS } from '../src/games/kraken-rings/toss.js';
import { layout, moveArm, point } from '../src/games/kraken-rings/field.js';
import { newRound } from '../src/games/kraken-rings/round.js';

const v=(...a)=>new Vector3(...a);
function setup() {
  const eye=v(0,.24,.772), arms=layout(eye,null,[],new Matrix4());
  const events=[];
  const {state:s,update}=newRound(arms,eye,e=>events.push(e));
  const hand={id:'right',x:0,y:-.18,z:.49,active:false};
  function step(n,inputs=[hand]){for(let i=0;i<n;i++)update(1/90,inputs);}
  function toss(){
    hand.active=true; hand.z=.49;
    for(let i=0;i<10;i++){hand.z-=.0024;step(1);}
    hand.active=false; step(88);
  }
  return {s,arms,events,step,toss,hand};
}

test('release fit handles jitter, a late stop and a reset without carrying velocity',()=>{
  const a=sampler();
  for(let j=0;j<12;j++) a.add(j/90,v(.25*j/90,.6*j/90,.6-Math.min(10,j)/90+.0004*(j%2)));
  const vel=a.velocity(v());
  assert.ok(vel.distanceTo(v(.25,.6,-1))<.025);
  a.reset();a.add(.4,v(4,0,0));
  assert.equal(a.velocity(v()).length(),0);
});

test('gentle forward toss gets lift and bounded correction, a drop stays a drop',()=>{
  const p=v(0,-.16,.41), a=setup().arms[0];
  const q=launch(p,v(.025,0,-.205),[a],v());
  const t=(q.y+Math.sqrt(q.y**2+2*G*(p.y-a.tip.y)))/G;
  const landing=p.clone().addScaledVector(q,t); landing.y-=.5*G*t*t;
  assert.ok(q.y>0 && landing.distanceTo(a.tip)<HOLE-.02);
  assert.equal(launch(p,v(),[a],q).length(),0);
  assert.ok(launch(p,v(1,0,-.21),[a],q).x>1);
});

test('swept ring passes over moving tip between frames, even with changing orientation',()=>{
  const normal=v(.48,.86,0).normalize();
  assert.equal(crossing(v(0,.31,0),v(0,-.31,0),up,normal,v(-.14,0,0),v(.14,0,0),up),1);
  assert.equal(crossing(v(0,.31,0),v(0,-.31,0),normal,normal,v(),v(),up),1);
});

test('edge-on, sideways, rim contact, ascent and obvious misses cannot score',()=>{
  const high=v(0,.2,0),low=v(0,-.2,0);
  for(const n of [v(1,0,0),v(.99,.09,0).normalize()]) assert.notEqual(crossing(high,low,n,n,v(),v(),up),1);
  assert.equal(crossing(high,low,up,up,v(.4,0,0),v(.4,0,0),up),0);
  assert.equal(crossing(high,low,up,up,v(RADIUS,0,0),v(RADIUS,0,0),up),-1);
  assert.equal(crossing(high,low,up,up,v(-.24,0,0),v(0,0,0),up),-1);
  assert.equal(crossing(low,high,up,up,v(),v(),up),0);
  assert.notEqual(crossing(high,low,up,up,v(),v(),v(1,0,0)),1);
});

test('practice is unscored, countdown clears it, a moving three-ring stack earns a bonus',()=>{
  const {s,step,arms,toss,events}=setup();
  assert.equal(s.phase,'ready');step(60);assert.equal(s.time,0);
  toss();assert.equal(s.phase,'count');assert.equal(s.score,0);
  step(193);assert.equal(s.phase,'play');assert.equal(arms[0].stacked,0);
  toss(); toss(); toss();
  assert.equal(s.combo,3);assert.equal(s.stackBonus,30);assert.equal(s.score,81);
  assert.ok(events.includes('triple'));
  const stack=s.rings.filter(r=>r.mode==='stack');
  assert.equal(stack.length,3);
  const prev=stack[0].p.clone();
  step(12);
  assert.ok(prev.distanceTo(stack[0].p)>0);
  for(let i=1;i<3;i++)assert.ok(stack[i].p.y-stack[i-1].p.y>.025);
  for(const r of stack) assert.ok(point(r.arm,(r.p.y-r.arm.base.y)/r.arm.height,v()).distanceTo(r.p)<.00001);
});

test('left tracked hand opens before select ends, release must settle before credit',()=>{
  const {s,step,hand}=setup();
  hand.id='left'; hand.hand=true; hand.active=true;
  const palm=v(0,-.18,.49); hand.shape={palm,curl:.76,pinch:.22};
  for(let i=0;i<10;i++){palm.z-=.0024;step(1);}
  assert.ok(s.hands[0].held);hand.shape.curl=.44;step(1);
  assert.equal(s.hands[0].held,null);assert.equal(s.throws,1);
  step(43);assert.equal(s.rings[0].mode,'slide');assert.equal(s.arms[0].stacked,0);
  step(29);assert.equal(s.arms[0].stacked,1);
});

test('tracking loss cancels a held ring without launching and pauses the competitive clock',()=>{
  const {s,step,toss,hand}=setup();
  hand.active=true;step(4);step(2,[]);
  assert.equal(s.throws,0);assert.equal(s.hands[1].held,null);
  step(5);assert.equal(s.hands[1].held,null);
  hand.active=false;step(1);toss();step(200);
  const time=s.time;step(40,[]);assert.equal(s.time,time);
  step(1);assert.ok(s.time>time);
});

test('30 seconds, target changes, gold, all eight, guaranteed prize and physical replay',()=>{
  const {s,arms,step,toss,hand}=setup();
  toss(); step(180);
  assert.equal(arms.filter(a=>a.live).length,3);
  step(900);assert.equal(arms.filter(a=>a.live).length,5);
  step(810);assert.ok(arms[5].live && arms[5].gold && !arms[4].live);
  step(630);assert.equal(arms.filter(a=>a.live).length,8);
  step(360);assert.equal(s.time,30);assert.equal(s.phase,'dance');
  assert.equal(s.score,0);assert.equal(s.medals,1);
  step(180);hand.active=true;step(1);
  assert.equal(s.round,2);assert.equal(s.phase,'play');assert.equal(s.medals,1);
  assert.ok(s.hands[1].held);
});

test('clearance at short, standard and large setups, all eight tip paths stay in front',()=>{
  for(const z of [.62,.772,1.38,2.15]) for(const eyeY of [.03,.24,.48]){
    const eye=v(0,eyeY,z),arms=layout(eye,{floorY:eyeY-1.55,x0:-1.5,x1:1.5,z1:3.4},[],new Matrix4());
    for(const a of arms) {
      for(const b of arms) if(a!==b)assert.ok(a.base.distanceTo(b.base)>a.radius+b.radius);
      for(let frame=0;frame<900;frame++){
        moveArm(a,frame/30,frame/30,1/30);
        assert.ok(a.tip.z>.07 && a.tip.z<eye.z);
        assert.ok(a.tip.distanceTo(eye)>.55);
      }
    }
  }
});

test('surface lookup respects a rotated wall and rejects an overly high surface',()=>{
  const transform=new Matrix4().makeRotationY(Math.PI/2).setPosition(2,1.3,-1);
  const table={min:[2.01,0,-1.12],max:[2.29,.68,-.88],label:'TABLE'};
  const arms=layout(v(0,.24,.772),{floorY:-1.3},[table,{...table,max:[2.29,1.5,-.88]}],transform);
  assert.ok(Math.abs(arms[0].base.y+.608)<1e-5);
  assert.ok(arms[1].base.y<-1.28);
});

test('a light 6 cm swing works from a deeper stance without changing the hole size',()=>{
  for(const z of [1.1,1.25,1.5,2.05]){
    const eye=v(0,.24,z),arms=layout(eye,{floorY:-1.36},[],new Matrix4());
    const {state,update}=newRound(arms,eye);
    const h={id:'left',x:0,y:-.18,z:z-.32,active:true};
    for(let i=0;i<110;i++) {
      h.active=i<10;
      if(h.active)h.z-=.006;
      update(1/90,[h]);
    }
    assert.equal(arms[0].stacked,1,'stance '+z);
    assert.equal(state.score,0);
  }
});

test('miss bounces, interrupts a streak and an offered return can be caught or ignored',()=>{
  for(const accept of [false,true]){
    const {s,step,toss,hand}=setup();
    toss();step(190);toss();assert.equal(s.combo,1);
    // Open without moving. The hoop falls short of the far row.
    hand.x=.24; hand.z=.5;
    for(let i=0;i<2;i++){
      hand.active=true; step(8); hand.active=false;
      step(59);
      assert.equal(s.combo,0);
      if(!i){assert.ok(s.rings.some(r=>r.mode==='bounce'));step(54);}
    }
    assert.equal(s.misses,2); assert.equal(s.returnCount,1);
    step(106);
    const r=s.rings.find(r=>r.mode==='offer');
    assert.ok(r && r.p.distanceTo(hand)<.1);
    hand.active=accept; step(83);
    assert.equal(r.mode,accept?'held':'free');
    assert.equal(s.score,15);
  }
});

test('a golden far target pays twice on settling, even if the clock ends mid-slide',()=>{
  const {s,arms,step,toss}=setup();
  toss();step(190);step(2400);
  const target=arms[2];
  assert.ok(target.gold && target.live);
  const r=s.rings[0];
  // Insert an already-descending hoop just above the moving gold tip.
  r.mode='fly'; r.age=.35; r.p.copy(target.tip); r.p.y+=.011;
  r.v.set(0,-1.9,0);r.n.copy(up);r.fromN.copy(up);
  s.time=29.99;step(2);
  assert.equal(s.phase,'settle'); assert.equal(s.score,0);
  step(34);
  assert.equal(s.score,30);assert.equal(s.phase,'dance');
  assert.equal(r.mode,'parade');
});

test('three prize tiers, toy pickup and tracking-safe release keep the rack available',()=>{
  for(const [hits,tier] of [[0,0],[3,1],[7,2]]){
    const {s,step,toss,hand}=setup();
    toss();step(190);
    for(let i=0;i<hits;i++) toss();
    s.prizeHome.set(0,-.1,.39); s.time=29.998;step(202);
    assert.equal(s.tier,tier);assert.equal(s.medals,1<<tier);
    hand.x=0;hand.y=-.1;hand.z=.39;hand.active=true;step(2);
    assert.equal(s.prizeHand?.id,'right');assert.equal(s.phase,'dance');
    step(1,[]);assert.equal(s.prizeHand,null);
    hand.active=false;step(10); hand.x=.24; hand.active=true;step(1);
    assert.equal(s.phase,'play');assert.equal(s.medals,1<<tier);
  }
});

test('one stalled frame between the stroke and trigger release preserves a gentle throw',()=>{
  const {s,hand}=setup();
  const {state,update}=newRound(s.arms,s.eye);
  hand.active=true;
  for(let i=0;i<6;i++){
    hand.z=.49-i*.0105; update(.05,[hand]);
  }
  hand.active=false; update(.05,[hand]);
  assert.ok(state.rings[0].v.z<-.3);
  for(let i=0;i<19;i++)update(.05,[hand]);
  assert.equal(state.arms[0].stacked,1);
});

test('cross-body grabs take the visible rack colour and a stationary guide predicts a drop',()=>{
  const {s,hand,step}=setup();
  hand.x=-.24;step(1);
  const left=s.hands[0],right=s.hands[1],color=left.tint,other=right.tint;
  hand.active=true;step(3);
  assert.equal(right.held.color,color);
  assert.equal(right.tint,other);
  assert.notEqual(left.tint,color);
  assert.ok(right.guide.length()<1e-8);
  hand.active=false;step(1);
  assert.ok(Math.abs(s.rings[0].v.z)<1e-8);
});

test('a tall stack keeps separate slots and the chest dispenses just once',()=>{
  const {s,step,toss,events}=setup();
  toss();step(190);toss();
  const first=s.rings[0],arm=first.arm;
  for(let i=1;i<14;i++) Object.assign(s.rings[i],{mode:'stack',arm,index:i});
  arm.slots=14;
  step(1);
  for(let j=1;j<14;j++) assert.ok(s.rings[j].p.y>s.rings[j-1].p.y+.025);
  s.time=29.999;step(60);
  assert.equal(events.includes('reveal'),false);
  step(200);
  assert.equal(events.filter(e=>e==='reveal').length,1);
});
