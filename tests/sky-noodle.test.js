import test from 'node:test';
import assert from 'node:assert/strict';
import { CatmullRomCurve3, Group, Vector3, Matrix4 } from '@iwsdk/core';
import { fly as flight } from '../src/games/sky-noodle/fly.js';
import { lapRings } from '../src/games/sky-noodle/loop.js';
import { competition, flightOptions } from '../src/games/sky-noodle/race.js';
import { createFlight } from '../src/games/sky-noodle/flight.js';
import { airspace, bore, halfDepth, passes, rim, separate, side, start } from '../src/games/sky-noodle/courses.js';
import { makeMochi } from '../src/games/sky-noodle/mochi.js';
import { speedLimit } from '../src/games/sky-noodle/steering.js';
import { roomScan,clearance } from '../src/games/sky-noodle/room.js';
import { ringAssist } from '../src/games/sky-noodle/assist.js';
import { rushSeconds, breakoutSeconds } from '../src/games/sky-noodle/rush.js';
import { arc, course, milestone, relayTime, routes, flightPace } from '../src/games/sky-noodle/circuit.js';

function setup({hz=90,width=1.1,height=.66,z=.8,eyeY=.22,reach=.396,controller=false,area,league=false}={}) {
  const f=createFlight(width,height,()=>.42,{league}), s=f.state;
  const palm=new Vector3(-.046,-.056,z-reach);
  const hand={id:'right',hand:true,shape:{palm,normal:{x:0,y:-1,z:0},curl:.87}};
  const source=controller?Object.assign(palm,{id:'left',hand:false,active:false}):hand;
  const tick=(sources=[source],eyeZ=z)=>f.step(1/hz,sources,[],eyeZ,0,eyeY,area);
  const hold=(t,sources=[source])=>{
    for(let i=0;i<Math.ceil(t*hz);i++)tick(sources);
  };
  tick();
  function move(x,y,z,time=.9,inspect=()=>{}){
    const from=palm.clone(), steps=Math.round(time*hz);
    for(let i=1;i<=steps;i++){
      palm.set(from.x+x*i/steps,from.y+y*i/steps,from.z+z*i/steps);
      tick(); inspect(s);
    }
  }
  function select(duration=.18){
    source.active=true; hold(duration);
    source.active=false; tick();
  }
  return {tick,hold,s,hz,palm,hand,source,move,select};
}

function fly(g,index,inspect=()=>{}) {
  const q=g.s.hoop;
  assert.equal(q.index,index);
  const {tick,s,palm,hz}=g;
  const v=new Vector3(), prev=new Vector3();
  let hits=0,settled=0;
  // Steer at a comfortable constant hand speed until the chime, then
  // pause before turning. Don't teleport the pilot to the next gate.
  for(let i=0;i<hz*3.4;i++) {
    if(!hits) palm.addScaledVector(v.subVectors(q.pilot,s.pilot).normalize(),.164/hz);
    prev.copy(s.pos);
    tick();
    if(s.events.includes('ring')){
      assert.ok(passes(prev,s.pos,q),'the actual head has to cross the intended aperture');
      assert.equal(s.struck,q);
      assert.ok(q.exit.distanceTo(s.pos.clone().sub(prev).normalize())<1e-8);
      assert.equal(q.stream,-Math.sign(side(prev,q)),'the wake must follow the crossing face');
      assert.ok(Math.abs(side(q.contact,q))<1e-7);
      assert.ok(q.precision>=0 && q.precision<=1);
      hits++;
    }
    inspect(s);
    if(hits && ++settled>.43*hz)break;
  }
  assert.equal(hits,1,`gate ${index+1} should chime once`);
}

test('the palm is the remote and a finger movement alone has no influence',()=>{
  const g=setup(),s=g.s;
  const base=s.pos.clone();
  for(let i=0;i<142;i++) {
    g.hand.shape.tip={x:.1*Math.sin(i),y:.2,z:.21};
    g.hand.shape.curl=i%2;
    g.tick();
  }
  assert.ok(base.equals(s.pos));
  assert.equal(s.count,0);
  g.palm.x+=.044;
  g.hold(.45);
  assert.ok(s.pos.x>base.x+.075 && s.pos.x<base.x+.082);
  assert.equal(s.mode,'flight');
});

test('push into the kingdom, hold off-centre, pull into the room and hover without drift',()=>{
  for(const hz of [72,90]){
    const g=setup({hz}),s=g.s;
    for(let i=0;i<hz;i++){ g.palm.z-=.20/hz; g.tick(); }
    g.hold(.72);
    assert.ok(s.pos.z<-.74);
    const deep=s.pos.clone();
    g.hold(5);
    assert.ok(s.pos.distanceTo(deep)<.001);
    for(let i=0;i<2.5*hz;i++){g.palm.z+=.32/(2.5*hz); g.tick();}
    g.hold(.74);
    assert.ok(s.pos.z>.21 && s.pos.z<s.ceiling);
    const near=s.pos.clone();
    g.hold(4);
    assert.ok(s.pos.distanceTo(near)<.001);
  }
});

test('equal push and pull sweeps keep the same depth, timing and sight line across the pane',()=>{
  const sweeps=[[.8,.074,.18],[.8,.074,.75],[1.85,.1425,.85]];
  for(const hz of [72,90])for(const controller of [true,false])for(const [z,pull,pace] of sweeps){
    const sky=setup({hz,controller,z}), room=setup({hz,controller,z});
    const glass=sky.s.pos.z;
    const steps=Math.ceil(pace*hz);
    function projected(s) {
      return s.eye.clone().lerp(s.pos,(s.eye.z-glass)/(s.eye.z-s.pos.z));
    }
    // Follow the same off-centre diagonal, pause and reverse it. Stay
    // inside the aperture and away from safety and long-reach limits.
    for(const direction of [1,-1]) {
      for(let i=0;i<steps+hz/2;i++) {
        if(i<steps) {
          for(const g of [sky,room]) {
            g.palm.x+=direction*.05/steps;
            g.palm.y+=direction*.03/steps;
            g.palm.z+=direction*(g===sky?-pull:pull)/steps;
          }
        }
        const a=sky.tick(), b=room.tick();
        assert.ok(Math.abs(a.pos.z+b.pos.z-2*glass)<1e-7);
        assert.ok(projected(a).distanceTo(projected(b))<1e-7);
        assert.ok(Math.abs(a.vel.z+b.vel.z)<1e-7);
      }
      if(direction===1) {
        const depth=pull>.1?.54:.24;
        assert.ok(sky.s.pos.z<glass-depth && room.s.pos.z>glass+depth);
      }
    }
  }
});

test('fine control filters a wobbling palm while preserving a slow sweep at both headset rates',()=>{
  for(const hz of [72,90]){
    const {s,palm,tick,hold}=setup({hz});
    const base=s.pos.clone(), neutral=palm.clone();
    for(let i=0;i<2*hz;i++){
      const t=i/hz;
      palm.set(neutral.x+.005*Math.sin(52*t),neutral.y+.004*Math.sin(37*t),neutral.z+.006*Math.sin(57*t));
      tick();
      assert.ok(s.pos.distanceTo(base)<.002);
    }
    for(let i=1;i<=hz;i++){
      palm.copy(neutral); palm.x+=.04*i/hz;
      tick();
    }
    hold(.52);
    const travel=s.pos.x-base.x;
    assert.ok(travel>.067 && travel<.076);
  }
});

test('push speed never changes the endpoint, return to neutral or number of crossings',()=>{
  for(const hz of [72,90]){
    for(const seconds of [.25,.5,1.2]){
      const {s,move,hold}=setup({hz});

      const home=s.pos.clone(),prev=s.pilot.clone();
      let peak=0;
      move(0,0,-.12,seconds,()=>{
        peak=Math.max(peak,s.pilot.distanceTo(prev)*hz);
        prev.copy(s.pilot);
      });
      const stopped=s.pos.clone();
      hold(.86);
      assert.ok(peak<=speedLimit+.0001);
      assert.ok(Math.abs(home.z-s.pos.z-.408)<.002);
      if(seconds>=.5)assert.ok(stopped.distanceTo(s.pos)<.04);
      assert.equal(s.count,1);
      move(0,0,.12,1.2); hold(1);
      assert.ok(home.distanceTo(s.pos)<.016);
      assert.equal(s.count,1);
    }
  }
});

test('equal pushes and pulls at the pane, slower projected travel deep in the sky',()=>{
  for(const hz of [72,90])for(const controller of [false,true]){
    const push=setup({hz,controller}), pull=setup({hz,controller});
    push.move(0,0,-.11,.65);
    pull.move(0,0,.11,.65);
    assert.ok(Math.abs(push.s.pilot.z+pull.s.pilot.z)<.001);
    assert.ok(pull.s.pilot.z>.34);

    const {s,move,hold}=setup({hz,controller});
    let last=s.pos.z,peak=0;
    move(0,0,-.267,.5,()=>{
      peak=Math.max(peak,(last-s.pos.z)*hz);
      last=s.pos.z;
    });
    hold(.14);
    assert.ok(peak<5.5,'measure the projected head, not the animation velocity');
    const deep=s.pos.clone();
    assert.ok(deep.z<-1.70 && s.pos.distanceTo(s.aim)<.003);
    assert.equal(s.count,2);
    move(0,0,.267,.5);
    hold(.16);
    assert.ok(s.pilot.length()<.02,'the pull back should remain responsive');
    move(0,0,-.267,1.3); hold(.25);
    assert.ok(deep.distanceTo(s.pos)<.003,'fast and steady full pushes must reach the same point');
  }
});

test('the same eased push and left sweep reach the same point and rings at every pace',()=>{
  for(const hz of [72,90])for(const controller of [false,true])for(const distance of [.20,.267]){
    let endpoint;
    for(const seconds of [.5,.75,1.25]){
      const {palm,tick,s,hold,move}=setup({hz,controller});
      const z=palm.z,frames=Math.round(seconds*hz);
      for(let i=1;i<=frames;i++){
        palm.z=z-distance*(.5-.5*Math.cos(Math.PI*i/frames));
        tick();
      }
      const stop=s.pos.z;
      hold(.14);
      if(distance===.20)assert.ok(stop-s.pos.z<.10);
      const parked=s.pos.clone();
      hold(.65);
      endpoint??=s.pos.clone();
      assert.ok(parked.distanceTo(s.pos)<.003 && endpoint.distanceTo(s.pos)<.001);
      assert.equal(s.count,2);
      if(distance===.20){
        move(-.17,0,0,.8); hold(.2);
        assert.equal(s.count,4);
      } else assert.ok(s.pilot.z<-.88);
    }
  }
});

test('slowing down to aim mid-push preserves the rest of the stroke',()=>{
  for(const hz of [72,90])for(const controller of [false,true]){
    const aiming=setup({hz,controller}), steady=setup({hz,controller});
    steady.move(0,0,-.267,1.13); steady.hold(.5);
    aiming.move(0,0,-.21,.48);
    let last=aiming.s.pos.z;
    aiming.move(0,0,-.057,.65,s=>{
      assert.ok(s.pos.z<last);
      last=s.pos.z;
    });
    aiming.hold(.5);
    assert.ok(aiming.s.pos.distanceTo(steady.s.pos)<.001);
  }
});

test('eased lateral sweeps at depth stop without drifting or losing neutral',()=>{
  for(const hz of [72,90])for(const controller of [false,true]){
    for(const [dx,time] of [[-.18,.33],[.16,.36]]){
      const {move,hold,palm,tick,s}=setup({hz,controller});
      move(0,0,-.26,1.5);hold(.4);
      const x=palm.x, frames=Math.round(time*hz);
      for(let i=1;i<=frames;i++){
        palm.x=x+dx*(.5-.5*Math.cos(Math.PI*i/frames));
        tick();
      }
      const stop=s.pos.clone();
      assert.ok(stop.z<-1.6 && Math.abs(stop.x)>.95);
      hold(.3);
      assert.ok(s.pos.distanceTo(stop)<.025);
      const parked=s.pos.clone();
      hold(1);
      assert.ok(parked.distanceTo(s.pos)<.001);
      move(-dx,0,.26,1.5);hold(.4);
      assert.ok(s.pilot.length()<.02);
    }
  }
});

