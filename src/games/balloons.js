// Balloon Pop (ported from vrtest power-wall.html). Balloons float up the wall;
// touch one to pop it. Star balloons sparkle; every 15 pops a rainbow balloon
// bursts into six minis. Endless, nothing to lose.
import {
  Group, Mesh, Vector2, Vector3, LatheGeometry, ConeGeometry, TubeGeometry, CatmullRomCurve3,
  MeshStandardMaterial, MeshBasicMaterial, Shape, ExtrudeGeometry,
} from '@iwsdk/core';
import { rand, pick, ease, easeOutBack, PENTA, RAINBOW, canvasTex, backdrop, sfx, nearWall } from './kit.js';

const COLORS = [0xff3b47, 0xff8a1f, 0xffd21f, 0x3ccf5a, 0x2f8cff, 0x9b5cff, 0xff5fb0, 0x18c7c7];
const DEPTH = .78; // a little flattened against the wall

export default {
  id: 'balloons', title: 'Balloon Pop', color: 0xff5fb0,
  icon(g, w, h) {
    g.fillStyle = '#ff5fb0'; g.beginPath(); g.ellipse(w * .5, h * .42, w * .2, h * .25, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(w * .43, h * .33, w * .05, h * .08, -.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = w * .02; g.beginPath(); g.moveTo(w * .5, h * .67); g.quadraticCurveTo(w * .46, h * .78, w * .52, h * .9); g.stroke();
  },
  create({ PW, PH, group, fx }) {
    group.add(backdrop(PW, PH, (g, w, h) => {
      const sky = g.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#6ec3f5'); sky.addColorStop(.7, '#bfe6fb'); sky.addColorStop(1, '#e9f8ff');
      g.fillStyle = sky; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffe680'; g.beginPath(); g.arc(w * .86, h * .17, 44, 0, Math.PI * 2); g.fill();
      const cloud = (x, y, s) => { g.fillStyle = 'rgba(255,255,255,.92)'; for (const [dx, dy, r] of [[0, 0, 34], [36, -14, 40], [76, 0, 32], [38, 12, 34], [-30, 8, 24], [106, 10, 22]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); g.fill(); } };
      cloud(w * .12, h * .22, 1.1); cloud(w * .47, h * .12, .8); cloud(w * .62, h * .42, .9); cloud(w * .2, h * .55, .7);
      const hill = (y0, col, amp, ph) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 + Math.sin(x / w * 6.3 + ph) * amp + Math.sin(x / w * 13 + ph * 2) * amp * .3); g.lineTo(w, h); g.fill(); };
      hill(h * .86, '#a6dc8c', 18, .5); hill(h * .92, '#86cc6c', 14, 2.2);
    }));
    const pts = [];
    for (let i = 0; i <= 28; i++) { const t = i / 28 * Math.PI, y = -Math.cos(t), r = Math.sin(t) * (1 - .24 * (1 - y) / 2); pts.push(new Vector2(Math.max(.0001, r), y * 1.12)); }
    const bodyGeo = new LatheGeometry(pts, 36);
    const knotGeo = new ConeGeometry(.08, .16, 12).rotateX(Math.PI);
    const stringGeo = new TubeGeometry(new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(.008, -.025, 0), new Vector3(-.007, -.05, 0), new Vector3(.004, -.075, 0)]), 20, .0012, 5, false);
    const stringMat = new MeshBasicMaterial({ color: 0xf5f5f5, toneMapped: false });
    const rainbowTex = canvasTex(512, 64, (g, w, h) => { const c = ['#ff3b47', '#ff8a1f', '#ffd21f', '#3ccf5a', '#2f8cff', '#9b5cff']; for (let i = 0; i < 12; i++) { g.fillStyle = c[i % 6]; g.fillRect(i * w / 12, 0, w / 12 + 1, h); } });
    const star = new Shape();
    for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .19 : .42; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const starGeo = new ExtrudeGeometry(star, { depth: .06, bevelEnabled: false });
    const balloons = [];
    const state = { pops: 0, spawned: 0, spawnT: .2, rainbowDue: false };

    function makeBalloon(kind, r, x, y, color) {
      const g = new Group();
      const mat = new MeshStandardMaterial(kind === 'rainbow' ? { map: rainbowTex, roughness: .25, emissive: 0x222222 } : { color, roughness: .2, metalness: .05, emissive: color, emissiveIntensity: kind === 'star' ? .35 : .16 });
      const body = new Mesh(bodyGeo, mat); body.scale.set(r, r, r * DEPTH);
      const knot = new Mesh(knotGeo, mat); knot.scale.setScalar(r); knot.position.y = -r * 1.16;
      const string = new Mesh(stringGeo, stringMat); string.position.y = -r * 1.24;
      g.add(body, knot, string);
      if (kind === 'star') { const s = new Mesh(starGeo, new MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); s.scale.setScalar(r); s.position.set(0, r * .1, r * DEPTH * .9); g.add(s); }
      g.position.set(x, y, .05); g.scale.setScalar(.0001); group.add(g);
      const b = { g, mat, kind, r, x, y, color, t: 0, state: 'inflate', speed: rand(.045, .075) * (kind === 'mini' ? 1.6 : 1), drift: rand(-.015, .015), phase: rand(0, 6.28), px: 0, py: 0, ci: COLORS.indexOf(color) };
      balloons.push(b); return b;
    }
    function spawn() {
      state.spawned++;
      let kind = 'normal', r = rand(.05, .062), color = pick(COLORS);
      if (state.rainbowDue && !balloons.some(b => b.kind === 'rainbow')) { kind = 'rainbow'; r = .085; color = 0xffffff; state.rainbowDue = false; }
      else if (state.spawned % 9 === 0) { kind = 'star'; color = 0xffc21f; }
      let x = 0, best = -1;
      for (let k = 0; k < 8; k++) { const cx = rand(-PW / 2 + .09, PW / 2 - .09); const d = Math.min(1, ...balloons.map(b => Math.hypot(b.x - cx, b.y - (-PH / 2 + .2)))); if (d > best) { best = d; x = cx; } }
      return makeBalloon(kind, r, x, -PH / 2 + r * 1.3 + .1, color);
    }
    function remove(b) { group.remove(b.g); b.mat.dispose(); balloons.splice(balloons.indexOf(b), 1); }
    function pop(b) {
      if (b.state === 'pop') return;
      const pos = new Vector3(b.x, b.y, .05);
      const f = b.kind === 'rainbow' ? 523.25 : PENTA[(b.ci < 0 ? 4 : b.ci) % PENTA.length];
      sfx.noise({ type: 'bandpass', f: 2200, f2: 500, q: .7, a: .001, d: .08, peak: .55 });
      sfx.noise({ type: 'lowpass', f: 900, f2: 200, q: .5, a: .001, d: .05, peak: .25 });
      sfx.tone({ type: 'triangle', f, at: .02, a: .006, d: .38, peak: .12 });
      if (b.kind !== 'normal') [1.25, 1.5, 2].forEach((m, i) => sfx.tone({ f: f * m, at: .06 + i * .06, a: .006, d: .4, peak: .08 }));
      fx.burst(pos, { n: 16, colors: b.kind === 'rainbow' ? RAINBOW : [b.color, b.color, 0xffffff], tex: 'square', speed: .5, grav: 1.4, drag: 1.6, life: .7, size: .012, spin: 8 });
      fx.ripple(b.x, b.y, b.kind === 'rainbow' ? 0xffffff : b.color, .16);
      if (b.kind === 'star') fx.burst(pos, { n: 22, colors: [0xffd54f, 0xffffff, 0xffe082], tex: 'star', speed: .55, up: .3, grav: .5, life: 1.1, size: .02, spin: 5 });
      if (b.kind === 'rainbow') {
        fx.confetti(pos, 30);
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, m = makeBalloon('mini', .034, b.x, b.y, COLORS[i]); m.state = 'float'; m.g.scale.setScalar(.2); m.px = Math.cos(a) * .35; m.py = Math.sin(a) * .35; }
      }
      b.state = 'pop'; b.t = 0; state.pops++;
      if (state.pops % 15 === 0) state.rainbowDue = true;
    }
    function update(dt, t, touches) {
      const want = Math.min(7, 3 + Math.floor(state.pops / 6));
      const floating = balloons.filter(b => b.state !== 'pop' && b.kind !== 'mini').length;
      state.spawnT -= dt;
      if (state.spawnT <= 0 && floating < want) { spawn(); state.spawnT = rand(.6, 1.1); }
      for (const w of touches) {
        if (!nearWall(w, .16)) continue;
        for (const b of balloons) {
          if (b.state === 'pop' || (b.state === 'inflate' && b.t < .25)) continue;
          if (Math.hypot(w.x - b.x, (w.y - b.y) * .9) < b.r * 1.25 + .008) { pop(b); break; }
        }
      }
      for (let i = balloons.length - 1; i >= 0; i--) {
        const b = balloons[i]; b.t += dt;
        if (b.state === 'pop') { const k = b.t / .09; b.g.scale.setScalar(1 + k * .4); b.mat.transparent = true; b.mat.opacity = 1 - k; if (k >= 1) remove(b); continue; }
        if (b.state === 'inflate') {
          const k = b.t / .7, e = easeOutBack(k);
          b.g.scale.set(.25 + .75 * e, .25 + .75 * e, .15 + .85 * e);
          if (k >= 1) { b.state = 'float'; b.t = 0; b.g.scale.setScalar(1); }
        } else if (b.state === 'float') {
          if (b.g.scale.x < 1) b.g.scale.setScalar(Math.min(1, b.g.scale.x + dt * 2.5));
          b.y += (b.speed + b.py) * dt;
          b.x += (b.drift + Math.sin(t * .7 + b.phase) * .022 + b.px) * dt;
          b.px *= Math.exp(-dt * 2.2); b.py *= Math.exp(-dt * 2.2);
          const lim = PW / 2 - b.r - .01;
          if (Math.abs(b.x) > lim) { b.x = Math.sign(b.x) * lim; b.drift = -b.drift; }
          if (b.y > PH / 2 - b.r * 1.15) { b.state = 'leave'; b.t = 0; }
        } else if (b.state === 'leave') {
          const k = b.t / .8; b.y += b.speed * dt * .6;
          b.g.scale.setScalar(Math.max(.0001, 1 - ease(k)));
          if (k >= 1) { remove(b); continue; }
        }
        for (const o of balloons) {
          if (o === b || o.state === 'pop') continue;
          const dx = b.x - o.x, dy = b.y - o.y, d = Math.hypot(dx, dy), min = (b.r + o.r) * 1.05;
          if (d > 1e-4 && d < min) { const push = (min - d) * 2 * dt; b.x += dx / d * push; b.y += dy / d * push * .5; }
        }
        b.g.position.set(b.x, b.y, .05 + Math.sin(t * 1.3 + b.phase) * .004);
        b.g.rotation.y = Math.sin(t * 1.1 + b.phase) * .12;
      }
    }
    return { update, state, balloons, pop };
  },
};
