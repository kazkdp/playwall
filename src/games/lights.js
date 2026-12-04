// Reaction Lights (ported from vrtest power-wall.html). Like the reaction walls
// in arcades: round pads light up anywhere on the wall; slap each one before its
// shrinking ring closes. Quick hits in a row build a streak (bigger bursts), and
// more pads light at once as you get going. Missing one just fades. No score.
import { Group, Mesh, CircleGeometry, RingGeometry, MeshBasicMaterial, Vector3 } from '@iwsdk/core';
import { rand, pick, easeOutBack, PENTA, neonBackdrop, glowPlane, sfx, tracker, nearWall } from './kit.js';

const NEON = [0x00e5ff, 0xff4081, 0xffc400, 0x00e676, 0xd500f9, 0xff6d00];

export default {
  id: 'lights', title: 'Reaction Lights', color: 0x00e5ff,
  icon(g, w, h) {
    const pads = [[.3, .36, '#00e5ff'], [.7, .4, '#ff4081'], [.5, .66, '#ffc400']];
    for (const [x, y, c] of pads) {
      g.fillStyle = c; g.beginPath(); g.arc(w * x, h * y, w * .1, 0, Math.PI * 2); g.fill();
      g.strokeStyle = c; g.lineWidth = w * .02; g.beginPath(); g.arc(w * x, h * y, w * .15, 0, Math.PI * 2); g.stroke();
    }
  },
  create({ PW, PH, group, fx }) {
    group.add(neonBackdrop(PW, PH, '#0f2a40', '#040a12'));
    const R = .062;
    const cols = Math.max(4, Math.floor((PW - .08) / .17)), rows = 3;
    const sockets = [];
    const sockGeo = new RingGeometry(R * .9, R, 40);
    const sockMat = new MeshBasicMaterial({ color: 0x2b5770, transparent: true, opacity: .6, toneMapped: false });
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = -PW / 2 + .07 + (c + .5) * ((PW - .14) / cols) + (r % 2 ? .03 : -.03), y = PH / 2 - .12 - r * ((PH - .2) / (rows - 1)) * .98;
      const m = new Mesh(sockGeo, sockMat); m.position.set(x, y, .002); group.add(m);
      sockets.push({ x, y, busy: false, last: -10 });
    }
    const discGeo = new CircleGeometry(R, 48);
    const closerGeo = new RingGeometry(.93, 1, 56);
    const pads = [];
    const state = { hits: 0, streak: 0, best: 0, spawnT: .6, time: 0 };

    function spawn() {
      const free = sockets.filter(s => !s.busy && state.time - s.last > 1.2);
      if (!free.length) return;
      const s = pick(free); s.busy = true;
      const col = pick(NEON);
      const g = new Group(); g.position.set(s.x, s.y, .003);
      const glow = glowPlane(R * 4.2, col, .7);
      const disc = new Mesh(discGeo, new MeshBasicMaterial({ color: col, transparent: true, toneMapped: false }));
      disc.position.z = .001;
      const core = new Mesh(discGeo, new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, toneMapped: false }));
      core.scale.setScalar(.45); core.position.z = .002;
      const closer = new Mesh(closerGeo, new MeshBasicMaterial({ color: col, transparent: true, opacity: .9, toneMapped: false }));
      closer.position.z = .003;
      g.add(glow, disc, core, closer); group.add(g);
      const life = Math.max(1.15, 2.5 - state.hits * .035);
      pads.push({ g, s, col, glow, disc, closer, t: 0, life, dead: false });
      sfx.tone({ type: 'sine', f: 1200, f2: 1500, a: .004, d: .06, peak: .04 });
    }
    function removePad(p) {
      p.s.busy = false; p.s.last = state.time;
      group.remove(p.g); p.g.traverse(o => { if (o.material) o.material.dispose(); });
      pads.splice(pads.indexOf(p), 1);
    }
    function hit(p) {
      const pos = new Vector3(p.s.x, p.s.y, .02);
      state.hits++; state.streak++; state.best = Math.max(state.best, state.streak);
      const f = PENTA[Math.min(state.streak - 1, PENTA.length - 1)];
      sfx.noise({ type: 'bandpass', f: 3000, f2: 900, q: 1, a: .001, d: .05, peak: .2 });
      sfx.tone({ type: 'square', f, a: .003, d: .12, peak: .05 });
      sfx.tone({ type: 'triangle', f: f * 2, a: .003, d: .3, peak: .1 });
      fx.burst(pos, { n: 16, colors: [p.col, 0xffffff], tex: 'star', speed: .5, grav: .3, life: .5, size: .013, spin: 6 });
      fx.ripple(p.s.x, p.s.y, p.col, .26);
      // A streak shows itself in the effects instead of text.
      if (state.streak % 5 === 0) { fx.confetti(pos, 24); sfx.success(); }
      p.dead = 'hit'; p.t = 0;
    }
    const touched = tracker();
    function update(dt, t, touches) {
      touched.tick();
      state.time += dt;
      const maxActive = state.hits < 6 ? 1 : state.hits < 18 ? 2 : 3;
      state.spawnT -= dt;
      if (state.spawnT <= 0 && pads.filter(p => !p.dead).length < maxActive) { spawn(); state.spawnT = rand(.25, .6); }
      for (const w of touches) {
        if (!nearWall(w, .08)) { touched(w, null); continue; }
        const p = pads.find(p => !p.dead && Math.hypot(w.x - p.s.x, w.y - p.s.y) < R * 1.35);
        if (touched(w, p || null)) hit(p);
      }
      for (const p of pads.slice()) {
        p.t += dt;
        if (p.dead === 'hit') { const k = p.t / .25; p.g.scale.setScalar(1 + k * .6); p.disc.material.opacity = 1 - k; p.glow.material.opacity = .9 * (1 - k); p.closer.visible = false; if (k >= 1) removePad(p); continue; }
        if (p.dead === 'miss') { const k = p.t / .35; p.g.scale.setScalar(Math.max(.001, 1 - k * .6)); p.glow.material.opacity = .5 * (1 - k); if (k >= 1) removePad(p); continue; }
        const k = p.t / p.life;
        p.g.scale.setScalar(.6 + .4 * easeOutBack(Math.min(1, p.t / .12)));
        p.closer.scale.setScalar(R * (2.4 - 1.4 * k));
        p.glow.material.opacity = .55 + Math.sin(t * 14) * .15;
        if (k >= 1) { p.dead = 'miss'; p.t = 0; state.streak = 0; sfx.tone({ type: 'sine', f: 330, f2: 250, a: .01, d: .15, peak: .05 }); }
      }
    }
    return { update, state, pads, hit, spawn };
  },
};