test('every frame of the full room return tracks the filtered hand through the glass',()=>{
  for(const hz of [72,90])for(const controller of [false,true]){
    for(const distance of [.10,.20,.24,.267]){
      const {move,hold,s}=setup({hz,controller});
      move(0,0,distance,1);hold(.4);
      const start=s.pilot.z, palm=s.palm.z;
      if(distance>.10)assert.ok(Math.abs(s.pos.distanceTo(s.eye)-clearance)<.002);
      let crossings=0;
      // 10 cm/s through the entire stroke, including the old slow section.
      move(0,0,-distance,distance*10,()=>{
        const push=palm-s.palm.z;
        assert.ok(Math.abs(s.pilot.z-(start-3.5*push))<.003);
        if(s.events.includes('portal')){
          crossings++;
          assert.equal(s.portal.direction,-1);
          assert.ok(push>.13 && push<.15);
        }
      });
      hold(.4);
      assert.equal(crossings,distance>.10?1:0);
      assert.ok(distance>.10?s.pilot.z<-.20:s.pilot.length()<.02);
    }
  }
});

function extremes(){
  const a=airspace(1.1,.66);
  a.place(0,.22,.8);
  let room=0,sky=0,right=0;
  for(let i=0;i<72;i++){
    const q=a.gates[0];
    room=Math.max(room,q.center.z);
    sky=Math.min(sky,q.center.z);
    if(q.center.z>a.glass)right=Math.max(right,q.pilot.x);
    a.advance();
  }
  return {room,sky,right};
}

test('a tucked hand reaches the deepest room turn with elbow room and can reverse all the way into the sky',()=>{
  for(const hz of [72,90]){
    const {s,move,hold,palm}=setup({hz,reach:.30});
    move(0,0,.083,.5);hold(.4);
    assert.ok(s.pos.z>=extremes().room && s.eye.z-palm.z>.215);
    move(0,0,-.083,.5);hold(.4);
    assert.ok(s.pilot.length()<.02);
    move(0,0,.14,.8);hold(.4);
    assert.ok(Math.abs(s.pos.distanceTo(s.eye)-clearance)<.002);
    let last=s.pos.z;
    move(0,0,-.02,.24);hold(.3);
    assert.ok(last-s.pos.z>.035);
    move(0,0,-.20,1.25,()=>{
      assert.ok(s.pos.z<=last+.00001);
      last=s.pos.z;
    });
    hold(.3);
    assert.ok(s.pilot.z<-.36);
  }
});

test('short-reach assistance stays out of the room after a close viewer stop',()=>{
  for(const hz of [72,90])for(const z of [.5,.55,.6,.65]){
    const {s,move,hold}=setup({hz,z});
    move(0,0,.10,.8); hold(.4);
    const depth=s.pilot.z, hand=s.palm.z;
    assert.ok(Math.abs(s.pos.distanceTo(s.eye)-clearance)<.002);
    move(0,0,-.10,1.2,()=>{
      if(s.pilot.z>0)assert.ok(Math.abs(depth-s.pilot.z-3.5*(hand-s.palm.z))<.003);
    });
    hold(.3);
    assert.ok(s.pilot.z<0);
  }
});

test('a long straight pull stops in sight and a short push moves away from the viewer immediately',()=>{
  for(const hz of [72,90])for(const z of [.62,.8,1.4]){
    const {s,move,hold}=setup({hz,z});
    let last=s.pos.z;
    move(0,0,.21,.65,()=>{
      assert.ok((s.pos.z-last)*hz<=1.951);
      assert.ok(s.pos.z<s.eye.z && s.pos.distanceTo(s.eye)>=clearance-1e-7);
      last=s.pos.z;
    });
    hold(.4);
    const parked=s.pos.clone();
    hold(1);
    assert.ok(s.pos.distanceTo(parked)<.001 && s.pos.z<z-.30);
    move(0,0,-.05,.22);
    assert.ok(s.pos.z<parked.z-.025,'no dead travel at the viewer guard');
    move(0,0,-.16,.8); hold(.3);
    // Only a hard stop moves neutral. A distant launch allows the full pull.
    assert.ok(z===1.4?s.pilot.length()<.02:s.pilot.z<-.20);
  }
});

test('reversing at speed keeps neutral and reversing at the sky boundary shifts it',()=>{
  for(const hz of [72,90])for(const [z,push,duration] of [[.8,.267,.5],[1.4,.412,1.3]]){
    const {s,move,hold}=setup({hz,z});
    move(0,0,-push,duration);
    const turn=s.pos.z;
    move(0,0,.075,.2);
    assert.ok(s.pos.z>turn+.17,'a pull has to bring the head closer');
    hold(.4);
    const parked=s.pos.clone();
    hold(1);
    assert.ok(s.pos.distanceTo(parked)<.001);
    move(0,0,push-.075,1.2); hold(.3);
    assert.ok(push===.267?s.pilot.length()<.02:Math.abs(s.pilot.z-.298)<.004);
    assert.equal(s.count,2);
  }
});

test('brief hand dropouts and false pinches preserve a moving stroke and its crossings',()=>{
  for(const hz of [72,90])for(const kind of ['missing','pinch']){
    const clean=setup({hz}), g=setup({hz}), {s,hand}=g;
    const begin=Math.ceil(.43*hz);
    const end=begin+(kind==='missing'?5:Math.floor(.155*hz));
    for(let i=1;i<=hz;i++){
      clean.palm.z-=.20/hz; g.palm.z-=.20/hz;
      const gap=i===18 || (i>=begin && i<end);
      hand.active=gap && kind==='pinch';
      const before=s.pos.z;
      clean.tick();
      g.tick(gap && kind==='missing'?[]:[hand]);
      if(gap){
        assert.ok(s.vel.z<-.1 && s.pos.z<=before);
        assert.ok(!s.events.includes('ring') && !s.press);
      }
      if(kind==='pinch')assert.ok(s.pos.distanceTo(clean.s.pos)<.001,'keep steering during the curl and release');
    }
    clean.hold(.4);g.hold(.4);
    assert.equal(s.count,2);
    assert.ok(s.pos.distanceTo(clean.s.pos)<.001);
    g.move(-.17,0,0,.8); g.hold(.25);
    assert.equal(s.count,4);
  }
});

test('a missing hand cannot carry Pip through a ring or reconnect at a different pose',()=>{
  for(const hz of [72,90]){
    const {s,palm,tick,hold}=setup({hz});
    for(let i=0;i<hz*2 && s.pilot.z>-.252;i++){palm.z-=.002;tick();}
    assert.ok(s.aim.z<s.hoop.center.z && s.pilot.z<=-.252);
    assert.equal(s.count,0);
    for(let i=0;i<5;i++){
      tick([]);
      assert.ok(s.pilot.z>-.255 && s.count===0);
    }
    const paused=s.pos.clone();
    palm.z-=.08;
    hold(.4);
    assert.ok(s.pos.distanceTo(paused)<.001);
    assert.equal(s.count,0);
  }
});

test('crossing the pane registers once per direction and ignores launch and hovering',()=>{
  const {s,move,hold}=setup();
  const directions=[], glass=s.pos.z;
  function record(){
    if(!s.events.includes('portal'))return;
    directions.push(s.portal.direction);
    assert.ok(Math.abs(s.portal.point.z-glass)<1e-6);
  }
  move(0,0,-.06,.35,record);
  move(0,0,.12,.65,record);
  move(0,0,-.06,.4,record);
  hold(.3);
  for(let i=0;i<6;i++)move(0,0,i%2?.006:-.006,.25,record);
  move(0,0,-.06,.35,record);
  assert.deepEqual(directions,[1,-1]);
  assert.equal(s.count,0);
});

test('tremor, finger tilt and sustained tracking loss cannot steer or award rings',()=>{
  const g=setup(), s=g.s, initial=s.pos.clone(), x=g.palm.x;
  for(let i=0;i<250;i++){
    g.palm.x=x+.0017*Math.sin(i*.42);
    g.hand.shape.normal.x=.68;
    g.tick();
  }
  assert.ok(s.tilt>.19);
  assert.ok(s.pos.equals(initial));
  g.palm.z-=.075;
  g.tick();
  const last=s.pos.clone();
  g.hold(.08,[]);
  const paused=s.pos.clone();
  assert.ok(last.distanceTo(paused)<.014);
  g.hold(3,[]);
  assert.ok(s.pos.equals(paused) && s.vel.length()===0);
  assert.equal(s.mode,'hover');
  g.palm.set(.12,-.14,.55);
  g.hold(1);
  assert.ok(s.pos.distanceTo(paused)<.001);
  assert.equal(s.count,0);
  fly(g,0);
});

test('a sustained hand drop after hovering lets the player lift to a fresh neutral',()=>{
  for(const hz of [72,90])for(const z of [-.22,.125]){
    const {s,move,hold,hand,palm,tick}=setup({hz});
    move(0,0,z,1);hold(.5);
    const before=s.pos.clone(), count=s.count, elapsed=s.time;
    const startY=palm.y, frames=Math.round(.59*hz);
    for(let i=1;i<=frames;i++){
      // The SDK may repeat one sample, then catch up on the next.
      if(i!==8)palm.y=startY-.39*i/frames;
      tick();
      assert.ok(s.pos.distanceTo(before)<.045);
    }
    hold(.4);
    assert.equal(s.mode,'hover');
    assert.ok(s.pos.distanceTo(before)<.045);
    const parked=s.pos.clone();
    hand.active=true;hold(.95);hand.active=false;
    move(0,.39,-.09,.7,()=>assert.ok(s.pos.equals(parked)));
    hold(.3);
    assert.ok(s.pos.equals(parked) && s.hand===hand.id);
    assert.equal(s.count,count);
    if(z<0)assert.ok(s.time>elapsed+2);
    move(.04,0,0,.3);hold(.25);
    assert.ok(s.pos.x>parked.x+.03);
  }
});

test('tracking can return halfway through a lift without steering from the first visible pose',()=>{
  const {s,move,hold,palm}=setup();
  move(0,0,-.18);hold(.5);
  const parked=s.pos.clone();
  hold(.45,[]);palm.y-=.19;
  move(0,.19,.09,.44);hold(.3);
  assert.ok(s.pos.equals(parked) && s.mode==='flight');
  move(0,0,.035,.25);
  assert.ok(s.pos.z>parked.z+.05);
});

test('a quick downward correction after a hover keeps the original steering reference',()=>{
  for(const hz of [72,90])for(const z of [-.2,.12]){
    const {s,move,hold}=setup({hz});
    move(0,0,z);hold(.5);
    const before=s.pilot.clone();
    move(0,-.06,0,.10);hold(.35);
    assert.ok(s.pilot.y<before.y-.10 && s.mode==='flight');
    move(0,.06,0,.32);hold(.5);
    assert.ok(s.pilot.distanceTo(before)<.016);
  }
});

test('source changes and tracking jumps rebase the pilot without flinging Pip',()=>{
  const g=setup(),s=g.s, origin=s.pos.clone();
  const left={id:'left',x:-.1,y:.04,z:.42,speed:.31};
  g.hold(.4,[left]);
  g.hold(.31,[left,g.hand]);
  assert.equal(s.hand,'left');
  g.hold(.4);
  assert.equal(s.hand,'right');
  g.palm.x+=.31;
  g.hold(.43);
  assert.ok(s.pos.equals(origin));
  g.hold(.5,[{...left,z:NaN}]);
  assert.equal(s.hand,null);
  g.tick([left]);
  assert.ok(s.pos.equals(origin));
});

