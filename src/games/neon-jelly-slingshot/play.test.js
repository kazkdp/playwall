import test from 'node:test';
import assert from 'node:assert/strict';
import { aim, BACK, calibrate, FORK, gallery, GRAVITY, reward, sample, sweep, tension } from './play.js';

const close = (x, y) => assert.ok(Math.abs(x-y) < 1e-8, `${x} != ${y}`);
function start() {
  const hits = [];
  const sim = gallery({
    launch() {}, impact() {}, clear() {},
    pop(q, toppled) { hits.push([q.kind, toppled]); },
  });
  calibrate(sim.state, 1.1, .66, { y: .24, z: .77 });
  sim.reset();
  sim.update(.5);
  return { ...sim, hits };
}
function hand(s, z, curl, id = 'left') {
  return { id, hand: true, shape: { curl, palm: { x: 0, y: s.rest, z } } };
}
function shoot(sim, z = .52) {
  const s = sim.state;
  sim.update(.02, [hand(s, FORK, .42)]);
  sim.update(.02, [hand(s, z, .42)]);
  sim.update(.02, [hand(s, z, .02)]);
  assert.ok(s.flight);
}
function finish(sim) {
  for (let i=0; i<60 && sim.state.flight; i++) sim.update(.02);
  assert.equal(sim.state.flight, false);
}

test('magnetic capture preserves the initial offset and limits draw to 32 cm', () => {
  close(tension(-1),0); close(tension(.16),.5); close(tension(1),1);
  const { state: s, update } = start();
  update(.02, [hand(s,.34,.8)]);
  assert.equal(s.owner,null);
  update(.02, [hand(s,.32,.45)]);
  close(s.pouch.z,.2);
  update(.02, [hand(s,.48,.34)]);
  close(s.pull,.5);
  update(.02, [hand(s,.8,.24)]);
  close(s.pouch.z,.52);
  update(.02, [hand(s,.8,.8,'right')]);
  assert.equal(s.owner,'left');
  update(.02, [hand(s,.8,.01)]);
  assert.equal(s.flight,false, 'opening on reacquisition cancels');
  update(.02, [hand(s,.2,.55)]);
  update(.08); update(.08);
  assert.equal(s.owner,null);
});

test('cupping at the knuckles and opening works without finger curl or select', () => {
  const { state: s, update } = start();
  const h = hand(s,.2,.008);
  h.shape.normal = { x: 0, y: -1, z: 0 };
  h.shape.wrist = { x: 0, y: s.rest, z: .266 };
  const tip = { id: h.id, x: 0, y: s.rest, d: .1 };
  update(.02,[h],[tip]);
  assert.equal(s.owner,null);
  tip.y -= .069;
  update(.02,[h],[tip]);
  assert.equal(s.owner,h.id);
  h.shape.palm.z += .25; h.shape.wrist.z += .25; tip.d += .25;
  update(.02,[h],[tip]);
  tip.y = s.rest;
  update(.02,[h],[tip]);
  assert.ok(s.flight);
});

test('release follows the last dotted parabola despite opening-hand displacement', () => {
  const { state: s, update } = start();
  update(.02,[hand(s,.2,.55)]);
  const h = hand(s,.47,.55);
  h.shape.palm.x = .085; h.shape.palm.y -= .04;
  update(.04,[h]);
  const preview = { ...s.shot };
  h.shape.palm.x = -.09; h.shape.curl = 0;
  update(.02,[h]);
  for (let i = 1; i <= 10; i++) {
    update(.03);
    const t = i*.03, dot = sample(preview,t,{});
    close(s.ball.x,dot.x); close(s.ball.y,dot.y); close(s.ball.z,dot.z);
    close(s.ball.y,preview.y+preview.vy*t-GRAVITY*t*t/2);
  }
});

test('moving sphere sweep returns first entry, tangent and initial contact without tunneling', () => {
  const q = { x: 0, y: 0, px: 0, py: 0, z: -6 };
  const a = { x: 0, y: 0, z: 0 }, b = { x: 0, y: 0, z: -12 };
  close(sweep(a,b,q,.6),.45);
  close(sweep(q,q,q,.1),0);
  assert.equal(sweep(a,a,q,.2),Infinity);
  q.x = q.px = 1;
  close(sweep(a,b,q,1),.5);
  assert.equal(sweep(a,b,q,.9),Infinity);
  q.px = -1;
  assert.ok(sweep(a,b,q,.1) < .5);
});

test('three consecutive hits arm just the next launch, whose splash clears a cluster', () => {
  const sim = start(), s = sim.state;
  reward(s,100); reward(s,100); reward(s,0); reward(s,100);
  assert.equal(s.mega,false); assert.equal(s.best,2);
  reward(s,100); reward(s,300);
  assert.equal(s.mega,true);
  shoot(sim);
  assert.equal(s.mega,false); assert.equal(s.shot.mega,true);
  finish(sim);
  assert.ok(sim.hits.length >= 4);
  assert.equal(s.streak,4);
  shoot(sim);
  assert.equal(s.shot.mega,false);
});

test('bottom cup topples the cups above it, leaving the adjacent stack up', () => {
  const sim = start(), s = sim.state;
  // Aim at the cup plane (38 cm closer than the centre bullseye).
  s.pouch.x = -.093;
  s.pouch.y = s.rest+.073;
  s.pouch.z = .52; s.pull = 1;
  aim(s); sample(s.shot,0,s.ball); s.flight = true;
  finish(sim);
  assert.equal(sim.hits.filter(h => h[1]).length,3);
  assert.equal(s.targets.filter(q => q.alive && q.kind === 'cup').length,2);
});

test('last target lights a star, then a fresh flipped wave is ready within 1.5 s', () => {
  const sim = start(), s = sim.state;
  for (const q of s.targets) q.alive = q.kind === 'spinner' && q.index === 0;
  s.remaining = 1;
  shoot(sim);
  finish(sim);
  assert.equal(s.cleared,1);
  assert.equal(s.wave,1);
  assert.equal(s.remaining,0);
  for (let i=0; i<72; i++) sim.update(.02);
  assert.equal(s.wave,2);
  assert.equal(s.side,-1);
  assert.equal(s.score,100);
  assert.ok(s.targets.every(q => q.alive && q.flip === 1 && q.z >= -6.5 && q.z <= -5.2));
  for (const q of s.targets) q.alive = false;
  shoot(sim);
  finish(sim);
  close(s.ball.z,BACK);
  assert.equal(s.streak,0);
  assert.equal(s.best,1);
});

test('the entry fit clears the awning and idle jelly at the minimum, default and maximum wall sizes', () => {
  for (const [w,h] of [[.6,.4],[1.1,.66],[2.8,1.8]]) {
    const sim = start(), s = sim.state;
    const eye = { y: .24, z: .772 };
    calibrate(s,w,h,eye);
    sim.reset();
    const fixed = s.rest;
    for (let frame = 0; frame < 150; frame++) {
      sim.update(.05);
      for (const q of s.targets) {
        const atHeader = (eye.z-.06)/(eye.z-q.z);
        assert.ok(eye.y+(q.y+q.radius*s.scale-eye.y)*atHeader < h/2-.068);
        assert.ok((Math.abs(q.x)+q.radius*s.scale)*atHeader < w/2-.038);
        const atFork = (eye.z-FORK)/(eye.z-q.z);
        assert.ok(eye.y+(q.y-eye.y)*atFork > fixed+.06);
      }
      assert.equal(s.rest,fixed);
    }
  }
});
