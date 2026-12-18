import test from 'node:test';
import assert from 'node:assert/strict';
import { stageDive, stageLayout } from '../src/games/jelly-jam/dive.js';
import { extendTarget } from '../src/games/jelly-jam/dive-input.js';
import { ensemble } from '../src/games/jelly-jam/ensemble.js';
import { seat, capacity, total, originY, launcher, bankPoint, trajectory } from '../src/games/jelly-jam/rides.js';

const layout=stageLayout(1.1,.66);
function setup(dt=.02,storage) {
  const game=stageDive(storage), d=game.state;
  const band=ensemble(layout,d);
  const frame=(i,dx=0)=>{
    const pressed=[];
    if(i!=null) pressed[i]={depth:.12,dx};
    game.step(dt,pressed);
    band.update(dt,pressed,[]);
  };
  const wait=condition=>{
    for(let n=0;n<10/dt;n++) {
      if(condition()) return;
      frame();
    }
    assert.fail('stalled in '+d.screen+' / '+d.phase);
  };
  const ready=()=>wait(()=>d.phase==='ready');
  const tap=()=>frame(d.target);
  const perfect=()=>{
    wait(()=>d.phase==='ready' && d.gold);
    tap();
    wait(()=>d.phase==='seat');
  };
  return {d,cast:band.state,frame,ready,tap,wait,perfect};
}

test('starts directly, demonstrates the first launch and counts a held touch only once',()=>{
  const {d,cast,frame,ready,tap}=setup();
  assert.equal(d.phase,'drop');
  ready();
  frame(2);
  assert.ok(d.hint);
  for(let k=0;k<300;k++) frame();
  assert.equal(d.target,0);
  assert.equal(d.filled,0);
  tap();
  for(let i=0;i<300;i++) frame(0);
  assert.equal(d.filled,1);
  assert.equal(d.bounces,1);
  assert.equal(cast.hits,1);
  assert.equal(cast.hint,1);
  assert.equal(d.stars,1);
});

test('pass to choose another ride, catch the incoming baby early and avoid a second launch',()=>{
  const {d,frame,ready,tap,wait}=setup();
  tap();
  wait(()=>d.filled===1);
  ready();
  assert.equal(d.target,1);
  const fruit=d.color;
  frame(2);
  assert.equal(d.phase,'pass');
  wait(()=>d.age>d.duration-.14);
  frame(2);
  wait(()=>d.filled===2);
  assert.equal(d.bounces,2);
  assert.equal(d.rows[2][d.slot],fruit);
  assert.equal(d.bumps,3);
  assert.equal(d.rows[1].filter(Boolean).length,0);
});

test('missing twice returns the same baby, widens and holds the timing window',()=>{
  const {d,tap,ready,perfect,wait}=setup();
  for(let k=0;k<3;k++) perfect();
  ready();
  const {target,width,score,filled,color,stars}=d;
  for(let n=0;n<2;n++) {
    assert.equal(d.valid,false);
    tap();
    wait(()=>d.phase==='flight');
    assert.equal(d.retry,true);
    const start=launcher(target,false,1);
    assert.deepEqual(trajectory(d,start,1),start);
    ready();
    assert.equal(d.target,target);
    assert.equal(d.filled,filled);
    assert.equal(d.color,color);
    assert.equal(d.score,score);
    assert.ok(d.width>width);
  }
  assert.ok(d.assist);
  wait(()=>d.age>=3);
  assert.equal(d.gold,true);
  tap();
  wait(()=>d.filled===filled+1);
  assert.equal(d.score,score+100);
  assert.equal(d.stars,stars);
});

test('blue shoulder shots bank off the left or right bumper and land in a free gondola',()=>{
  for(const sign of [-1,1]) {
    const {d,tap,perfect,wait}=setup();
    for(let k=0;k<3;k++) perfect();
    wait(()=>d.phase==='ready' && d.cursor*sign>.44 && d.cursor*sign<.58);
    const {stars}=d;
    tap();
    wait(()=>d.phase==='flight');
    assert.ok(d.bank);
    const start=launcher(d.last,false,1);
    const p=trajectory(d,start,.41),expected=bankPoint(d.last,sign);
    assert.ok(Math.hypot(p.x-expected.x,p.y-expected.y,p.z-expected.z)<1e-7);
    assert.ok(trajectory(d,start,.85).z<0);
    wait(()=>d.phase==='seat');
    assert.equal(d.filled,4);
    assert.equal(d.stars,stars);
    assert.equal(d.chain,0);
  }
});

test('a sideways stroke during compression steers the train shot to an outer wagon',()=>{
  for(const side of [-1,1]) {
    const {d,ready,perfect,frame,tap,wait}=setup();
    perfect();ready();tap();
    assert.equal(d.phase,'squash');
    frame(1,side*.29);
    assert.equal(d.slot,side<0?0:3);
    wait(()=>d.phase==='flight');
    assert.deepEqual(d.end,seat(1,d.slot,d.clock+d.duration*d.rate));
    wait(()=>d.filled===2);
    assert.equal(d.rows[1][d.slot],d.color);
  }
});