test('a stationary or pinched spare hand cannot steal control during a pause or a brief dropout',()=>{
  for(const controller of [true,false]){
    const {hold,s,source}=setup({controller});
    const other={id:controller?'right':'left',hand:true,x:-.18,y:-.05,z:.31,speed:.71,active:true};
    hold(1.25,[other,source]);
    assert.equal(s.hand,source.id);
    hold(.18,[other]);
    assert.equal(s.hand,null);
    hold(.5,[source,other]);
    assert.equal(s.hand,source.id);
    hold(.5,[other]);
    assert.equal(s.hand,other.id);
    assert.ok(s.pilot.equals(start));
  }
});

test('either hand can take over from a resting pilot without losing tracking or jumping',()=>{
  for(const hz of [72,90])for(const first of ['left','right']) {
    const g=setup({hz}), {s,source,palm,tick,hold}=g;
    source.id=first;
    palm.x=first==='left'?-.13:.13;
    hold(.55);
    // The actual PlayWall joint sample is a plain object.
    const spare={x:-palm.x,y:-.14,z:.4};
    const other={id:first==='left'?'right':'left',hand:true,shape:{palm:spare}};
    const both=[source,other];
    const start=s.pos.clone();
    assert.equal(s.hand,first);
    for(let i=0;i<Math.ceil(hz*.5) && s.hand===first;i++) {
      spare.y+=.18/hz;
      tick(both.reverse());
    }
    assert.equal(s.hand,other.id);
    assert.ok(s.pos.distanceTo(start)<1e-7 && !s.count);
    // The next push belongs to the newly offered hand.
    for(let i=0;i<hz;i++){ spare.z-=.10/hz; tick(both); }
    hold(.5,both);
    assert.equal(s.hand,other.id);
    assert.equal(s.count,1);
    const parked=s.pos.clone();
    for(let i=0;i<hz && s.hand!==first;i++){
      parked.copy(s.pos);
      palm.x+=.15/hz; tick(both);
    }
    assert.equal(s.hand,first);
    assert.ok(s.pos.equals(parked) && s.count===1);
  }
});

test('a resting left palm with tracking jitter does not lock out a right-hand push',()=>{
  for(const hz of [72,90]) {
    const f=createFlight(1.1,.66),s=f.state;
    const left={id:'left',hand:true,x:-.14,y:-.12,z:.32,speed:.2};
    const right={id:'right',hand:true,x:.145,y:-.13,z:.33};
    for(let i=0;i<3*hz;i++) {
      const t=i/hz;
      left.x=-.14+.005*Math.cos(t*32);
      left.z=.32+.005*Math.sin(t*29);
      right.z=.33-Math.min(.155,Math.max(0,t-1.3)*.22);
      f.step(1/hz,[left,right]);
      if(t<1.3)assert.equal(s.hand,'left');
      if(t>1.6)assert.equal(s.hand,'right');
    }
    assert.equal(s.count,1);
  }
});

test('a moving pilot or pinch keeps control while another palm is raised',()=>{
  const {tick,s,source,palm}=setup();
  const spare={x:-.19,y:-.18,z:.39};
  const other={id:'left',hand:true,shape:{palm:spare}};
  for(let i=0;i<120;i++){
    source.active=i>=60;
    if(!source.active)palm.x+=.0014;
    spare.y+=.002;
    tick([other,source]);
    assert.equal(s.hand,source.id);
  }
  assert.ok(s.press>.5 && s.count===0);
});

test('a ring is an oriented opening with two faces, never a proximity trigger',()=>{
  const vertical=new Vector3(0,1,0);
  for(const q of airspace(1.1,.66).gates) {
    const {center:c,normal:n,radius:r}=q;
    const tangent=new Vector3().crossVectors(n,vertical).normalize();
    const a=c.clone().addScaledVector(n,-.13), b=c.clone().addScaledVector(n,.19);
    assert.ok(passes(a,b,q) && passes(b,a,q));
    assert.ok(!passes(a,a,q) && !passes(c,c,q));
    assert.ok(!passes(a,c.clone().addScaledVector(n,-.0001),q));
    assert.ok(!passes(a,a.clone().addScaledVector(tangent,r*3),q));
    a.addScaledVector(tangent,r*bore-.0001);
    b.addScaledVector(tangent,r*bore-.0001);
    assert.ok(passes(a,b,q) && passes(b,a,q));
    a.addScaledVector(tangent,.0002); b.addScaledVector(tangent,.0002);
    assert.ok(!passes(a,b,q) && !passes(b,a,q));
  }
});

test('a clean centre crossing registers more precisely than an edge pass and both count once',()=>{
  for(const rise of [0,.119]){
    const {s,palm,tick,hold}=setup();
    let hits=0;
    for(let i=0;i<135;i++){
      palm.z-=.13/135; palm.y+=rise/135;
      tick();
      if(s.events.includes('ring'))hits++;
    }
    hold(1);
    assert.equal(hits,1);
    assert.equal(s.count,1);
    assert.ok(rise===0?s.struck.precision>.95:s.struck.precision<.1);
  }
});

test('the rolling window and both arrangements clear the glass and viewer through every join',()=>{
  const vertical=new Vector3(0,1,0);
  for(const [w,h] of [[.6,.4],[1.1,.66],[2.8,1.8]]) {
    for(const z of [.47,.61,.8,1.27,1.85])for(const x of [-.12,.12]){
      const a=airspace(w,h);
      a.place(x,.22,z);
      const gates=a.gates;
      const prev=new Vector3(0,0,a.glass),p=new Vector3();
      const slots=new Set(a.all);
      let breakout=0,dive=0;
      for(let k=0;k<75;k++){
        const [g,next,preview]=gates;
        assert.equal(gates.length,3);
        assert.deepEqual(gates.map(q=>q.index),[k,k+1,k+2]);
        assert.ok(gates.every(q=>slots.has(q) && Number.isFinite(q.pilot.length()) && q.hit<0));
        assert.ok(side(prev,g)<0 && side(next.center,g)>0,JSON.stringify({w,h,z,x,k}));
        assert.ok(g.radius>.034*a.scale && Math.abs(g.normal.length()-1)<1e-8);
        if(g.center.z<a.glass && next.center.z>a.glass)breakout++;
        if(g.center.z>a.glass && next.center.z<a.glass)dive++;
        for(let j=0;j<=16;j++){
          arc(g,next,j/16,p);
          assert.ok(p.distanceTo(a.eye)>=clearance);
          if(p.z<a.glass){
            p.lerp(a.eye,1-(z-a.glass)/(z-p.z));
            assert.ok(Math.abs(p.x)<w*.5-.012 && Math.abs(p.y)<h*.5-.012);
          }
        }
        assert.ok(arc(g,next,.00001,p).sub(g.center).normalize().dot(g.normal)>.999);
        assert.ok(arc(g,next,.99999,p).sub(next.center).normalize().dot(next.normal)<-.999);
        // A physically reachable ring still needs a visible opening.
        assert.ok(Math.abs(side(a.eye,g))/a.eye.distanceTo(g.center)>.23);
        const r=new Vector3().crossVectors(vertical,g.normal).normalize();
        const up=new Vector3().crossVectors(g.normal,r);
        assert.ok(g.depth>0 && g.depth<=halfDepth);
        for(let i=0;i<48;i++)for(const face of [-1,1]) {
          const angle=i*Math.PI/24;
          const p=g.center.clone().addScaledVector(r,g.radius*rim*Math.cos(angle))
            .addScaledVector(up,g.radius*rim*Math.sin(angle))
            .addScaledVector(g.normal,face*g.radius*g.depth);
          assert.ok(p.distanceTo(a.eye)>=clearance,'keep both lips away from the viewer');
          if(g.center.z<a.glass){
            assert.ok(p.z<a.glass);
            p.lerp(a.eye,1-(z-a.glass)/(z-p.z));
            assert.ok(Math.abs(p.x)<w*.5-.012 && Math.abs(p.y)<h*.5-.012,JSON.stringify({w,h,z,x,gate:g.index,p}));
          } else assert.ok(p.z>a.glass);
        }
        prev.copy(g.center);
        a.advance();
        assert.equal(gates[0],next);
        assert.equal(gates[1],preview);
      }
      assert.ok(breakout>=8 && dive===breakout);
    }
  }
});

test('the steering volume round-trips through the window across the full depth range',()=>{
  const a=airspace(1.1,.66);
  a.place(.094,.24,.78);
  for(const z of [-1,-.9,-.58,-.49,-.42,-.1,0,.1,.42,.448,.49,.513,.56,.7,1,1.85]){
    const p=new Vector3(.27,-.17,z);
    const world=a.toWorld(p,new Vector3());
    const q=a.toPilot(world,new Vector3());
    assert.ok(q.distanceTo(p)<1e-9);
  }
  for(const gate of a.gates) {
    assert.ok(a.toWorld(gate.pilot,new Vector3()).distanceTo(gate.center)<1e-9);
  }
  assert.ok(a.toWorld(new Vector3(0,0,0),new Vector3()).z===a.glass);
});

test('a lean does not tow the course or award a ring, moving too close puts flight on hold',()=>{
  const g=setup(),s=g.s;
  const positions=s.gates.map(q=>q.center.clone());
  g.tick([g.hand],.91);
  assert.ok(s.gates.every((q,i)=>positions[i].equals(q.center)));
  g.tick([g.hand],.53);
  assert.ok(s.gates.every(q=>q.center.z<=.53-.35));
  assert.equal(s.count,0);
  g.tick([g.hand],.27);
  assert.equal(s.hand,null);
  assert.ok(s.pos.distanceTo(s.eye)>=clearance-1e-7);
  g.tick();
  assert.equal(s.count,0);
});

test('a straight launch followed by a level left sweep threads the first four rings',()=>{
  // Include the shorter reach seen after recall in the Quest emulator.
  for(const hz of [72,90])for(const controller of [false,true])for(const [z,pace] of [[.8,.7],[.8,1.2],[.75,1.3]]){
    const {move,s,hold}=setup({hz,controller,z});
    move(0,0,-.165,.85*pace);
    assert.equal(s.count,2);
    move(-.15,0,-.048,.84*pace);
    hold(.2);
    assert.equal(s.count,4);
  }
});

test('both hands and controllers can fly consecutive milestones without a restart at 72 and 90 Hz',()=>{
  for(const hz of [72,90])for(const controller of [true,false]){
    for(const [width,height,z] of [[.6,.4,.65],[1.1,.66,.8],[2.8,1.8,1.41]]){
      const g=setup({width,height,z,controller,hz});
      const {s,palm}=g;
      const handStart=palm.clone();
      let depth=0,near=0,excursion=0,sneezes=0;
      for(let i=0;i<74;i++){
        fly(g,i,()=>{
          depth=Math.min(depth,s.pos.z);
          near=Math.max(near,s.pos.z);
          excursion=Math.max(excursion,palm.distanceTo(handStart));
          if(s.events.includes('sneeze'))sneezes++;
          assert.ok(palm.z>.09 && width*.5+.045-palm.x>.22);
          assert.ok(s.pos.z<=s.ceiling && s.pos.distanceTo(s.eye)>=clearance-1e-7);
        });
        assert.equal(s.mode,'flight');
        assert.equal(s.lap,Math.floor((i+1)/12));
        assert.equal(s.count,(i+1)%12);
        assert.equal(s.sky,s.lap%4);
        assert.equal(s.hoop.index,i+1);
      }
      assert.equal(sneezes,6);
      assert.ok(depth<-1.64 && near>.18 && excursion<.30,JSON.stringify({depth,near,excursion,controller,width,hz}));
    }
  }
});

