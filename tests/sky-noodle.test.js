import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNT, course, createFlight, TAU, ease } from '../src/games/sky-noodle/flight.js';

const palm = (x=.08,y=-.06,z=.29,ny=0,id='right') => ({
  id, hand:true, shape:{ curl:.1, palm:{x,y,z}, normal:{x:0,y:ny,z:Math.sqrt(1-ny*ny)} },
});
const controller = (active=false,id='right') => ({ id, hand:false, active, x:.12, y:-.04, z:.32 });
const hold = (game,hands,duration,touches=[],hz=90) => {
  for(let i=0;i<Math.round(duration*hz);i++) game.step(1/hz,hands,touches);
  return game.state;
};
const aim = s => palm(s.x/1.25,(s.y-.057)/1.22,.31);

test('a moving open palm has a lagged follower, a fist and invalid or lost tracking cannot progress',()=>{
  const f = createFlight(1.1,.66);
  const closed = palm(); closed.shape.curl = .94;
  hold(f,[closed,palm(NaN),{hand:true,id:'none'}],1);
  assert.equal(f.state.mode,'idle');
  const hand = palm(.18,-.16);
  const s = hold(f,[hand],.6), x = s.pos.x;
  hand.shape.palm.x = -.18;
  f.step(1/90,[hand]);
  assert.ok(s.pos.x>x-.02);
  hold(f,[hand],.48);
  assert.ok(s.pos.x<-.15);
  hold(f,[],.7);
  assert.equal(s.mode,'idle');
  assert.equal(s.hand,null);
  assert.equal(s.count,0);
  assert.ok(s.pos.z<0);
});

test('a palm supports Pip, gentle strokes close the eyes and lifting off resumes steering',()=>{
  const f = createFlight(1.1,.66), hand=palm(.1,-.06,.29,1);
  const s = hold(f,[hand],1.4);
  assert.equal(s.mode,'perch');
  assert.ok(Math.abs(s.pos.z-.28)<.015);
  const finger = {id:'left',x:s.pos.x,y:s.pos.y+.035,d:s.pos.z,speed:.14};
  hold(f,[hand],.25,[finger]);
  assert.ok(s.blink>.95 && s.joy>.5);
  hand.shape.normal.y = 0;
  hold(f,[hand],1.22);
  assert.equal(s.mode,'follow');
  assert.equal(s.count,0);
});

test('a controller trigger can invite a landing and release again',()=>{
  const f = createFlight(1.1,.66);
  assert.equal(hold(f,[controller()],1).mode,'follow');
  assert.equal(hold(f,[controller(true)],1).mode,'perch');
  assert.equal(hold(f,[controller()],.36).mode,'follow');
});

test('a circle earns one loop in either direction, tremor does not',()=>{
  for(const sign of [-1,1]) {
    const f = createFlight(1.1,.66);
    let loops = 0;
    for(let i=0;i<145;i++) {
      const a = sign*i*TAU/126;
      const hand = palm(.12+.102*Math.cos(a),-.061+.102*Math.sin(a));
      if(f.step(1/90,[hand]).events.includes('loop')) loops++;
    }
    assert.equal(loops,1);
    for(let i=0;i<360;i++) {
      assert.ok(!f.step(1/90,[palm(.08+.006*Math.sin(i))]).events.includes('loop'));
    }
  }
});

test('two open hands invite a weave, losing one leaves a playable single guide',()=>{
  const f = createFlight(1.1,.66);
  const a = palm(.1), b = palm(-.18,.02,.34,0,'left');
  assert.equal(hold(f,[a,b],.5).mode,'weave');
  assert.equal(hold(f,[b],.5).mode,'follow');
  assert.equal(f.state.hand,'left');
});

test('a missed hoop persists, tracking loss during approach cancels the pass',()=>{
  const f = createFlight(1.1,.66);
  const s = hold(f,[palm(.14)],3.7);
  assert.equal(s.count,0);
  for(let i=0;i<45 && s.mode!=='thread';i++) f.step(1/90,[aim(s)]);
  assert.equal(s.mode,'thread');
  hold(f,[],1.4);
  assert.equal(s.count,0);
  hold(f,[aim(s)],1.2);
  assert.equal(s.count,1);
});

test('all routes leave space for the rim, keep steering within reach and avoid the pull ring',()=>{
  for(const [w,h] of [[.6,.4],[.6,1.8],[2.8,.4],[1.1,.66],[2.8,1.8]]) {
    for(let round=0;round<8;round++) for(const q of course(w,h,round)) {
      assert.ok(Math.abs(q.x)+1.2*q.radius<w/2);
      assert.ok(Math.abs(q.y)+1.2*q.radius<h/2);
      assert.ok(Math.hypot(q.x/1.25,(q.y-.057)/1.22)<.36);
      assert.ok(q.x/1.25<w/2+.045-.22-.019);
    }
  }
});

