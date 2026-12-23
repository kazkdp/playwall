import test from 'node:test';
import assert from 'node:assert/strict';
import { newRace, stepRace, basketY, windPrize, FINALE } from '../src/games/banana-hoist/race.js';
import { reach, readRope, ropeState } from '../src/games/banana-hoist/rope.js';

const glass=-.018, dt=1/90;
const rig=reach({}, {x:0,y:.24,z:.772},1.1,{},glass);
const hand=(id,dy=0,active=true)=>({id,x:rig.x,y:rig.mid+dy,z:rig.z,active});
const left=(dy,active)=>hand('left',dy,active);
const right=(dy,active)=>hand('right',dy,active);
const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);

test('only actual downward travel counts, including a gentle seated stroke',()=>{
  const r=ropeState();
  readRope(r,rig,[left(0,false)],dt);
  readRope(r,rig,[left(-.12,false)],dt);
  assert.equal(r.travel,0);
  for(let i=0;i<=60;i++) readRope(r,rig,[left(-i*.001)],dt);
  close(r.travel,.057);
  for(let i=60;i>=0;i--) readRope(r,rig,[left(-i*.001)],dt);
  for(let i=0;i<=60;i++) readRope(r,rig,[left(-i*.001)],dt);
  close(r.travel,.057);
  readRope(r,rig,[left(0,false)],dt);
  for(let i=0;i<=10;i++) readRope(r,rig,[left(-i*.01)],dt);
  close(r.travel,.154);
});

test('palm-based fists, hysteresis, reach limits and trigger fallback',()=>{
  const r=ropeState(), palm=left(.04);
  const grip={id:'left',x:.6,y:.5,z:0,shape:{palm,curl:.72}};
  readRope(r,rig,[grip],dt);
  assert.equal(r.owner,'left');
  grip.shape.curl=.36; palm.y-=.01;
  readRope(r,rig,[grip],dt);
  close(r.pull,.007);
  grip.shape.curl=.12;
  readRope(r,rig,[grip],dt);
  assert.equal(r.owner,null);
  readRope(r,rig,[{...right(0),z:rig.z+.18}],dt);
  assert.equal(r.owner,null);
  readRope(r,rig,[right(.01)],dt);
  assert.equal(r.owner,'right');
});

test('both hands share one drum even if one grip lags and input order swaps',()=>{
  const r=ropeState();
  for(let i=0;i<=12;i++) {
    const pair=[left(-Math.min(9,i)*.01),right(.16-Math.max(0,i-3)*.01)];
    readRope(r,rig,i%2?pair.reverse():pair,dt);
  }
  close(r.travel,.087);
  assert.equal(r.owner,'left');
  readRope(r,rig,[right(.06),left(-.09,false)],dt);
  assert.equal(r.owner,'right');
  close(r.pull,.01);
  readRope(r,rig,[left(.19),right(.06)],dt);
  close(r.pull,0);
  assert.equal(r.owner,'right');
  readRope(r,rig,[left(.18),right(.06,false)],dt);
  close(r.pull,.007);
});

test('dropped frames, missing joints and pose jumps cannot manufacture pulls',()=>{
  const r=ropeState();
  readRope(r,rig,[left(.13)],dt);
  readRope(r,rig,[left(-.18)],dt);
  assert.equal(r.owner,null);
  readRope(r,rig,[left(.13)],dt);
  readRope(r,rig,[],dt);
  assert.equal(r.tracked,false);
  readRope(r,rig,[left(-.14)],dt);
  readRope(r,rig,[left(NaN)],dt);
  readRope(r,rig,[left(.19)],dt);
  readRope(r,rig,[left(-.17)],.24);
  readRope(r,rig,[left(-.2)],dt);
  assert.equal(r.travel,0);
  assert.equal(r.owner,'left');
});

test('a deliberate pull starts three lights, and tracking loss suspends the clock',()=>{
  const r=ropeState(),race=newRace();
  const frame=hands=>{readRope(r,rig,hands,dt);stepRace(race,r,dt);};
  frame([left(0)]); frame([left(-.01)]);
  assert.equal(race.phase,'ready');
  for(let j=2;j<=5;j++) frame([left(-j*.01)]);
  assert.equal(race.phase,'count');
  const lights=new Set();
  while(race.phase==='count') {lights.add(race.light);frame([left(0,false)]);}
  assert.deepEqual([...lights],[1,2,3]);
  for(let i=0;i<90;i++) frame([]);
  assert.equal(race.time,0);
  frame([right(0,false)]);
  assert.ok(race.time>0);
});