test('one unbroken palm stroke can thread the climb, room figure eight and rapid weave',()=>{
  // Fixed hand offsets in millimetres. No feedback or pause at a gate.
  const stroke=[
    [0,0,0],[0,0,-73],[-15,4,-131],[-83,6,-189],[-132,6,-207],
    [-112,62,-244],[15,69,-268],[131,23,-221],[134,-40,-116],
    [149,-54,48],[171,33,85],[31,69,95],[-159,-38,70],[-56,-62,40],
    [114,-7,68],[-111,53,60],[-131,17,-91],[-39,-51,-199],[123,-32,-178],
    [118,16,35],[15,62,-53],[-125,-6,41],[-129,-43,-83],[-123,44,-184],
    [2,69,-247],[132,3,-169],[144,-68,48],[42,-25,89],[-159,42,59],
    [-134,-18,-81],[-66,-56,-169],[76,-17,-228],[143,49,-140],
    [150,33,46],[31,-71,91],[-150,-24,66],[-34,-4,30],[0,0,-73],[-15,4,-131],
  ];
  for(const hz of [72,90])for(const pace of [.16,.30]){
    const {s,palm,tick}=setup({hz});
    const path=new CatmullRomCurve3(stroke.map(v=>new Vector3(...v).multiplyScalar(.001).add(palm)));
    path.arcLengthDivisions=600;
    const frames=Math.ceil(hz*path.getLength()/pace);
    let quickPair=false;
    for(let i=1;i<=frames;i++){
      path.getPointAt(i/frames,palm);
      const relay=s.bolt<1;
      tick();
      if(relay && s.events.includes('ring'))quickPair=true;
    }
    assert.equal(s.hoop.index,37);
    assert.equal(s.lap,3);
    if(pace===.30)assert.ok(quickPair);
  }
});

test('room apertures clear a scanned table and a lean, and identical scans keep the target stable',()=>{
  const a=airspace(1.1,.66);
  const table={min:new Vector3(.11,-.7,.085),max:new Vector3(.78,.13,.57)};
  const area={x0:-.79,x1:.89,z1:1.35,floorY:-1.2,ceilY:.86,obstacles:[table]};
  a.place(0,.22,.8,area);
  for(let i=0;i<36;i++){
    const q=a.gates[0];
    if(q.center.z>a.glass){
      assert.equal(a.fit(.8,{...area}),false);
      const margin=q.radius*Math.hypot(rim,halfDepth);
      assert.ok(q.center.x-margin>area.x0 && q.center.x+margin<area.x1);
      assert.ok(q.center.y+margin<area.ceilY && q.center.y-margin>area.floorY);
      if(q.center.x+margin>=table.min.x)assert.ok(q.center.y-margin>table.max.y);
      for(const z of [.72,.61,.53,.47]){
        a.fit(z,area);
        const span=q.radius*(rim*Math.hypot(q.normal.x,q.normal.y)+halfDepth*Math.abs(q.normal.z));
        assert.ok(z-q.center.z-span>=clearance-1e-8);
      }
      a.fit(.8,area);
    }
    a.advance();
  }
});

test('a real hit advances scoring immediately while the bolt travels for 240 ms',()=>{
  for(const hz of [72,90]){
    const g=setup({hz}),{s}=g;
    const [first,second,third]=s.gates;
    let last=-1;
    fly(g,0,()=>{
      if(!s.struck)return;
      const age=s.time-first.hit;
      assert.equal(s.hoop,second);
      assert.equal(s.gates[1],third);
      assert.ok(s.bolt>=last && s.bolt<=1);
      if(s.events.includes('ring')){
        assert.equal(s.bolt,0);
        assert.equal(s.unroll,0);
        assert.ok(s.struck.exit.dot(first.normal)>0);
      }
      if(age<relayTime){
        assert.ok(Math.abs(s.bolt-age/.24)<1e-8);
        assert.equal(s.unroll,0);
      }else{
        assert.equal(s.bolt,1);
        if(age<.27)assert.ok(s.arrival>.9);
      }
      last=s.bolt;
    });
    g.tick();
    assert.equal(s.unroll,1);
    fly(g,1);
    assert.equal(s.hoop,third);
  }
});

test('fixed-depth lateral steering cannot clear the kingdom',()=>{
  const g=setup();
  for(let i=0;i<1800;i++) {
    g.palm.x=.061*Math.sin(i*.032);
    g.palm.y=.034*Math.sin(i*.064);
    g.tick();
    assert.equal(g.s.count,0);
    assert.ok(g.s.pos.z>-.052);
  }
});

test('Mochi follows the course scale independently of tail growth',()=>{
  const g=setup(),group=new Group(), update=makeMochi(group,{});
  const head=group.getObjectByName('Mochi');
  const {s}=g;
  update(s,1/g.hz,s.eye);
  const original=head.scale.x/s.scale, startGrowth=s.growth;
  let smallest=Infinity,largest=0;
  function inspect() {
    update(s,1/g.hz,s.eye);
    const distance=s.eye.distanceTo(s.pos);
    smallest=Math.min(smallest,distance); largest=Math.max(largest,distance);
    assert.ok(Math.abs(head.scale.x/s.scale-original)<1e-8);
  }
  g.move(0,0,.138,1,inspect);
  g.move(0,0,-.39,2,inspect);
  for(let i=0;i<80;i++){ g.tick(undefined,1.1); inspect(); }
  assert.ok(smallest<.55 && largest>2.45);
  const growthPerGate=6/milestone;
  assert.ok(s.count>=2 && s.growth>startGrowth+1.6*growthPerGate);
  group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
});

test('Mochi stays anchored to the scoring point on dives, returns and ring hits',()=>{
  const group=new Group(),pose=makeMochi(group,{}),rig=group.getObjectByName('Mochi');
  const {tick,hold,palm,s,eye,hz}=flyer();
  hold(.4);
  let dives=0,returns=0;
  for(const depth of [-.105,.105]){
    palm.z=eye.z-.4+depth;
    for(let frame=0;frame<4*hz;frame++){
      tick();
      const head=s.pos.clone(),spine=pose(s,1/hz,eye);
      assert.ok(rig.position.equals(head) && spine[0].equals(head) && s.pos.equals(head));
      for(const p of spine)assert.ok(p.distanceTo(head)<.18*s.scale);
      const tail=spine.at(-1);
      if(head.z<-.018 && tail.z>-.018)dives++;
      if(head.z>-.018 && tail.z<-.018)returns++;
    }
  }
  assert.ok(dives && returns && s.count>0);
  group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
});

test('shorter sweeps keep small-wall steering clear of the pull ring and glass',()=>{
  const width=.6;
  const f=createFlight(width,.4);
  const grip={id:'left',x:.035,y:-.033,z:.151};
  const tick=()=>f.step(1/90,[grip],[],.6);
  tick();
  for(let i=0;i<144;i++){
    grip.x+=.07/144;
    grip.z-=.05/144;
    tick();
    assert.ok(grip.z>.09 && width*.5+.045-grip.x>.22);
  }
  for(let i=0;i<30;i++)tick();
  assert.ok(f.state.pilot.x>.14 && f.state.pilot.z<-.55);
});

test('the controller recovers from a miss in free flight without an automatic pull towards a gate',()=>{
  const {s,palm,hold,tick}=setup({controller:true});
  palm.x+=.088;
  hold(.5);
  for(let i=0;i<132;i++){palm.z-=.001;tick();}
  hold(.64);
  const parked=s.pos.clone();
  hold(5);
  assert.ok(s.pos.distanceTo(parked)<.001);
  assert.equal(s.count,0);
  assert.equal(s.hoop.index,0);
  assert.ok(s.hint>.95);
  assert.ok(parked.z<s.hoop.center.z);
  for(let i=0;i<85;i++){palm.x-=.001;tick();}
  for(let i=0;i<113;i++){palm.z+=.001;tick();}
  assert.equal(s.count,1);
});

test('pinch and trigger let the pilot reposition without moving Pip or advancing the lap',()=>{
  for(const controller of [false,true]){
    const g=setup({controller}),{s,hold,move,source}=g;
    fly(g,0);
    const parked=s.pos.clone();
    source.active=true; move(-.065,.06,.055,.43);
    source.active=false; hold(.36);
    assert.ok(s.pos.distanceTo(parked)<.001);
    assert.equal(s.count,1);
    source.active=true; hold(.3); hold(.5,[]);
    source.active=false; hold(.4);
    assert.ok(!s.recalling && s.pos.distanceTo(parked)<.001);
    fly(g,1);
  }
});

test('moving during a pinch or trigger hold cancels recall until release, even at a slow pace',()=>{
  for(const controller of [false,true])for(const z of [.115,-.18]){
    const {s,move,hold,source}=setup({controller});
    move(0,0,z);hold(.5);
    const parked=s.pos.clone(), count=s.count;
    source.active=true;hold(.20);
    move(0,0,-z,1.15);hold(1);
    assert.ok(s.adjusting && !s.recalling && !s.press);
    assert.ok(!s.events.includes('recall'));
    assert.ok(s.pos.equals(parked));
    source.active=false;hold(.4);
    assert.ok(!s.adjusting && s.pos.distanceTo(parked)<.001);
    assert.equal(s.count,count);
    move(0,0,-.03,.3);
    assert.ok(s.pos.z<parked.z-.04);
  }
});

test('a small reversal brakes and reverses promptly even after a deliberate sweep',()=>{
  for(const hz of [72,90]){
    const {s,move,hold}=setup({hz});
    move(.09,0,0,.4);
    const stop=s.pos.x;
    assert.ok(stop>.147 && stop<.17);
    move(-.035,0,0,.13);
    assert.ok(s.pos.x<stop-.02);
    hold(.35);
    assert.ok(Math.abs(s.pos.x-.107)<.009);
  }
});

test('fly above the pane, behind the player, around a shoulder and recall without scoring',()=>{
  for(const controller of [false,true])for(const hz of [72,90]){
    const {s,move,hold,select}=setup({controller,hz});
    const home=s.pos.clone();
    const safe=()=>assert.ok(s.pos.distanceTo(s.eye)>=clearance-1e-7);
    move(-.30,.28,.16,1,safe); hold(.6);
    assert.ok(s.pos.x<-.88 && s.pos.y>.8 && s.pos.z>0);
    move(0,-.17,.28,1.4,safe); hold(.6);
    assert.ok(s.pos.z>s.eye.z+.46);
    move(.60,0,0,1.9,safe); hold(.85);
    assert.ok(s.pos.x>.89 && s.pos.z>s.eye.z);
    const count=s.count;
    select(.94);
    assert.ok(s.recalling);
    move(0,0,0,2.4,safe);
    assert.ok(!s.recalling && s.pos.distanceTo(home)<.001);
    assert.equal(s.count,count);
  }
});

test('a straight push reaches both opening rings and a straight pull protects the viewer',()=>{
  const {s,move,hold,select}=setup();
  move(0,0,-.21,1.25);
  hold(.35);
  assert.equal(s.count,2);
  select(.98); hold(.75);
  assert.equal(s.count,2,'recall never scores');
  move(0,.105,.3,1.3,()=>assert.ok(s.pos.distanceTo(s.eye)>=clearance-1e-7));
  hold(.5);
  assert.ok(s.pos.distanceTo(s.eye)>=clearance-1e-7);
  assert.equal(s.count,2);
});