test('the nearest allowed depth follows the viewer, even after an abrupt head movement',()=>{
  const f = createFlight(1.1,.66);
  for(let i=0;i<240;i++) {
    const z = i<100 ? 1.6 : .49;
    const s = f.step(1/90,[palm(.12,.05,.78)],[],z);
    assert.ok(s.pos.z<=z-.35+.0001);
    assert.ok(s.hoop.z<=z-.35+.0001);
  }
});

test('seven actual passes, festival, patient return, one sneeze, new routes at 72 and 90 Hz',()=>{
  for(const hz of [72,90]) {
    const f = createFlight(hz===72?.6:1.1,hz===72?.4:.66,()=>.09);
    const s = f.state;
    for(let round=0;round<4;round++) {
      const before = s.x;
      for(let i=0;i<COUNT;i++) {
        const q = s.hoop;
        let approach = false;
        for(let j=0;j<hz*3 && s.count===i;j++) {
          f.step(1/hz,[aim(s)]);
          if(s.mode==='thread' && s.pos.z<q.z) approach=true;
        }
        assert.ok(approach);
        assert.equal(s.count,i+1);
        assert.ok(s.pos.z>=q.z && Math.hypot(s.pos.x-q.x,s.pos.y-q.y)<q.radius);
      }
      assert.equal(s.mode,'festival');
      hold(f,[],2,[],hz);
      assert.ok(s.size>1.8 && s.growth>6.9);
      hold(f,[],6,[],hz);
      assert.equal(s.mode,'return');
      assert.ok(s.size<.8 && s.growth<.1);
      let sneezes = 0;
      for(let j=0;j<hz*5 && s.round===round;j++) {
        if(f.step(1/hz,[palm(.1,-.06,.31,1)]).events.includes('sneeze')) sneezes++;
      }
      assert.equal(sneezes,1);
      assert.equal(s.round,round+1);
      assert.equal(s.sky,(round+1)%4);
      assert.equal(s.count,0);
      assert.notEqual(s.x,before);
    }
  }
});

test('a moving controller takes over from a resting one without a trigger press',()=>{
  const f = createFlight(1.1,.66), left=controller(false,'left'), right=controller();
  left.x=-.1;
  hold(f,[left,right],.35);
  right.speed=.24;
  assert.equal(hold(f,[left,right],.2).hand,'right');
  right.speed=0;
  assert.equal(hold(f,[left,right],.24).hand,'right');
});

test('offering two palms after perching starts a weave and retains earned segments',()=>{
  const f = createFlight(1.1,.66);
  hold(f,[aim(f.state)],1);
  const hand=palm(.09,-.12,.27,1);
  const s = hold(f,[hand],1.45);
  assert.equal(s.mode,'perch');
  assert.ok(s.growth>.99);
  assert.equal(hold(f,[hand,palm(-.175,-.14,.29,1,'left')],1).mode,'weave');
});

test('a hand beside the face or turned downward cannot finish a landing',()=>{
  const f=createFlight(1.1,.66);
  for(let i=0;i<900 && f.state.count<COUNT;i++) f.step(1/90,[aim(f.state)]);
  const s = hold(f,[palm(.1,0,.61,1)],9);
  assert.equal(s.mode,'return');
  hold(f,[palm(.1,0,.31,0)],3);
  assert.equal(s.mode,'return');
  hold(f,[palm(.1,0,.31,1)],.8);
  assert.equal(s.mode,'sniff');
  hold(f,[],.3);
  assert.equal(s.mode,'return');
  assert.equal(s.round,0);
});

test('the spine stays finite, length constrained and smoothly bent through reversals',async()=>{
  const { Group, Vector3 } = await import('@iwsdk/core');
  const { makePip } = await import('../src/games/sky-noodle/pip.js');
  const group=new Group(), pip=makePip(group,{}), eye=new Vector3(0,.24,.82);
  const f = createFlight(1.1,.66);
  const a = new Vector3(), b = new Vector3();
  let maxAngle=0;
  for(let i=0;i<680;i++){
    const s = f.state;
    const input = s.count<2 ? aim(s) : palm(i%80<40 ? .22 : -.13, .12*Math.sin(i*.042),.34);
    f.step(1/90,[input],[],eye.z);
    const spine = pip(s,1/90,eye);
    const tuck = ease(Math.max(s.sleepy, s.cuddle, s.shy));
    const ds = ((.64+.239*s.growth)*(1-tuck)+.41*tuck)/(spine.length-1);
    for(let j=1;j<spine.length;j++){
      a.subVectors(spine[j],spine[j-1]);
      assert.ok(Math.abs(a.length()-ds)<.0001);
      if (j>1) maxAngle = Math.max(maxAngle,b.angleTo(a));
      b.copy(a);
    }
  }
  assert.ok(maxAngle < .36, 'the spine must not fold over on itself');
  group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
});

