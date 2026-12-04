// Window Wipe (ported from vrtest power-wall.html). The window is all misty.
// Wipe it with a finger or your whole hand and a picture appears behind it:
// under the sea, outer space, a sunny day, a snowy day. Clean most of it and
// the rest clears by itself and the picture comes alive. Then the mist slowly
// comes back on the next picture. Endless, nothing to lose.
import {
  Group, Mesh, CircleGeometry, PlaneGeometry, BoxGeometry, MeshBasicMaterial, MeshStandardMaterial,
  CanvasTexture, SRGBColorSpace, Vector3,
} from '@iwsdk/core';
import { rand, pick, ease, backdrop, cutout, addMat, sfx } from './kit.js';

const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const eye = (g, x, y, r) => { g.fillStyle = '#fff'; circle(g, x, y, r); g.fillStyle = '#1b1b2f'; circle(g, x + r * .15, y, r * .58); g.fillStyle = '#fff'; circle(g, x + r * .35, y - r * .3, r * .22); };

// ---------- sprites (flat pictures drawn with canvas) ----------
const fishSprite = (col, stripe) => cutout(.12, .075, g => {
  g.fillStyle = col; g.beginPath(); g.moveTo(70, 80); g.lineTo(8, 28); g.lineTo(22, 80); g.lineTo(8, 132); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(120, 34); g.lineTo(150, 6); g.lineTo(170, 36); g.fill();
  g.beginPath(); g.ellipse(140, 80, 92, 52, 0, 0, Math.PI * 2); g.fill();
  g.save(); g.beginPath(); g.ellipse(140, 80, 92, 52, 0, 0, Math.PI * 2); g.clip(); g.fillStyle = stripe; for (const x of [95, 135]) g.fillRect(x, 20, 16, 120); g.restore();
  eye(g, 192, 68, 15);
  g.strokeStyle = '#1b1b2f'; g.lineWidth = 4; g.beginPath(); g.arc(220, 92, 10, .2, 1.6); g.stroke();
});
const crabSprite = () => cutout(.11, .075, g => {
  g.strokeStyle = '#d84315'; g.lineWidth = 7; g.lineCap = 'round';
  for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(128 + s * 40, 105 + i * 8); g.lineTo(128 + s * (78 + i * 6), 130 + i * 6); g.stroke(); } g.beginPath(); g.moveTo(128 + s * 50, 80); g.lineTo(128 + s * 85, 52); g.stroke(); }
  g.fillStyle = '#ff5722'; g.beginPath(); g.ellipse(128, 100, 62, 38, 0, 0, Math.PI * 2); g.fill();
  for (const s of [-1, 1]) { g.beginPath(); g.arc(128 + s * 92, 42, 22, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffccbc'; g.beginPath(); g.moveTo(128 + s * 92, 42); g.arc(128 + s * 92, 42, 22, -.4 + (s < 0 ? Math.PI : 0), .4 + (s < 0 ? Math.PI : 0)); g.fill(); g.fillStyle = '#ff5722'; }
  g.strokeStyle = '#ff5722'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 18, 70); g.lineTo(128 + s * 22, 44); g.stroke(); eye(g, 128 + s * 22, 38, 11); }
  g.strokeStyle = '#4e1a0a'; g.lineWidth = 4; g.beginPath(); g.arc(128, 98, 16, .3, Math.PI - .3); g.stroke();
});
const rocketSprite = () => cutout(.07, .13, (g, w) => {
  g.fillStyle = '#ef5350'; g.beginPath(); g.moveTo(w / 2, 6); g.quadraticCurveTo(w - 18, 60, w - 30, 120); g.lineTo(30, 120); g.quadraticCurveTo(18, 60, w / 2, 6); g.fill();
  g.fillStyle = '#eceff1'; g.fillRect(30, 110, w - 60, 100);
  g.fillStyle = '#ef5350'; g.beginPath(); g.moveTo(30, 160); g.lineTo(2, 230); g.lineTo(30, 210); g.fill(); g.beginPath(); g.moveTo(w - 30, 160); g.lineTo(w - 2, 230); g.lineTo(w - 30, 210); g.fill();
  g.fillStyle = '#90a4ae'; g.fillRect(40, 208, w - 80, 14);
  g.fillStyle = '#4fc3f7'; circle(g, w / 2, 140, 22); g.fillStyle = 'rgba(255,255,255,.7)'; circle(g, w / 2 - 7, 133, 7);
  g.fillStyle = '#ffb300'; g.beginPath(); g.moveTo(44, 224); g.quadraticCurveTo(w / 2, 300, w - 44, 224); g.fill(); g.fillStyle = '#fff59d'; g.beginPath(); g.moveTo(56, 224); g.quadraticCurveTo(w / 2, 270, w - 56, 224); g.fill();
}, 140);
const ufoSprite = () => cutout(.11, .06, (g, w) => {
  g.fillStyle = 'rgba(178,235,242,.9)'; g.beginPath(); g.ellipse(w / 2, 58, 52, 46, 0, Math.PI, 0); g.fill();
  g.fillStyle = '#7cb342'; circle(g, w / 2, 46, 18); eye(g, w / 2 - 6, 42, 7); eye(g, w / 2 + 8, 42, 7);
  g.fillStyle = '#b0bec5'; g.beginPath(); g.ellipse(w / 2, 74, 116, 26, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#78909c'; g.beginPath(); g.ellipse(w / 2, 82, 90, 14, 0, 0, Math.PI); g.fill();
  ['#ffeb3b', '#ff5252', '#69f0ae', '#40c4ff', '#ffeb3b'].forEach((c, i) => { g.fillStyle = c; circle(g, w / 2 - 80 + i * 40, 76, 7); });
});
const hotAirSprite = () => cutout(.1, .135, (g, w) => {
  const cols = ['#ff5252', '#ffd740', '#40c4ff', '#ff5252', '#ffd740'];
  g.save(); g.beginPath(); g.moveTo(w / 2, 220); g.bezierCurveTo(-30, 120, 10, 0, w / 2, 4); g.bezierCurveTo(w - 10, 0, w + 30, 120, w / 2, 220); g.clip();
  cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(i * w / 5, 0, w / 5 + 1, 230); }); g.restore();
  g.strokeStyle = '#6d4c41'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2 - 28, 196); g.lineTo(w / 2 - 18, 246); g.moveTo(w / 2 + 28, 196); g.lineTo(w / 2 + 18, 246); g.stroke();
  g.fillStyle = '#8d6e63'; g.fillRect(w / 2 - 22, 244, 44, 28);
}, 180);
const birdSprite = () => cutout(.06, .036, g => {
  g.strokeStyle = '#37474f'; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(14, 30); g.quadraticCurveTo(44, 6, 80, 48); g.quadraticCurveTo(116, 6, 146, 30); g.stroke();
}, 160);
const sunSprite = () => cutout(.12, .12, (g, w) => {
  g.fillStyle = '#ffd54f'; circle(g, w / 2, w / 2, 70);
  g.fillStyle = '#5d4037'; circle(g, w / 2 - 24, w / 2 - 12, 8); circle(g, w / 2 + 24, w / 2 - 12, 8);
  g.strokeStyle = '#5d4037'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(w / 2, w / 2 + 4, 30, .4, Math.PI - .4); g.stroke();
  g.fillStyle = 'rgba(255,138,101,.6)'; circle(g, w / 2 - 44, w / 2 + 14, 12); circle(g, w / 2 + 44, w / 2 + 14, 12);
});
const raysSprite = () => cutout(.2, .2, (g, w) => { g.fillStyle = '#ffca28'; for (let i = 0; i < 12; i++) { g.save(); g.translate(w / 2, w / 2); g.rotate(i / 12 * Math.PI * 2); g.beginPath(); g.moveTo(-14, -82); g.lineTo(0, -124); g.lineTo(14, -82); g.fill(); g.restore(); } });
const snowmanSprite = () => cutout(.13, .2, (g, w) => {
  g.fillStyle = '#ffffff'; circle(g, w / 2, 230, 62); circle(g, w / 2, 140, 46); circle(g, w / 2, 64, 36);
  g.strokeStyle = 'rgba(120,150,190,.5)'; g.lineWidth = 3; for (const [y, r] of [[230, 62], [140, 46], [64, 36]]) { g.beginPath(); g.arc(w / 2, y, r, .2, Math.PI - .2); g.stroke(); }
  g.fillStyle = '#263238'; g.fillRect(w / 2 - 34, 26, 68, 8); g.fillRect(w / 2 - 22, -4, 44, 32);
  g.fillStyle = '#e53935'; g.fillRect(w / 2 - 22, 18, 44, 7);
  g.fillStyle = '#263238'; circle(g, w / 2 - 13, 58, 5); circle(g, w / 2 + 13, 58, 5); for (const y of [125, 145, 165]) circle(g, w / 2, y, 5);
  g.fillStyle = '#ff7043'; g.beginPath(); g.moveTo(w / 2, 66); g.lineTo(w / 2 + 30, 72); g.lineTo(w / 2, 76); g.fill();
  g.fillStyle = '#e53935'; g.fillRect(w / 2 - 40, 96, 80, 14); g.fillRect(w / 2 + 16, 100, 14, 40);
}, 200);
const armSprite = () => { const m = cutout(.08, .03, (g, w, h) => { g.strokeStyle = '#6d4c41'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(6, h / 2); g.lineTo(w - 40, h / 2); g.moveTo(w - 60, h / 2); g.lineTo(w - 44, 12); g.stroke(); g.fillStyle = '#e53935'; circle(g, w - 24, h / 2, 18); }, 200); m.geometry.translate(.04, 0, 0); return m; };
const dot = (r, color, opacity = .8) => new Mesh(new CircleGeometry(r, 14), new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false }));
const at = (m, x, y, z = .004) => { m.position.set(x, y, z); return m; };