test('a small reversal leaves both walls after a diagonal push into a room corner',()=>{
  const area={x0:-.92,x1:.92,z1:1.25,ceilY:.95,floorY:-1.25};
  for(const hz of [72,90])for(const controller of [false,true]){
    const {s,move,hold}=setup({hz,controller,area});
    move(.34,.08,.43,1.1); hold(.4);
    const stop=s.pos.clone();
    assert.ok(Math.abs(stop.x-area.x1+.065)<.001 && Math.abs(stop.z-area.z1+.075)<.001);
    move(-.03,0,-.03,.3); hold(.3);
    assert.ok(stop.x-s.pos.x>.045 && stop.z-s.pos.z>.08);
  }
});

test('room flight honours scanned limits, transforms furniture and recovers into the opening',()=>{
  const box={x0:-.89,x1:1,z1:1.59,ceilY:.86,floorY:-1.2};
  const scan=roomScan(()=>box,{furniture:()=>[{min:[1.24,-.7,.22],max:[1.78,.16,.67]}]});
  const area=scan(0,new Matrix4().makeTranslation(-1,0,0));
  const {move,s,hold}=setup({area});
  move(.17,0,.12); hold(.4);
  assert.ok(s.pos.y>.25 && s.pos.x>.24);
  move(.2,.34,.31,1.35); hold(.6);
  assert.ok(s.pos.x<=box.x1 && s.pos.z<=box.z1 && s.pos.y<box.ceilY);
  assert.ok(s.pos.x>.8 && s.pos.y>.74 && s.pos.z>1.4);
  let crossed=false;
  move(-.37,-.34,-.6,1.7,()=>{
    if(!crossed && s.pos.z<-.018){
      assert.ok(Math.abs(s.pos.x)<.55 && Math.abs(s.pos.y)<.33);
      crossed=true;
    }
  });
  hold(1);
  assert.ok(crossed && s.pos.z<-.6);
});

test('a fast diagonal return from either side of the room clears the window lip',()=>{
  for(const sign of [-1,1]){
    const {s,move,hold}=setup();

    move(sign*.36,.26,.14); hold(.6);
    assert.ok(Math.abs(s.pos.x)>1 && s.pos.y>.7);
    move(-sign*.36,-.26,-.33,.25);
    hold(2.2);
    assert.ok(s.pos.z<-.65 && s.pos.distanceTo(s.aim)<.001);
  }
});

test('a straight push from outside the window comes through the opening and a sky sweep stays deep',()=>{
  for(const sign of [-1,1])for(const hz of [72,90]){
    const {s,move,hold}=setup({hz});
    move(sign*.30,.16,.18,1.2); hold(.5);
    assert.ok(Math.abs(s.pos.x)>.88 && s.pos.z>.55);
    let crossed=false;
    move(0,0,-.435,1.8,()=>{
      if(!crossed && s.pilot.z<0){
        assert.ok(Math.abs(s.pilot.x)<.49 && Math.abs(s.pilot.y)<.27);
        crossed=true;
      }
    });
    hold(.5);
    assert.ok(crossed && s.pilot.z<-.84 && s.pos.z<-1.59);
    const deep=s.pos.z;
    move(-sign*.6,0,0,1.8,()=>assert.ok(Math.abs(s.pos.z-deep)<.07));
    assert.ok(sign*s.pilot.x<-.44);
  }
});

test('a continuous push from behind the shoulder brings Pip into sight and keeps the same neutral',()=>{
  for(const hz of [72,90])for(const z of [.62,.80,1.2,1.6])for(const sign of [-1,1]){
    let target;
    for(const time of [.48,1.6]){
      const {s,move,hold}=setup({hz,z});
      const safe=()=>assert.ok(s.pos.distanceTo(s.eye)>=clearance-1e-7);
      move(sign*.30,.14,.42,time,safe);hold(.65);
      assert.ok(Math.abs(s.pos.x)>.88 && s.pos.z>1.4);
      move(0,0,-.16,.78,safe);hold(.45);
      assert.ok(s.pos.z<z-.29 && Math.abs(s.pos.x)<.25 && Math.abs(s.pos.y)<.20);
      if(target)assert.ok(target.distanceTo(s.pos)<.003);
      target=s.pos.clone();
      move(-sign*.03,0,0,.25,safe);hold(.35);
      assert.ok(sign*(target.x-s.pos.x)>.016,'a small sideways correction must register');
      move(-sign*.27,-.14,-.26,1.3,safe);hold(.6);
      assert.ok(s.pilot.length()<.02 && !s.recalling);
      move(0,0,-.17,.8,safe);hold(.3);
      assert.equal(s.count,2);
    }
  }
});

test('reversing a brisk diagonal room sweep brakes before the hand finishes pushing back',()=>{
  for(const hz of [72,90])for(const controller of [false,true]){
    const {s,move,hold}=setup({hz,controller});
    move(-.30,.17,.33,.48);
    const turn=s.pos.z;
    let extra=0;
    move(0,0,-.09,.30,()=>{
      extra=Math.max(extra,s.pos.z-turn);
      assert.ok(s.pos.distanceTo(s.eye)>=clearance-1e-7);
    });
    assert.ok(extra<.125 && s.pos.z<turn-.10);
    move(0,0,.09,.45);hold(.6);
    assert.ok(s.pos.z>1.10,'pulling again still reaches the far point');
    const parked=s.pos.clone();
    hold(1);
    assert.ok(s.pos.distanceTo(parked)<.001);
  }
});

test('a deliberate recall from behind returns safely in under three quarters of a second after the hold',()=>{
  for(const hz of [72,90])for(const controller of [false,true]){
    const {s,move,hold,source,tick}=setup({hz,controller});
    move(-.30,.14,.42,1.6);hold(.5);
    const count=s.count, begin=s.time;
    source.active=true;
    let recall;
    for(let i=0;i<2*hz;i++){
      tick();
      if(s.events.includes('recall')){
        assert.equal(recall,undefined);
        recall=s.time;
      }
      assert.ok(!s.events.includes('ring') && s.pos.distanceTo(s.eye)>=clearance-1e-7);
      if(recall && !s.recalling)break;
    }
    assert.ok(recall-begin>=.84 && recall-begin<.88);
    assert.ok(s.time-recall<.75 && s.pilot.length()<.001 && s.count===count);
    source.active=false;hold(.3);
    assert.ok(s.pilot.length()<.001);
  }
});

test('reacquire far behind, push back into view and make a small pull without restoring the old offset',()=>{
  // Include the shoulder detour in the Quest emulator. The target can
  // brush the viewer guard before the head has come around to the front.
  for(const hz of [72,90])for(const controller of [false,true])for(const [z,eyeY,offset,gripZ,push,time] of [
    [.8,.22,[-.30,.14,.42,1.6],.404,.18,1.2],
    [.772,.24,[-.302,.161,.415,1.7],.459,.185,1.15],
  ]){
    const {s,move,hold,palm}=setup({hz,controller,z,eyeY});
    const home=palm.clone();
    home.z=gripZ;
    move(...offset); hold(.55);
    const parked=s.pos.clone();
    assert.ok(parked.z>s.eye.z+.5 && parked.x<-.86);
    hold(.5,[]); palm.copy(home); hold(.45);
    assert.ok(s.pos.distanceTo(parked)<.001);
    const safe=()=>assert.ok(s.pos.distanceTo(s.eye)>=clearance-1e-7);
    move(0,0,-push,time,safe);
    move(0,0,0,.7,safe);
    assert.ok(s.pilot.z<0 && Math.abs(s.pilot.x)<.02 && Math.abs(s.pilot.y)<.02);
    move(0,0,.07,.5,safe); hold(.4);
    assert.ok(s.pos.z>.04 && s.pos.z<.27 && Math.abs(s.pos.x)<.02);
    assert.equal(s.count,0);
  }
});

test('a forward push directly behind the viewer steers around a shoulder without recall',()=>{
  for(const hz of [72,90]){
    const {s,move,hold}=setup({hz,eyeY:0,controller:true});
    // Fly out wide, then line up with the viewer and the window on the same axis.
    move(-.28,0,.40,1);
    move(.28,0,0,1); hold(1);
    assert.ok(s.pos.z>s.eye.z+.45 && Math.abs(s.pos.x)<.01);
    let shoulder=0;
    move(0,0,-.40,2,()=>{
      shoulder=Math.max(shoulder,Math.abs(s.pos.x));
      assert.ok(s.pos.distanceTo(s.eye)>=clearance-1e-7);
    });
    hold(1);
    assert.ok(shoulder>=clearance && s.pilot.length()<.02);
  }
});

test('a pinch pose jump freezes the head and never awards a gate',()=>{
  const {s,source,palm,tick,hold}=setup();
  const home=s.pos.clone(),origin=palm.clone();
  source.active=true;
  palm.y+=.09; palm.z-=.10;
  tick();hold(.19);
  source.active=false;
  palm.copy(origin); tick();
  assert.ok(!s.recalling);
  hold(.8);
  assert.ok(s.pos.distanceTo(home)<.015);
  assert.equal(s.count,0);
});

test('a start near the pull ring keeps fine adjustments gentle and still reaches both extremes',()=>{
  const right={id:'right',hand:false,x:.24,y:0,z:.29};
  const f=createFlight(1.1,.66),s=f.state;
  const tick=()=>f.step(1/90,[right]);
  tick();
  for(let i=0;i<20;i++){right.x+=.001;right.z-=.001;tick();}
  for(let i=0;i<45;i++)tick();
  assert.ok(s.pilot.x>.032 && s.pilot.x<.04);
  assert.ok(s.pilot.z<-.057 && s.pilot.z>-.07);
  // Pull to the outer AR ring, then push back through the centre.
  for(let i=0;i<100;i++){right.x+=.001;right.z+=.0013;tick();}
  for(let i=0;i<45;i++)tick();
  assert.ok(s.pilot.x>=extremes().right && right.x<.375 && s.pos.z>.25);
  for(let i=0;i<190;i++){right.x-=.12/190;right.z-=.301/190;tick();}
  for(let i=0;i<90;i++)tick();
  assert.ok(s.pos.z<extremes().sky && right.z>.09);
});

test('grazing assist is bounded, in-plane and leaves rest, reversals and wide misses untouched',()=>{
  const a=airspace(1.1,.66),out=new Vector3();
  let near,deep;
  for(let i=0;i<12;i++){
    const q=a.gates[0],c=q.center,n=q.normal;
    const pos=c.clone().addScaledVector(n,-.10),vel=n.clone().multiplyScalar(.55);
    const target=c.clone().addScaledVector(n,.04);
    const dt=1/90;
    const assist=()=>ringAssist(pos,vel,target,q,a.glass,dt,out);
    for(const r of [0,.44,1.51,3]){
      target.copy(c).addScaledVector(n,.04).addScaledVector(q.right,r*q.radius);
      assert.ok(assist().equals(target));
    }
    target.copy(c).addScaledVector(n,.04).addScaledVector(q.right,.95*q.radius);
    const raw=target.clone();
    assist();
    const pull=out.distanceTo(target)/q.radius;
    const limit=c.z>a.glass?.13:.22;
    assert.ok(pull>0 && pull<=limit*(1-Math.exp(-10*dt)));
    assert.ok(out.distanceTo(c)<target.distanceTo(c));
    assert.ok(Math.abs(side(out,q)-side(target,q))<1e-10);
    assert.ok(target.equals(raw));
    if(i===5)deep=pull;
    if(i===10)near=pull;
    for(const speed of [0,.07,.20,-.55]){
      vel.copy(n).multiplyScalar(speed);
      assert.ok(assist().equals(raw));
    }
    vel.copy(n).multiplyScalar(.55);
    target.addScaledVector(n,-.25);
    assert.ok(assist().equals(target));
    a.advance();
  }
  assert.ok(deep>near);
});

