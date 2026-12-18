import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from '@iwsdk/core';
import { createFlight, ease, TAU } from '../src/games/sky-noodle/flight.js';
import { course, crossing, endless, reach, sketch, TRAILS } from '../src/games/sky-noodle/courses.js';
import { makePip } from '../src/games/sky-noodle/pip.js';

const hand=(x=0,y=-.056,z=.32,id='right')=>({
  id,hand:true,x,y,z,shape:{palm:{x,y,z},normal:{x:0,y:-1,z:0},curl:.94},
});
const grip=(x=0,y=-.08,z=.33,id='right')=>({id,x,y:y-.023,z,hand:false,active:false});
const at=q=>grip(q.x,q.y,q.z);
function run(f,duration,hands=[],tips=[],hz=90) {
  const log=[];
  for(let i=0;i<Math.round(duration*hz);i++)log.push(...f.step(1/hz,hands,tips).events);
  return log;
}
function ready(hz=90,visit=0,width=1.1) {
  const f=createFlight(width,.66,()=>.25,visit);
  run(f,1,[grip()],[],hz);
  assert.equal(f.state.mode,'follow');
  return f;
}
function flight(f,hz=90) {
  const s=f.state;
  const log=[];
  for(let i=0;i<16 && s.mode==='follow';i++) {
    const n=s.count;
    log.push(...run(f,.36,[at(s.hoop)],[],hz));
    assert.ok(s.count>n,'one approach must be enough');
  }
  assert.equal(s.mode,'festival');
  return log;
}
function rest(f,hz=90) {
  const log=run(f,11,[grip()],[],hz);
  assert.equal(log.filter(x=>x==='sneeze').length,1);
  assert.equal(f.state.mode,'perch');
  assert.ok(f.state.growth<.01);
}
function pick(f,kind,hz=90) {
  const option=f.state.options.find(q=>q.kind===kind);
  assert.ok(option);
  run(f,.63,[at(option)],[],hz);
}
function builder() {
  const f=ready();
  flight(f); rest(f); pick(f,'seed');
  assert.equal(f.state.mode,'draw');
  return f;
}

test('wait beside the window, then follow the tracked fingertip without a pose, pinch or wall touch',()=>{
  const f=createFlight(1.1,.66);
  const s=f.state;
  run(f,3,[hand(NaN)]);
  assert.equal(s.mode,'idle');
  assert.ok(s.pos.z<0 && s.butterfly.z>.18);
  const tip={x:.043,y:.017,d:.296,id:'right',inArea:false};
  const events=run(f,1,[hand()],[tip]);
  assert.ok(events.includes('hello'));
  assert.ok(Math.abs(s.butterfly.x-tip.x)<.001 && Math.abs(s.butterfly.z-tip.d)<.001);
  assert.ok(s.pos.z>.21 && s.pos.distanceTo(s.butterfly)<.085);
  assert.equal(s.hand,'right');
  const before=s.pos.x;
  tip.x+=.11;
  run(f,.085,[hand(.09)],[tip]);
  assert.ok(s.butterfly.x-before>.09 && s.pos.x-before<.02);
  run(f,.27,[hand(.09)],[tip]);
  assert.ok(s.pos.x-before>.09);
});

test('pulling toward the player never repels Pip, including through a pause and tracking dropout',()=>{
  for(const hz of [72,90]){
    const f=ready(hz),s=f.state;
    for(let i=0;i<hz;i++) {
      const last=s.pos.z;
      f.step(1/hz,[grip(0,0,.33+.13*i/hz)]);
      assert.ok(s.pos.z>=last-.0001 && s.pos.z<=s.ceiling);
    }
    run(f,3,[grip(0,0,.46)],[],hz);
    const was=s.pos.clone();
    run(f,.54,[],[],hz);
    assert.ok(s.pos.distanceTo(was)<.006 && s.search>0);
    run(f,8,[grip(0,0,.46)],[],hz);
    assert.equal(s.count,0);
    assert.ok(s.pos.distanceTo(was)<.014 && s.hint>.99);
  }
});

