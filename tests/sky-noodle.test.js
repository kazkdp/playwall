import test from 'node:test';
import assert from 'node:assert/strict';
import { CatmullRomCurve3, Group, Vector3, Matrix4 } from '@iwsdk/core';
import { createFlight } from '../src/games/sky-noodle/flight.js';
import { airspace, blocked, bore, halfDepth, passes, rim, side, start } from '../src/games/sky-noodle/courses.js';
import { makePip } from '../src/games/sky-noodle/pip.js';
import { speedLimit } from '../src/games/sky-noodle/steering.js';
import { roomScan,clearance } from '../src/games/sky-noodle/room.js';
import { ringAssist } from '../src/games/sky-noodle/assist.js';
import { showcase } from '../src/games/sky-noodle/tracks.js';
import { rating } from '../src/games/sky-noodle/race.js';
import { playback, progress, recorder } from '../src/games/sky-noodle/progress.js';

function setup({track,storage,hz=90,width=1.1,height=.66,z=.8,eyeY=.22,reach=.396,controller=false,area}={}) {
  const f=createFlight(width,height,()=>.42,{track,storage}), s=f.state;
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

function fly(g,index,inspect=()=>{},q=g.s.gates[index]) {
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

test('a tucked hand reaches the deepest room turn with elbow room and can reverse all the way into the sky',()=>{
  for(const hz of [72,90]){
    const {s,move,hold,palm}=setup({hz,reach:.30});
    move(0,0,.083,.5);hold(.4);
    assert.ok(s.pos.z>=s.gates[12].center.z && s.eye.z-palm.z>.215);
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
    const before=s.pos.clone(), count=s.count, elapsed=s.runTime;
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
    if(z<0)assert.ok(s.runTime>elapsed+2);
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

test('all three sky arcs and room turns clear the pane in both directions',()=>{
  const vertical=new Vector3(0,1,0);
  for(const [w,h] of [[.6,.4],[1.1,.66],[2.8,1.8]]) {
    for(const z of [.47,.61,.8,1.27,1.85])for(const x of [-.12,.12]){
      const a=airspace(w,h);
      a.place(x,.22,z);
      const gates=a.gates;
      assert.equal(gates.length,18);
      assert.ok(gates.slice(0,2).every(q=>q.center.z<0 && q.center.z>-.54));
      assert.equal(gates.map(q=>q.center.z>a.glass?'R':'S').join(''),'SSSSRRSSSSSRRSSSRR');
      assert.ok(Math.abs(gates[8].base.z-a.glass+1.75)<.001);
      assert.ok(gates[12].center.x-gates[11].center.x>Math.min(w*.43,.49));
      assert.equal(a.all.length,19);
      for(const g of a.all) {
        const prev=gates.at(g.index-1),next=gates[(g.index+1)%gates.length];
        assert.ok(side(prev.center,g)<0 && side(next.center,g)>0,JSON.stringify({w,h,z,x,gate:g.index}));
        if(g.ruby)assert.ok(side(g.center,prev)>0 && side(g.center,next)<0,'both turns must lead through the fork');
        assert.ok(g.center.z<z-.35);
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
          assert.ok(p.distanceTo(a.eye)>.30,'keep both lips away from the viewer');
          if(g.row.z<0){
            assert.ok(p.z<a.glass);
            p.lerp(a.eye,1-(z-a.glass)/(z-p.z));
            assert.ok(Math.abs(p.x)<w*.5-.012 && Math.abs(p.y)<h*.5-.012,JSON.stringify({w,h,z,x,gate:g.index,p}));
          } else assert.ok(p.z>a.glass);
        }
      }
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

test('continuous steering takes Pip through the entire circuit in either direction at 72 and 90 Hz',()=>{
  for(const hz of [72,90])for(const controller of [true,false]){
    for(const [width,height,z] of [[.6,.4,.65],[1.1,.66,.8],[2.8,1.8,1.41]]){
      for(const sign of [1,-1]){
        const g=setup({width,height,z,controller,hz});
        const {s,palm}=g;
        const handStart=palm.clone();
        let depth=0,near=0, excursion=0;
        for(let i=0;i<s.gates.length;i++){
          fly(g,sign===1?i:s.gates.length-1-i,()=>{
            depth=Math.min(depth,s.pos.z);
            near=Math.max(near,s.pos.z);
            excursion=Math.max(excursion,palm.distanceTo(handStart));
            assert.ok(palm.z>.09 && width*.5+.045-palm.x>.22);
            assert.ok(s.pos.z<=s.ceiling);
          });
          assert.equal(s.direction,sign);
        }
        assert.ok(depth<-1.64 && near>.18 && excursion<.30,JSON.stringify({depth,near,excursion,sign,controller,width,hz}));
        assert.equal(s.lap,1);
        assert.equal(s.count,0);
        assert.ok(s.events.length<=1);
        assert.equal(s.mode,'flight');
        assert.equal(s.runState,'finish');
        assert.equal(s.record.attempts,sign===1?1:0);
        assert.equal(s.stats.lifetimeStars,sign===1?s.stars:0);
        g.hold(3.3);
        assert.equal(s.runState,'ready');
        fly(g,sign===1?0:s.gates.length-1);
        assert.equal(s.count,1);
      }
    }
  }
});

test('one continuous hand curve flies both routes without stopping to aim at individual gates',()=>{
  for(const hz of [72,90])for(const ruby of [false,true])for(const speed of [.16,.30]){
    const {palm,tick,s}=setup({hz});
    // Fixed palm offsets in millimetres. No feedback from the game,
    // even on the drifting ring. Only the inside turn differs.
    const stroke=[
      [0,0,0], [0,0,-73], [-15,4,-131], [-83,6,-189], [-131,6,-206],
      [-149,48,55], [99,55,73], [145,37,-97], [121,-7,-193], [34,-21,-268],
      ruby?[-66,20,-213]:[-147,-55,-238], [-90,-46,-113], [-125,-74,65],
      [162,-81,96], [129,25,-66], [10,65,-136], [-125,45,-91],
      [-157,-33,58], [146,-67,70], [0,0,0],
    ];
    const path=new CatmullRomCurve3(stroke.map(v=>new Vector3(...v).multiplyScalar(.001).add(palm)));
    const frames=Math.ceil(hz*path.getLength()/speed);
    const crossings=[];
    for(let i=1;i<=frames && !s.lap;i++){
      path.getPointAt(i/frames,palm);
      tick();
      if(s.events.includes('portal'))crossings.push(s.portal.direction);
    }
    assert.equal(s.runState,'finish',`stopped at gate ${s.hoop.index+1}`);
    assert.deepEqual(crossings,[1,-1,1,-1,1]);
    assert.equal(s.ruby,ruby);
    assert.equal(s.collected,15);
    assert.equal(s.bonks,0);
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

test('Pip keeps one physical scale from the room to the far sky while the spine grows',()=>{
  const g=setup(),group=new Group(), update=makePip(group,{});
  const head=group.getObjectByName('Pip');
  const {s}=g;
  update(s,1/g.hz,s.eye);
  const original=head.scale.clone(), startGrowth=s.growth;
  let smallest=Infinity,largest=0;
  function inspect() {
    update(s,1/g.hz,s.eye);
    const distance=s.eye.distanceTo(s.pos);
    smallest=Math.min(smallest,distance); largest=Math.max(largest,distance);
    assert.ok(head.scale.equals(original),'perspective alone sets apparent head size');
  }
  g.move(0,0,.138,1,inspect);
  g.move(0,0,-.39,2,inspect);
  for(let i=0;i<80;i++){ g.tick(undefined,1.1); inspect(); }
  assert.ok(smallest<.55 && largest>2.45);
  const growthPerGate=6/s.gates.length;
  assert.ok(s.count>=2 && s.growth>startGrowth+1.6*growthPerGate);
  group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
});

test('the articulated body threads the same portal and remains finite through the entire lap',()=>{
  const g=setup(), group=new Group(), eye=new Vector3(0,.22,.8);
  const update=makePip(group,{});
  let straddles=0, deep=0;
  const length=new Vector3();
  for(let i=0;i<g.s.gates.length;i++) fly(g,i,s=>{
    const chain=update(s,1/g.hz,eye);
    assert.ok(chain[0].equals(s.pos));
    if(chain[0].z>.05 && chain.at(-1).z<-.097)straddles++;
    if(chain[0].z<-.57 && chain[37].z>chain[0].z+.07)deep++;
    for(let j=1;j<chain.length;j++) {
      const ds=length.subVectors(chain[j],chain[j-1]).length();
      assert.ok(ds>0 && ds<.0225 && chain[j].z<=s.ceiling);
    }
  });
  assert.ok(straddles>8 && deep>8);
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
    assert.equal(s.recalls,0);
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
  assert.ok(s.pilot.x>=s.gates[12].pilot.x && right.x<.375 && s.pos.z>.25);
  for(let i=0;i<190;i++){right.x-=.12/190;right.z-=.301/190;tick();}
  for(let i=0;i<90;i++)tick();
  assert.ok(s.pos.z<s.gates[8].center.z && right.z>.09);
});

test('only a first crossing starts the clock, which keeps running through tracking loss and recall',()=>{
  for(const hz of [72,90]){
    const g=setup({hz}), {s}=g;
    g.hold(2);g.move(0,0,-.055,.45);g.hold(.4);
    assert.equal(s.runState,'ready');
    assert.equal(s.runTime,0);
    assert.equal(s.record.attempts,0);
    g.move(0,0,-.045,.5,()=>{
      if(s.events.includes('ring')){
        assert.equal(s.runTime,0);
        assert.equal(s.bonusSeconds,.5);
        assert.ok(s.events.includes('bullseye'));
      }
    });
    assert.equal(s.runState,'running');
    assert.equal(s.record.attempts,1);
    const before=s.runTime;
    g.hold(.5,[]);g.hold(.5);
    assert.ok(Math.abs(s.runTime-before-1)<1e-7);
    g.select(.93);g.hold(.8);
    assert.equal(s.count,1);
    assert.equal(s.recalls,1);
    assert.ok(s.runTime>before+2.7);
    assert.ok(Math.abs(s.netTime-s.runTime+.5)<1e-7);
  }
});

test('the timed course awards pickups once, saves splits and re-arms after the finish',()=>{
  const storage={getItem(){return this.value;},setItem(key,value){this.value=value;}};
  for(let attempt=1;attempt<=2;attempt++){
    const g=setup({storage}),{s}=g;
    let collected=0;
    for(let i=0;i<s.gates.length;i++){
      if(attempt===2 && i===1)g.hold(.5);
      fly(g,i,()=>{
        for(const event of s.events)if(event==='bead')collected++;
        if(attempt===2 && s.runTime>.2 && s.runTime<s.record.bestRaw-.1 &&
          s.runState==='running')assert.ok(s.ghostPos?.isVector3);
        if(attempt===2 && i===1 && s.events.includes('ring')){
          assert.ok(Math.abs(s.splitDelta-.5)<.025);
          assert.equal(s.time,s.splitAt);
        }
      });
    }
    assert.equal(s.runState,'finish');
    assert.equal(s.record.attempts,attempt);
    assert.equal(s.record.last.splits.length,s.gates.length);
    assert.equal(s.splits[0],0);
    assert.equal(s.splits.at(-1),s.runTime);
    assert.ok(s.splits.every((t,i)=>!i || t>s.splits[i-1]));
    assert.ok(collected>s.beads.length*.6 && collected<=s.beads.length);
    assert.equal(s.collected,collected);
    assert.equal(s.beads.filter(b=>b.taken).length,collected);
    assert.ok(Math.abs(s.bonusSeconds-s.centres*.5-collected*.2)<1e-6);
    assert.equal(s.stars,3);
    assert.equal(s.newBest,attempt===1);
    assert.equal(s.stats.lifetimeStars,3*attempt);
    assert.equal(s.stats.threeStarStreak,attempt);
    const time=s.runTime;
    g.move(.08,0,.04,2.5,()=>{
      assert.equal(s.runTime,time);
      assert.ok(s.pos.distanceTo(s.eye)>=clearance-1e-7);
    });
    assert.equal(s.runState,'finish');
    g.hold(.4);
    assert.equal(s.runState,'ready');
    assert.equal(s.runTime,0);
    assert.equal(s.bonusSeconds,0);
    assert.equal(s.hoop,s.gates[0]);
    assert.ok(s.pilot.length()<.01 && s.beads.every(b=>!b.taken));
    assert.ok(attempt===2?s.royal>.97:s.royal<.7);
  }
});

test('the ruby alternative advances the same gate once, with a separate 1.5 second reward',()=>{
  for(const hz of [72,90]){
    const g=setup({hz}), {s}=g;
    const at=showcase.shortcuts[0].at;
    for(let i=0;i<at;i++)fly(g,i);
    const before=s.bonusSeconds,centres=s.centres;
    const ruby=s.hoop.shortcut;
    fly(g,at,()=>{
      if(s.events.includes('ring'))assert.ok(s.events.includes('ruby'));
    },ruby);
    assert.equal(s.count,at+1);
    assert.equal(s.hoop.index,at+1);
    assert.ok(s.ruby && s.struck.ruby);
    assert.ok(Math.abs(s.bonusSeconds-before-1.5-.5*(s.centres-centres))<1e-6);
    fly(g,at+1);
  }
});

test('drift and vane use elapsed lap time and remain aligned with their scoring planes',()=>{
  const a=airspace(1.1,.66), b=airspace(1.1,.66);
  a.animate(152);a.animate(2.75);b.animate(2.75);
  const q=a.gates.find(q=>q.row.drift), v=a.gates.find(q=>q.row.shutter), p=new Vector3();
  assert.ok(q.center.equals(b.gates[q.index].center));
  assert.equal(v.angle,b.gates[v.index].angle);
  assert.ok(q.base.distanceTo(q.center)>.03 && Math.abs(side(q.base,q))<1e-8);
  assert.ok(a.toWorld(q.pilot,p).distanceTo(q.center)<1e-8);
  p.copy(v.center).addScaledVector(v.right,Math.cos(v.angle)*v.radius*.65)
    .addScaledVector(v.up,Math.sin(v.angle)*v.radius*.65);
  assert.ok(blocked(v,p) && !blocked(v,v.center));
  a.animate(2.75+Math.PI/v.row.shutter.speed);
  assert.ok(!blocked(v,p));
});

test('a vane clip leaves the gate active for a clean reversal with no free score',()=>{
  const rings=showcase.rings.slice();
  rings[1]={...rings[1],shutter:{speed:0,phase:Math.PI/2,span:Math.PI}};
  const g=setup({track:{...showcase,rings}}), {s}=g;
  fly(g,0);
  const before=s.bonusSeconds;
  g.move(0,.04,0,.5);g.move(0,0,-.08,.6);g.hold(.3);
  assert.equal(s.bonks,1);
  assert.equal(s.count,1);
  assert.equal(s.bonusSeconds,before);
  g.move(0,-.04,0,.5);g.move(0,0,.08,.6);
  assert.equal(s.count,2);
});

test('raw pace, scored records and star streaks persist independently per course',()=>{
  const storage={setItem(k,v){assert.equal(k,'playwall.sky-noodle.v1');this.v=v;},getItem(){return this.v;}};
  assert.deepEqual([25,25.01,45,45.01].map(t=>rating(showcase,t)),[3,2,2,1]);
  const a=progress(showcase,storage);
  a.begin();a.finish({net:14,raw:22,stars:3},[1,2,3]);
  a.begin();a.finish({net:15,raw:20,stars:3},[4,5,6]);
  const b=progress({...showcase,id:'another'},storage);
  assert.equal(b.record.attempts,0);
  assert.equal(b.stats.threeStarStreak,2);
  b.begin();b.finish({net:70,raw:71,stars:1},[]);
  const c=progress(showcase,storage);
  assert.equal(c.stats.threeStarStreak,0);
  assert.equal(c.stats.lifetimeStars,7);
  assert.equal(c.record.bestStars,3);
  assert.equal(c.record.attempts,2);
  assert.equal(c.record.bestTime,14);
  assert.equal(c.record.bestRaw,20);
  assert.deepEqual(c.record.ghost,[4,5,6]);
  const local=progress(showcase,{getItem(){throw Error();},setItem(){throw Error();}});
  local.begin();local.finish({net:22,raw:25,stars:3},[]);
  assert.equal(local.record.bestTime,22);
});

test('the 10 Hz ghost interpolates between frames, stops at its limit and adapts to projection',()=>{
  const trace=recorder(),p=new Vector3(),q=new Vector3();
  trace.sample(0,p);trace.sample(.35,p.set(.35,.7,-.35));
  const path=trace.path();
  assert.equal(path.length,12);
  assert.ok(playback(path,.15,q));
  assert.ok(q.distanceTo(new Vector3(.15,.3,-.15))<1e-7);
  trace.sample(85,p);
  assert.equal(trace.path().length,600*3);
  assert.ok(!playback(trace.path(),60,q));
  trace.reset();assert.equal(trace.path().length,0);
  const a=airspace(1.1,.66),b=airspace(.6,.4);
  b.place(.12,.22,.61);
  for(const g of a.gates){
    a.encode(g.center,p);
    assert.ok(b.decode(p,q).distanceTo(b.gates[g.index].center)<.001);
  }
});

test('rim assist rescues a slight rim clip but leaves a wider miss to the pilot',()=>{
  for(const wide of [false,true]){
    const {s,move,hold}=setup();
    hold(.5);
    move(wide?.128:.075,0,0,1);
    hold(.5);
    const q=s.gates[0], last=s.aim.clone(), prev=s.pos.clone();
    let raw=false, crossed=false;
    move(0,0,-.22,1.375,()=>{
      raw ||= passes(last,s.aim,q);
      crossed ||= passes(prev,s.pos,q);
      last.copy(s.aim);prev.copy(s.pos);
    });
    assert.ok(side(s.aim,q)>0 && !raw,'the hand command itself misses the rim');
    assert.equal(crossed,!wide);
    assert.equal(q.hit>0,crossed);
  }
});

test('rim assist saves the same 14 mm graze at six speeds without centring the pass',()=>{
  for(const hz of [72,90])for(const seconds of [2.75,1.375,.88,.55,.44,.33]){
    const {s,move,hold}=setup({hz});
    hold(.5);move(.078,0,0,1);hold(.5);
    const q=s.hoop, last=s.aim.clone(), prev=s.pos.clone();
    let miss,inside;
    move(0,0,-.22,seconds,()=>{
      if(side(last,q)<0 && side(s.aim,q)>=0){
        const u=side(last,q)/(side(last,q)-side(s.aim,q));
        miss=last.lerp(s.aim,u).distanceTo(q.center)-q.radius*bore;
      }
      if(passes(prev,s.pos,q))inside=q.radius*bore-q.contact.distanceTo(q.center);
      last.copy(s.aim);prev.copy(s.pos);
    });
    assert.ok(miss>.013 && miss<.015);
    assert.ok(inside>0 && inside<.006 && q.hit>0 && s.centres===0);
    hold(.5);
    assert.ok(s.pos.distanceTo(s.aim)<.0001);
  }
});

test('rim assist lets an early bank skim the exit side without steering into the next gate',()=>{
  for(const hz of [72,90])for(const sign of [-1,1]){
    const {s,tick,move,hold,palm}=setup({hz});
    move(sign*.04,0,0,1);hold(.5);
    const q=s.hoop,prev=s.aim.clone();
    let missed=false;
    for(let i=0;i<hz*.55;i++){
      palm.z-=.2/hz;
      if(i/hz>=.22)palm.x+=sign*.31/hz;
      tick();
      if(side(prev,q)<0 && side(s.aim,q)>=0)missed=!passes(prev,s.aim,q);
      prev.copy(s.aim);
    }
    assert.ok(missed && sign*s.vel.x>0);
    // Gate two is on the left. A matching turn to the right goes wide.
    assert.equal(s.count,sign<0?1:0);
    if(sign<0)assert.ok(q.contact.x<-.9*q.radius);
  }
});

// Feed a measured line past a real opening without the hand filter so
// depth errors can be isolated from errors visible across the screen.
function approachLine(q,axis,error,animate){
  const guide=ringAssist(-.018),offset=new Vector3(),out=new Vector3();
  const aim=q.center.clone().addScaledVector(axis,bore*q.radius+error).addScaledVector(q.normal,-.18);
  const s={aim,pos:aim.clone(),hoop:q,gates:[],time:0,runTime:0,
    runState:animate?'running':'practice',direction:animate?1:-1};
  const tick=(axis=q.normal,step=.006)=>{
    s.time+=.01;
    if(animate)animate(s.runTime=s.time);
    aim.addScaledVector(axis,step);
    guide.apply(s,.01,out);
    offset.subVectors(out,aim);
    assert.ok(Math.abs(offset.dot(q.normal))<1e-9);
    s.pos.copy(out);
    return offset.length();
  };
  for(let i=0;i<25;i++)tick();
  return {tick,offset};
}

test('rim assist allows extra depth error at an angle and leaves clean lines and blocked sectors alone',()=>{
  const space=airspace(1.1,.66), q=space.gates[2];
  const depth=new Vector3(0,0,1).projectOnPlane(q.normal).normalize();
  const lateral=new Vector3().crossVectors(depth,q.normal).normalize();
  assert.ok(approachLine(q,depth,.036).offset.length()>.036);
  assert.equal(approachLine(q,lateral,.036).offset.length(),0);
  assert.equal(approachLine(q,lateral,-.001).offset.length(),0);
  const vane=space.gates.find(q=>q.row.shutter);
  const closed=vane.right.clone().multiplyScalar(Math.cos(vane.angle)).addScaledVector(vane.up,Math.sin(vane.angle));
  assert.equal(approachLine(vane,closed,.013).offset.length(),0);
  assert.ok(approachLine(vane,closed.negate(),.013).offset.length()>.013);
});

test('rim assist anticipates a drift into the flight line only while the lap clock is running',()=>{
  const space=airspace(1.1,.66), q=space.gates.find(q=>q.row.drift);
  assert.ok(approachLine(q,q.up,.012).offset.length()>.012);
  assert.equal(approachLine(q,q.up,.012,space.animate).offset.length(),0);
});

test('rim assist releases smoothly on a stop, a reversal or a sideways exit',()=>{
  const q=airspace(1.1,.66).gates[0];
  for(const motion of [new Vector3(),q.normal.clone().negate(),q.right]){
    const {tick,offset}=approachLine(q,q.right,.017);
    let amount=offset.length();
    assert.ok(amount>.017);
    for(let i=0;i<20;i++){
      const remaining=tick(motion);
      assert.ok(remaining<amount && remaining>.7*amount);
      amount=remaining;
    }
    assert.ok(amount<.0005);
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
