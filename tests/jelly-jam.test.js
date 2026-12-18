import test from 'node:test';
import assert from 'node:assert/strict';
import { heist, counterLayout, point, distance } from '../src/games/jelly-jam/heist.js';
import { readHands } from '../src/games/jelly-jam/hands.js';

function bakery(dt=1/72,w=1.1,h=.66) {
  const l=counterLayout(w,h);
  const game=heist(l),s=game.state;
  const hand=(p,closed=false,id='left')=>({id,closed,point:p,points:[p],pad:.027/l.s});
  const step=(...hands)=>game.step(dt,hands);
  const wait=(phase,age=0)=>{
    for(let i=0;i<12/dt;i++) {
      if(s.phase===phase && s.age>=age)return;
      step();
    }
    assert.fail('Waiting for '+phase+' in '+s.phase);
  };
  function grab() {
    wait('dash',.19);
    const p=s.body;
    step(hand(p));
    step(hand(p,true));
    assert.equal(s.phase,'pull');
    return p;
  }
  function stretch() {
    const p=grab();
    for(let i=0;i<1/dt&&s.phase==='pull';i++) step(hand({...p,y:p.y+Math.min(.89,i*dt*2)},true));
    assert.equal(s.phase,'scatter');
  }
  return {l,s,step,wait,hand,grab,stretch};
}

test('Pip demonstrates the heist without scoring before the first interaction',()=>{
  const {s,wait}=bakery();
  for(let i=0;i<3;i++) {
    wait('loot',.51);
    assert.ok(s.carrying);
    assert.ok(distance(s.dough,s.body)<.55);
    wait('result');
    assert.equal(s.outcome,'stolen');
    assert.equal(s.pip,0);
    assert.equal(s.you,0);
  }
});

test('a gentle palm in the path blocks the theft, a late tap recovers the pastry',()=>{
  const {s,hand,step,wait}=bakery();
  wait('dash');
  const guard=hand(point(-.4,.46,.1));
  while(s.phase==='dash')step(guard);
  assert.equal(s.phase,'press');
  wait('result');
  assert.equal(s.outcome,'blocked');
  assert.equal(s.blocks,1);
  wait('loot',.7);
  step(hand(s.dough));
  wait('result',.6);
  assert.equal(s.outcome,'rescued');
  assert.equal(s.you,2);
  assert.equal(s.recoveries,1);
  assert.equal(s.dough.x,s.plate);
});

test('a short pinch releases one point, a longer pull splits without using speed',()=>{
  for(const dt of [.05,1/72,1/90]) {
    const {s,grab,step,hand,wait,stretch}=bakery(dt);
    const p=grab();
    step(hand({...p,y:p.y+.18},true));
    step(hand(p));
    assert.equal(s.phase,'result');
    assert.equal(s.you,1);
    stretch();
    assert.equal(s.you,1);
    assert.equal(s.splits,1);
    wait('scatter',.8);
    assert.equal(s.babies.length,5);
    assert.equal(s.body,s.babies[s.carrier]);
    const decoy=s.babies[(s.carrier+2)%5];
    step(hand(decoy));
    assert.equal(s.decoys,1);
    assert.equal(s.phase,'scatter');
    wait('scatter',1.63);
    assert.ok(s.body.y>.52);
    step(hand(s.dough));
    assert.equal(s.outcome,'caught');
    assert.equal(s.you,2);
  }
});

test('the gripping hand has to open before it can catch the little thief',()=>{
  const {s,hand,step,stretch,wait}=bakery();
  stretch();
  while(s.phase==='scatter' && s.age<.85)step(hand(s.dough,true));
  assert.equal(s.you,0);
  step(hand(s.dough,true,'right'));
  assert.equal(s.you,1);
  wait('result',.63);
  assert.equal(s.outcome,'caught');
});

test('grip dropout can recover, persistent loss resumes play without a forced launch or score',()=>{
  const {s,grab,hand,step}=bakery(.02);
  const p=grab();
  for(let i=0;i<4;i++)step();
  step(hand(p,true));
  assert.equal(s.phase,'pull');
  for(let i=0;i<8;i++)step();
  assert.equal(s.phase,'dash');
  assert.equal(s.saves+s.splits,0);
  assert.equal(s.tension,0);
});

test('match point introduces the split without a pinch, then restarts automatically',()=>{
  for(const dt of [.05,1/72,1/90]) {
    const {s,wait,step,hand}=bakery(dt);
    for(let j=0;j<3;j++) {
      wait('peek',.58);
      step(hand(s.body));
      if(j<2)wait('result');
    }
    wait('scatter',.71);
    assert.equal(s.splits,1);
    assert.equal(s.you,2);
    step(hand(s.body));
    wait('cheer');
    assert.equal(s.winner,'you');
    assert.equal(s.you,3);
    wait('peek');
    assert.deepEqual([s.you,s.pip,s.matches,s.started],[0,0,1,false]);
  }
});

test('missing the carrier loses one doughnut and Pip can win the match',()=>{
  const {s,stretch,wait}=bakery();
  stretch();
  wait('result');
  assert.equal(s.pip,1);
  for(let i=0;i<2;i++) {wait('loot');wait('result');}
  wait('cheer');
  assert.equal(s.winner,'pip');
  assert.equal(s.pip,3);
  wait('peek');
  assert.equal(s.pip,0);
});

test('one hand cannot win the match by staying parked over the counter',()=>{
  for(const w of [.6,1.1])for(const x of [-1.2,-.58,-.2,0,.18,.39,.6,1.2]) {
    const {s,hand,step}=bakery(.05,w,w*.6);
    const h=hand(point(x,.41,.075));
    for(let k=0;k<600&&!s.matches;k++)step(h);
    assert.notEqual(s.lastWin,'you');
  }
});

test('SDK tip, palm, pinch hysteresis, fist and controller share the same counter space',()=>{
  const {l,s}=bakery(),read=readHands(l);
  const {x,y,z,s:scale}=l,p=s.body;
  const ref={x:x+p.x*scale,y:y+p.y*scale,z:z+p.z*scale};
  const tip={...ref,id:'left',d:ref.z};
  delete tip.z;
  const tracked=(pinch,curl=0)=>read([tip],[{id:'left',hand:true,shape:{tip:ref,palm:ref,pinch,curl}}],false,p)[0];
  assert.ok(distance(tracked(0).point,p)<1e-6);
  assert.ok(tracked(.8).closed);
  assert.ok(tracked(.5).closed);
  assert.ok(!tracked(.28).closed);
  assert.ok(tracked(0,.88).closed);
  assert.equal(read([],[],false,p).length,0);
  assert.equal(tracked(.5).closed,false);
  const ctl=read([],[{id:'right',hand:false,active:true,...ref}],false,p);
  assert.equal(ctl[0].closed,true);
  assert.ok(distance(ctl[0].point,p)<1e-6);
  assert.deepEqual(read([{...tip,x:NaN}],[],false,p),[]);
});

test('the counter, grab points and every baby clear the exit at all wall sizes',()=>{
  for(const w of [.6,.83,1.1,2.8])for(const h of [.4,.66,1.8])for(const eye of [-.35,.22,.8]) {
    const {x,y,z,s,glass}=counterLayout(w,h,eye);
    assert.ok(z-.54*s>glass);
    assert.ok(x+1.29*s+.22<w*.5+.045);
    assert.ok(Math.abs(x)+1.99*s<w/2);
    assert.ok(y-.454*s>-h*.5&&y+1.97*s<h*.5);
    assert.ok(z+.87*s<.37);
  }
});