test('one fresh Pip tap adds a bumper, holding or tapping after contact does not',()=>{
  const points=[];
  for(const boost of [false,true]) {
    const {d,perfect,tap,wait,ready,frame}=setup();
    perfect();perfect();ready();tap();
    for(let i=0;i<12;i++) frame(2);
    assert.equal(d.phase,'flight');
    assert.equal(d.boost,false);
    if(boost) {frame();tap();frame();tap();}
    wait(()=>d.bumps===1);
    frame();tap();
    wait(()=>d.filled===3);
    assert.equal(d.bumps,boost ? 4 : 3);
    points.push(d.score);
  }
  assert.ok(points[1]>points[0]);
});

test('complete all rides, celebrate and restart by touch at 20, 72 and 90 Hz',()=>{
  for(const dt of [.05,1/72,1/90]) {
    let saved;
    const store={getItem:()=>saved,setItem:(key,v)=>{saved=v;}};
    const {d,cast,tap,wait,frame}=setup(dt,store);
    for(let n=0;n<total;n++) {
      wait(()=>d.phase==='ready'&&d.gold);
      assert.equal(d.rows[d.target][d.slot],0);
      const {color,slot,target}=d;
      tap();
      wait(()=>d.phase==='flight');
      if(target!==2) assert.deepEqual(d.end,seat(target,slot,d.clock+d.duration*d.rate));
      wait(()=>d.phase==='seat');
      assert.equal(d.filled,n+1);
      assert.equal(d.rows[target][slot],color);
      assert.equal(d.rows.flat().filter(Boolean).length,n+1);
      const loaded=stageDive(store).state;
      assert.deepEqual(loaded.rows,d.rows);
      assert.equal(loaded.score,d.score);
      if(n<total-1) assert.ok(loaded.rows[loaded.target].includes(0));
      else assert.equal(loaded.screen,'results');
    }
    wait(()=>d.screen==='celebrate');
    assert.ok(cast.party && d.fire);
    assert.equal(d.longest,total);
    assert.equal(d.stars,total);
    const {best,score,rate}=d;
    assert.equal(best,score);
    wait(()=>d.screen==='results');
    frame(2);
    assert.equal(d.screen,'play');
    assert.equal(d.target,2);
    assert.equal(d.filled,0);
    assert.equal(d.score,0);
    assert.notEqual(d.rate,rate);
    assert.equal(stageDive(store).state.best,score);
  }
});

test('an already full ride cannot receive another passenger or trap the player',()=>{
  const {d,perfect,ready,frame}=setup();
  for(let n=0;n<capacity[0];n++) {
    ready();
    if(d.target!==0) {frame(0);ready();}
    perfect();
  }
  ready();
  frame(0);
  assert.equal(d.phase,'ready');
  assert.notEqual(d.target,0);
  assert.ok(d.hint);
  perfect();
  assert.equal(d.filled,capacity[0]+1);
});

test('broken or disabled storage cannot strand the park',()=>{
  const invalid={best:0,score:0,stars:0,tours:0,rows:[[7,0,0,0,0,0],[0,0,0,0],[0,0,0,0,0]]};
  for(const storage of [
    {getItem(){throw Error('denied')},setItem(){throw Error('denied')}},
    {getItem:()=>JSON.stringify(invalid)}, {getItem:()=>'not JSON'},
  ]) {
    const {d,perfect,wait}=setup(.05,storage);
    assert.equal(d.filled,0);
    for(let n=0;n<total;n++) perfect();
    wait(()=>d.screen==='celebrate');
    assert.equal(d.best,d.score);
  }
});

test('launchers clear the exit, the shelf fits and all seat centres lie inside the glass',()=>{
  for(const w of [.6,1.1,2.8]) for(const h of [.4,.66,1.8]) for(const eye of [-.4,.2,.6]) {
    const l=stageLayout(w,h,eye);
    const {x,y,z,s,glass}=l;
    assert.ok(y+1.62*s<h*.5 && y-.42*s>-.5*h);
    assert.ok(x+s+.22<w/2+.045);
    assert.ok(z-.53*s>glass);
    for(let i=0;i<3;i++) for(let j=0;j<capacity[i];j++) for(let t=0;t<12;t+=.2) {
      const p=seat(i,j,t);
      assert.ok(p.z<0);
      assert.ok(Math.abs(x+s*p.x)+s*.115<w/2);
      assert.ok(Math.abs(y+s*(p.y+originY))+s*.115<h/2);
    }
    const state={screen:'play',phase:'ready',target:1};
    const tip={x,y:y+1.38*s,d:z+.21*s};
    const ray={...tip,z:tip.d+.52,dir:{x:0,y:0,z:-1},active:true};
    for(const [tips,hands] of [[[tip],[]],[[],[ray]]]) {
      const control={pressed:[]};
      extendTarget(control,l,state,tips,hands);
      assert.ok(control.pressed[1]);
    }
  }
});

test('a playful grab can stretch and release a neighbour without advancing the route',()=>{
  const dive=stageDive(), d=dive.state, cast=ensemble(layout,d);
  for(let i=0;i<140;i++) {
    const pressed=i>=80 && i<110 ? [null,{prop:'curl',depth:0,pull:.35,dx:0}] : [];
    dive.step(.02,pressed);
    cast.update(.02,pressed,[]);
    if(i===105) assert.ok(cast.state.players[1].stretch>.3);
  }
  assert.ok(cast.state.players[1].stretch<.01);
  assert.equal(d.bounces,0);
  assert.equal(d.target,0);
});