test('tracking jumps and switches between controllers do not sweep up a ring',()=>{
  const f=ready(), s=f.state, q=s.hoop;
  const a=grip(q.x+.14,q.y,q.z), b=grip(q.x-.14,q.y,q.z,'left');
  run(f,.25,[a]); run(f,.23);
  run(f,.3,[b]);
  assert.equal(s.count,0);
  a.speed=.47;
  run(f,.34,[a,b]);
  assert.equal(s.hand,'right');
  assert.equal(s.count,0);
  run(f,.26,[at(q)]);
  assert.equal(s.count,1);
});

test('the exact same swipe scores once at 72 and 90 Hz, with the chime on the delayed beat',()=>{
  for(const hz of [72,90]){
    const f=ready(hz),s=f.state,q=s.hoop;
    run(f,.32,[grip(q.x+.123,q.y,q.z)],[],hz);
    const hit=run(f,.092,[grip(q.x-.123,q.y,q.z)],[],hz);
    assert.equal(hit.filter(e=>e==='touch').length,1);
    assert.equal(s.count,0);
    assert.notEqual(s.hoop,q);
    const sounds=run(f,.65,[grip(q.x-.123,q.y,q.z)],[],hz);
    assert.equal(sounds.filter(e=>e===q.kind).length,1);
    assert.equal(s.count,1);
    assert.ok(s.growth>.90);
  }
});

test('swept crossing respects depth, aperture and path order',()=>{
  const q=course(reach(.9),0)[0];
  const a=q.clone(),b=q.clone();
  a.x-=.24; b.x+=.24;
  assert.ok(Math.abs(crossing(a,b,q)-.5)<.001);
  assert.equal(crossing(a,b,q,.96),-1);
  a.z+=.20; b.z+=.20;
  assert.equal(crossing(a,b,q),-1);
  assert.equal(crossing(q,q,q),0);
});

test('all paths are out in the room, within reach and clear of the wall pull ring',()=>{
  for(const width of [.6,.83,1.1,2.8]){
    const arena=reach(width);
    const check=q=>{
      assert.ok(q.z>=.137 && q.z<=.49 && q.x<=width*.5+.045-.24);
      assert.ok(Math.hypot(q.x,q.y)<.32);
    };
    for(let i=0;i<TRAILS.length;i++) for(const dir of [-1,1]) {
      const road=course(arena,i,dir);
      const positions=road.map(q=>q.z);
      assert.ok(Math.max(...positions)-Math.min(...positions)>.05);
      for(const q of road)check(q);
      for(let j=1;j<road.length;j++) assert.ok(road[j].distanceTo(road[j-1])>.094);
    }
    for(let i=0;i<500;i++)check(endless(arena,i,1));
    for(const z of [.56,.82,1.26,1.78]){
      const f=createFlight(width,.4);
      for(let i=0;i<90;i++)f.step(1/90,[grip(0,.035,z-.43)],[],z,0,.25);
      for(const q of f.state.road){
        assert.ok(q.z>=.137 && q.z<=z-.31);
        assert.ok(z-q.z<=.57);
      }
    }
  }
});

test('a sudden step toward the wall respects the near limit and cannot start a dive',()=>{
  const f=ready();
  const s=f.step(1/72,[grip()],[],.3);
  for(const q of [s.pos,s.butterfly,...s.road]) assert.ok(q.z<=s.ceiling);
  assert.equal(s.mode,'follow');
});

test('all named routes are playable in sequence, including the optional exit from continuous flight',()=>{
  const f=ready(72,0,.6),s=f.state;
  for(let i=0;i<TRAILS.length;i++){
    assert.equal(s.route,i);
    if(i===7){
      for(let n=0;n<35;n++){
        assert.equal(s.road.length,5);
        run(f,.38,[at(s.hoop)],[],72);
        assert.equal(s.count,n+1);
        assert.ok(s.growth<=7);
      }
      run(f,.38,[at(s.endlessExit)],[],72);
      assert.equal(s.mode,'festival');
    } else flight(f,72);
    rest(f,72);
    assert.ok(s.options.every(q=>q.z>.14 && q.x<.105));
    pick(f,'next',72);
  }
  assert.equal(s.route,0);
});

