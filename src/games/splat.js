// Splat Attack (ported from vrtest power-wall.html). Cartoon bugs scuttle
// across a tiled wall; touch one and it bursts into paint that stays put.
// Every 12th bug is a big one with confetti. Endless, nothing to lose.
import { Mesh, PlaneGeometry, MeshBasicMaterial, Color, Vector3 } from '@iwsdk/core';
import { rand, pick, easeOutBack, PENTA, canvasTex, backdrop, sfx, tracker, nearWall } from './kit.js';

const BUGS = [['#ff5252', '#c62828'], ['#448aff', '#1565c0'], ['#ffd740', '#f57f17'], ['#69f0ae', '#00a152'], ['#e040fb', '#8e24aa'], ['#ff9100', '#e65100']];

function drawBug(g, w, a, b) {
  g.strokeStyle = '#37474f'; g.lineWidth = w * .035; g.lineCap = 'round';
  const s = w / 256;
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(w / 2 + side * 50 * s, (110 + i * 40) * s); g.lineTo(w / 2 + side * 104 * s, (92 + i * 52) * s); g.stroke(); }
  g.beginPath(); g.moveTo(w / 2 - 18 * s, 50 * s); g.lineTo(w / 2 - 40 * s, 12 * s); g.moveTo(w / 2 + 18 * s, 50 * s); g.lineTo(w / 2 + 40 * s, 12 * s); g.stroke();
  g.fillStyle = '#37474f'; g.beginPath(); g.arc(w / 2, 66 * s, 34 * s, 0, Math.PI * 2); g.fill();
  g.fillStyle = a; g.beginPath(); g.ellipse(w / 2, 150 * s, 70 * s, 84 * s, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = b; g.lineWidth = 6 * s; g.beginPath(); g.moveTo(w / 2, 70 * s); g.lineTo(w / 2, 232 * s); g.stroke();
  g.fillStyle = b; for (const [x, y, r] of [[-34, 130, 12], [30, 120, 10], [-26, 186, 10], [34, 180, 12]]) { g.beginPath(); g.arc(w / 2 + x * s, y * s, r * s, 0, Math.PI * 2); g.fill(); }
  for (const side of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2 + side * 16 * s, 56 * s, 13 * s, 0, Math.PI * 2); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(w / 2 + side * 16 * s, 52 * s, 6 * s, 0, Math.PI * 2); g.fill(); }
}

