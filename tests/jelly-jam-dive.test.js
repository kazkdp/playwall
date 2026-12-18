import test from 'node:test';
import assert from 'node:assert/strict';
import { stageDive, stageLayout, acts } from '../src/games/jelly-jam/dive.js';
import { buttons, keys, extendTarget } from '../src/games/jelly-jam/dive-input.js';
import { ensemble } from '../src/games/jelly-jam/ensemble.js';

const layout=stageLayout(1.1,.66);
function setup(dt=.02,storage) {
  const game=stageDive(storage), d=game.state;
  const band=ensemble(layout,d);
  const s=band.state;
  const frame=(i,command)=>{
    const pressed=[];
    if (i!=null) pressed[i]={depth:.12,dx:0};
    game.step(dt,pressed,command);
    band.update(dt,pressed,[]);
  };
  const wait=condition=>{
    for (let n=0;n<10/dt;n++) {
      if (condition()) return;
      frame();
    }
    assert.fail('stalled in '+d.screen+' / '+d.phase);
  };
  const ready=()=>wait(()=>d.phase==='ready');
  const tap=()=>frame(d.target);
  const command=key=>frame(null,key);
  return {d,s,frame,ready,tap,wait,command};
}

test('a wrong poke, a long pause and a continuous hold cannot cancel or complete a turn',()=>{
  const {d,s,frame,ready,tap}=setup();
  ready();
  for (let k=0;k<3000;k++) frame(k%50<10 ? 1 : null);
  assert.equal(d.target,0);
  assert.equal(d.screen,'play');
  assert.equal(d.filled,0);
  tap();
  for(let i=0;i<300;i++) frame(0);
  assert.equal(d.filled,1);
  assert.equal(d.bounces,1);
  assert.equal(d.target,2);
  assert.equal(d.phase,'ready');
  assert.equal(s.hint,2);
  assert.equal(d.stars,1);
});

test('an early tap on the arriving baby counts once, including on a relay',()=>{
  const {d,ready,tap,frame,wait}=setup();
  tap();
  wait(()=>d.filled===1);
  for(let n=0;n<3;n++) {ready();tap();}
  wait(()=>d.phase==='flight'&&d.age>d.duration-.12);
  assert.equal(d.next,2);
  frame(2);
  wait(()=>d.filled===4);
  assert.equal(d.bounces,5);
});

test('all three acts are playable at 20 and 90 Hz and produce a short celebration',()=>{
  for (const dt of [.05,1/90]) {
    let saved;
    const store={getItem:()=>saved,setItem:(k,v)=>{saved=v;}};
    const {d,s,tap,wait,command}=setup(dt,store);
    for (const [index,act] of acts.entries()) {
      if(index) command('next');
      for(const route of act.routes) for(const note of route) {
        wait(()=>d.phase==='ready' && d.gold && d.age>.01);
        assert.equal(d.target,+note);
        tap();
      }
      wait(()=>d.screen==='celebrate');
      assert.ok(s.party>0);
      assert.equal(d.stars,act.routes.join('').length);
      assert.equal(d.filled,6);
      assert.equal(d.longest,d.bounces);
      const score=d.score;
      assert.equal(stageDive(store).state.best[index].best,score);
      wait(()=>d.screen==='results');
      assert.equal(s.party,0);
      assert.ok(s.players.every(p=>!p.held));
    }
    command('again');
    assert.equal(d.act,2);
    assert.equal(d.filled,0);
    assert.equal(d.score,0);
    assert.ok(d.best[2].best>0);
  }
});

test('missing a gold gate gets an easier second try, then a guaranteed safe landing',()=>{
  const {d,tap,ready,wait,command}=setup();
  for(let i=0;i<10;i++) {ready();tap();}
  wait(()=>d.screen==='results');
  command('next');
  for(let i=0;i<6;i++) {ready();tap();}
  ready();
  assert.ok(d.locked);
  const {target,width,score,filled}=d;
  for(let n=0;n<2;n++) {
    tap();ready();
    assert.equal(d.target,target);
    assert.equal(d.filled,filled);
    assert.equal(d.score,score);
    assert.ok(d.width>width);
  }
  assert.ok(d.assist);
  tap();wait(()=>d.filled===filled+1);
  assert.equal(d.score,score+100);
});

test('the first baby arrives without a menu, old mode commands cannot interrupt a launch',()=>{
  const {d,s,tap,command,wait}=setup();
  assert.equal(d.screen,'play');
  assert.equal(d.phase,'drop');
  tap();
  wait(()=>d.phase==='flight');
  command('free');
  command('menu');
  command('again');
  wait(()=>d.filled===1);
  assert.equal(s.hits,1);
  assert.equal(d.bounces,1);
});

test('no score storage is required and damaged records cannot change play',()=>{
  for(const storage of [
    {getItem(){throw Error('denied')},setItem(){throw Error('denied')}},
    {getItem:()=>'[null,0,{}]'}, {getItem:()=>'not JSON'},
  ]) {
    const {d,tap,ready,wait}=setup(.05,storage);
    assert.deepEqual(d.best.map(r=>r.best),[0,0,0]);
    for(let i=0;i<10;i++) {ready();tap();}
    wait(()=>d.screen==='celebrate');
    assert.equal(d.best[0].best,d.score);
  }
});

test('button contacts and rays work across wall sizes, stay clear of the exit and debounce',()=>{
  for(const w of [.6,1.1,2.8]) for(const h of [.4,.66,1.8]) for(const eye of [-.4,.2,.6]) {
    const l=stageLayout(w,h,eye);
    const {x,y,z,s}=l;
    assert.ok(y+2.14*s<h*.5 && y-.31*s>-.5*h);
    assert.ok(x+s+.22<w/2+.045);
    for (const k of keys) {
      const screen='results';
      const tip={x:x+k.x*s,y:y+k.y*s,d:z+k.z*s};
      const ray={...tip,z:tip.d+.52,dir:{x:0,y:0,z:-1},active:true};
      const read=buttons(l);
      assert.ok(tip.x+.22<w/2+.045);
      assert.equal(read(.016,screen,[tip],[]).action,k[screen]);
      assert.equal(read(.016,screen,[tip],[]).action,'');
      for(let i=0;i<10;i++)read(.02,screen,[],[]);
      assert.equal(read(.02,screen,[],[ray]).action,k[screen]);
    }
    const control={pressed:[]};
    extendTarget(control,l,{screen:'play',phase:'ready',target:1},[{x,y:y+1.38*s,d:z+.21*s}],[]);
    assert.ok(control.pressed[1]);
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