export default {
  id: 'wipe', title: 'Window Wipe', color: 0x81d4fa,
  icon(g, w, h) {
    g.fillStyle = '#4fc3f7'; g.fillRect(w * .2, h * .2, w * .6, h * .6);
    g.fillStyle = '#ffd54f'; circle(g, w * .62, h * .38, w * .08);
    g.fillStyle = 'rgba(226,238,246,.95)'; g.beginPath(); g.moveTo(w * .2, h * .2); g.lineTo(w * .8, h * .2); g.lineTo(w * .8, h * .3); g.quadraticCurveTo(w * .5, h * .5, w * .2, h * .72); g.closePath(); g.fill();
    g.strokeStyle = '#f5f0e6'; g.lineWidth = w * .04; g.strokeRect(w * .2, h * .2, w * .6, h * .6);
  },
  create({ PW, PH, group, fx }) {
    // ---------- the four pictures behind the glass ----------
    function sea() {
      const g = new Group();
      g.add(backdrop(PW, PH, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4fc3f7'); gr.addColorStop(.6, '#0288d1'); gr.addColorStop(1, '#01579b'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(w * (.1 + i * .17), 0); c.lineTo(w * (.18 + i * .17), 0); c.lineTo(w * (.05 + i * .17), h * .8); c.lineTo(w * (-.02 + i * .17), h * .8); c.fill(); }
        c.fillStyle = '#ffe0a3'; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 10) c.lineTo(x, h * .86 + Math.sin(x / 60) * 6); c.lineTo(w, h); c.fill();
        c.strokeStyle = '#2e7d32'; c.lineWidth = 10; c.lineCap = 'round'; for (const x of [.07, .15, .82, .9, .55]) { c.beginPath(); c.moveTo(w * x, h * .9); for (let k = 1; k <= 6; k++) c.lineTo(w * x + Math.sin(k * 1.3) * 12, h * (.9 - k * .07)); c.stroke(); }
        for (const [x, col] of [[.3, '#ff8a80'], [.66, '#fff176'], [.42, '#ce93d8']]) { c.fillStyle = col; c.beginPath(); c.arc(w * x, h * .93, 12, Math.PI, 0); c.fill(); }
      }));
      const fish = [['#ff7043', '#ffccbc'], ['#ffd54f', '#ff8f00'], ['#ba68c8', '#f3e5f5']].map(([a, b], i) => { const m = fishSprite(a, b); g.add(m); return { m, x: rand(-.3, .3), y: .18 - i * .14, z: .004 + i * .001, dir: i % 2 ? -1 : 1, sp: rand(.05, .08), ph: rand(0, 6) }; });
      const crab = crabSprite(); g.add(at(crab, 0, -.27, .007));
      const bubbles = [...Array(9)].map(() => { const m = dot(rand(.005, .01), 0xe1f5fe, .7); g.add(m); return { m, x: rand(-.45, .45), y: rand(-.3, .3), sp: rand(.04, .08) }; });
      let cele = 0;
      return { g, celebrate() { cele = 1.6; }, update(dt, t) {
        cele = Math.max(0, cele - dt);
        for (const f of fish) {
          f.x += f.dir * f.sp * dt * (cele > 0 ? 2.5 : 1);
          if (Math.abs(f.x) > PW / 2 - .08) { f.x = Math.sign(f.x) * (PW / 2 - .08); f.dir *= -1; }
          const jump = cele > 0 ? Math.sin((1.6 - cele) / 1.6 * Math.PI) * .08 : 0;
          at(f.m, f.x, f.y + Math.sin(t * 2 + f.ph) * .012 + jump, f.z);
          f.m.scale.x = f.dir; f.m.rotation.z = cele > 0 ? f.dir * Math.sin(t * 12) * .3 : Math.sin(t * 3 + f.ph) * .06;
        }
        at(crab, Math.sin(t * .6) * .3, -.27 + Math.abs(Math.sin(t * 6)) * .004 + (cele > 0 ? Math.abs(Math.sin(t * 10)) * .03 : 0), .007);
        for (const b of bubbles) { b.y += b.sp * dt * (cele > 0 ? 3 : 1); if (b.y > PH / 2 - .02) { b.y = -PH / 2 + .06; b.x = rand(-.45, .45); } at(b.m, b.x + Math.sin(t * 3 + b.sp * 50) * .008, b.y, .009); }
      } };
    }
    function space() {
      const g = new Group();
      g.add(backdrop(PW, PH, (c, w, h) => {
        const gr = c.createRadialGradient(w * .3, h * .4, 20, w * .5, h * .5, w * .7); gr.addColorStop(0, '#3a2a7a'); gr.addColorStop(1, '#0a0b26'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 220; i++) { c.fillStyle = `rgba(255,255,255,${.3 + Math.random() * .7})`; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, Math.random() * 1.8 + .4, 0, Math.PI * 2); c.fill(); }
        c.fillStyle = '#ff9e80'; c.beginPath(); c.arc(w * .8, h * .3, 56, 0, Math.PI * 2); c.fill(); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(w * .8 - 56, h * .3 - 10, 112, 14);
        c.strokeStyle = '#ffe0b2'; c.lineWidth = 8; c.beginPath(); c.ellipse(w * .8, h * .3, 92, 20, -.25, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#e0e0e0'; c.beginPath(); c.arc(w * .15, h * .78, 40, 0, Math.PI * 2); c.fill(); c.fillStyle = '#bdbdbd'; for (const [dx, dy, r] of [[-12, -8, 9], [14, 10, 7], [6, -18, 5]]) { c.beginPath(); c.arc(w * .15 + dx, h * .78 + dy, r, 0, Math.PI * 2); c.fill(); }
      }));
      const rocket = rocketSprite(); g.add(rocket);
      const ufo = ufoSprite(); g.add(at(ufo, -.25, .18, .006));
      const twk = [...Array(12)].map(() => { const m = new Mesh(new PlaneGeometry(.03, .03), addMat(0xffffff, .5)); at(m, rand(-.5, .5), rand(-.3, .3), .002); m.userData.ph = rand(0, 6); g.add(m); return m; });
      let cele = 0, a = 0;
      return { g, celebrate() { cele = 2.2; }, update(dt, t) {
        cele = Math.max(0, cele - dt);
        a += dt * (cele > 0 ? 2.4 : .45);
        const x = Math.cos(a) * .3, y = Math.sin(a) * .17 - .02;
        at(rocket, x, y, .006);
        rocket.rotation.z = a; // nose along the direction of travel
        if (cele > 0 && Math.random() < .6) fx.spark({ pos: new Vector3(x - Math.cos(a + Math.PI / 2) * .05, y - Math.sin(a + Math.PI / 2) * .05, .01), tex: 'star', color: pick([0xffd54f, 0xffffff, 0xff8a65]), life: .6, size: .012, grav: 0 });
        at(ufo, -.25 + Math.sin(t * .7) * .08, .18 + Math.sin(t * 2.1) * .015, .006);
        ufo.rotation.z = Math.sin(t * 1.5) * .12;
        for (const m of twk) m.material.opacity = .2 + .5 * (.5 + .5 * Math.sin(t * 3 + m.userData.ph)) + (cele > 0 ? .3 : 0);
      } };
    }
    function sunny() {
      const g = new Group();
      g.add(backdrop(PW, PH, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#81d4fa'); gr.addColorStop(1, '#e1f5fe'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        ['#ef5350', '#ffa726', '#ffee58', '#66bb6a', '#42a5f5', '#7e57c2'].forEach((col, i) => { c.strokeStyle = col; c.lineWidth = 16; c.beginPath(); c.arc(w * .38, h * .95, h * .62 - i * 15, Math.PI, 0); c.stroke(); });
        c.fillStyle = '#9ccc65'; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 10) c.lineTo(x, h * .74 + Math.sin(x / w * 5) * 22); c.lineTo(w, h); c.fill();
        c.fillStyle = '#7cb342'; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 10) c.lineTo(x, h * .86 + Math.sin(x / w * 7 + 2) * 12); c.lineTo(w, h); c.fill();
        for (let i = 0; i < 40; i++) { c.fillStyle = pick(['#fff', '#ffeb3b', '#f48fb1']); c.beginPath(); c.arc(Math.random() * w, h * (.82 + Math.random() * .16), 4, 0, Math.PI * 2); c.fill(); }
        c.fillStyle = 'rgba(255,255,255,.95)'; for (const [x, y] of [[.12, .15], [.62, .1]]) for (const [dx, dy, r] of [[0, 0, 26], [28, -10, 30], [58, 0, 24]]) { c.beginPath(); c.arc(w * x + dx, h * y + dy, r, 0, Math.PI * 2); c.fill(); }
      }));
      const rays = raysSprite(), sun = sunSprite();
      g.add(at(rays, .4, .2, .004), at(sun, .4, .2, .006));
      const balloon = hotAirSprite(); g.add(balloon);
      const birds = [0, 1].map(i => { const m = birdSprite(); g.add(m); return { m, ph: i * 2 }; });
      let cele = 0, bx = -.3;
      return { g, celebrate() { cele = 2; }, update(dt, t) {
        cele = Math.max(0, cele - dt);
        rays.rotation.z = t * (cele > 0 ? 2.5 : .25);
        sun.scale.setScalar(1 + (cele > 0 ? Math.sin(t * 10) * .06 : 0));
        bx += dt * .025; if (bx > .55) bx = -.55;
        at(balloon, bx, .02 + Math.sin(t * .8) * .03 + (cele > 0 ? Math.sin((2 - cele) / 2 * Math.PI) * .08 : 0), .008);
        birds.forEach((b, i) => { const a = t * (cele > 0 ? 1.4 : .45) + b.ph; at(b.m, Math.cos(a) * .32 - .05, .16 + Math.sin(a * 2) * .05 + i * .03, .009); b.m.scale.y = .55 + .45 * Math.abs(Math.sin(t * 7 + b.ph)); });
      } };
    }
    function snow() {
      const g = new Group();
      g.add(backdrop(PW, PH, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5c6bc0'); gr.addColorStop(.6, '#9fa8da'); gr.addColorStop(1, '#e8eaf6'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        for (const [x, s] of [[.1, 1], [.2, .8], [.86, 1.1], [.94, .8]]) { c.fillStyle = '#2e7d32'; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(w * x, h * (.42 + k * .1) - 40 * s); c.lineTo(w * x - 46 * s, h * (.52 + k * .1)); c.lineTo(w * x + 46 * s, h * (.52 + k * .1)); c.fill(); } c.fillStyle = '#ffffff'; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(w * x, h * (.42 + k * .1) - 32 * s, 9 * s, 0, Math.PI * 2); c.fill(); } }
        c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 10) c.lineTo(x, h * .8 + Math.sin(x / w * 6) * 18); c.lineTo(w, h); c.fill();
        c.fillStyle = '#fff59d'; c.beginPath(); c.arc(w * .75, h * .14, 26, 0, Math.PI * 2); c.fill();
      }));
      const man = snowmanSprite(); g.add(at(man, .02, -.12, .006));
      const arm = armSprite(); g.add(arm);
      const flakes = [...Array(36)].map(() => { const m = dot(rand(.003, .0065), 0xffffff, .9); g.add(m); return { m, x: rand(-.52, .52), y: rand(-.32, .32), sp: rand(.025, .05), ph: rand(0, 6) }; });
      let cele = 0;
      return { g, celebrate() { cele = 2; }, update(dt, t) {
        cele = Math.max(0, cele - dt);
        const hop = cele > 0 ? Math.abs(Math.sin(t * 9)) * .03 : 0;
        at(man, .02, -.12 + hop, .006);
        at(arm, .055, -.08 + hop, .007);
        arm.rotation.z = .5 + Math.sin(t * (cele > 0 ? 12 : 3)) * .35;
        for (const f of flakes) { f.y -= f.sp * dt * (cele > 0 ? 2 : 1); if (f.y < -PH / 2 + .02) { f.y = PH / 2 - .02; f.x = rand(-.52, .52); } at(f.m, f.x + Math.sin(t * 1.3 + f.ph) * .012, f.y, .01); }
      } };
    }
    const scenes = [sea(), space(), sunny(), snow()];
    scenes.forEach((s, i) => { s.g.visible = i === 0; group.add(s.g); });

    // ---------- window frame ----------
    const wood = new MeshStandardMaterial({ color: 0xf5f0e6, roughness: .5 });
    const F = .026;
    for (const [w, h, x, y] of [[PW + F, F, 0, PH / 2 - F / 2 + .006], [PW + F, F, 0, -PH / 2 + F / 2 - .006], [F, PH, -PW / 2 + F / 2 - .006, 0], [F, PH, PW / 2 - F / 2 + .006, 0]]) {
      const m = new Mesh(new BoxGeometry(w, h, .022), wood); m.position.set(x, y, .011); group.add(m);
    }
    const sill = new Mesh(new BoxGeometry(PW + .05, .018, .05), wood);
    sill.position.set(0, -PH / 2 + .006, .025); group.add(sill);

    // ---------- the mist on the glass ----------
    const FW = 512, FH = 320, GX = 32, GY = 20;
    const fogCanvas = document.createElement('canvas'); fogCanvas.width = FW; fogCanvas.height = FH;
    const fctx = fogCanvas.getContext('2d');
    const fogTex = new CanvasTexture(fogCanvas); fogTex.colorSpace = SRGBColorSpace;
    const fog = new Mesh(new PlaneGeometry(PW, PH), new MeshBasicMaterial({ map: fogTex, transparent: true, depthWrite: false, toneMapped: false }));
    fog.position.z = .016; fog.renderOrder = 2; group.add(fog);
    const grid = new Uint8Array(GX * GY);
    function paintFog() {
      fctx.globalCompositeOperation = 'source-over';
      fctx.clearRect(0, 0, FW, FH);
      fctx.fillStyle = 'rgba(226,238,246,.95)'; fctx.fillRect(0, 0, FW, FH);
      for (let i = 0; i < 45; i++) { const x = Math.random() * FW, y = Math.random() * FH, r = rand(20, 80); const gr = fctx.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${rand(.25, .5)})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); fctx.fillStyle = gr; fctx.fillRect(x - r, y - r, r * 2, r * 2); }
      for (let i = 0; i < 25; i++) { const x = Math.random() * FW, y = Math.random() * FH, r = rand(20, 60); const gr = fctx.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, 'rgba(176,206,226,.35)'); gr.addColorStop(1, 'rgba(176,206,226,0)'); fctx.fillStyle = gr; fctx.fillRect(x - r, y - r, r * 2, r * 2); }
      for (let i = 0; i < 90; i++) { const x = Math.random() * FW, y = Math.random() * FH, r = rand(1.2, 3.6); fctx.fillStyle = 'rgba(255,255,255,.7)'; fctx.beginPath(); fctx.arc(x, y, r, 0, Math.PI * 2); fctx.fill(); fctx.strokeStyle = 'rgba(140,175,200,.45)'; fctx.lineWidth = 1; fctx.stroke(); }
      fogTex.needsUpdate = true;
      grid.fill(0);
    }
    const toPx = (x, y) => [(x / PW + .5) * FW, (.5 - y / PH) * FH];
    const pxPerM = FW / PW;
    function wipeSeg(a, b, rM) {
      const r = rM * pxPerM;
      fctx.globalCompositeOperation = 'destination-out';
      fctx.lineCap = 'round'; fctx.lineJoin = 'round';
      for (const [alpha, wd] of [[.4, 2.7], [1, 1.75]]) { fctx.strokeStyle = `rgba(0,0,0,${alpha})`; fctx.lineWidth = r * wd; fctx.beginPath(); fctx.moveTo(a[0], a[1]); fctx.lineTo(b[0] + .01, b[1]); fctx.stroke(); }
      const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (r * .5)));
      const cr = r * .9 / (FW / GX);
      for (let s = 0; s <= steps; s++) {
        const x = (a[0] + (b[0] - a[0]) * (s / steps)) / (FW / GX), y = (a[1] + (b[1] - a[1]) * (s / steps)) / (FH / GY);
        for (let gy = Math.floor(y - cr); gy <= Math.ceil(y + cr); gy++) for (let gx = Math.floor(x - cr); gx <= Math.ceil(x + cr); gx++) {
          if (gx < 0 || gy < 0 || gx >= GX || gy >= GY) continue;
          if (Math.hypot(gx + .5 - x, gy + .5 - y) <= cr) grid[gy * GX + gx] = 1;
        }
      }
      fogTex.needsUpdate = true;
    }
    const cleared = () => { let n = 0; for (let i = 0; i < grid.length; i++) n += grid[i]; return n / grid.length; };

    const sndSqueak = () => { const f = rand(1500, 2100); sfx.tone({ type: 'sine', f, f2: f * 1.18, a: .01, d: .08, peak: .03 }); sfx.noise({ type: 'bandpass', f: 4200, f2: 3000, q: 2, a: .01, d: .07, peak: .02 }); };
    const sndReveal = () => [1, 1.25, 1.5, 2, 2.5, 3, 4].forEach((m, i) => sfx.tone({ type: i % 2 ? 'triangle' : 'sine', f: 392 * m, at: i * .07, a: .01, d: 1, peak: .08 }));
    const sndFog = () => sfx.noise({ type: 'lowpass', f: 300, f2: 1400, q: .5, a: .6, d: .9, peak: .06 });

    const state = { scene: 0, phase: 'wipe', t: 0, cleaned: 0, idleT: 0, squeakT: 0, frac: 0, frame: 0 };
    const prev = new Map();
    paintFog();
    function brush(key, x, y, rM, speed, dt) {
      if (Math.abs(x) > PW / 2 + .03 || Math.abs(y) > PH / 2 + .03) { prev.delete(key); return; }
      const p = toPx(x, y);
      const last = prev.get(key);
      wipeSeg(last && last.frame === state.frame - 1 ? last.p : p, p, rM);
      prev.set(key, { p, frame: state.frame });
      state.idleT = 0;
      state.squeakT -= dt;
      if (speed > .35 && state.squeakT <= 0) { state.squeakT = .2; sndSqueak(); }
      if (speed > .25 && Math.random() < .08) fx.spark({ pos: new Vector3(x, y, .02), vel: new Vector3(0, -.05, 0), color: 0xcfefff, life: .6, size: .006, grav: .8 });
    }
    function update(dt, t, touches, hands = []) {
      state.frame++;
      const sc = scenes[state.scene];
      sc.update(dt, t);
      state.t += dt;
      if (state.phase === 'wipe') {
        // A fingertip wipes a small path; a whole hand flat on the glass wipes a wide one.
        for (const w of touches) if (w.inArea && w.d < .07) brush(w.id, w.x, w.y, .038, w.speed, dt); else prev.delete(w.id);
        for (const h of hands) {
          if (h.z < .06 && h.z > -.1) brush('palm' + h.id, h.x, h.y, .06, h.speed, dt);
          else prev.delete('palm' + h.id);
        }
        state.frac = cleared();
        state.idleT += dt;
        if (state.idleT > 8 && Math.random() < dt * .8) { const x = rand(-.35, .35), y = rand(-.1, .1); for (let i = 0; i < 5; i++) fx.burst(new Vector3(x + i * .04, y, .03), { n: 2, tex: 'star', speed: .08, grav: 0, life: .7, size: .012 }); }
        if (state.frac > .72) {
          state.phase = 'reveal'; state.t = 0; state.cleaned++;
          sndReveal(); fx.confetti(new Vector3(0, 0, .05), 26); sc.celebrate();
        }
      } else if (state.phase === 'reveal') {
        fog.material.opacity = 1 - ease(state.t / .7);
        if (state.t > .7) { fctx.clearRect(0, 0, FW, FH); fogTex.needsUpdate = true; fog.material.opacity = 1; state.phase = 'show'; state.t = 0; }
      } else if (state.phase === 'show') {
        if (state.t > 6.5) { paintFog(); fog.material.opacity = 0; state.phase = 'fogging'; state.t = 0; sndFog(); }
      } else if (state.phase === 'fogging') {
        fog.material.opacity = ease(state.t / 1.6);
        if (state.t > 1.6) {
          sc.g.visible = false;
          state.scene = (state.scene + 1) % scenes.length;
          scenes[state.scene].g.visible = true;
          fog.material.opacity = 1; state.phase = 'wipe'; state.t = 0; state.idleT = 0; prev.clear();
        }
      }
    }
    return { update, state, scenes, wipeSeg, cleared, paintFog };
  },
};