test('all five final dances grow behind glass, wait for a returning hand and sneeze exactly once',()=>{
  const seen=new Set();
  for(let visit=0;visit<5;visit++) {
    const f=ready(90,visit),s=f.state;
    const log=flight(f);
    seen.add(s.finale);
    log.push(...run(f,2.67));
    assert.ok(log.includes('hush') && log.includes('coronation'));
    assert.ok(s.size>3 && s.pos.z<-.45 && s.growth>6.8);
    const wait=run(f,7.4);
    assert.equal(s.mode,'return');
    assert.ok(wait.includes('scatter') && wait.includes('gather') && !wait.includes('sneeze'));
    const back=run(f,4,[hand()]);
    assert.equal(back.filter(e=>e==='sneeze').length,1);
    assert.equal(s.mode,'perch');
  }
  assert.equal(seen.size,5);
});

test('drawing preserves curves at either refresh rate and finishes on a single pause',()=>{
  for(const hz of [72,90]){
    const d=sketch(),q=new Vector3(0,0,.32);
    d.reset(q);
    for(let i=1;i<=hz*3;i++){
      const a=TAU*i/(hz*3);
      q.set(.176*Math.sin(a),.094*Math.sin(2*a),.32+.04*Math.sin(a));
      assert.ok(!d.draw(q,1/hz));
    }
    assert.ok(d.length>62 && d.rings.length>=8);
    assert.ok(d.points[0].distanceTo(d.points[d.length])<.02);
    for(let i=0;i<hz;i++)assert.ok(!d.draw(q,1/hz));
    assert.ok(d.closing>.78);
    assert.ok(d.draw(q,.2));
    assert.equal(d.rings.at(-1).kind,'crown');
    for(const node of d.rings)assert.ok(d.sample(node.index,q).equals(node));
  }
});

test('an unbroken drawing has a finite capacity and still ends at the crown',()=>{
  const d=sketch();
  d.reset(new Vector3(0,0,.31));
  for(let i=0;i<40;i++){
    if(d.draw(new Vector3(i%2?.17:-.17,0,.31),.02))break;
  }
  assert.ok(d.length<=128 && d.rings.length<=16);
  assert.equal(d.rings.at(-1).kind,'crown');
});

test('the seed stays where tracking stopped and resumes without inserting a line across the room',()=>{
  const f=builder(),s=f.state,d=s.drawing;
  run(f,.34,[grip(-.044,.072)]);
  const n=d.length,b=s.butterfly.clone();
  run(f,2);
  run(f,.58,[grip(.21,-.141)]);
  assert.ok(s.reconnect && s.butterfly.equals(b));
  assert.equal(d.length,n);
  run(f,.25,[at(b)]);
  run(f,.27,[grip(-.152,-.063)]);
  assert.ok(!s.reconnect && d.length>n);
});

test('Pip races the whole handmade course, then lets the player guide him through it again',()=>{
  const f=builder(),s=f.state,d=s.drawing;
  for(const [x,y] of [[.108,.082],[-.047,.097],[-.15,0],[-.095,-.116],[.071,-.102],[.14,.08]]){
    run(f,.27,[grip(x,y)]);
  }
  run(f,1.14,[grip(.14,.08)]);
  assert.equal(s.mode,'rewind');
  const expected=d.rings.length;
  assert.ok(expected>=5);
  let observed=0;
  for(let i=0;i<660 && s.mode!=='festival';i++) {
    f.step(1/90);
    if(s.mode==='race'){
      assert.ok(s.butterfly.distanceTo(d.sample(s.cursor,new Vector3()))<.0001);
      observed++;
    }
  }
  assert.ok(observed>40);
  assert.equal(s.mode,'festival');
  assert.equal(s.count,expected);
  rest(f);
  pick(f,'repeat');
  assert.equal(s.mode,'follow');
  assert.ok(s.custom && s.road.length===expected);
  flight(f);
  assert.equal(s.count,expected);
  rest(f);
  pick(f,'next');
  assert.equal(s.route,1);
});

