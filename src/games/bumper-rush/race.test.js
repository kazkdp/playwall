import test from 'node:test';
import assert from 'node:assert/strict';
import { fitWheel, settleFit, steering, TILT } from './steering.js';
import { course, ITEMS, HAZARDS } from './course.js';
import { clearance } from './obstacles.js';
import { CHARGE, GUARD, LIMIT, race } from './race.js';

const fit = fitWheel(1.1,.66,.24,-.018);
const dt = 1/90;
function palm(id, angle, curl = .45) {
  const r = id==='left' ? -fit.radius : fit.radius;
  const y = fit.y + r*Math.sin(angle)*Math.cos(TILT);
  const z = fit.z - r*Math.sin(angle)*Math.sin(TILT);
  return { id, hand: true, shape: { curl, palm: { x:r*Math.cos(angle),y,z } } };
}

test('rim accepts tracked hands, ignores controllers, distant and invalid poses', () => {
  const w = steering(fit), h = palm('right',0,0);
  w.update(dt,[{...h, hand:false, active:true}]);
  assert.equal(w.touch,false);
  w.update(dt,[h]);
  assert.ok(w.touch && !w.held);
  h.shape.palm.z += .25;
  h.active = true;
  w.update(dt,[h]);
  assert.ok(!w.touch && !w.held);
  h.shape.palm.z = NaN;
  w.update(dt,[h]);
  assert.ok(!w.held && Number.isFinite(w.drive));
});

test('two hands, tracking loss across the angle seam, pinch re-grab, lock and release', () => {
  const w = steering(fit);
  const hands = a => [palm('right',a),palm('left',a)];
  w.update(dt,hands(0));
  for (let i=1;i<=40;i++) w.update(dt,hands(-i*.02));
  assert.ok(w.drive>.44 && w.held===3);
  const before = w.drive;
  w.update(dt,[palm('left',-.8)]);
  assert.ok(w.held===1 && Math.abs(w.drive-before)<.025);
  for (let i=1;i<=100;i++) w.update(dt,[palm('left',-.8+i*.027)]);
  assert.ok(w.drive < -.97 && w.drive >= -1);
  const h = palm('right',0,0);
  h.shape.pinch = .8;
  w.update(dt,[h]);
  assert.ok(w.held===2 && w.drive < -.97);
  for (let i=0;i<100;i++) w.update(dt,[palm("right",0,0)]);
  assert.ok(!w.held && Math.abs(w.drive)<.005);
});

test('wheel and rim stay in front of the wall and away from the home ring', () => {
  for (const width of [.66,1.1,2]) {
    const f = fitWheel(width,width*.6,.24,-.018);
    assert.ok(f.z-f.radius*Math.sin(TILT) > .1);
    assert.ok(width/2+.045-f.radius > .22);
    assert.ok(Math.abs(.24-f.y-.34)<1e-6);
  }
});

function run(s, strategy, hz=72, press=false) {
  const driver = { touch:true, drive:0 };
  let elapsed = 0;
  for (let i=0;i<155*hz;i++) {
    const car=s.cars[0], row=s.rows[car.next];
    driver.drive=car.next<s.count ? strategy(row,car.next)/LIMIT : 0;
    driver.fire=press && !!s.item;
    // Avoid wasting the stored boost while a strip is still accelerating the car.
    driver.boost=press && s.charge===1 && car.boost===0;
    s.update(1/hz,driver);
    if (s.phase==='finish') return elapsed;
    if (s.phase==='racing') elapsed+=1/hz;
    for (const c of s.cars) assert.ok(Math.abs(c.x)<=LIMIT && Number.isFinite(c.d));
  }
  assert.fail('race never finished');
}

test('idle until contact, countdown, spin and boost consequences, loss and clean retry', () => {
  const events=[], s=race(key=>events.push(key));
  const idle = {touch:false,drive:0};
  s.update(1,idle);
  assert.equal(s.phase,'grid');
  assert.deepEqual(events,[]);
  run(s,()=>0);
  assert.deepEqual(events.slice(0,3),['beep','beep','go']);
  assert.ok(events.includes('barrel') && events.includes('boost'));
  assert.equal(events.at(-1),'lose');
  assert.ok(s.hits>=2 && s.rank>1);
  s.update(2.25,idle);
  assert.equal(s.phase,'grid');
  assert.equal(s.trophies+s.spin+s.hits+s.boosts+s.heat+s.cars[0].d,0);
  assert.equal(s.light,-1);
});

