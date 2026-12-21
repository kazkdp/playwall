import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, match, layout, follow, powers, STEP, BLUE, RED,
  KEEP, LINE, BAT, KNIGHT_BAT, GUARD, END, OFFSET, SHIELD_Z, PUCK } from './rink.js';

const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,`${x} expected ${y}`);
function rally(x,z,vx,vz,random=()=>.5){
  const events=[];
  const s=match((e,o,side)=>events.push([e,side]),random);
  s.phase='rally'; s.events=events;
  s.ai.delay=5;
  Object.assign(s.balls[0],{x,z,vx,vz,owner:BLUE});
  return s;
}
function run(s,n,target=s.blue) {
  for(let i=0;i<n;i++) advance(s,STEP,target);
  return s.balls[0];
}

test('the board fits the wall and both grip and palm map to a safe half',()=>{
  for (const [w,h] of [[.6,.4],[1.1,.66],[2.8,1.8],[.6,1.8]]) {
    const b=layout(w,h,-.018);
    assert.ok(b.unit*2.24<w && b.y-.14*b.unit>-h/2);
    assert.ok(b.z+b.unit*(OFFSET+BAT)>.1 && b.z-b.unit*LINE<-.018);
    const palm={x:b.unit*1.02,y:b.y,z:b.handZ-.01};
    const left={id:'left',shape:{palm}},right={id:'right',x:0,y:b.y,z:b.handZ+b.unit*1.2};
    const p=follow([left,right],'left',b,match().blue);
    close(p.x,1-BAT);close(p.z,OFFSET+BAT);
    close(follow([right],'right',b,p).z,GUARD);
    assert.equal(follow([],null,b,p),undefined);
    assert.equal(follow([{...right,x:NaN}],null,b,p),undefined);
    assert.ok(GUARD+BAT<LINE-KEEP);
  }
});

test('twice the playing length extends away from the unchanged blue rail and hand',()=>{
  const b=layout(1.1,.66,-.018);
  close(2*b.unit,.66);
  close(2*END*b.unit,2.0064);
  close(b.z+END*b.unit,.5566);
  close(b.z-END*b.unit,-1.4498);
  const hand={id:'right',x:.1,y:b.y+.05,z:.36};
  const p=follow([hand],null,b,match().blue);
  close(b.z+p.z*b.unit,hand.z);
  close(b.z+LINE*b.unit,.4939);
  close(b.z-LINE*b.unit,-1.3871);
});

test('a full-speed knight return travels over 1.4 m between resting paddles',()=>{
  const s=rally(0,-OFFSET-.87+KNIGHT_BAT+PUCK+.001,0,-2.72);
  s.ai.z=s.red.z;
  const b=run(s,1);
  close(b.vz,2.45);
  const distance=s.blue.z-s.red.z-BAT-KNIGHT_BAT-2*PUCK;
  close(distance*layout(1.1,.66,-.018).unit,1.41966);
  run(s,Math.floor(distance/2.45/STEP)-1);
  close(b.vz,2.45);
  run(s,2);
  close(b.vz,-2.72);
  assert.deepEqual(s.events,[['hit',RED],['hit',BLUE]]);
});

test('an oblique bank preserves tangent velocity and time left after contact',()=>{
  const b=run(rally(.919,0,2.5,-1.7),1);
  close(b.x,2*(1-PUCK)-.919-2.5*STEP);close(b.vx,-2.5);close(b.vz,-1.7);
  close(b.trail[0].x,1-PUCK);
});

test('a gentle stroke launches with the same power as a fast stroke, with one impact',()=>{
  for (const distance of [.003,.5]) {
    const s=rally(0,OFFSET+.646,0,1.2);
    const b=run(s,9,{x:0,z:OFFSET+.87-distance});
    close(b.vz,-3.26);
    assert.equal(s.events.filter(([e])=>e==='hit').length,1);
  }
});

test('a stationary paddle can intercept off-centre and direct a bank',()=>{
  const s=rally(.12,OFFSET+.68,0,3);
  const b=run(s,3);
  assert.ok(b.vz<0 && b.vx>1.5);
  assert.equal(b.owner,BLUE);
});