test('a second hand can stroke Pip, and the gift and nap never choose a course on their own',()=>{
  const f=ready(),s=f.state;
  flight(f); rest(f);
  const other=hand(s.pos.x,s.pos.y+.03,s.pos.z,'left');
  const support=hand(0,-.103,.33);
  const touches=[{id:'left',x:s.pos.x,y:s.pos.y+.026,d:s.pos.z,speed:.56}];
  assert.ok(run(f,.25,[support,other],touches).includes('purr'));
  assert.ok(s.blink>.95 && s.nuzzle>.6);
  const log=run(f,7,[support]);
  assert.ok(log.includes('gift') && log.includes('yawn'));
  assert.ok(s.sleepy>.9 && s.mode==='perch' && s.options.length===2);
});

test('the full articulated spine stays finite, length constrained and smoothly bent through reversals',()=>{
  const group=new Group(), pip=makePip(group,{}), eye=new Vector3(0,.24,.82);
  const f=ready();
  const a=new Vector3(),b=new Vector3();
  let maxAngle=0;
  const goals=f.state.road.slice();
  for(let i=0;i<680;i++){
    const s=f.state;
    const input=s.count<2 ? at(goals[s.count]) : grip(i%80<40 ? .22 : -.13,.12*Math.sin(i*.042),.34);
    f.step(1/90,[input],[],eye.z);
    const spine=pip(s,1/90,eye);
    const tuck=ease(Math.max(s.sleepy,s.cuddle,s.shy)), resting=ease((1-s.size)/.26);
    const ds=((.57+.292*s.growth)*(1-.39*resting)*(1-tuck)+.41*tuck)/(spine.length-1);
    for(let j=1;j<spine.length;j++){
      a.subVectors(spine[j],spine[j-1]);
      assert.ok(Math.abs(a.length()-ds)<.0001);
      if(j>1) maxAngle=Math.max(maxAngle,b.angleTo(a));
      b.copy(a);
    }
  }
  assert.ok(maxAngle<.36);
  group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
});

test('the opening route can be swept at a fixed natural depth after an initial controller pose',()=>{
  for(const z of [.244,.439]){
    const f=ready(),s=f.state;
    const points=s.road.map(q=>q.clone());
    for(const q of points){
      const from=s.guide.clone();
      const to=new Vector3(q.x,q.y,z);
      for(let i=0;i<54;i++){
        const p=from.clone().lerp(to,(i+1)/54);
        f.step(1/90,[hand(p.x,p.y-.012,z)], [{x:p.x,y:p.y-.012,d:z,id:'right'}]);
      }
    }
    run(f,.4,[at(new Vector3(points[6].x,points[6].y,z))]);
    assert.equal(s.count,7);
    assert.equal(s.mode,'festival');
  }
});

test('an overlapping return pose cannot select a door or lock the other one',()=>{
  const f=ready(90,0,.6),s=f.state;
  flight(f);
  const a=s.arena;
  run(f,12,[grip(a.x+.79*a.w,a.y+.23*a.h,a.z)]);
  assert.equal(s.mode,'perch');
  pick(f,'next');
  assert.equal(s.route,1);
  assert.equal(s.mode,'follow');
});

test('a new visit never inherits hand-drawn courses or any source positions',()=>{
  const f=builder();
  run(f,.17,[grip(.02)]);
  run(f,.18,[grip(-.16)]);
  assert.ok(f.state.drawing.length>5);
  const fresh=createFlight(1.1,.66);
  assert.equal(fresh.state.drawing.length,0);
  assert.equal(fresh.state.hand,null);
  assert.equal(fresh.state.saved,false);
});

test('holding the returning hand inside the face clearance still lets Pip sneeze and offer both paths',()=>{
  const f=ready(),s=f.state;
  flight(f);
  const log=run(f,11,[hand(.026,-.147,.683)]);
  assert.equal(s.mode,'perch');
  assert.ok(s.pos.z<=s.ceiling && s.options.length===2);
  assert.equal(log.filter(e=>e==='sneeze').length,1);
});