test('clean lines win three increasingly fast heats and repeat Champion at different frame rates', () => {
  for (const hz of [36,72,90]) {
    const events=[], s=race(key=>events.push(key));
    let previous=0;
    for (let heat=0;heat<5;heat++) {
      events.length=0;
      assert.equal(s.heat,Math.min(heat,3));
      assert.ok(heat>3 || s.speed>previous);
      previous=s.speed;
      const elapsed = run(s,r=>r.pad,hz,true);
      assert.ok(elapsed>=88 && elapsed<=106);
      assert.equal(s.sector,2);
      assert.equal(events.filter(e=>e==='checkpoint').length,2);
      assert.equal(s.pickups,12);
      assert.equal(s.jumps,7);
      assert.equal(s.hits,0);
      assert.equal(s.boosts,23);
      assert.equal(s.rank,1);
      assert.equal(s.trophies,Math.min(heat+1,3));
      assert.equal(events.at(-1),'win');
      s.update(2.2,{touch:false,drive:0});
    }
    assert.ok(events.includes('rub'));
  }
});

test('standing refit follows height and depth between races and ignores jitter and invalid samples', () => {
  for (const width of [.66,1.1,2]) {
    const f=fitWheel(width,width*.6,.1,-.018,.74);
    for (let i=0;i<90;i++) settleFit(f,{y:.36,z:.936},dt);
    assert.ok(Math.abs(f.y-(.36-.34))<.019);
    assert.ok(Math.abs(f.center-(.36-.075))<.019);
    assert.ok(Math.abs(f.z-(.936-.4))<.019);
    const snapshot={...f};
    settleFit(f,{y:f.y+.35,z:f.z+.39},dt);
    settleFit(f,{y:NaN,z:Infinity},dt);
    assert.deepEqual(f,snapshot);
    // The top of the wheel should be below the sightline to the rear grid row.
    const angle=(drop,distance)=>Math.atan2(drop,distance);
    const rim=angle(.34-f.radius*Math.cos(TILT)-.024,.936-f.z+f.radius*Math.sin(TILT));
    const road=angle(.075+.233*f.scale,.936-f.glass+.258*f.scale);
    assert.ok(rim>road);
  }
});

test('minor wheel noise stays centred and a 53-degree turn reaches the outside lane', () => {
  const w=steering(fit);
  w.update(dt,[palm('left',0)]);
  for (let i=0;i<30;i++) w.update(dt,[palm('left',.035)]);
  assert.equal(Math.abs(w.drive),0);
  for (let i=0;i<45;i++) w.update(dt,[palm('left',.925)]);
  assert.ok(Math.abs(w.drive*LIMIT+1)<.02);
});

test('tracking loss freezes race, charges and inputs until a hand returns', () => {
  const s=race(()=>{});
  s.update(dt,{touch:true,drive:0});
  s.update(2,{tracked:false,drive:0});
  assert.equal(s.phase,'countdown');
  s.update(1.5,{tracked:true,drive:0});
  assert.equal(s.phase,'racing');
  s.charge=1; s.item='zap';
  const d=s.cars[0].d;
  s.update(.5,{tracked:false,drive:1,boost:true,fire:true});
  assert.equal(s.cars[0].d,d);
  assert.ok(s.charge===1 && s.item==='zap');
  s.update(dt,{tracked:true,drive:0});
  assert.ok(s.cars[0].d>d);
});

test('a held token survives other pickups until used, independent of the engine meter', () => {
  const events=[], s=race(e=>events.push(e));
  assert.equal(s.cars.length,6);
  assert.equal(s.rank,4);
  const wheel={touch:true,drive:0};
  for (let i=0;i<20*90 && s.cars[0].next<4;i++) {
    wheel.drive=s.rows[s.cars[0].next].pad/LIMIT;
    s.update(dt,wheel);
  }
  assert.equal(s.cars[0].next,4);
  assert.equal(s.item,'zap');
  assert.equal(s.pickups,1);
  s.update(dt,{...wheel,fire:true});
  assert.ok(!s.item && s.victim>0);
  s.update(dt,{...wheel,fire:true});
  assert.equal(events.filter(e=>e==='zap').length,1);
  run(s,r=>r.pad);
  assert.equal(s.item,'pulse');
  assert.equal(s.charge,1);
  s.update(2.2,{touch:false,drive:0});
  assert.ok(!s.charge && !s.item && !s.victim && !s.shot);
});