test('pinning against the side rail cannot repeat impulses or tunnel through',()=>{
  const s=rally(.91,OFFSET+.856,.4,.2);
  s.blue.x=.66;
  const b=run(s,12,{x:1,z:OFFSET+.87});
  assert.ok(Math.abs(b.x)<=1-PUCK && Math.hypot(b.x-s.blue.x,b.z-s.blue.z)>=BAT+PUCK-.001);
  assert.equal(s.events.filter(([e])=>e==='hit').length,1);
});

test('the red knight reacts after a delay, moves at finite speed and can miss',()=>{
  const s=rally(.72,.22-OFFSET,0,-3.25,()=>.89);
  s.ai.delay=.18;
  run(s,30); close(s.red.x,0);
  run(s,15); assert.ok(s.red.x>0 && s.red.x<=1.58*.08);
  run(s,40);
  assert.equal(s.towers[5].up,false);
  assert.equal(s.face,'hurt');
});

test('a full-length bank can beat the knight on his open side',()=>{
  for (const side of [1,-1]) {
    const s=match(()=>{},()=>.5);
    s.phase='rally';
    const z=s.blue.z-BAT-PUCK-.001;
    const angle=side*Math.atan((2*(1-PUCK)-.69)/(z+LINE-KEEP-PUCK));
    Object.assign(s.balls[0],{z,vx:3.15*Math.sin(angle),vz:-3.15*Math.cos(angle),owner:BLUE});
    run(s,288);
    if (side===1) assert.equal(s.balls[0].owner,RED);
    else assert.ok(s.towers.some(t=>t.side===RED && t.x<0 && !t.up));
  }
});

test('a near miss reflects from the far rail and a corner hit takes exactly one keep',()=>{
  const miss=rally(.35,-OFFSET-1.44,0,-3);
  assert.ok(run(miss,1).vz>0);
  assert.equal(miss.face,'miss');
  const hit=rally(.69-.18,-OFFSET-1.10,0,-3);
  const b=run(hit,5);
  assert.equal(hit.phase,'point');
  assert.ok(b.z<-OFFSET-1.11 && b.z>-OFFSET-1.14);
  assert.equal(hit.towers.filter(t=>!t.up).length,1);
  assert.equal(hit.events.filter(([e])=>e==='crash').length,1);
});

// Set up a last-moment shot without changing the scoring or round state.
function impact(s,side,x) {
  assert.equal(s.phase,'rally');
  const defender=side===BLUE?s.blue:s.red;
  defender.x=x>0 ? -.49 : .49;
  Object.assign(s.balls[0],{x,z:side*(LINE-KEEP-PUCK-.004),vx:0,vz:side*3});
  run(s,1);
}

test('a round opens with a free save and returns control between points',()=>{
  const s=match(()=>{},()=>.5);
  run(s,180);
  assert.equal(s.phase,'serve');
  run(s,25);
  assert.equal(s.phase,'rally');
  close(s.balls[0].vz,1.28);
  impact(s,BLUE,0);
  assert.equal(s.guard,false);
  assert.ok(s.towers.every(t=>t.up));
  assert.equal(s.phase,'point');
  run(s,185);assert.equal(s.phase,'serve');
  run(s,135);impact(s,BLUE,0);
  assert.equal(s.towers.filter(t=>!t.up).length,1);
});

test('multiball waits for three returns and nine seconds of actual play',()=>{
  const s=rally(0,0,.1,1);
  s.bag=['split'];s.next=0;
  run(s,1);
  assert.notEqual(s.pickup?.kind,'split');
  s.elapsed=10;s.returns=2;s.pickup=null;s.next=0;
  run(s,1);assert.notEqual(s.pickup?.kind,'split');
  s.pickup=null;s.next=0;s.returns=3;
  run(s,1);
  assert.equal(s.balls.length,3);
});

test('three simultaneous split shots can only spend one save or break one tower',()=>{
  for (const side of [BLUE,RED]) for(const guard of [true,false]){
    const s=rally(0,0,.1,-1.6);
    s.guard=guard;
    s.pickup={kind:'split',x:0,z:0,life:1};
    run(s,1);assert.equal(s.balls.length,3);
    s.balls.forEach((b,i)=>Object.assign(b,{x:(i-1)*.69,z:side*(LINE-KEEP-PUCK-.004),vx:0,vz:side*3}));
    run(s,155);
    assert.equal(s.phase,'point');
    assert.equal(s.balls.length,1);
    assert.equal(s.towers.filter(t=>!t.up).length,side===BLUE && guard ? 0 : 1);
    assert.equal(s.events.filter(([e])=>e==='rescue'||e==='crash').length,1);
  }
});