test('a slight clip goes through near the rim, while a wider miss still needs another pass',()=>{
  for(const hz of [72,90])for(const controller of [false,true])for(const x of [.079,.088]){
    const {s,move,hold}=setup({hz,controller});
    const q=s.hoop;
    move(x,0,0,.56);hold(.4);
    const before=s.aim.clone();
    move(0,0,-.12,.62,()=>{
      assert.ok(!passes(before,s.aim,q),'the unassisted command misses');
      before.copy(s.aim);
    });
    assert.ok(side(s.aim,q)>0);
    if(x===.079){
      assert.equal(s.struck,q);
      assert.ok(q.contact.distanceTo(q.center)>.97*q.radius);
    }else assert.equal(s.hoop,q);
  }
});

test('lifting past the top never leaves a dead stroke when descending in the sky or near the glass',()=>{
  for(const hz of [72,90])for(const dz of [-.20,0,.01]){
    const {s,move,hold}=setup({hz});
    move(0,0,dz);
    move(0,.27,0);
    hold(.35);
    const high=s.pos.clone();
    move(0,-.03,0,.25);
    hold(.4);
    assert.ok(s.pos.y<high.y-.035);
    assert.ok(Math.abs(s.pos.z-high.z)<.001 && Math.abs(s.pos.x-high.x)<.001);
  }
});

test('a low pilot can descend, pause and continue with the other hand resting above it',()=>{
  for(const hz of [72,90])for(const dz of [-.2,.1]){
    const {s,source,palm,hold,tick,move}=setup({hz});
    palm.y=-.28;
    hold(.5);
    move(0,0,dz);
    const both=[source,{id:'left',hand:true,shape:{palm:{x:-.12,y:-.12,z:.44}}}];
    hold(.5,both);
    const y=s.pos.y;
    for(let i=0;i<2;i++){
      for(let j=0;j<hz/2;j++){
        palm.y-=.08/hz;
        tick(both);
      }
      hold(.6,both);
      assert.equal(s.hand,source.id);
    }
    assert.ok(y-s.pos.y>(dz>0 ? .12 : .40));
    const stop=s.pos.clone();
    hold(1,both);
    assert.ok(stop.distanceTo(s.pos)<.001);
  }
});

const roomForRace={scanned:true,x0:-2.35,x1:2.1,z0:.15,z1:3.4,floorY:-1.3,ceilY:1.25,obstacles:[]};
function circuitPilot(mode=0,seed=0,hz=72,saved){
  const storage=saved??{value:JSON.stringify({mode,seed}),
    getItem(){return this.value;},setItem(key,value){this.value=value;}};
  const {step,state:s}=createFlight(1.1,.66,()=>.5,{league:true,mode,seed,storage});
  const palm=new Vector3(-.046,-.056,.404),delta=new Vector3();
  const hand={id:'right',hand:true,shape:{palm}},hands=[hand];
  let area=roomForRace;
  function tick(sources=hands){
    step(1/hz,sources,[],.8,0,.22,area);
    assert.ok(s.pos.distanceTo(s.eye)>=clearance-1e-7);
  }
  function wait(seconds){for(let i=0;i<Math.round(seconds*hz);i++)tick();}
  function take(cut=false){
    const q=cut?s.cut:s.hoop;
    assert.ok(q);
    for(let i=0;i<4*hz;i++){
      palm.addScaledVector(delta.subVectors(q.pilot,s.pilot).normalize(),.164/hz);
      tick();
      if(s.events.includes('ring'))break;
    }
    assert.equal(s.struck,q,'expected gate '+q.index);
    if(!q.entry)wait(.22);
  }
  function leg(){
    const goal=s.goal;
    for(let i=0;i<=goal;i++){assert.equal(s.hoop.entry,i===goal);take();}
  }
  function stream(){
    const r=s.rush,start=s.pilot.clone(),origin=palm.clone(),left=s.run.left,time=s.run.raw;
    assert.ok(r.active);
    for(let i=0;i<12*hz && (r.active || r.breaking);i++){
      if(r.active){
        const q=s.hoop;
        palm.x+=(origin.x+(q.pilot.x-start.x)/(2.55*flightPace)-palm.x)*.16;
        palm.y+=(origin.y+(q.pilot.y-start.y)/(2.32*flightPace)-palm.y)*.16;
        palm.z+=(.404-palm.z)*.08;
      }else palm.set(-.046,-.056,.404);
      tick();
    }
    assert.equal(r.hits,15);
    assert.equal(s.run.perfect,true);
    assert.ok(Math.abs(s.run.left-left-3)<1e-5);
    assert.ok(Math.abs(s.run.raw-time-rushSeconds-breakoutSeconds)<.02);
  }
  tick();
  return {s,r:s.run,palm,hand,tick,wait,take,leg,stream,storage,scan:next=>{area=next;}};
}

test('only a forward push chooses the pilot, regardless of saved choices or tracking order',()=>{
  const storage={getItem:()=>JSON.stringify({mode:3,seed:9})};
  for(const hz of [72,90])for(const id of ['left','right'])for(const pinched of [false,true]){
    const {step,state:s}=createFlight(1.1,.66,()=>.5,{league:true,storage});
    const palm=new Vector3(id==='left'?-.12:.12,-.056,.404);
    const pilot={id,hand:true,shape:{palm}};
    const spare={id:id==='left'?'right':'left',hand:true,active:pinched,speed:1,
      shape:{palm:new Vector3(-palm.x,pinched?-.08:-.48,.5)}};
    const both=hz===72?[spare,pilot]:[pilot,spare];
    for(let i=0;i<hz;i++){
      spare.shape.palm.z-=.10/hz;
      step(1/hz,[spare]);
    }
    spare.shape.palm.y=-.08;
    // A lateral sweep, a pause and a retreat from the menu must leave Pip at home.
    for(let i=0;i<hz*2;i++){
      palm.x+=i<hz?.002:0;
      spare.shape.palm.z=.40+.04*Math.min(1,i/hz);
      step(1/hz,both);
    }
    assert.equal(s.hand,null);assert.ok(s.pilot.length()<1e-6);
    assert.equal(s.run.mode,0);assert.equal(s.run.seed,0);
    assert.equal(s.run.phase,'ready');assert.equal(s.run.raw,0);
    const frames=Math.round(.75*hz);
    for(let i=0;i<frames;i++){palm.z-=.14/frames;step(1/hz,both);}
    for(let i=0;i<hz*.3;i++)step(1/hz,both);
    assert.equal(s.hand,id);assert.equal(s.count,1);assert.equal(s.run.phase,'race');
  }
  assert.deepEqual(flightOptions('?skyMode=sprint&skyRoute=2'),{mode:1,seed:1});
  assert.deepEqual(flightOptions('?skyMode=bad&skyRoute=17'),{mode:0,seed:0});
});

test('a short push beside the glass still gives fine control of the opening',()=>{
  for(const controller of [true,false]){
    const g=setup({league:true,controller,reach:.64});
    g.move(0,0,-.045,.27);g.hold(.3);
    assert.equal(g.s.hand,controller?'left':'right');
    assert.ok(g.s.pilot.z<-.09 && g.s.pilot.z>-.128);
    assert.equal(g.s.count,0);assert.equal(g.s.run.phase,'ready');
  }
});

test('diagonal room turns limit actual travel both ways and retain the outer reach',()=>{
  for(const hz of [72,90])for(const sign of [-1,1]){
    const g=setup({league:true,hz,area:roomForRace});
    g.move(0,0,-.10,.75);g.move(0,0,.10,.75);g.hold(.35);
    const home=g.s.pos.clone(),prev=home.clone();
    function check(s){
      if(Math.max(prev.z,s.pos.z)>-.018)assert.ok(prev.distanceTo(s.pos)*hz<=1.95*flightPace+.00001);
      prev.copy(s.pos);
    }
    const settle=()=>{for(let i=0;i<hz*.5;i++){g.tick();check(g.s);}};
    g.move(sign*.266,0,.158,1.25,check);settle();
    assert.ok(sign*g.s.pos.x>.9);
    g.move(-sign*.266,0,-.158,1.25,check);settle();
    assert.ok(home.distanceTo(g.s.pos)<.025);
  }
});

test('the circuit gives three quarters of the ordinary response and caps deep sky speed',()=>{
  for(const hz of [72,90]){
    const old=setup({hz}),current=setup({hz,league:true});
    for(const g of [old,current]){
      g.move(0,0,-.08,.5);g.hold(.25);
      g.move(.075,.056,0,.55);g.hold(.25);
    }
    for(const axis of ['x','y','z']){
      assert.ok(Math.abs(current.s.pilot[axis]/old.s.pilot[axis]-.75)<.02);
    }
    const prev=current.s.pos.clone();
    current.move(.025,0,-.21,.45,s=>{
      assert.ok(s.pos.distanceTo(prev)*hz<=3.15001);
      prev.copy(s.pos);
    });
    current.hold(1.4);
    assert.ok(current.s.pos.z< -2.45);
  }
});

test('the six-metre dive keeps a fixed stage and leaves room to cross the crest',()=>{
  const space=airspace(1.1,.66,-.018,course(0));
  space.place(.12,.22,.8,roomForRace);
  const p=new Vector3(),world=new Vector3(),projected=new Vector3();
  for(const z of [-.42,-.56,-.71,-.84,-.97,-1,-1.04]){
    p.set(.15,-.12,z);
    space.toWorld(p,world);
    assert.ok(space.toPilot(world,projected).distanceTo(p)<1e-7);
    if(z===-.97)assert.ok(Math.abs(space.glass-world.z-6)<1e-7);
  }
  assert.ok(space.glass-world.z>6 && space.glass-world.z<6.25);
  for(const hz of [72,90]){
    const g=setup({hz,league:true});
    const gate=g.s.hoop.center.clone(),eye=g.s.launch.clone();
    g.move(0,0,-.31,.95);g.hold(4);
    assert.ok(g.s.pos.z<-6);
    const pos=g.s.pos.clone();
    g.hold(.35);
    assert.ok(g.s.pos.distanceTo(pos)<1e-6);
    assert.deepEqual(g.s.launch,eye);
    assert.deepEqual(g.s.struck.center,gate);
    g.move(0,0,.43,1.6);g.hold(2);
    assert.ok(g.s.pos.z>space.glass);
  }
});

test('one continuous sideways stroke takes the straight at full depth without pumping the palm',()=>{
  for(const hz of [72,90]){
    const g=circuitPilot(0,0,hz);
    g.take();g.take();
    const first=g.s.hoop;
    assert.ok(first.line && !first.quick && g.s.visible===3);
    const entry=new Vector3(-.255,.025,.10);
    for(let i=0;i<4*hz && g.s.hoop===first;i++){
      g.palm.lerp(entry,.042);
      g.tick();
    }
    assert.equal(g.s.struck,first);
    const y=g.palm.y,z=g.palm.z;
    let hits=0;
    for(let i=0;i<3*hz && g.s.hoop.quick;i++){
      g.palm.x+=.205/hz;
      g.tick();
      if(g.s.events.includes('ring')){
        hits++;
        assert.equal(g.r.reward,.2);
        assert.equal(g.s.struck.center.z,first.center.z);
        assert.equal(g.s.struck.center.y,first.center.y);
      }
    }
    assert.equal(hits,3);
    assert.equal(g.palm.y,y);assert.equal(g.palm.z,z);
    assert.equal(g.s.hoop.line,false);
  }
});