test('wheel boost needs charge, recovers through driving, and never spends a token', () => {
  const s=race(()=>{});
  s.phase='racing';
  s.item='guard';
  s.update(dt,{drive:0,boost:true});
  assert.equal(s.cars[0].boost,0);
  s.update(CHARGE,{drive:0});
  assert.equal(s.charge,1);
  s.update(dt,{drive:0,boost:true});
  assert.ok(s.cars[0].boost>1 && s.charge<.01);
  assert.equal(s.item,'guard');
});

test('zap locks to the closest rival ahead or behind and wears off', () => {
  for (const sign of [-1,1]) {
    const s=race(()=>{});
    s.phase='racing';
    s.item='zap';
    s.cars[2].d=.18*sign;
    s.update(dt,{drive:0});
    assert.equal(s.target,2);
    s.update(dt,{drive:0,fire:true});
    assert.ok(s.cars[2].stun>0 && !s.item);
    assert.equal(s.cars.filter(c=>c.stun>0).length,1);
    s.update(1,{drive:0});
    assert.equal(s.cars[2].stun,0);
  }
});

test('contact pushes both cars apart, rebounds once and stays within rails', () => {
  for (const side of [-1,1]) {
    let hits=0;
    const s=race(e=>{if(e==='rub')hits++;});
    s.phase='racing';
    const [p,b]=s.cars;
    b.x=b.aim=.48*side;
    b.d=0;
    s.update(dt,{drive:0});
    assert.ok(b.kick*side>0 && p.kick*side<0 && b.bounce && p.bounce);
    assert.ok(Math.abs(b.kick)>Math.abs(p.kick));
    b.x=b.aim=.45*side;
    b.d=p.d;
    s.update(dt,{drive:0});
    assert.equal(hits,1);
    s.update(.47,{drive:0});
    assert.ok(!p.bounce && !b.bounce && Math.abs(b.x)<=LIMIT);
  }
});

test('every heat and mirror has readable gaps, distinct hazards and just two barrels', () => {
  for (let heat=0;heat<=3;heat++) for (let lap=0;lap<6;lap++) {
    const {rows,gates}=course(heat,lap);
    assert.equal(rows.filter(r=>r.hazard==='barrel').length,2);
    for (const h of HAZARDS) assert.ok(rows.some(r=>r.hazard===h));
    for (const item of ITEMS) assert.equal(rows.filter(r=>r.reward===item).length,4);
    for (const [i,r] of rows.entries()) {
      assert.ok(r.d>0 && r.d<gates[2]);
      if (i) assert.ok(r.d-rows[i-1].d>=2);
      assert.ok(gates.every(d=>Math.abs(d-r.d)>1.5));
      assert.ok(Math.abs(r.pad)<=1 && r.pad!==r.blocked);
      assert.ok([0,1,2,4].includes(r.mask));
      // Outside of a full-sized car clears both rail and obstacle on the best line.
      const halfWidth=r.reward==='ramp' ? .109 : .082;
      assert.ok(Math.abs(r.pad)*.235+halfWidth < .355);
      if (r.hazard) assert.ok(Math.abs(r.pad-r.blocked)*.235 > halfWidth+.102);
    }
  }
});

function approach(hazard) {
  const s=race(()=>{});
  s.phase='racing';
  const i=s.rows.findIndex(r=>r.hazard===hazard), r=s.rows[i];
  for (const [n,c] of s.cars.entries()) {
    c.next=i;
    c.x=c.aim=r.blocked;
    c.d=r.d-.001-n*.4;
    c.speed=.86;
  }
  // Approach on the dangerous beat of each moving obstacle.
  if (hazard==='ball') s.age=(Math.ceil(r.d)-r.d)/1.03;
  if (hazard==='puncher' || hazard==='hammer') s.age=(Math.ceil(r.d/(Math.PI*2))*Math.PI*2-r.d)/4.6;
  return s;
}

