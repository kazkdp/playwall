import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from '@iwsdk/core';
import { createFlight } from '../src/games/sky-noodle/flight.js';
import { airspace, passes, side, start, travel } from '../src/games/sky-noodle/courses.js';
import { makePip } from '../src/games/sky-noodle/pip.js';

function setup({hz=90,width=1.1,height=.66,z=.8,controller=false}={}) {
  const f=createFlight(width,height,()=>.42), s=f.state;
  const palm=new Vector3(-.046,-.056,z-.396);
  const hand={id:'right',hand:true,shape:{palm,normal:{x:0,y:-1,z:0},curl:.87}};
  const source=controller?Object.assign(palm,{id:'left',hand:false,active:false}):hand;
  const tick=(sources=[source],eyeZ=z)=>f.step(1/hz,sources,[],eyeZ);
  const hold=(t,sources=[source])=>{
    for(let i=0;i<Math.ceil(t*hz);i++)tick(sources);
  };
  tick();
  return {tick,hold,s,hz,palm,hand};
}

function fly(g,index,inspect=()=>{}) {
  const {tick,s,palm,hz}=g;
  const q=s.gates[index], v=new Vector3(), prev=new Vector3();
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
  assert.ok(s.pos.x>base.x+.078 && s.pos.x<base.x+.089);
  assert.equal(s.mode,'flight');
});

test('push into the kingdom, hold off-centre, pull into the room and hover without drift',()=>{
  for(const hz of [72,90]){
    const g=setup({hz}),s=g.s;
    for(let i=0;i<hz;i++){ g.palm.z-=.14/hz; g.tick(); }
    g.hold(.72);
    assert.ok(s.pos.z<-.74);
    const deep=s.pos.clone();
    g.hold(5);
    assert.ok(s.pos.distanceTo(deep)<.001);
    for(let i=0;i<2.5*hz;i++){g.palm.z+=.28/(2.5*hz); g.tick();}
    g.hold(.74);
    assert.ok(s.pos.z>.21 && s.pos.z<s.ceiling);
    const near=s.pos.clone();
    g.hold(4);
    assert.ok(s.pos.distanceTo(near)<.001);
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
    assert.ok(travel>.072 && travel<.081);
  }
});

test('a fast swipe has bounded speed and comes to rest without queued motion',()=>{
  for(const hz of [72,90]){
    const {s,palm,tick,hold}=setup({hz});
    const x=palm.x,prev=s.pilot.clone();
    let peak=0;
    for(let i=1;i<=hz;i++){
      palm.x=x+.122*Math.min(1,i/(.26*hz));
      tick();
      peak=Math.max(peak,s.pilot.distanceTo(prev)*hz);
      prev.copy(s.pilot);
    }
    assert.ok(peak>.11 && peak<=.121001);
    const stopped=s.pos.clone();
    hold(1);
    assert.ok(s.pos.distanceTo(stopped)<.001);
  }
});

test('tremor, finger tilt and lost tracking cannot steer or award rings',()=>{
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
  const paused=s.pos.clone();
  g.hold(3,[]);
  assert.ok(s.pos.equals(paused) && s.vel.length()===0);
  assert.equal(s.mode,'hover');
  g.palm.set(.12,-.14,.55);
  g.hold(1);
  assert.ok(s.pos.distanceTo(paused)<.001);
  assert.equal(s.count,0);
  fly(g,0);
});

test('source changes and tracking jumps rebase the pilot without flinging Pip',()=>{
  const g=setup(),s=g.s, origin=s.pos.clone();
  const left={id:'left',x:-.1,y:.04,z:.42,speed:.31};
  g.hold(.4,[left]);
  g.hold(.31,[left,g.hand]);
  assert.equal(s.hand,'right');
  g.palm.x+=.31;
  g.hold(.43);
  assert.ok(s.pos.equals(origin));
  g.hold(.5,[{...left,z:NaN}]);
  assert.equal(s.hand,null);
  g.tick([left]);
  assert.ok(s.pos.equals(origin));
});

test('both hands and controllers can take over from a resting controller without a button',()=>{
  const f=createFlight(1.1,.66),s=f.state;
  const left={id:'left',x:-.12,y:-.085,z:.32};
  const right={...left,id:'right',x:.14,speed:.32};
  f.step(1/90,[left]);
  f.step(1/90,[left,right]);
  assert.equal(s.hand,'right');
  left.hand=true; left.speed=0;
  f.step(1/90,[left,right]);
  assert.equal(s.hand,'left');
  assert.ok(s.pilot.equals(start));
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
    assert.ok(passes(a.addScaledVector(tangent,.85*r),b.addScaledVector(tangent,.85*r),q));
    assert.ok(!passes(a.addScaledVector(tangent,.16*r),b.addScaledVector(tangent,.16*r),q));
  }
});

test('a clean centre crossing registers more precisely than an edge pass and both count once',()=>{
  for(const rise of [-.03,.1]){
    const {s,palm,tick,hold}=setup();
    let hits=0;
    for(let i=0;i<135;i++){
      palm.x-=.06/135; palm.z-=.13/135; palm.y+=rise/135;
      tick();
      if(s.events.includes('ring'))hits++;
    }
    hold(1);
    assert.equal(hits,1);
    assert.equal(s.count,1);
    assert.ok(rise>0?s.struck.precision>.95:s.struck.precision<.1);
  }
});