test('wall dimensions determine the horizontal and vertical runs, the scan determines the return',()=>{
  const counts=new Set(),v=new Vector3();
  for(const [width,height,z] of [[.6,.4,.65],[1.1,.66,.8],[2.8,1.8,1.4]]){
    const path=course(0),space=airspace(width,height,-.018,path);
    space.place(0,.22,z,roomForRace);
    counts.add(path.total);
    let lifts=0,dives=0,landmarks=0,checkpoints=0;
    for(let i=0;i<path.total;i++){
      const [q,next]=space.gates;
      if(q.entry)checkpoints++;
      if(q.landmark)landmarks++;
      if(q.line && next.quick){
        assert.equal(q.center.z,next.center.z);
        assert.ok(q.center.x===next.center.x || q.center.y===next.center.y);
        if(next.center.y>q.center.y)lifts++;
        if(next.center.y<q.center.y)dives++;
        assert.ok(arc(q,next,.25,v).distanceTo(q.center.clone().lerp(next.center,.25))<1e-7);
        const step=next.center.clone().sub(q.center).multiplyScalar(.1);
        assert.ok(passes(next.center.clone().sub(step),next.center.clone().add(step),next));
      }
      space.advance();
    }
    assert.equal(landmarks,4);
    assert.equal(checkpoints,4);
    if(height>1)assert.ok(lifts>=2 && dives>=2);
  }
  assert.equal(counts.size,3);
});

test('a low scanned turn keeps hand reach and skips a floor lane blocked by furniture',()=>{
  const block={min:new Vector3(-2.4,-1.3,.6),max:new Vector3(2.4,-.50,2.3)};
  for(const [scanned,blocked] of [[true,false],[false,false],[true,true]]){
    const path=course(0),space=airspace(1.1,.66,-.018,path);
    space.place(0,.22,.8,{...roomForRace,scanned,obstacles:blocked?[block]:[]});
    const p=new Vector3();
    let low=Infinity;
    for(let i=0;i<path.legs[0].count;i++){
      const q=space.gates[0];
      if(q.room){
        low=Math.min(low,q.center.y);
        assert.ok(q.center.y-q.radius*rim>roomForRace.floorY+.12);
        assert.ok(q.pilot.y>-.45);
        assert.ok(space.toWorld(q.pilot,p).distanceTo(q.center)<1e-7);
      }
      space.advance();
    }
    assert.ok(Number.isFinite(low));
    assert.equal(low<-.5,scanned && !blocked);
  }
});

test('the sky sweeps leave a stereo gap between targets and the ruby takes a shorter line',()=>{
  const blocked={...roomForRace,x0:-.58,x1:.58};
  const p=new Vector3(),previous=new Vector3();
  let shortcuts=0;
  for(const [width,height,z] of [[.6,.4,.6],[1.1,.66,.8],[2.8,1.8,1.2]]){
    for(let seed=0;seed<routes;seed++){
      const path=course(seed),space=airspace(width,height,-.018,path);
      space.place(0,.22,z,blocked);
      let deepest=0;
      for(let i=0;i<path.total;i++){
        const [gate,next]=space.gates;
        assert.ok(space.toWorld(gate.pilot,p).distanceTo(gate.center)<1e-6);
        if(!gate.entry)assert.ok(separate(gate,next,space.eye),'crowded pair '+seed+'/'+i);
        if(i && path(i-1).entry)assert.ok(gate.center.z< -1.9 && next.center.z<gate.center.z-.35);
        if(space.cut){
          const cut=space.cut;
          shortcuts++;
          assert.ok(separate(cut,gate,space.eye) && separate(cut,next,space.eye));
          assert.ok(previous.distanceTo(cut.center)+cut.center.distanceTo(next.center)<
            previous.distanceTo(gate.center)+gate.center.distanceTo(next.center));
        }
        deepest=Math.max(deepest,space.glass-gate.center.z);
        if(gate.entry){
          assert.ok(Math.abs(deepest-6)<1e-7);
          deepest=0;
        }
        previous.copy(gate.center);
        space.advance();
      }
    }
  }
  assert.ok(shortcuts>0);
});

test('Grand Circuit keeps three earned tunnel bonuses, ends on the fourth flag and resets',()=>{
  const g=circuitPilot(),{s,r}=g;
  for(let leg=0;leg<4;leg++){
    assert.equal(s.sky,leg);
    g.leg();
    if(leg<3){
      assert.ok(s.events.includes('checkpoint') && r.reward>=7);
      g.stream();
    }
  }
  assert.equal(r.phase,'win');assert.ok(s.events.includes('finish'));
  assert.equal(r.splits.length,12);assert.equal(r.stars,3);
  assert.ok(!s.rush.active && s.struck.finish);
  const raw=r.raw,t=s.time;
  g.wait(.5);
  assert.equal(r.raw,raw);assert.ok(s.time-t<.11);
  g.wait(3.5);
  assert.equal(r.phase,'ready');assert.equal(s.hoop.index,0);
  assert.ok(s.pilot.length()<1e-5 && !s.rush.active);
  g.take();assert.equal(r.best,raw);
});

test('Sprint keeps fastest raw splits through slower two and one star retries',()=>{
  const first=circuitPilot(1);
  first.leg();
  const best=first.r.best;
  assert.equal(first.r.stars,3);assert.equal(first.r.newBest,true);
  for(const rating of [2,1]){
    const g=circuitPilot(1,0,72,first.storage);
    g.take();
    g.wait((rating===2?g.r.three:g.r.two)-best+.5);
    for(let i=1;i<=g.s.goal;i++){
      g.take();
      if(g.r.splits.length===1)assert.ok(g.r.delta>0);
    }
    assert.equal(g.r.stars,rating);assert.equal(g.r.best,best);assert.equal(g.r.newBest,false);
  }
  const other=circuitPilot(1,0,72,first.storage);
  other.scan({...roomForRace,x0:-.69,x1:.69});other.take();
  assert.equal(other.r.best,0);
});

test('ruby inside line replaces just one gate, late scan blocks a whole bank and retires the record',()=>{
  const g=circuitPilot(1,1,90);
  g.take();g.take();g.take();
  const normal=g.s.hoop;
  g.take(true);
  assert.ok(g.r.cut && g.r.reward>=1.5);
  assert.equal(normal.hit,-10);assert.equal(g.s.hoop.index,4);
  g.scan({...roomForRace,x0:-.68,x1:.68});g.tick();
  assert.ok(g.r.changed);
  for(let i=4;i<=g.s.goal;i++){
    assert.ok(!g.s.hoop.room);
    g.take();
  }
  assert.equal(g.r.phase,'win');assert.equal(g.r.newBest,false);
});

test('a lost hand can time out behind a shoulder and safely return for another attempt',()=>{
  const g=circuitPilot(2);
  for(let i=0;i<9;i++)g.take();
  assert.ok(g.s.pos.z>g.s.eye.z);
  for(let i=0;i<35*72 && g.r.timed;i++)g.tick([]);
  assert.equal(g.r.phase,'out');assert.equal(g.r.stars,0);
  for(let i=0;i<5*72;i++)g.tick([]);
  assert.equal(g.r.phase,'ready');assert.equal(g.s.hoop.index,0);
  assert.ok(g.s.pilot.length()<1e-5);
});

test('free flight stays untimed and a still recall returns to the opening',()=>{
  const g=circuitPilot(3);
  g.take();g.wait(35);
  assert.equal(g.r.phase,'free');assert.equal(g.r.raw,0);
  g.hand.active=true;g.wait(1.35);
  assert.equal(g.r.phase,'ready');assert.equal(g.s.hoop.index,0);
});

test('numbered routes repeat, fit a whole clear shoulder and use the sky when both sides close',()=>{
  const layouts=new Set();
  const right={min:new Vector3(.46,-1,0),max:new Vector3(2,1.1,3)};
  const left={min:new Vector3(-2,-1,0),max:new Vector3(-.46,1.1,3)};
  for(let seed=0;seed<routes;seed++){
    const path=course(seed),again=course(seed);
    const rows=Array.from({length:path.total},(_,i)=>path(i));
    assert.deepEqual(rows,rows.map((_,i)=>again(i)));
    layouts.add(JSON.stringify(rows));
    for(const obstacles of [[right],[left],[left,right]]){
      const space=airspace(.6,.4,-.018,path);
      space.place(0,.22,.8,{...roomForRace,obstacles});
      for(let i=0;i<path.total;i++){
        const q=space.gates[0],row=path(i);
        if(row.wing!==undefined){
          assert.equal(q.room,obstacles.length===1);
          if(q.room){
            assert.equal(Math.sign(q.center.x),obstacles[0]===right?-1:1);
            assert.ok(q.radius>=.16 && q.center.distanceTo(space.eye)>clearance+q.radius*rim);
          }else assert.ok(q.center.z<space.glass);
        }
        space.advance();
      }
    }
  }
  assert.equal(layouts.size,routes);
});

test('compact scans keep a three or two ring shoulder and a connected return on every route',()=>{
  const mirror={...roomForRace,x0:-.97,x1:.55,z1:.79};
  for(const [count,area] of [[3,{...roomForRace,x0:-1.1,x1:1.1,z1:1.1}],[2,mirror]]){
    for(let seed=0;seed<routes;seed++){
      const path=course(seed),space=airspace(1.1,.66,-.018,path);
      space.place(0,.22,.8,area);
      space.wings.lock(4);
      const v=new Vector3();
      for(let i=0;i<path.total;i++){
        const [gate,next]=space.gates;
        assert.equal(gate.room,path(i).wing!==undefined);
        if(gate.room){
          if(count===2)assert.ok(gate.center.x<0);
          assert.ok(gate.radius>=.16 && gate.center.distanceTo(space.eye)>clearance+gate.radius*rim);
          assert.ok(gate.center.z<=area.z1-.265 && gate.center.z>=area.z0+.265);
        }
        if(gate.room!==next.room){
          arc(gate,next,.5,v);
          assert.equal(v.z,space.glass);
          assert.ok(Math.abs(v.x)<.55 && Math.abs(v.y)<.33);
        }
        if(path(i).home)assert.ok(separate(gate,next,space.eye));
        space.advance();
      }
    }
    const g=circuitPilot(1);
    g.scan(area);
    let hits=0;
    for(let i=0;i<=g.s.goal;i++){g.take();if(g.s.struck.room)hits++;}
    assert.equal(hits,count);
    assert.equal(g.r.phase,'win');
  }
});

test('a late scan can shorten a locked shoulder without moving the sky approach',()=>{
  const space=airspace(1.1,.66,-.018,course(0));
  space.place(0,.22,.8,roomForRace);
  space.wings.lock(4);
  while(!space.gates[1].room)space.advance();
  const approach=space.gates[0].center.clone();
  assert.equal(space.wings.count(0),5);
  space.fit(.8,{...roomForRace,x0:-.97,x1:.97,z1:.79});
  assert.equal(space.wings.count(0),2);
  assert.deepEqual(space.gates[0].center,approach);
  assert.ok(space.gates[1].room && space.gates[1].center.x>0);
  assert.ok(space.wings.revision>0);
});

test('Grand Circuit pays for crossings, with a clear opening bank and a later ruby choice',()=>{
  const g=circuitPilot();
  g.take();
  assert.equal(g.r.reward,0);
  const start=g.r.left+g.r.raw;
  let credits=0,quick=0;
  for(let i=1;i<g.s.goal;i++){
    assert.ok(g.s.visible<=(g.s.hoop.line?3:2));
    assert.equal(g.s.cut,null);
    g.take();
    assert.equal(g.r.reward,g.s.struck.quick?.2:1);
    credits+=g.r.reward;
    if(g.s.struck.quick)quick++;
  }
  assert.ok(quick>=2);
  g.take();
  assert.equal(g.r.reward,g.r.checkpoint);
  assert.ok(Math.abs(g.r.left-(start-g.r.raw+credits+g.r.checkpoint))<.0001);
  const bank=g.r.left;
  g.stream();
  assert.equal(g.r.bonus,3);
  assert.ok(Math.abs(g.r.left-bank-3)<.0001);
  g.take();g.take();g.take();
  assert.ok(g.s.cut);
  const index=g.s.hoop.index;
  g.take(true);
  assert.equal(g.r.reward,2);
  assert.equal(g.s.hoop.index,index+1);
  g.wait(1);
  assert.equal(g.r.chain,0);
});