test('guard absorbs one obstacle and expires, gum sticks, gloves deflect, cones brake and barrels spin', () => {
  for (const hazard of HAZARDS) {
    for (const guard of [true,false]) {
      const s=approach(hazard), p=s.cars[0], row=s.rows[p.next];
      s.item=guard?'guard':null;
      s.update(dt,{drive:p.x/LIMIT,fire:true});
      assert.ok(row.hit);
      assert.equal(s.hits,guard?0:1);
      assert.ok(!s.item && !s.guard);
      if (guard) assert.ok(!s.spin && !s.gum && !p.kick && p.speed>.8);
      else if (hazard==='barrel') assert.ok(s.spin>0);
      else if (['glove','puncher','hammer'].includes(hazard)) assert.ok(p.kick*row.blocked<0);
      else if (hazard==='ball') assert.ok(p.speed<.4);
      else if (hazard==='cones') assert.ok(p.speed<.2);
      else assert.ok(s.gum>0);
    }
  }
  const s=race(()=>{});
  s.phase='racing';
  s.item='guard';
  s.update(dt,{fire:true,drive:0});
  assert.ok(s.guard>0);
  s.update(GUARD+.01,{drive:-1/LIMIT});
  assert.equal(s.guard,0);
});

test('pulse spends one token and pushes nearby cars to either side, leaving distant rivals alone', () => {
  const s=race(()=>{});
  s.phase='racing';
  s.item='pulse';
  s.cars[2].d=1.22;
  s.update(dt,{drive:0,fire:true});
  assert.ok(s.pulse>0 && !s.item);
  assert.ok(s.cars[1].kick<0 && s.cars[3].kick>0);
  assert.equal(s.cars[2].kick,0);
});

test('ramp airtime clears a rival and returns to normal contact on landing', () => {
  const s=race(()=>{});
  s.phase='racing';
  const [p,b]=s.cars;
  p.next=s.rows.findIndex(r=>r.reward==='ramp');
  p.d=s.rows[p.next].d-.39;
  p.speed=1;
  p.x=s.rows[p.next].pad;
  s.update(.82,{drive:p.x/LIMIT});
  assert.ok(p.jump>0 && p.boost>0);
  b.x=b.aim=p.x;
  b.d=p.d;
  b.next=p.next;
  s.update(dt,{drive:p.x/LIMIT});
  assert.equal(b.bounce,0);
  s.update(.45,{drive:p.x/LIMIT});
  assert.ok(!p.jump && b.bounce>0);
});

test('cars climb the deck before takeoff, clear a full helmet, then land once at each ramp', () => {
  for (const hz of [36,72,90]) {
    let landings=0, takeoffs=0, crest=0, apex=0;
    const s=race(e=>{ if(e==='land') landings++; });
    const p=s.cars[0];
    for(let n=0;n<120*hz && s.phase!=='finish';n++) {
      const row=s.rows[p.next], previous=p.lift;
      s.update(1/hz,{touch:true,drive:row ? row.pad/LIMIT : 0});
      if (p.climb) {
        assert.ok(p.lift>=previous && p.pitch>0);
        crest=p.lift;
      }
      if (p.jump) {
        if (!apex) {
          assert.ok(crest>.07 && crest<.11);
          takeoffs++;
        }
        apex=Math.max(apex,p.lift);
      } else if (apex) {
        assert.ok(apex>.185 && apex<.225 && p.landing>0);
        assert.equal(p.lift,0);
        crest=apex=0;
      }
    }
    assert.equal(takeoffs,7);
    assert.equal(landings,takeoffs);
  }
});

function openRoad() {
  const s=race(()=>{});
  s.phase='racing';
  for (const [i,c] of s.cars.entries()) {
    c.d=-i*2;
    c.aim=c.x=0;
    c.speed=.86;
  }
  return s;
}

test('a centred final approach adds thrust on touchdown, even when the item slot is full',()=>{
  for (const drive of [0,.7]) {
    const s=openRoad(), p=s.cars[0];
    s.item='guard';
    p.jump=.23;
    p.boost=.7;
    s.update(.24,{drive});
    assert.equal(s.perfects,drive ? 0 : 1);
    assert.ok(p.landing && (drive ? p.boost<.5 : p.boost>.9));
    assert.equal(s.item,'guard');
  }
});

test('slipstream needs a sustained tow and steering out, and pays only once',()=>{
  for (const seconds of [.25,.61]) {
    const s=openRoad(), [p,b]=s.cars;
    b.d=.44;
    s.update(seconds,{drive:0});
    assert.ok(s.draft>0 && !p.boost);
    s.update(.13,{drive:1});
    assert.equal(s.passes,seconds>.55?1:0);
    assert.equal(s.draft,0);
    assert.equal(p.boost>0,seconds>.55);
    s.update(.15,{drive:0});
    assert.equal(s.passes,seconds>.55?1:0);
  }
});

