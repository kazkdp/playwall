// Brick Breaker (ported from vrtest power-wall.html). Bat the glowing ball
// with your hand anywhere on the wall to smash the bricks. At the bottom it
// just bounces back slowly; clearing every brick rebuilds the wall. Nothing to lose.
import { Group, Mesh, BoxGeometry, SphereGeometry, MeshStandardMaterial, Vector3 } from '@iwsdk/core';
import { easeOutBack, PENTA, backdrop, glowPlane, sfx, tracker, nearWall, animateSpillIn } from '../kit.js';

const ROW_COLS = [0xff4081, 0xffc400, 0x00e5ff, 0x00e676, 0xd500f9];

export default {
  create({ PW, PH, group, fx, origin = null }) {
    group.add(backdrop(PW, PH, (g, w, h) => {
      const gr = g.createRadialGradient(w / 2, h * .45, 20, w / 2, h / 2, w * .7);
      gr.addColorStop(0, '#0a2a2a'); gr.addColorStop(1, '#03100f'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(100,255,200,.06)'; g.lineWidth = 2;
      for (let x = 23; x < w; x += 46) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (let y = 23; y < h; y += 46) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    }));
    const ROWS = 4, BH = .045, GAP = .008, TOP = PH / 2 - .045;
    const cols = Math.max(6, Math.floor((PW - .04) / .11));
    const BW = (PW - .04 - (cols - 1) * GAP) / cols;
    const brickGeo = new BoxGeometry(BW, BH, .022);
    const bricks = [];
    function buildBricks() {
      for (const b of bricks) { group.remove(b.m); b.m.material.dispose(); }
      bricks.length = 0;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < cols; c++) {
        const col = ROW_COLS[r % ROW_COLS.length];
        const m = new Mesh(brickGeo, new MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .45, roughness: .3 }));
        const x = -PW / 2 + .02 + BW / 2 + c * (BW + GAP), y = TOP - BH / 2 - r * (BH + GAP);
        m.position.set(x, y, .011); m.scale.setScalar(.001); group.add(m);
        bricks.push({ m, x, y, r, col, alive: true, grow: -(r * cols + c) * .012 });
      }
    }
    buildBricks();
    // 0.19 Spill-Out: the first wall of bricks arcs out of the portal the
    // game was opened from (kit.animateSpillIn), nearest first.
    if (origin) {
      for (const b of bricks) { b.grow = 1; b.m.scale.setScalar(1); }
      animateSpillIn(bricks.map(b => b.m), origin, { onLand: (m, i) => { if (i % 3 === 0) sfx.tone({ type: 'triangle', f: PENTA[i % PENTA.length], d: .06, peak: .02 }); } });
    }
    const BR = .03;
    const ball = new Group();
    const ballMat = new MeshStandardMaterial({ color: 0xffffff, emissive: 0xb2ff59, emissiveIntensity: .9, roughness: .2 });
    ball.add(glowPlane(BR * 6, 0xb2ff59, .6), new Mesh(new SphereGeometry(BR, 24, 16), ballMat));
    group.add(ball);
    const s = { bats: 0, broken: 0, x: 0, y: -.1, dx: .12, dy: .25, speed: .3, cool: 0, idleT: 0, rebuildT: 0, glow: 0 };
    const pong = (f = 660) => { sfx.tone({ type: 'square', f, a: .002, d: .07, peak: .06 }); sfx.tone({ type: 'sine', f: f / 2, a: .002, d: .12, peak: .12 }); };
    function setVel(dx, dy, sp) { const d = Math.hypot(dx, dy) || 1; s.dx = dx / d * sp; s.dy = dy / d * sp; s.speed = sp; }
    function breakBrick(b) {
      b.alive = false; s.broken++;
      const pos = new Vector3(b.x, b.y, .02);
      sfx.noise({ type: 'bandpass', f: 2600, f2: 1200, q: 1.2, a: .001, d: .08, peak: .25 });
      sfx.tone({ type: 'triangle', f: PENTA[(ROWS - b.r + s.broken) % PENTA.length], a: .003, d: .25, peak: .1 });
      fx.burst(pos, { n: 14, colors: [b.col, 0xffffff], tex: 'square', speed: .45, grav: 1.2, life: .6, size: .012, spin: 8 });
      fx.ripple(b.x, b.y, b.col, .15);
      if (bricks.every(x => !x.alive)) { s.rebuildT = 1.4; fx.confetti(new Vector3(0, .1, .05), 36); sfx.success(); }
    }
    const touched = tracker();
    function update(dt, t, touches) {
      touched.tick();
      s.cool = Math.max(0, s.cool - dt);
      for (const w of touches) {
        if (!nearWall(w, .1)) { touched(w, null); continue; }
        const near = Math.hypot(w.x - s.x, w.y - s.y) < BR + .055;
        if (touched(w, near ? 'ball' : null) && s.cool <= 0) {
          let dx = s.x - w.x, dy = s.y - w.y;
          if (Math.hypot(dx, dy) < .005) { dx = 0; dy = 1; }
          const n = Math.hypot(dx, dy); dx /= n; dy /= n;
          if (dy < .45) dy = .45;
          const push = Math.min(.2, w.speed * .08);
          setVel(dx, dy, Math.min(.75, Math.max(.46, s.speed + .03) + push));
          s.cool = .2; s.idleT = 0; s.glow = 1; s.bats++;
          pong(880); fx.ripple(s.x, s.y, 0xb2ff59, .18);
        }
      }
      const steps = Math.ceil(s.speed * dt / .01) || 1;
      for (let k = 0; k < steps; k++) {
        s.x += s.dx * dt / steps; s.y += s.dy * dt / steps;
        if (Math.abs(s.x) > PW / 2 - BR) { s.x = Math.sign(s.x) * (PW / 2 - BR); s.dx = -s.dx; pong(440); }
        if (s.y > PH / 2 - BR) { s.y = PH / 2 - BR; s.dy = -Math.abs(s.dy); pong(440); }
        if (s.y < -PH / 2 + BR) { s.y = -PH / 2 + BR; setVel(s.dx, Math.abs(s.dy), Math.max(.2, s.speed * .7)); pong(330); }
        for (const b of bricks) {
          if (!b.alive) continue;
          const dx = s.x - b.x, dy = s.y - b.y, ox = BW / 2 + BR - Math.abs(dx), oy = BH / 2 + BR - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            if (ox < oy) { s.dx = Math.sign(dx) * Math.abs(s.dx); s.x += Math.sign(dx) * ox; }
            else { s.dy = Math.sign(dy) * Math.abs(s.dy); s.y += Math.sign(dy) * oy; }
            breakBrick(b); break;
          }
        }
      }
      s.idleT += dt;
      s.glow = Math.max(s.idleT > 6 ? .5 + .5 * Math.sin(t * 6) : 0, s.glow - dt * 2);
      ball.position.set(s.x, s.y, .03); ball.scale.setScalar(1 + s.glow * .3);
      ballMat.emissiveIntensity = .8 + s.glow * .8;
      for (const b of bricks) {
        if (b.m.userData.spilling) continue;
        if (b.alive) { b.grow = Math.min(1, b.grow + dt * 4); b.m.scale.setScalar(Math.max(.001, easeOutBack(Math.max(0, b.grow)))); }
        else if (b.m.visible) { b.m.scale.multiplyScalar(Math.exp(-dt * 18)); if (b.m.scale.x < .02) b.m.visible = false; }
      }
      if (s.rebuildT > 0) { s.rebuildT -= dt; if (s.rebuildT <= 0) buildBricks(); }
    }
    return { update, state: s, bricks, breakBrick };
  },
};
