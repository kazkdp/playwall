// Throw! (ported from vrtest power-wall.html). Like the ball walls at play
// centres: targets sit on the wall; pinch (or press the trigger) away from the
// wall to get a ball, swing your arm and let go to throw it. A gentle helper
// bends the ball towards the nearest target. A bullseye bursts into confetti.
// Balls fly in the room in wall coordinates: z is out of the wall and, because
// the wall is always upright, -y is straight down.
import { Group, Mesh, CircleGeometry, SphereGeometry, MeshBasicMaterial, MeshStandardMaterial, Vector3 } from '@iwsdk/core';
import { rand, pick, easeOutBack, canvasTex, neonBackdrop, glowPlane, sfx } from './kit.js';

const BALL_COLS = [0xff4081, 0x00e5ff, 0xffc400, 0x76ff03, 0xd500f9];
const GRAV = 3.2;   // a floaty ball, easy to land
const BALL_R = .028;

export default {
  id: 'throw', title: 'Throw!', color: 0xff3d00,
  icon(g, w, h) {
    ['#ffffff', '#ff3d00', '#ffffff', '#ff3d00', '#ffd600'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(w * .56, h * .44, w * (.3 - i * .06), 0, Math.PI * 2); g.fill(); });
    g.fillStyle = '#00e5ff'; g.beginPath(); g.arc(w * .26, h * .74, w * .09, 0, Math.PI * 2); g.fill();
  },
  create({ PW, PH, group, fx }) {
    group.add(neonBackdrop(PW, PH, '#112040', '#040814', 'rgba(140,180,255,0.06)', 60));
    const targetTex = canvasTex(256, 256, (g, w) => {
      const rings = ['#ffffff', '#ff3d00', '#ffffff', '#ff3d00', '#ffd600'];
      rings.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(w / 2, w / 2, 124 - i * 25, 0, Math.PI * 2); g.fill(); });
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(w / 2, w / 2, 124 - i * 25, 0, Math.PI * 2); g.stroke(); }
    });
    const TR = .085;
    const tGeo = new CircleGeometry(TR, 48);
    const targets = [];
    const state = { hits: 0, throws: 0 };
    function placeTarget(tg) {
      for (let k = 0; k < 30; k++) {
        tg.x = rand(-PW / 2 + TR * 1.3, PW / 2 - TR * 1.3); tg.y = rand(-PH / 2 + TR * 1.6, PH / 2 - TR * 1.2);
        if (targets.every(o => o === tg || Math.hypot(o.x - tg.x, o.y - tg.y) > TR * 2.6)) break;
      }
      tg.grow = 0; tg.vx = state.hits > 6 && Math.random() < .5 ? rand(.04, .08) * (Math.random() < .5 ? -1 : 1) : 0;
    }
    const nT = PW > 1.4 ? 4 : 3;
    for (let i = 0; i < nT; i++) {
      const g = new Group();
      const face = new Mesh(tGeo, new MeshBasicMaterial({ map: targetTex, transparent: true, toneMapped: false }));
      face.position.z = .001;
      g.add(glowPlane(TR * 3.2, 0xff6e40, .35), face);
      group.add(g);
      const tg = { g, face, x: 0, y: 0, grow: 0, vx: 0, pop: 0 };
      targets.push(tg); placeTarget(tg);
    }

    const ballGeo = new SphereGeometry(BALL_R, 20, 14);
    const balls = [];
    const held = new Map(); // hand id -> ball
    function makeBall(pos) {
      const col = pick(BALL_COLS);
      const m = new Mesh(ballGeo, new MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .35, roughness: .35 }));
      m.position.copy(pos); group.add(m);
      const b = { m, col, vel: new Vector3(), flying: false, t: 0, hist: [] };
      balls.push(b); return b;
    }
    function removeBall(b) { group.remove(b.m); b.m.material.dispose(); balls.splice(balls.indexOf(b), 1); }
    function launch(b, vel) {
      // Helper: make sure it heads for the wall, then bend it towards the nearest target.
      const into = -vel.z;
      if (into < 1.4) vel.z -= 1.4 - into;
      vel.multiplyScalar(1.15);
      const p0 = b.m.position;
      if (vel.z < -1e-3) {
        const tHit = -p0.z / vel.z;
        const lx = p0.x + vel.x * tHit, ly = p0.y + vel.y * tHit; // landing spot, ignoring gravity
        let best = null;
        for (const tg of targets) { const d = Math.hypot(tg.x - lx, tg.y - ly); if (d < .3 && (!best || d < best.d)) best = { tg, d }; }
        if (best && tHit > 0) { vel.x += (best.tg.x - lx) * .7 / tHit; vel.y += (best.tg.y - ly) * .7 / tHit; }
        vel.y += .5 * GRAV * Math.max(0, tHit); // make up for the drop over the flight
      }
      b.vel.copy(vel); b.flying = true; b.t = 0;
      state.throws++;
      sfx.noise({ type: 'bandpass', f: 700, f2: 1800, q: 1, a: .01, d: .15, peak: .12 });
    }
    function impact(b, x, y) {
      const pos = new Vector3(x, y, .02);
      let hitT = null;
      for (const tg of targets) if (tg.pop <= 0 && Math.hypot(tg.x - x, tg.y - y) < TR * 1.12) hitT = tg;
      fx.burst(pos, { n: 14, colors: [b.col, 0xffffff], tex: 'dot', speed: .5, grav: 1.4, life: .6, size: .014 });
      fx.ripple(x, y, b.col, .18);
      if (hitT) {
        const bull = Math.hypot(hitT.x - x, hitT.y - y) < TR * .3;
        state.hits++; hitT.pop = .5;
        sfx.noise({ type: 'lowpass', f: 900, f2: 200, q: 1, a: .001, d: .12, peak: .45 });
        [1, 1.25, 1.5].concat(bull ? [2, 2.5] : []).forEach((m, i) => sfx.tone({ type: 'triangle', f: 523.25 * m, at: .05 + i * .06, a: .005, d: .35, peak: .1 }));
        fx.burst(pos, { n: 24, colors: [0xff3d00, 0xffd600, 0xffffff], tex: 'star', speed: .7, grav: .6, life: .8, size: .018, spin: 5 });
        if (bull) fx.confetti(pos, 30);
      } else sfx.noise({ type: 'lowpass', f: 600, f2: 150, q: 1, a: .001, d: .1, peak: .35 });
      removeBall(b);
    }
    let time = 0;
    function update(dt, t, touches, hands = []) {
      time += dt;
      // Pinch away from the wall to get a ball; let go to throw it.
      for (const h of hands) {
        let b = held.get(h.id);
        if (!b && h.start && h.z > .08) { b = makeBall(new Vector3(h.x, h.y, h.z)); held.set(h.id, b); sfx.tone({ type: 'sine', f: 660, a: .003, d: .08, peak: .08 }); }
        if (!b) continue;
        b.m.position.set(h.x, h.y, h.z);
        b.hist.push({ p: b.m.position.clone(), t: time });
        while (b.hist.length > 2 && time - b.hist[0].t > .12) b.hist.shift();
        if (!h.active) {
          held.delete(h.id);
          const a = b.hist[0], z = b.hist[b.hist.length - 1];
          launch(b, z.p.clone().sub(a.p).divideScalar(Math.max(.016, z.t - a.t)));
        }
      }
      // A hand that vanished (tracking lost) drops its ball.
      for (const [id, b] of held) if (!hands.some(h => h.id === id)) { held.delete(id); removeBall(b); }
      for (const b of balls.slice()) {
        if (!b.flying) continue;
        b.t += dt;
        b.vel.y -= GRAV * dt;
        b.m.position.addScaledVector(b.vel, dt);
        const p = b.m.position;
        if (p.z <= BALL_R && Math.abs(p.x) < PW / 2 + .02 && Math.abs(p.y) < PH / 2 + .02) { impact(b, p.x, p.y); continue; }
        if (b.t > 4 || p.z < -.4 || p.y < -3) removeBall(b);
      }
      for (const tg of targets) {
        if (tg.pop > 0) {
          tg.pop -= dt;
          tg.g.scale.setScalar(tg.pop > 0 ? 1 + (.5 - tg.pop) * 1.5 : .001);
          tg.face.material.opacity = Math.max(0, tg.pop * 2);
          if (tg.pop <= 0) { tg.face.material.opacity = 1; placeTarget(tg); }
          continue;
        }
        tg.grow = Math.min(1, tg.grow + dt * 3);
        if (tg.vx) { tg.x += tg.vx * dt; if (Math.abs(tg.x) > PW / 2 - TR * 1.3) { tg.x = Math.sign(tg.x) * (PW / 2 - TR * 1.3); tg.vx = -tg.vx; } }
        tg.g.position.set(tg.x, tg.y, .003);
        tg.g.scale.setScalar(Math.max(.001, easeOutBack(tg.grow)) * (1 + Math.sin(t * 3 + tg.x * 7) * .03));
      }
    }
    return { update, state, targets, balls, launch, makeBall };
  },
};