test('different opponents build charge faster in a chain, contacts time out',()=>{
  const s=openRoad(), [p,b,c]=s.cars;
  b.d=0;
  b.aim=b.x=.47;
  s.update(dt,{drive:0});
  assert.equal(s.combo,1);
  const first=s.charge;
  c.d=p.d;
  c.aim=c.x=-.47;
  s.update(dt,{drive:0});
  assert.equal(s.combo,2);
  assert.ok(s.charge-first>first);
  b.d=-8; c.d=-10;
  s.update(2.7,{drive:0});
  assert.equal(s.combo,0);
});

test('only a narrow clean pass earns near-miss charge',()=>{
  for (const gap of [.49,.63,.92]) {
    const s=approach('cones'), p=s.cars[0];
    p.x+=p.x>0?-gap:gap;
    s.update(.06,{drive:p.x/LIMIT});
    assert.equal(s.misses,gap===.63?1:0);
    assert.equal(s.hits,gap<.54?1:0);
    assert.equal(s.charge>.15,gap===.63);
  }
});

test('all moving obstacles have a safe beat, a contact beat and two permanently clear lanes',()=>{
  for (const lap of [0,1]) for (const row of course(0,lap).rows) {
    if (!['ball','hammer','puncher'].includes(row.hazard)) continue;
    let open=false,shut=false;
    for (let n=0;n<180;n++) {
      const t=n/90;
      const gap=clearance(row,t,row.blocked);
      open ||= gap>0;
      shut ||= gap<0;
      for (const lane of [-1,0,1]) if (lane!==row.blocked) assert.ok(clearance(row,t,lane)>.047);
    }
    assert.ok(open && shut,row.hazard);
  }
});

test('three ring jumps per heat reward lining up in the air, never driving beneath',()=>{
  for (const lap of [0,1]) for (const hz of [36,90]) {
    for (const path of ['air','ground','wide']) {
      const s=openRoad(), p=s.cars[0];
      if (lap) {
        s.phase='finish';
        s.rank=1;
        s.update(2.2,{drive:0});
        s.phase='racing';
      }
      const ramps=s.rows.filter(r=>r.ring);
      assert.equal(ramps.length,3);

      for (const [i,r] of ramps.entries()) {
        p.next=s.rows.indexOf(r);
        const outside=r.pad===0 ? 1 : 0;
        p.d=r.d-.42;
        p.x=path==='ground'?outside:r.pad;
        p.speed=.86;
        while (p.d<r.d+1.6) {
          const x=p.d<r.d?p.x:path==='wide'?outside:r.pad;
          s.update(1/hz,{drive:x/LIMIT});
        }
        assert.equal(r.collected,path==='air');
        assert.equal(s.rings,path==='air'?i+1:0);
      }
    }
  }
});

test('rivals defend, look for a pass, seek contact or give space in the same traffic',()=>{
  function decision(i,d,x) {
    const s=openRoad(), c=s.cars[i];
    s.age=2;
    c.d=d;
    c.x=c.aim=x;
    s.update(dt,{drive:0});
    return c.aim;
  }
  assert.equal(decision(2,.48,1),0);
  assert.equal(decision(5,.48,1),1);
  assert.equal(Math.abs(decision(3,-.39,0)),1);
  assert.equal(decision(4,.06,1),0);
  assert.equal(decision(5,.06,1),1);
});

test('the photo finish slows all cars and locks the earlier crossing even within a single tick',()=>{
  const s=openRoad(), [p,b]=s.cars;
  for (const c of s.cars) c.next=s.count;
  p.d=s.length-.001;
  b.d=s.length-.0025;
  b.x=b.aim=1;
  b.speed=1.72;
  s.update(dt,{drive:0});
  assert.ok(s.photo && s.elapsed<dt*.3);
  assert.ok(b.d>p.d && b.crossed>p.crossed);
  assert.equal(s.phase,'finish');
  assert.equal(s.rank,1);
  s.update(.75,{drive:0});
  assert.equal(s.rank,1);
  s.update(1.5,{drive:0});
  assert.equal(s.phase,'grid');
  assert.equal(s.photo,false);
  assert.equal(s.combo+s.draft+s.sprint+s.perfects+s.rings+s.misses,0);
});

test('steering back to centre can release a tow from either outside lane',()=>{
  for (const side of [-1,1]) {
    const s=openRoad(), [p,b]=s.cars;
    b.d=.41;
    p.x=b.x=b.aim=side;
    s.update(.58,{drive:side/LIMIT});
    assert.equal(s.draft,1);
    s.update(.14,{drive:0});
    assert.ok(p.boost>0 && s.passes===1);
  }
});
