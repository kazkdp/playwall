// Live mini previews shown inside each game's pod on the wall, so a child can
// see what is in there before pressing it. Each is a tiny diorama, not the
// game itself: a few meshes and one update, cheap enough for seven at once.
// Contract: { back(ctx2d, w, h) draws the pod's back wall,
//             build(group, {r, depth}) adds props and returns {update(dt, t)} }.
// group origin: centre of the pod's back wall, z towards the player; keep
// props within r of the centre and between z = 0 and depth.
import {
  Group, Mesh, SphereGeometry, CylinderGeometry, BoxGeometry, PlaneGeometry,
  MeshStandardMaterial, MeshBasicMaterial, AdditiveBlending,
} from '@iwsdk/core';
import { textures, hexPlate, RAINBOW } from './kit.js';

const toy = (color, rough = .55) => new MeshStandardMaterial({ color, roughness: rough });
const wrap = (x, a, b) => a + ((((x - a) % (b - a)) + (b - a)) % (b - a));
const sky = (g, w, h, top, bottom) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, top); s.addColorStop(1, bottom); g.fillStyle = s; g.fillRect(0, 0, w, h); };
const stars = (g, w, h, n) => { g.fillStyle = '#fff'; for (let i = 0; i < n; i++) { const x = (i * 97 % w), y = (i * 57 % h), s = (i % 3) + 1; g.globalAlpha = .4 + (i % 5) * .12; g.fillRect(x, y, s, s); } g.globalAlpha = 1; };