test('Grand Circuit medals count saved seconds, records keep elapsed time and expiry wins a tie',()=>{
  function result(left){
    const path=course(0),space=airspace(1.1,.66,-.018,path);
    space.place(0,.22,.8,roomForRace);
    const race=competition(path,space,0),r=race.state;
    const s={events:[],rush:{},vel:new Vector3()};
    race.hit(s,{index:0});
    race.hit(s,{index:1,precision:.01});
    assert.equal(r.reward,1);
    race.hit(s,{index:2,precision:1});
    assert.equal(r.reward,1);
    r.left=left+.01;r.raw=110;
    race.advance(s,.01);
    race.hit(s,{index:path.total-1,entry:true,leg:3});
    return r;
  }
  for(const [left,stars] of [[0,0],[.01,1],[17.99,1],[18,2],[41.99,2],[42,3]]){
    const r=result(left);
    assert.equal(r.stars,stars);
    assert.equal(r.phase,stars?'win':'out');
    assert.equal(r.raw,110.01);
  }
});

test('room banks carry the sky exit towards the fitted shoulder without successive reversals',()=>{
  for(const area of [roomForRace,{...roomForRace,x1:.68},{...roomForRace,x0:-.68}]){
    for(let seed=0;seed<routes;seed++){
      const path=course(seed),space=airspace(1.1,.66,-.018,path);
      space.place(0,.22,.8,area);
      const incoming=new Vector3(),outgoing=new Vector3(),last=new Vector3();
      for(let i=0;i<path.total;i++){
        const [q,next]=space.gates;
        if(!q.room && next.room)assert.equal(Math.sign(q.center.x),Math.sign(next.center.x));
        if(i && !path(i-1).entry && !q.entry){
          incoming.subVectors(q.pilot,last);outgoing.subVectors(next.pilot,q.pilot);
          assert.ok(incoming.angleTo(outgoing)<Math.PI*.60,'sharp reversal '+seed+'/'+i);
        }
        last.copy(q.pilot);
        space.advance();
      }
    }
  }
});

test('closing the only usable shoulder never mirrors the sky target during approach',()=>{
  const space=airspace(1.1,.66,-.018,course(0));
  space.place(0,.22,.8,{...roomForRace,x1:.68});
  space.wings.lock(4);
  space.advance();
  const target=space.gates[0].center.clone();
  assert.ok(target.x>0);
  space.fit(.8,{...roomForRace,x1:.68,x0:-.68});
  assert.equal(space.wings.revision,4);
  assert.ok(target.distanceTo(space.gates[0].center)<1e-6);
  for(let i=2;i<=11;i++){
    space.advance();
    assert.equal(space.gates[0].room,false);
  }
});

const openRoom={x0:-2,x1:2,z0:0,z1:3,floorY:-1.4,ceilY:1.1,obstacles:[]};
function flyer({z=1.2,height=.42,hz=72,area=openRoom}={}){
  const f=flight(1.1,.66,-.018),s=f.state,eye=new Vector3(0,.22,z);
  const palm=new Vector3(.05,eye.y-height,z-.4);
  const hand={id:'left',hand:true,shape:{palm}};
  const tick=(sources=[hand])=>f.step(1/hz,sources,eye,area);
  const hold=(time,sources)=>{for(let i=0;i<time*hz;i++)tick(sources);};
  const move=(x,y,z,time=.4)=>{
    const from=palm.clone(),n=Math.round(time*hz);
    for(let i=1;i<=n;i++){
      palm.set(from.x+x*i/n,from.y+y*i/n,from.z+z*i/n);
      tick();
    }
  };
  return {s,eye,palm,hand,tick,hold,move,hz};
}

// A player who sees Mochi and the gold ring late, and whose hand shakes.
function fliesFor(seconds,{lag,shake,seed,z=1.2}){
  const {s,palm,tick,hold,hz}=flyer({z}),centre=palm.clone();
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  const aim=new Vector3(),tremor=new Vector3(),goal=new Vector3(),seen=[];
  hold(.4);
  for(let i=0;i<seconds*hz;i++){
    const q=s.hoop,zoom=Math.max(1,1-q.center.z/z);
    const along=goal.subVectors(q.center,s.pos).dot(q.normal);
    goal.addScaledVector(q.normal,(along>-.02?.12:-.35)*zoom);
    seen.push([goal.x/zoom,goal.y/zoom,goal.z]);
    const [x,y,depth]=seen[Math.max(0,seen.length-1-Math.round(lag*hz))];
    const limit=(v,m)=>Math.max(-m,Math.min(m,v));
    aim.x=limit(aim.x+limit(x*1.5,.4)/hz,.35);
    aim.y=limit(aim.y+limit(y*1.5,.4)/hz,.28);
    aim.z+=limit((limit(depth*.45,.09)-aim.z)*8,.5)/hz;
    for(const k of ['x','y','z'])
      tremor[k]+=-tremor[k]*9.4/hz+(random()-.5)*shake*3.46*Math.sqrt(18.8/hz);
    palm.copy(centre).add(aim).add(tremor);
    tick();
  }
  return s;
}

test('Mochi only flies when the hand flies him: resting or parked hands never play the game',()=>{
  const {s,tick,hold,palm}=flyer();
  hold(.4);
  const start=s.pos.clone();
  for(let i=0;i<72*30;i++){palm.x+=.004*Math.sin(i*.9);palm.z+=.004*Math.cos(i*.7);tick();}
  assert.ok(s.pos.distanceTo(start)<.08);
  assert.equal(s.count,0);
  // Park the hand anywhere within reach. He goes there and stays there.
  for(const x of [-.12,0,.12])for(const y of [-.12,0,.12])for(const z of [-.13,0,.13]){
    const p=flyer();
    p.hold(.4); p.move(x,y,z);
    p.hold(3);
    const hits=p.s.count;
    p.hold(20);
    assert.equal(p.s.count,hits);
    assert.ok(hits<=2,`${x},${y},${z} hit ${hits}`);
    assert.ok(p.s.vel.length()<.02);
  }
});

test('an adult and a shaky, slow child both fly laps through the two worlds',()=>{
  for(const z of [.8,1.2,1.6]){
    const adult=fliesFor(60,{lag:.25,shake:.003,seed:11,z});
    const child=fliesFor(60,{lag:.35,shake:.01,seed:99,z});
    assert.ok(adult.lap>=4,`adult ${z} m: ${adult.lap} laps`);
    assert.ok(child.lap>=2,`child ${z} m: ${child.lap} laps`);
    assert.ok(child.count>=lapRings*2 && child.seedCount>=lapRings*2);
  }
});

test('the hand steers at once, in its own direction, and stopping stops him',()=>{
  const {s,move,hold}=flyer();
  hold(.4);
  const x=s.pos.x;
  move(.05,0,0,.2); hold(.15);
  assert.ok(s.pos.x-x>.08);
  move(0,0,-.12,.2); hold(.5);
  assert.ok(s.pos.z<-.05 && s.vel.z<-.6);
  move(0,0,.12,.2); hold(.4);
  assert.ok(s.vel.length()<.05);
  const depth=s.pos.z;
  move(0,0,.12,.2); hold(.6);
  assert.ok(s.pos.z>depth+.3);
});

test('lifting settles a centre at any height and keeps a 30 cm downward sweep',()=>{
  for(const height of [.30,.42,.55]){
    const {s,eye,palm,hold,move}=flyer({height});
    palm.y=eye.y-.9;
    move(0,.9-height,0,1);
    assert.equal(s.hand,null);
    hold(.2);
    assert.equal(s.hand,'left');
    const y=s.pos.y;
    move(0,-.30,0,.6);
    assert.equal(s.mode,'flight');
    assert.ok(s.pos.y<y-.15);
    move(0,-.08,0,.2);
    assert.equal(s.mode,'hover');
  }
});

test('a short tracking gap keeps hold, a long one hovers until another hand settles',()=>{
  const {s,hold,move}=flyer(),grip={id:'right',x:.34,y:0,z:.7};
  hold(.4); move(.06,0,0,.2);
  hold(.22,[grip]);
  assert.equal(s.hand,'left');
  hold(.1); hold(.3,[]);
  assert.equal(s.mode,'hover');
  const p=s.pos.clone();
  hold(1,[]);
  assert.ok(s.pos.equals(p));
  hold(.3,[grip]);
  assert.equal(s.hand,'right');
  assert.ok(s.controller && s.pos.distanceTo(p)<.03);
});

test('with both hands up, the hand that moves takes over from a parked one but never from a flying one',()=>{
  const {s,palm,hold}=flyer(),other={id:'right',hand:true,shape:{palm:new Vector3(.3,-.2,.8)}};
  const hands=[{id:'left',hand:true,shape:{palm}},other];
  hold(.4); hold(1,hands);
  assert.equal(s.hand,'left');
  const pushing=(p,time)=>{for(let i=0;i<time*72;i++){p.z-=.3/72;hold(1/72,hands);}};
  const was=s.pos.clone();
  pushing(other.shape.palm,.4);
  assert.equal(s.hand,'right');
  assert.ok(s.pos.distanceTo(was)<.2);
  hold(.6,hands);
  assert.ok(s.pos.z<was.z-.1);
  const short=flyer(),wing={id:'right',hand:true,shape:{palm:new Vector3(.3,-.2,.8)}};
  const both=[{id:'left',hand:true,shape:{palm:short.palm}},wing];
  short.hold(.4); short.hold(1,both);
  for(let i=0;i<14;i++){wing.shape.palm.z-=.09/14;short.hold(1/72,both);}
  short.hold(1,both);
  assert.ok(short.s.pos.z<-.1);
  // The new pilot keeps it while flying, whatever the other hand does.
  for(let i=0;i<72;i++){other.shape.palm.x+=.08*Math.sin(i*.2)/3;palm.y+=.003;hold(1/72,hands);}
  assert.equal(s.hand,'right');
});

test('stepping aside while Mochi waits refits the lap without sending him home',()=>{
  const {s,eye,hold,move}=flyer();
  hold(.4); move(0,0,-.13,.2); hold(1.2);
  hold(1,[]);
  const z=s.pos.z,index=s.hoop.index;
  assert.ok(z<-.5);
  eye.x+=.4;
  hold(.2,[]);
  assert.ok(s.launch.equals(eye));
  assert.equal(s.hoop.index,index);
  assert.ok(Math.abs(s.pos.z-z)<.1);
});

test('every ring of all four laps is ahead, inside the glass or clear of the furniture',()=>{
  for(const [width,height,x,z] of [[1.5,1,0,1.6],[.9,.62,.1,1.2],[1.2,.8,-.08,.85]]){
    const eye=new Vector3(x,.22,z),f=flight(width,height),s=f.state;
    const area={x0:-1,x1:1,ceilY:1,floorY:-1,z1:2,
      obstacles:[{min:new Vector3(-1,-1,.56),max:new Vector3(1,.6,.9)}]};
    f.step(.01,[],eye,area);
    const q=s.road.make();
    for(let i=0;i<4*lapRings;i++){
      s.road.place(q,i);
      const to=q.center.clone().sub(eye);
      assert.ok(to.length()>=clearance);
      assert.ok(Math.atan2(Math.abs(to.x),-to.z)<65*Math.PI/180);
      if(q.room)assert.ok(q.center.z>0 && q.center.z<.56);
      else for(const side of [-.034,.034]){
        const view=eye.clone();view.x+=side;
        const t=z/(z-q.center.z),hit=view.lerp(q.center,t);
        assert.ok(Math.abs(hit.x)+t*q.radius<width/2);
        assert.ok(Math.abs(hit.y)+t*q.radius<height/2);
      }
    }
  }
});
