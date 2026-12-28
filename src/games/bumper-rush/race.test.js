import test from 'node:test';
import assert from 'node:assert/strict';
import { fitWheel, settleFit, steering, TILT } from './steering.js';
import { LIMIT, race } from './race.js';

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

function run(s, strategy, hz=72) {
  const driver = { touch:true, drive:0 };
  let elapsed = 0;
  for (let i=0;i<40*hz;i++) {
    const car=s.cars[0], row=s.rows[car.next];
    driver.drive=car.next<s.count ? strategy(row,car.next)/LIMIT : 0;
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
  assert.ok(events.includes('bonk') && events.includes('boost'));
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
      assert.equal(s.heat,Math.min(heat,3));
      assert.ok(heat>3 || s.speed>previous);
      previous=s.speed;
      const elapsed = run(s,r=>r.pad,hz);
      if (!heat) assert.ok(elapsed>=20 && elapsed<=24);
      assert.equal(s.hits,0);
      assert.equal(s.boosts,s.count);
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
  s.bank=s.armed=true;
  const d=s.cars[0].d;
  s.update(.5,{tracked:false,drive:1,boost:true,fire:true});
  assert.equal(s.cars[0].d,d);
  assert.ok(s.bank && s.armed);
  s.update(dt,{tracked:true,drive:0});
  assert.ok(s.cars[0].d>d);
});

test('pad and orb grant separate single charges, and a new heat clears both', () => {
  const events=[], s=race(e=>events.push(e));
  const wheel={touch:true,drive:-1/LIMIT};
  assert.equal(s.cars.length,6);
  assert.equal(s.rank,4);
  for (let i=0;i<500 && !s.armed;i++) s.update(dt,wheel);
  assert.ok(!s.bank && s.armed);
  for (let i=0;i<90 && !s.bank;i++) s.update(dt,wheel);
  assert.ok(s.bank && s.armed && s.cars[0].boost>0);
  s.update(dt,{...wheel,boost:true});
  assert.ok(!s.bank && s.armed && s.cars[0].boost>1);
  s.update(dt,{...wheel,boost:true,fire:true});
  s.update(dt,{...wheel,fire:true});
  assert.ok(!s.armed && s.victim>0);
  for (const name of ['pickup','turbo','zap']) assert.equal(events.filter(e=>e===name).length,1);
  run(s,r=>r.pad);
  assert.ok(s.bank && s.armed);
  s.update(2.2,{touch:false,drive:0});
  assert.ok(!s.bank && !s.armed && !s.victim && !s.shot);
});

test('zap locks to the closest rival ahead or behind and wears off', () => {
  for (const sign of [-1,1]) {
    const s=race(()=>{});
    s.phase='racing';
    s.armed=true;
    s.cars[2].d=.18*sign;
    s.update(dt,{drive:0});
    assert.equal(s.target,2);
    s.update(dt,{drive:0,fire:true});
    assert.ok(s.cars[2].stun>0 && !s.armed);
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