export const PREVIEWS = {
  balloons: {
    back(g, w, h) {
      sky(g, w, h, '#6ec3f5', '#d8f1ff');
      g.fillStyle = 'rgba(255,255,255,.9)';
      for (const [x, y, s] of [[.3, .62, 1], [.72, .3, .8]]) { g.beginPath(); g.arc(w * x, h * y, 20 * s, 0, 7); g.arc(w * x + 22 * s, h * y - 8 * s, 24 * s, 0, 7); g.arc(w * x + 46 * s, h * y, 18 * s, 0, 7); g.fill(); }
    },
    build(group, { r, depth }) {
      const cols = [0xff5d73, 0xffc93c, 0x5ad17c, 0x6aa8ff, 0xc38bff];
      const items = cols.map((c, i) => {
        const g = new Group();
        const b = new Mesh(new SphereGeometry(r * .17, 20, 16), toy(c, .35)); b.scale.set(1, 1.18, .95);
        const knot = new Mesh(new SphereGeometry(r * .03, 8, 6), toy(c, .35)); knot.position.y = -r * .2;
        const str = new Mesh(new CylinderGeometry(.0012, .0012, r * .35, 4), toy(0xffffff)); str.position.y = -r * .38;
        g.add(b, knot, str); group.add(g);
        return { g, x: (i / (cols.length - 1) - .5) * r * 1.1, z: depth * (.25 + (i % 3) * .22), sp: r * (.22 + (i % 2) * .08), ph: i * .37 * r * 2 };
      });
      return { update(dt, t) {
        for (const it of items) {
          const y = wrap(it.ph + t * it.sp, -r * 1.1, r * 1.1);
          it.g.position.set(it.x + Math.sin(t * 1.3 + it.ph * 9) * r * .05, y, it.z);
          const k = Math.max(0, Math.min(1, (r * 1.05 - Math.abs(y)) / (r * .3))); it.g.scale.setScalar(Math.max(.001, k));
        }
      } };
    },
  },

  meteors: {
    back(g, w, h) {
      sky(g, w, h, '#120c3a', '#2d2470'); stars(g, w, h, 60);
      g.fillStyle = '#2fae5e'; g.beginPath(); g.ellipse(w * .5, h * 1.02, w * .7, h * .2, 0, 0, 7); g.fill();
      g.fillStyle = '#1b2a4a'; for (const [x, bw, bh] of [[.3, 18, 30], [.42, 14, 44], [.55, 20, 26], [.66, 12, 36]]) g.fillRect(w * x, h * .86 - bh, bw, bh);
      g.fillStyle = '#ffd86b'; for (const [x, y] of [[.31, .8], [.44, .76], [.57, .82], [.67, .78]]) g.fillRect(w * x, h * y, 4, 4);
    },
    build(group, { r, depth }) {
      const rock = new Mesh(new SphereGeometry(r * .13, 14, 10), toy(0xff7a3d, .7));
      const tail = new Mesh(new PlaneGeometry(r * .25, r * .9), new MeshBasicMaterial({ map: textures().glow, color: 0xffa25c, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
      tail.position.y = r * .42; rock.add(tail);
      const m = new Group(); m.add(rock); m.rotation.z = .6; group.add(m);
      return { update(dt, t) {
        const k = wrap(t / 2.4, 0, 1);
        m.position.set(r * (.7 - 1.3 * k), r * (.85 - 1.55 * k), depth * (.3 + .4 * k));
        rock.scale.setScalar(k > .9 ? Math.max(.001, (1 - k) * 10) : Math.min(1, k * 8));
      } };
    },
  },

  splat: {
    back(g, w, h) {
      sky(g, w, h, '#a8e07a', '#5fb35a');
      g.fillStyle = 'rgba(40,110,50,.35)';
      for (let i = 0; i < 14; i++) { g.save(); g.translate((i * 71) % w, (i * 43) % h); g.rotate(i); g.beginPath(); g.ellipse(0, 0, 22, 9, 0, 0, 7); g.fill(); g.restore(); }
    },
    build(group, { r, depth }) {
      const bug = new Group();
      const shell = new Mesh(new SphereGeometry(r * .2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), toy(0xe8362c, .4)); shell.rotation.x = Math.PI / 2; shell.scale.set(1, 1, .75);
      const head = new Mesh(new SphereGeometry(r * .09, 12, 10), toy(0x222222)); head.position.set(r * .2, 0, r * .03);
      bug.add(shell, head);
      for (const [x, y] of [[.05, .09], [-.07, .1], [.05, -.09], [-.07, -.1], [-.12, 0]]) { const d = new Mesh(new SphereGeometry(r * .035, 8, 6), toy(0x222222)); d.position.set(x * r * 1.4, y * r * 1.4, r * .13); bug.add(d); }
      for (const e of [-1, 1]) { const eye = new Mesh(new SphereGeometry(r * .025, 8, 6), toy(0xffffff)); eye.position.set(r * .26, e * r * .04, r * .08); bug.add(eye); }
      bug.position.z = .01; group.add(bug);
      const leaf = (x, y, z, s, a) => { const l = new Mesh(new SphereGeometry(r * .2, 12, 8), toy(0x3fa34d, .7)); l.scale.set(s * 1.6, s * .6, .25); l.position.set(x * r, y * r, z * depth); l.rotation.z = a; group.add(l); };
      leaf(-.55, -.5, .55, 1, .5); leaf(.6, .55, .4, .8, -.4);
      return { update(dt, t) {
        const a = t * .9; bug.position.x = Math.cos(a) * r * .45; bug.position.y = Math.sin(a * 1.0) * r * .35;
        bug.rotation.z = a + Math.PI / 2 + Math.sin(t * 9) * .08;
      } };
    },
  },

  bricks: {
    back(g, w, h) { sky(g, w, h, '#1d1747', '#0c0a26'); stars(g, w, h, 25); },
    build(group, { r, depth }) {
      const bw = r * .32, bh = r * .13;
      const bricks = [];
      for (let row = 0; row < 3; row++) for (let c = 0; c < 4; c++) {
        const b = new Mesh(new BoxGeometry(bw * .9, bh * .85, r * .1), toy(RAINBOW[(row * 2 + c) % RAINBOW.length], .5));
        b.position.set((c - 1.5) * bw, r * .55 - row * bh, r * .05); group.add(b); bricks.push(b);
      }
      const ball = new Mesh(new SphereGeometry(r * .07, 14, 10), toy(0xffffff, .3)); group.add(ball);
      const s = { x: 0, y: -r * .3, dx: r * .55, dy: r * .75 };
      return { update(dt, t) {
        s.x += s.dx * dt; s.y += s.dy * dt;
        if (Math.abs(s.x) > r * .6) { s.dx *= -1; s.x = Math.sign(s.x) * r * .6; }
        if (s.y > r * .2 || s.y < -r * .65) { s.dy *= -1; s.y = Math.max(-r * .65, Math.min(r * .2, s.y)); }
        ball.position.set(s.x, s.y, depth * .45);
        bricks.forEach((b, i) => { b.scale.setScalar(1 + .06 * Math.max(0, Math.sin(t * 3 - i))); });
      } };
    },
  },

  lights: {
    back(g, w, h) { sky(g, w, h, '#0f2a40', '#040a12'); g.strokeStyle = 'rgba(120,200,255,.12)'; g.lineWidth = 2; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } },
    build(group, { r, depth }) {
      const cols = [0x00e5ff, 0xff4fa3, 0xffd23c, 0x6cff6c, 0xb388ff];
      const pads = [[-.4, .3], [.4, .3], [0, 0], [-.4, -.35], [.4, -.35]].map(([x, y], i) => {
        const m = new Mesh(new CylinderGeometry(r * .17, r * .19, r * .06, 24).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: 0x24324a, roughness: .6, emissive: cols[i], emissiveIntensity: 0 }));
        m.position.set(x * r, y * r, r * .03); group.add(m); return m;
      });
      return { update(dt, t) {
        const on = Math.floor(t * 1.6) % pads.length, k = (t * 1.6) % 1;
        pads.forEach((p, i) => { const lit = i === on ? Math.sin(Math.PI * Math.min(1, k * 1.4)) : 0; p.material.emissiveIntensity = lit * 1.6; p.position.z = r * .03 + lit * depth * .15; });
      } };
    },
  },

  throw: {
    back(g, w, h) {
      sky(g, w, h, '#1b2b5c', '#0a1030');
      const cx = w / 2, cy = h / 2;
      // a paper crane with a splash of paint on it (Throw! round 2: origami targets)
      const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(cx + x, cy + y) : g.moveTo(cx + x, cy + y)); g.closePath(); g.fill(); };
      poly([[-60, 10], [0, 26], [0, -14]], '#fff4e2'); poly([[0, 26], [60, 10], [0, -14]], '#efe2cc');
      poly([[-10, -6], [24, -6], [-4, -70]], '#ffe9d0'); poly([[40, 6], [52, 12], [78, -50]], '#fff4e2'); poly([[-40, 6], [-52, 12], [-80, -46]], '#efe2cc');
      g.fillStyle = '#ff3d7a'; for (const [x, y, r] of [[8, 6, 16], [22, 0, 7], [-6, 16, 6], [16, 20, 5], [-2, -6, 5]]) { g.beginPath(); g.arc(cx + x, cy + y, r, 0, 7); g.fill(); }
    },
    build(group, { r, depth }) {
      const ball = new Mesh(new SphereGeometry(r * .12, 16, 12), toy(0xff7a1a, .45)); group.add(ball);
      return { update(dt, t) {
        const k = wrap(t / 1.8, 0, 1), f = Math.min(1, k / .6);
        ball.position.set(r * .35 * (1 - f), -r * .45 * (1 - f) + Math.sin(f * Math.PI) * r * .3, depth * (1 - f) + r * .12);
        ball.scale.setScalar(k > .6 ? Math.max(.001, 1 - (k - .6) * 2.5) : Math.min(1, k * 10));
      } };
    },
  },

  wipe: {
    back(g, w, h) {
      sky(g, w, h, '#7cc8ff', '#d9f2ff');
      g.fillStyle = '#ffe066'; g.beginPath(); g.arc(w * .72, h * .28, 26, 0, 7); g.fill();
      g.fillStyle = '#5cc46a'; g.beginPath(); g.ellipse(w * .5, h * 1.05, w * .8, h * .35, 0, 0, 7); g.fill();
      g.fillStyle = '#ff8a65'; g.fillRect(w * .26, h * .58, 52, 40); g.fillStyle = '#c0504d'; g.beginPath(); g.moveTo(w * .23, h * .58); g.lineTo(w * .26 + 26, h * .45); g.lineTo(w * .26 + 58, h * .58); g.fill();
    },
    build(group, { r, depth }) {
      const fog = hexPlate(r * 1.02, new MeshBasicMaterial({ color: 0xeef4f8, transparent: true, opacity: .6, depthWrite: false, toneMapped: false }));
      fog.position.z = depth * .35; group.add(fog);
      const sponge = new Mesh(new BoxGeometry(r * .34, r * .2, r * .14), toy(0xffd54a, .9)); group.add(sponge);
      return { update(dt, t) {
        const k = wrap(t / 4, 0, 1);
        sponge.position.set(Math.sin(t * 2.6) * r * .45, Math.cos(t * 1.3) * r * .3, depth * .35 + r * .1);
        fog.material.opacity = k < .55 ? .6 - k * .9 : Math.min(.6, .1 + (k - .55) * 1.6);
      } };
    },
  },
};
