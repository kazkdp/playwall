import test from 'node:test';
import assert from 'node:assert/strict';
import { fitWheel, steering, TILT } from './steering.js';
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
  for (let i=0;i<100;i++) w.update(dt,[]);
  assert.ok(!w.held && Math.abs(w.drive)<.005);
});

test('wheel and rim stay in front of the wall and away from the home ring', () => {
  for (const width of [.66,1.1,2]) {
    const f = fitWheel(width,width*.6,.24,-.018);
    assert.ok(f.z-f.radius*Math.sin(TILT) > .1);
    assert.ok(width/2+.045-f.radius > .22);
    assert.ok(f.y < .24-.4 && f.y > .24-.6);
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