test('the first meeting wakes from a nap, a hidden hand sparks a search and a reappearance a hop',()=>{
  const f=createFlight(1.1,.66), s=hold(f,[],1.7);
  assert.ok(s.sleepy>.95 && s.pos.z<0);
  hold(f,[],1.7);
  assert.ok(s.sleepy<.1 && s.opening===1);
  hold(f,[palm()],.8);
  hold(f,[],.62);
  assert.ok(s.search>.65);
  assert.ok(f.step(1/90,[palm()]).events.includes('peek'));
  assert.ok(s.surprise>.9);
});

test('bringing two palms together after a weave leads to a nap and wakes on release',()=>{
  const f=createFlight(1.1,.66), a=palm(.051,-.1,.27,1), b=palm(-.18,-.1,.27,1,'left');
  const s=hold(f,[a,b],.7);
  assert.equal(s.mode,'weave');
  b.shape.palm.x=-.051;
  hold(f,[a,b],6.7);
  assert.ok(s.cuddle>.95 && s.sleepy>.9);
  assert.ok(Math.abs(s.pos.x)<.005);
  a.shape.normal.y=0;
  hold(f,[a],1);
  assert.equal(s.mode,'follow');
  assert.ok(s.sleepy<.05 && s.cuddle<.05);
});

test('a wave, finger flexes and a traced heart do not steal one another’s gestures',()=>{
  for(const hz of [20,72,90]) for(const kind of ['wave','wiggle','heart']) {
    const f=createFlight(1.1,.66), seen=[];
    for(let i=0;i<hz*2.5;i++){
      const a=Math.min(1,i/(hz*2.2))*TAU;
      const h=palm(.094,-.054);
      if(kind==='wave') h.shape.palm.x+=.104*Math.sin(a*2.7);
      if(kind==='wiggle') h.shape.fingers=[.2+.19*Math.cos(a*9),0,0,0];
      if(kind==='heart'){
        h.shape.palm.x+=.122*Math.sin(a)**3;
        h.shape.palm.y+=.008*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a));
      }
      seen.push(...f.step(1/hz,[h]).events.filter(name=>['loop','wave','wiggle','heart','dance'].includes(name)));
    }
    assert.deepEqual(seen,[kind]);
    assert.equal(f.state.count,0);
  }
});

test('a figure eight is replayed at a safe scale and interrupted by tracking loss',()=>{
  for(const lost of [true,false]){
    const f=createFlight(1.1,.66);
    for(let i=0;i<252;i++){
      const t=Math.min(1,i/198)*TAU;
      f.step(1/90,[palm(.094+.124*Math.sin(t),-.054+.099*Math.sin(2*t))]);
    }
    assert.equal(f.state.mode,'dance');
    if(lost) {
      hold(f,[],.04); hold(f,[palm()],1);
      assert.equal(f.state.mode,'follow');
    } else {
      let min=Infinity,max=-Infinity;
      for(let j=0;j<315;j++){
        const s=f.step(1/90,[palm(.094,-.054)]);
        min=Math.min(min,s.pos.x); max=Math.max(max,s.pos.x);
        assert.ok(s.pos.z<=s.ceiling && Math.abs(s.pos.y)<.19);
      }
      assert.ok(min<-.08 && max>.08);
      assert.equal(f.state.mode,'follow');
    }
  }
});

test('twin choices are reachable on both sides of every route and affect the remaining path',()=>{
  for(const w of [.6,1.1,2.8]) for(const h of [.4,.66,1.8]) for(let round=0;round<12;round++) {
    const path=course(w,h,round);
    assert.equal(new Set(path.map(q=>q.kind)).size,7);
    const q=path.find(q=>q.alt);
    assert.ok(Math.abs(q.alt.x-q.x)>2.2*q.radius);
    for (const hoop of [q,q.alt]) {
      assert.ok(Math.abs(hoop.x)+1.2*hoop.radius<w/2);
      assert.ok(Math.abs(hoop.y)+1.2*hoop.radius<h/2);
      assert.ok(hoop.x/1.25<w/2+.045-.22-.019);
    }
  }
  const ys=[];
  for(const fork of [1,-1]) {
    const f=createFlight(.6,.4);
    for(let j=0;j<600 && f.state.count<4;j++){
      const q=f.state.hoop;
      f.step(1/90,[aim(fork<0 && q.alt?q.alt:q)]);
    }
    assert.equal(f.state.fork,fork);
    ys.push(f.state.y);
  }
  assert.notEqual(ys[0],0);
  assert.equal(ys[0],-ys[1]);
});

