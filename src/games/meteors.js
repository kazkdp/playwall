// Meteor Shower (ported from vrtest power-wall.html). Fiery rocks fall from the
// top of the wall towards a little planet. Smash them before they land! Any that
// get through just bump off the planet's shield. Every 8th meteor is golden and
// bursts into stars. Endless, nothing to lose.
import {
  Group, Mesh, IcosahedronGeometry, PlaneGeometry, MeshBasicMaterial, MeshStandardMaterial, AdditiveBlending, Vector3,
} from '@iwsdk/core';
import { rand, pick, backdrop, canvasTex, glowPlane, sfx, tracker, nearWall } from './kit.js';

export default {
  id: 'meteors', title: 'Meteor Shower', color: 0xff6d00,
  icon(g, w, h) {
    g.fillStyle = '#3b7d4f'; g.beginPath(); g.ellipse(w * .5, h * 1.05, w * .5, h * .3, 0, 0, Math.PI * 2); g.fill();
    for (const [x, y, s] of [[.38, .32, 1], [.66, .5, .75]]) {
      const gr = g.createLinearGradient(w * (x - .22 * s), h * (y - .22 * s), w * x, h * y);
      gr.addColorStop(0, 'rgba(255,145,0,0)'); gr.addColorStop(1, 'rgba(255,170,60,.95)');
      g.strokeStyle = gr; g.lineWidth = w * .07 * s; g.lineCap = 'round';
      g.beginPath(); g.moveTo(w * (x - .22 * s), h * (y - .22 * s)); g.lineTo(w * x, h * y); g.stroke();
      g.fillStyle = '#8d6e63'; g.beginPath(); g.arc(w * x, h * y, w * .07 * s, 0, Math.PI * 2); g.fill();
    }
  },
  create({ PW, PH, group, fx }) {
    group.add(backdrop(PW, PH, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#05030f'); gr.addColorStop(.7, '#1a1040'); gr.addColorStop(1, '#2b1650');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,255,255,${.2 + Math.random() * .7})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h * .85, Math.random() * 1.5 + .3, 0, Math.PI * 2); g.fill(); }
      // the little planet at the bottom, with a city of lights
      g.fillStyle = '#3b7d4f'; g.beginPath(); g.ellipse(w / 2, h * 1.55, w * .75, h * .68, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2e6340'; for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(Math.random() * w, h * (.93 + Math.random() * .06), 30 + Math.random() * 40, 8, 0, 0, Math.PI * 2); g.fill(); }
      for (let i = 0; i < 18; i++) { const x = w * (.15 + Math.random() * .7), bw = 14 + Math.random() * 16, bh = 16 + Math.random() * 30, y = h * .905 + Math.abs(x - w / 2) / w * 30; g.fillStyle = '#20304a'; g.fillRect(x, y - bh, bw, bh); g.fillStyle = '#ffe082'; for (let k = 0; k < 4; k++) g.fillRect(x + 3 + (k % 2) * 7, y - bh + 4 + Math.floor(k / 2) * 9, 4, 4); }
    }));
    // shield line over the planet (flashes when a meteor bumps it)
    const shieldMat = new MeshBasicMaterial({ color: 0x40c4ff, transparent: true, opacity: .25, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
    const shield = new Mesh(new PlaneGeometry(PW - .02, .012), shieldMat);
    shield.position.set(0, -PH / 2 + .07, .003); group.add(shield);
    const rockGeo = new IcosahedronGeometry(1, 1);
    // trail plane: its top edge sits on the rock and it trails off below (local -y)
    const trailGeo = new PlaneGeometry(1, 1).translate(0, -.5, 0);
    const trailTex = canvasTex(64, 128, (g, w, h) => { const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,.95)'); g.fillStyle = gr; g.beginPath(); g.moveTo(w * .5, h); g.lineTo(w, 0); g.lineTo(0, 0); g.fill(); });
    const meteors = [];
    const state = { smashed: 0, spawnT: .4, n: 0, shieldT: 0 };
    function spawn() {
      state.n++;
      const gold = state.n % 8 === 0;
      const r = gold ? .05 : rand(.038, .058);
      const g = new Group();
      const mat = new MeshStandardMaterial({ color: gold ? 0xffd54f : pick([0x8d6e63, 0x795548, 0x9e9e9e]), emissive: gold ? 0xffb300 : 0xff5722, emissiveIntensity: gold ? .8 : .25, roughness: .9, flatShading: true });
      const rock = new Mesh(rockGeo, mat); rock.scale.set(r, r, r * .7);
      const trail = new Mesh(trailGeo, new MeshBasicMaterial({ map: trailTex, color: gold ? 0xffe082 : 0xff8a3d, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
      trail.scale.set(r * 2.2, r * 4.5, 1); trail.position.z = -.01;
      const glow = glowPlane(r * 4, gold ? 0xffd54f : 0xff6d00, .5); glow.position.z = -.005;
      g.add(trail, glow, rock);
      const x = rand(-PW / 2 + .1, PW / 2 - .1), y = PH / 2 - r * 1.6;
      const tx = rand(-PW / 2 + .1, PW / 2 - .1), ty = -PH / 2 + .07;
      const sp = Math.min(.2, .085 + state.smashed * .0025) * (gold ? .8 : 1);
      const d = Math.hypot(tx - x, ty - y);
      g.position.set(x, y, .04);
      trail.rotation.z = Math.atan2(ty - y, tx - x) - Math.PI / 2; // tail points back up the path
      group.add(g);
      meteors.push({ g, rock, mat, trail, glow, r, x, y, dx: (tx - x) / d * sp, dy: (ty - y) / d * sp, gold, t: 0, spin: new Vector3(rand(-3, 3), rand(-3, 3), rand(-3, 3)) });
    }
    function remove(m) { group.remove(m.g); m.mat.dispose(); m.trail.material.dispose(); m.glow.material.dispose(); m.glow.geometry.dispose(); meteors.splice(meteors.indexOf(m), 1); }
    function smash(m) {
      const pos = new Vector3(m.x, m.y, .04);
      state.smashed++;
      sfx.noise({ type: 'lowpass', f: 1800, f2: 120, q: .7, a: .002, d: .35, peak: .45 });
      sfx.tone({ type: 'sine', f: 180, f2: 50, a: .003, d: .3, peak: .25 });
      if (m.gold) [1, 1.25, 1.5, 2].forEach((k, i) => sfx.tone({ f: 784 * k, at: .05 + i * .06, a: .005, d: .4, peak: .08 }));
      fx.burst(pos, { n: 22, colors: m.gold ? [0xffd54f, 0xffffff, 0xffe082] : [0xff6d00, 0xffc400, 0xffffff, 0x8d6e63], tex: m.gold ? 'star' : 'dot', speed: .7, grav: .6, life: .7, size: .016, spin: 4 });
      fx.ripple(m.x, m.y, 0xff9100, .3);
      if (m.gold) fx.confetti(pos, 24);
      remove(m);
    }
    const touched = tracker();
    function update(dt, t, touches) {
      touched.tick();
      const want = Math.min(7, 2 + Math.floor(state.smashed / 6));
      state.spawnT -= dt;
      if (state.spawnT <= 0 && meteors.length < want) { spawn(); state.spawnT = Math.max(.45, 1.2 - state.smashed * .02); }
      for (const w of touches) {
        if (!nearWall(w, .12)) { touched(w, null); continue; }
        const m = meteors.find(m => Math.hypot(w.x - m.x, w.y - m.y) < m.r * 1.6 + .01);
        if (touched(w, m || null)) smash(m);
      }
      for (const m of meteors.slice()) {
        m.t += dt;
        m.x += m.dx * dt; m.y += m.dy * dt;
        m.g.position.set(m.x, m.y, .04);
        m.rock.rotation.x += m.spin.x * dt; m.rock.rotation.y += m.spin.y * dt;
        m.g.scale.setScalar(Math.min(1, m.t / .3));
        m.trail.scale.y = m.r * 4.5 * Math.min(1, m.t / .8);
        if (Math.random() < .4) fx.spark({ pos: new Vector3(m.x, m.y, .04), vel: new Vector3(rand(-.03, .03), rand(0, .05), 0), color: m.gold ? 0xffe082 : 0xff9100, life: .4, size: .008, grav: 0 });
        if (m.y < -PH / 2 + .075) {
          state.shieldT = .5;
          sfx.tone({ type: 'sine', f: 520, f2: 260, a: .005, d: .25, peak: .07 });
          fx.burst(new Vector3(m.x, m.y, .03), { n: 8, colors: [0x40c4ff, 0xffffff], speed: .3, grav: .2, life: .4, size: .01 });
          remove(m);
        }
      }
      state.shieldT = Math.max(0, state.shieldT - dt);
      shieldMat.opacity = .08 + Math.sin(t * 2) * .03 + state.shieldT * 1.2;
    }
    return { update, state, meteors, smash, spawn };
  },
};