export default {
  id: 'splat', title: 'Splat Attack', color: 0x76ff03,
  icon(g, w, h) { g.save(); g.translate(0, h * .04); drawBug(g, w, '#69f0ae', '#00a152'); g.restore(); },
  create({ PW, PH, group, fx }) {
    group.add(backdrop(PW, PH, (g, w, h) => {
      g.fillStyle = '#e9eef2'; g.fillRect(0, 0, w, h);
      const s = 64;
      for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) { g.fillStyle = (x / s + y / s) % 2 ? '#f6f8fa' : '#eef2f5'; g.fillRect(x + 2, y + 2, s - 4, s - 4); }
    }));
    const bugTex = BUGS.map(([a, b]) => canvasTex(256, 256, (g, w) => drawBug(g, w, a, b)));
    const rnd = (a, b) => a + Math.random() * (b - a);
    const splatTex = [0, 1, 2, 3].map(() => canvasTex(256, 256, (g, w) => {
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, w / 2, 62, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 9; i++) { const a = Math.random() * Math.PI * 2, d = rnd(55, 95), r = rnd(14, 32); g.beginPath(); g.arc(w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d, r, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w / 2 + Math.cos(a - .2) * d, w / 2 + Math.sin(a - .2) * d); g.lineTo(w / 2 + Math.cos(a + .2) * d, w / 2 + Math.sin(a + .2) * d); g.fill(); }
      for (let i = 0; i < 10; i++) { const a = Math.random() * Math.PI * 2, d = rnd(100, 122); g.beginPath(); g.arc(w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d, rnd(4, 9), 0, Math.PI * 2); g.fill(); }
    }));
    const geo = new PlaneGeometry(1, 1);
    const bugs = [], splats = [];
    const state = { splats: 0, spawnT: .3, n: 0 };
    function spawn() {
      state.n++;
      const big = state.n % 12 === 0, ci = Math.floor(Math.random() * BUGS.length), size = big ? .13 : .075;
      const m = new Mesh(geo, new MeshBasicMaterial({ map: bugTex[ci], transparent: true, depthWrite: false, toneMapped: false }));
      m.scale.set(size, size, 1);
      const side = Math.floor(Math.random() * 4);
      let x = rand(-PW / 2 + .08, PW / 2 - .08), y = rand(-PH / 2 + .08, PH / 2 - .08), hd = 0;
      if (side === 0) { x = -PW / 2 + .03; hd = 0; } else if (side === 1) { x = PW / 2 - .03; hd = Math.PI; } else if (side === 2) { y = PH / 2 - .03; hd = -Math.PI / 2; } else { y = -PH / 2 + .03; hd = Math.PI / 2; }
      group.add(m);
      bugs.push({ m, ci, big, size, x, y, hd: hd + rand(-.4, .4), sp: big ? .07 : rand(.1, .17), pause: 0, turn: 0, t: 0, ph: rand(0, 6) });
    }
    function splat(b) {
      const [c1] = BUGS[b.ci], pos = new Vector3(b.x, b.y, .02);
      state.splats++;
      sfx.noise({ type: 'lowpass', f: 1200, f2: 200, q: 1, a: .002, d: .18, peak: .5 });
      sfx.tone({ type: 'sine', f: 260, f2: 90, a: .002, d: .16, peak: .25 });
      sfx.tone({ type: 'triangle', f: PENTA[b.ci % PENTA.length], at: .05, a: .004, d: .25, peak: .07 });
      fx.burst(pos, { n: 18, colors: [new Color(c1).getHex(), 0xffffff], tex: 'dot', speed: .6, grav: 1.6, life: .7, size: .014 });
      if (b.big) fx.confetti(pos, 30);
      const sm = new Mesh(geo, new MeshBasicMaterial({ map: pick(splatTex), color: new Color(c1), transparent: true, opacity: .92, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1 }));
      const s = b.size * rand(1.7, 2.3);
      sm.scale.set(s * .3, s * .3, 1); sm.rotation.z = rand(0, Math.PI * 2);
      sm.position.set(Math.max(-PW / 2 + s * .4, Math.min(PW / 2 - s * .4, b.x)), Math.max(-PH / 2 + s * .4, Math.min(PH / 2 - s * .4, b.y)), .0015 + (splats.length % 20) * .00005);
      group.add(sm); splats.push({ m: sm, s, t: 0 });
      if (splats.length > 36) { const old = splats.shift(); group.remove(old.m); old.m.material.dispose(); }
      group.remove(b.m); b.m.material.dispose(); bugs.splice(bugs.indexOf(b), 1);
    }
    const touched = tracker();
    function update(dt, t, touches) {
      touched.tick();
      const want = Math.min(7, 3 + Math.floor(state.splats / 6));
      state.spawnT -= dt;
      if (state.spawnT <= 0 && bugs.length < want) { spawn(); state.spawnT = rand(.5, 1.2); }
      for (const w of touches) {
        if (!nearWall(w, .09)) { touched(w, null); continue; }
        const b = bugs.find(b => Math.hypot(w.x - b.x, w.y - b.y) < b.size * .62);
        if (touched(w, b || null)) splat(b);
      }
      for (const b of bugs) {
        b.t += dt;
        if (b.pause > 0) b.pause -= dt;
        else {
          b.turn += rand(-1, 1) * dt * 6; b.turn *= Math.exp(-dt * 2); b.hd += b.turn * dt;
          const go = b.sp * (Math.sin(b.t * 3 + b.ph) > .92 ? 2.2 : 1);
          b.x += Math.cos(b.hd) * go * dt; b.y += Math.sin(b.hd) * go * dt;
          const mx = PW / 2 - b.size / 2, my = PH / 2 - b.size / 2;
          if (Math.abs(b.x) > mx) { b.x = Math.sign(b.x) * mx; b.hd = Math.PI - b.hd; }
          if (Math.abs(b.y) > my) { b.y = Math.sign(b.y) * my; b.hd = -b.hd; }
          if (Math.random() < dt * .25) b.pause = rand(.4, 1);
        }
        b.m.position.set(b.x, b.y, .006);
        b.m.rotation.z = b.hd - Math.PI / 2 + (b.pause > 0 ? 0 : Math.sin(t * 22 + b.ph) * .08);
        const grow = Math.min(1, b.t / .3); b.m.scale.set(b.size * grow, b.size * grow, 1);
      }
      for (const s of splats) { s.t += dt; const k = easeOutBack(Math.min(1, s.t / .12)); s.m.scale.set(s.s * (.3 + .7 * k), s.s * (.3 + .7 * k), 1); }
    }
    return { update, state, bugs, splat };
  },
};