test('three steeply separated openings per side, clear window edges and room-side rims',()=>{
  const vertical=new Vector3(0,1,0);
  for(const [w,h] of [[.6,.4],[1.1,.66],[2.8,1.8]]) {
    for(const z of [.47,.61,.8,1.27,1.85])for(const x of [-.12,.12]){
      const a=airspace(w,h);
      a.place(x,.22,z);
      const gates=a.gates;
      assert.equal(gates.length,6);
      assert.ok(gates[1].center.z<-.59);
      for(const g of gates) {
        const prev=gates[(g.index+5)%6],next=gates[(g.index+1)%6];
        assert.ok(side(prev.center,g)<0 && side(next.center,g)>0);
        assert.ok(g.center.z<z-.35);
        const r=new Vector3().crossVectors(vertical,g.normal).normalize();
        const up=new Vector3().crossVectors(g.normal,r);
        for(let i=0;i<48;i++) {
          const angle=i*Math.PI/24;
          const p=g.center.clone().addScaledVector(r,g.radius*1.08*Math.cos(angle))
            .addScaledVector(up,g.radius*1.08*Math.sin(angle));
          if(g.index<3){
            assert.ok(p.z<a.glass);
            p.lerp(a.eye,1-(z-a.glass)/(z-p.z));
            assert.ok(Math.abs(p.x)<w*.5-.012 && Math.abs(p.y)<h*.5-.012);
          } else assert.ok(p.z>a.glass);
        }
      }
    }
  }
});

test('the steering volume round-trips through the window across the full depth range',()=>{
  const a=airspace(1.1,.66);
  a.place(.094,.24,.78);
  for(let i=-10;i<=10;i++){
    const p=new Vector3(.67,-.77,i/10).multiply(travel);
    const world=a.toWorld(p,new Vector3());
    const q=a.toPilot(world,new Vector3());
    assert.ok(q.distanceTo(p)<1e-9);
  }
  assert.ok(a.toWorld(new Vector3(0,0,0),new Vector3()).z===a.glass);
});

test('a lean does not tow the course or award a ring, moving too close puts flight on hold',()=>{
  const g=setup(),s=g.s;
  const positions=s.gates.map(q=>q.center.clone());
  g.tick([g.hand],.91);
  assert.ok(s.gates.every((q,i)=>positions[i].equals(q.center)));
  g.tick([g.hand],.53);
  assert.ok(s.gates.every(q=>q.center.z<=s.ceiling));
  assert.equal(s.count,0);
  g.tick([g.hand],.27);
  assert.equal(s.hand,null);
  assert.ok(s.pos.z<=s.ceiling);
  g.tick();
  assert.equal(s.count,0);
});

test('small continuous movements take Pip through all six rings in either direction at 72 and 90 Hz',()=>{
  for(const hz of [72,90])for(const controller of [true,false]){
    for(const [width,height,z] of [[.6,.4,.65],[1.1,.66,.8],[2.8,1.8,1.41]]){
      for(const sign of [1,-1]){
        const g=setup({width,height,z,controller,hz});
        const {s,palm}=g;
        const handStart=palm.clone();
        let depth=0,near=0, excursion=0;
        for(let i=0;i<6;i++){
          fly(g,sign===1?i:5-i,()=>{
            depth=Math.min(depth,s.pos.z);
            near=Math.max(near,s.pos.z);
            excursion=Math.max(excursion,palm.distanceTo(handStart));
            assert.ok(palm.z>.09 && width*.5+.045-palm.x>.22);
            assert.ok(s.pos.z<=s.ceiling);
          });
          assert.equal(s.direction,sign);
        }
        assert.ok(depth<-.75 && near>.15 && excursion<.24);
        assert.equal(s.lap,1);
        assert.equal(s.count,0);
        assert.ok(s.events.length<=1);
        assert.equal(s.mode,'flight');
        fly(g,sign===1?0:5);
        assert.equal(s.count,1);
      }
    }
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

test('the articulated body threads the same portal and remains finite through the entire lap',()=>{
  const g=setup(), group=new Group(), eye=new Vector3(0,.22,.8);
  const update=makePip(group,{});
  let straddles=0, deep=0;
  const length=new Vector3();
  for(let i=0;i<6;i++) fly(g,i,s=>{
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
  assert.ok(f.state.pilot.x>.09 && f.state.pilot.z<-.08);
});

test('the controller recovers from a miss in free flight without an automatic pull towards a gate',()=>{
  const {s,palm,hold,tick}=setup({controller:true});
  palm.x+=.088;
  hold(.5);
  for(let i=0;i<64;i++){palm.z-=.001;tick();}
  hold(.64);
  const parked=s.pos.clone();
  hold(5);
  assert.ok(s.pos.distanceTo(parked)<.001);
  assert.equal(s.count,0);
  assert.equal(s.hoop.index,0);
  assert.ok(s.hint>.95);
});