test('a sweep or a decider crowns the winner, rebuilds, then clears the series',()=>{
  for (const sequence of [[BLUE,BLUE],[RED,RED],[BLUE,RED,BLUE],[RED,BLUE,RED]]) {
    const s=match(()=>{},()=>.5);
    const tally={[BLUE]:0,[RED]:0};
    for (const winner of sequence) {
      run(s,210);
      assert.ok(s.guard && s.towers.every(t=>t.up));
      if(winner===RED) { impact(s,BLUE,0); run(s,318); }
      for(const x of [-.69,0,.69]){
        impact(s,-winner,x);
        if (x!==.69) run(s,318);
      }
      assert.equal(s.phase,'finish');assert.equal(s.winner,winner);
      tally[winner]++;
      assert.deepEqual(s.wins,tally);
      assert.equal(s.champion,tally[winner]===2 ? winner : 0);
      run(s,s.champion ? 490 : 325);
      assert.equal(s.phase,'rebuild');assert.equal(s.face,'bow');
      run(s,300);assert.equal(s.phase,'serve');
    }
    assert.equal(s.champion,0);
    assert.equal(s.wins[BLUE]+s.wins[RED],0);
  }
});

for(const kind of powers) test('puck activates '+kind+' without a menu',()=>{
  const s=rally(.25,.01,.35,-2);
  s.pickup={kind,x:.25,z:0,life:1};
  const b=run(s,1);
  assert.equal(s.pickup,null);
  assert.ok(s.events.some(([e,k])=>e==='power' && k===kind));
  if(kind==='fire') {
    close(Math.hypot(b.vx,b.vz),3.7);
    s.red.shield=4;
    Object.assign(b,{z:-SHIELD_Z+PUCK+.005,x:.69});
    run(s,1);assert.equal(s.red.shield,0);assert.ok(b.vz<0);
  } else if(kind==='frost') {
    // Keep this rally away from the towers while the clock runs down.
    b.vx=.92; b.vz=.61;
    s.ai.x=.7;run(s,150);close(s.red.x,0);run(s,140);assert.ok(s.red.x>0);
  } else if(kind==='split') {
    assert.equal(s.balls.length,3);run(s,5);assert.equal(new Set(s.balls.map(b=>b.x)).size,3);
    s.balls[1].life=s.balls[2].life=.01;run(s,2);assert.equal(s.balls.length,1);
  } else if(kind==='shield') {
    Object.assign(b,{z:SHIELD_Z-PUCK-.005,vz:2.1,x:.69});
    run(s,1);assert.ok(b.vz<0);assert.ok(s.towers.every(t=>t.up));
  } else {
    assert.ok(b.x<0 && b.vx<0 && b.z<-.32 && b.trail.length<=1);
    run(s,5);assert.equal(s.events.filter(([e])=>e==='warp').length,2);
  }
});

test('seeded rallies remain bounded under erratic tracking and frame stalls',()=>{
  let seed=917,finished=0;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
  const s=match(e=>{if(e==='win') finished++;},rng);
  for(let i=0;i<24000;i++) {
    advance(s,i%35===0?.12:1/72,{x:2*rng()-1,z:OFFSET+rng()*1.5});
    for (const b of s.balls) {
      assert.ok(Math.abs(b.x)<=1-PUCK+.0001 && Math.abs(b.z)<=END-PUCK+.0001);
      assert.ok(Math.hypot(b.vx,b.vz)<4.1);
    }
  }
  assert.ok(finished>2);
});

test('covering a portal exit immediately blocks the redirected shot',()=>{
  const s=rally(0,-.01,0,2.6);
  s.balls[0].owner=RED;
  s.gates={ends:[{x:0,z:0},{x:.61,z:OFFSET+.37}],life:4};
  Object.assign(s.blue,{x:.61,z:OFFSET+.37});
  const b=run(s,1);
  assert.ok(b.vz<0 && b.owner===BLUE);
  assert.ok(Math.hypot(b.x-s.blue.x,b.z-s.blue.z)>=BAT+PUCK);
  run(s,6);
  assert.equal(s.events.filter(([e])=>e==='hit').length,1);
});