function run(len,period,hz=90,seed=.63) {
  const race=newRace(0,seed),rope=ropeState();
  race.phase='race';
  const cycle=Math.round(period*hz),frames=Math.round(.52*cycle);
  for(let i=0;i<hz*55 && race.phase==='race';i++) {
    const k=i%cycle;
    readRope(rope,rig,[left(.09-len*Math.min(1,k/frames),k<=frames)],1/hz);
    stepRace(race,rope,1/hz);
    for(const r of race.racers) {
      const y=basketY(race,r);
      assert.ok(y>=-.22 && y<=.061);
      if(r.s===race.lead) assert.ok(y>=basketY(race,race.racers[0]));
    }
  }
  assert.equal(race.phase,'celebrate');
  assert.deepEqual(race.racers.map(r=>r.place).sort(),[1,2,3]);
  assert.ok(race.time>30 && race.time<45);
  return race;
}

test('steady short pulls can win, slow pulling can lose, all three boosts work',()=>{
  const gentle=run(.094,.73), slow=run(.065,1.41), strong=run(.14,.76);
  assert.equal(gentle.winner,0);
  assert.notEqual(slow.winner,0);
  assert.equal(strong.goldIndex,3);
  assert.ok(strong.time<gentle.time && gentle.time<slow.time);
  close(run(.14,.76,72).time,strong.time,.35);
});

test('rhythm increases drive and the flywheel carries through a release',()=>{
  const race=newRace();race.phase='race';
  const rope=ropeState();
  for(let i=0;i<360;i++) {
    const k=i%68; readRope(rope,rig,[left(.14-.004*k,k<32)],dt);
    stepRace(race,rope,dt);
  }
  assert.ok(race.rhythm>=.75);
  const v=race.racers[0].v;
  readRope(rope,rig,[left(.1,false)],dt); stepRace(race,rope,dt);
  assert.ok(race.racers[0].v>v*.94);
  for(let i=0;i<360;i++) stepRace(race,rope,dt);
  assert.ok(race.racers[0].v<v && race.rhythm<.1);
});

test('rival pace, stumbles and recovery are independent of player performance',()=>{
  const a=newRace(0,.23), b=newRace(0,.23);
  let missed=false,recovered=false;
  a.phase=b.phase='race';
  for(let i=0;i<1800;i++) {
    stepRace(a,{tracked:true,pull:0},dt);
    stepRace(b,{tracked:true,pull:.0022},dt);
    for(let j=1;j<=2;j++) close(a.racers[j].s,b.racers[j].s);
    if(a.racers[2].miss>.9) missed=true;
    if(missed && a.racers[2].kick>.9) recovered=true;
  }
  assert.ok(missed && recovered && a.racers[1].s>40);
  assert.ok(b.racers[0].s>a.racers[0].s+15);
  assert.notEqual(run(0,.8,90,0).winner,run(0,.8,90,.4).winner);
});

test('fractional finish order, celebration, winding, release-to-replay and fresh state',()=>{
  const a=newRace(),rope=ropeState();
  a.phase='race'; a.time=32;
  for(const r of a.racers) {r.s=99.99;r.v=2+r.i;}
  readRope(rope,rig,[left(.1)],dt);stepRace(a,rope,dt);
  assert.equal(a.winner,2);
  assert.equal(a.racers[0].place,3);
  for(let i=0;i<(FINALE+1)/dt;i++) {
    readRope(rope,rig,[left(.1)],dt);
    assert.equal(stepRace(a,rope,dt),false);
  }
  assert.equal(a.phase,'prize');
  windPrize(a,true);assert.equal(a.wind,1);
  const before=a.turn;
  readRope(rope,rig,[left(.1,false)],dt);stepRace(a,rope,dt);
  assert.ok(a.turn>before);
  readRope(rope,rig,[right(.11)],dt);
  assert.equal(stepRace(a,rope,dt),true);
  const b=newRace(a.round+1);
  assert.equal(b.round,1);assert.equal(b.lead,0);assert.equal(b.phase,'ready');
  assert.ok(b.racers.every(r=>r.place===0 && r.s===0));
});

test('clearance for seated and standing players, small/large walls and the home ring',()=>{
  for(const floorY of [-1.4,-.92,-.72]) for(const width of [.6,1.1,2.8])
    for(const depth of [.56,.79,1.2,1.65]) {
      const eye={x:0,y:.22,z:depth+glass};
      const a=reach({},eye,width,{floorY,ceilY:floorY+2.45,z1:2},glass);
      assert.equal(a.safe,true);
      assert.ok(a.z-glass>=.15 && eye.z-a.z>=.359);
      assert.ok(a.bottom-.107>=floorY && a.top+.095<floorY+2.45);
      assert.ok(Math.hypot(eye.x-a.x,eye.z-a.z,eye.y-a.mid)<.61);
      assert.ok(a.top-a.bottom>.48 && a.prizeX+.051<width/2+.045-.22);
      assert.ok(Math.hypot(eye.x-a.prizeX,eye.z-a.z,eye.y-a.prizeY)<.57);
    }
  assert.equal(reach({},{x:0,y:.24,z:.31},1.1,{},glass).safe,false);
});