test('every royal dance grows behind the pane and returns once, including the rare bubble',()=>{
  const f=createFlight(1.1,.66,()=>f.state.round===4 ? .01 : .55);
  const s=f.state;
  for(const finale of ['gold','heart','spirits','aurora','bubble']) {
    const seen=[];
    for(let i=0;i<1100 && s.count<COUNT;i++) f.step(1/72,[aim(s)]);
    assert.equal(s.mode,'festival');
    assert.equal(s.finale,finale);
    let peak=0;
    for(let j=0;j<650 && s.mode==='festival';j++) {
      f.step(1/72,[]);
      if(s.regal>.8)assert.ok(s.pos.z<-.45);
      peak=Math.max(peak,s.size);
      seen.push(...s.events);
    }
    assert.ok(peak>3.7);
    for(const name of ['coronation','scatter','gather'])assert.equal(seen.filter(v=>v===name).length,1);
    assert.equal(seen.includes('pop'),finale==='bubble');
    assert.equal(s.mode,'return');
    hold(f,[palm(.08,-.06,.27,1)],4.8,[],72);
    assert.equal(s.mode,'perch');
    assert.equal(s.count,0);
  }
});

test('a palm interrupts both a butterfly chase and a stolen bell without losing progress',()=>{
  for(const choice of [.13,.63]) {
    const f=createFlight(1.1,.66,()=>choice);
    const s=hold(f,[aim(f.state)],1.3);
    assert.equal(s.count,1);
    hold(f,[],6.84);
    assert.equal(s.mode,'chase');
    assert.equal(s.bell,choice<.46);
    if(s.bell) assert.ok(s.carried>.95);
    const hand=palm(.051,-.102,.31);
    f.step(1/90,[hand]);
    assert.equal(s.mode,'follow');
    assert.equal(s.count,1);
    hold(f,[hand],2.6);
    assert.equal(s.prizeSize,0);
    assert.equal(s.mode,'follow');
  }
});

test('a circle can begin after a long quiet pause without timing the gesture',()=>{
  for(const wait of [2.91,3.73,4.32,7.25,9.62]) {
    const f=createFlight(1.1,.66,()=>.63);
    hold(f,[palm(.205,-.061)],wait);
    let loops=0;
    for(let i=0;i<168;i++) {
      const a=Math.min(1,i/144)*TAU;
      const s=f.step(1/90,[palm(.1+.105*Math.cos(a),-.061+.105*Math.sin(a))]);
      if(s.events.includes('loop'))loops++;
    }
    assert.equal(loops,1,'pause of '+wait+'s');
  }
});

test('a palm-up sweep takes off and a circle across the hoop stays a drawing',()=>{
  for(const hz of [72,90]) for(const up of [0,1]) for(const seconds of [1.25,1.6,1.9,2.2,2.6,3.2]){
    for(const [x,r] of [[0,.118],[-.108,.128],[0,.16]]) {
      const f=createFlight(1.1,.66), seen=[];
      hold(f,[palm(x+r,-.05,.31,up)],1,[],hz);
      if(up)assert.equal(f.state.mode,'perch');
      for(let i=0;i<hz*(seconds+1);i++) {
        const a=Math.min(1,i/(hz*seconds))*TAU;
        const s=f.step(1/hz,[palm(x+r*Math.cos(a),-.05+r*Math.sin(a),.31,up)]);
        if(s.events.includes('loop')) seen.push('loop');
        assert.equal(s.count,0);
      }
      assert.deepEqual(seen,['loop']);
    }
  }
});

test('fresh visits rotate openings and both twin previews lead to their advertised kingdoms',async()=>{
  const {nextVisit}=await import('../src/games/sky-noodle/flight.js');
  const skies=new Set(), layouts=new Set();
  for(let n=0;n<12;n++){
    const visit=nextVisit();
    for(const alt of [false,true]){
      const f=createFlight(1.1,.66,()=>.53,visit),s=f.state;
      const start=s.sky;
      if(n<4)skies.add(start);
      layouts.add(JSON.stringify(course(1.1,.66,s.route).map(q=>[q.x,q.y])));
      let destination=-1;
      for(let i=0;i<1400 && s.round===0;i++){
        const q=alt && s.hoop?.alt?s.hoop.alt:s.hoop;
        if(q?.kind==='twin'){
          assert.notEqual(s.hoop.destination,s.hoop.alt.destination);
          destination=q.destination;
        }
        const hand=q?aim(q):palm(.1,-.08,.31,1);
        f.step(1/72,[hand]);
      }
      assert.equal(s.round,1);
      assert.notEqual(start,destination);
      assert.equal(s.sky,destination);
      for(let j=0;j<95 && !s.count;j++) f.step(1/72,[palm(s.x/1.25,(s.y-.057)/1.22,.31,1)]);
      assert.equal(s.count,1,'a level palm can leave the sneeze perch and fly again');
    }
  }
  assert.equal(skies.size,4);
  assert.equal(layouts.size,12);
});

test('free play can finish every kingdom challenge, answer Pip, receive a gift and pop the bubble without scoring',()=>{
  for(const [w,h] of [[.6,.4],[1.1,.66]])for(let visit=0;visit<12;visit++){
    const f=createFlight(w,h,()=>.57,visit),s=f.state,seen=new Set();
    let x=.055,y=-.067;
    for(let j=0;j<90*58;j++){
      const p=s.play, u=p.age, a=Math.min(TAU,Math.max(0,u-2)*Math.PI);
      let tx=.055,ty=-.067;
      if(['stars','catch','bubbles','blossoms'].includes(p.kind)) {
        tx=p.target.x/1.25; ty=(p.target.y-.057)/1.22;
        assert.ok(tx<=w*.5+.045-.22-.019,'allow space for the pull ring');
      }
      if(p.kind==='copy') {
        tx=.12*Math.cos(a); ty=-.061+.12*Math.sin(a);
      }
      if(p.kind==='paint') {
        tx=.118*Math.sin(3*u); ty=-.05+.088*Math.sin(6*u);
      }
      const dx=tx-x,dy=ty-y, gain=Math.min(.08,.005/Math.hypot(dx,dy));
      x+=dx*gain; y+=dy*gain;
      f.step(1/90,[palm(x,y,.31,p.kind==='gift'&&u>2?1:0)]);
      for(const event of s.events)seen.add(event);
      if(s.events.includes('gift')) {
        assert.equal(s.mode,'perch');
        assert.equal(p.handover,1);
      }
      if(s.events.includes('wonder')) assert.equal(p.weather,s.sky);
    }
    for(const event of ['wonder','reply','offer','gift','pop'])assert.ok(seen.has(event),visit+' missing '+event);
    assert.equal(s.count,0);
  }
});

test('ignoring an invitation has no penalty, loss cancels it and an intentional pass takes priority',()=>{
  const f=createFlight(1.1,.66), s=hold(f,[palm()],6.2);
  assert.equal(s.play.kind,'catch');
  hold(f,[palm()],15);
  assert.equal(s.count,0);
  assert.equal(s.play.kind,'');
  // A passing guardian or another discovery can delay the next invitation.
  for(let j=0;j<90*13 && !s.play.kind;j++) f.step(1/90,[palm()]);
  assert.equal(s.play.kind,'copy');
  hold(f,[],2.83);
  assert.ok(s.play.goodbye>.8);
  assert.equal(s.play.kind,'');
  hold(f,[palm()],8.5);
  assert.equal(s.play.goodbye,0);
  assert.ok(s.play.kind);
  hold(f,[aim(s)],1.28);
  assert.equal(s.count,1);
  assert.equal(s.play.kind,'');
});

test('the crown pauses for eye contact, then dives under the clouds before the giant returns',()=>{
  for(const surprise of [true,false]) {
    const f=createFlight(.6,.4,()=>surprise ? .18 : .54), s=f.state;
    const beats=[];
    let hidden=false;
    for(let i=0;i<1650 && !s.round;i++) {
      f.step(1/72,[s.hoop?aim(s):palm(.08,-.06,.31,1)]);
      for(const event of s.events) {
        if(['hush','coronation','scatter','gather','sneeze','tiny'].includes(event))beats.push(event);
      }
      if(s.mode==='festival' && s.phase>.29 && s.phase<.45)assert.ok(s.beat>.98 && s.regal===0);
      if(s.plunge>.96 && s.pos.z<-.55 && s.opacity<.05)hidden=true;
    }
    assert.ok(hidden);
    assert.deepEqual(beats,['hush','coronation','scatter','gather','sneeze',...(surprise?['tiny']:[])]);
    assert.equal(s.round,1);
  }
});
