// The wall under pressure (0.17, Kas 2026-12-06: "how do we make the wall
// feel like it is unstable and about to break through? We are completely
// missing that."). The worlds behind the glass want OUT:
// - Cracks: before something escapes, hairline cracks creep out across the
//   glass from its portal (with tiny ticking creaks); when it bursts out they
//   flash and heal back into the rim. Opening a game cracks the glass round
//   its portal like a spider's web.
// - Knocks: now and then something knocks on the glass from inside (knock,
//   knock: the glass rings with ripples and shudders) and a little creature
//   squashes its face and hands against the glass, slides down a bit,
//   blinks, and pops back. Touch it and it giggles and ducks away.
// The play system adds the rest: the portal shakes and its neon flickers,
// the heart beats faster and more unevenly, the glass jolts on a thump.
// Everything is in wall coordinates (z = 0 on the glass, +z into the room).
// Cost: one draw call per crack set (all its branches in one mesh, grown by
// a shader) and one or two per face.
// Custom on purpose: the SDK has no glass or crack effects.
import {
  Group, Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, PlaneGeometry, MeshBasicMaterial, Color, AdditiveBlending,
} from '@iwsdk/core';
import { canvasTex, textures, disposeTree, sfx, clamp01, easeOutBack, rand } from '../games/kit.js';

// ---------- cracks ----------
const crackVert = `
attribute float aS; attribute float aE;
varying float vS; varying float vE;
void main() { vS = aS; vE = aE; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const crackFrag = `
uniform float uGrow; uniform float uAlpha; uniform float uFlash; uniform vec3 uColor;
varying float vS; varying float vE;
void main() {
  if (vS > uGrow) discard;
  float e = abs(vE);
  float core = 1.0 - smoothstep(0.12, 0.24, e);           // crisp white hairline
  float glow = pow(1.0 - e, 2.0) * (0.3 + 0.9 * uFlash);   // soft light round it
  float tip = smoothstep(uGrow - 0.06, uGrow, vS);         // the creeping tip is brightest
  vec3 c = mix(uColor, vec3(1.0), core) * (1.0 + 1.5 * uFlash + tip);
  gl_FragColor = vec4(c, (core * 0.9 + glow * 0.5) * uAlpha);
}`;

// Branching glass cracks from (x, y) heading out at angle a. Each segment
// is a flat strip with its arrival time along the crack (aS, 0..1) and its
// position across (aE, -1..1).
function crackGeometry(starts, len) {
  const pos = [], aS = [], aE = [], idx = [];
  let maxD = 1e-3;
  const segs = [];
  const grow = (x, y, a, left, depth, d) => {
    while (left > 0) {
      const l = Math.min(left, rand(.008, .022));
      a += rand(-.5, .5) * (depth ? 1.2 : 1);
      const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l;
      segs.push({ x, y, nx, ny, d0: d, d1: d + l, w: (depth ? .0034 : .0052) });
      d += l; left -= l; x = nx; y = ny; maxD = Math.max(maxD, d);
      if (depth < 2 && Math.random() < .2 && left > .02) grow(x, y, a + (Math.random() < .5 ? -1 : 1) * rand(.5, 1.1), left * rand(.35, .6), depth + 1, d);
    }
  };
  for (const s of starts) grow(s.x, s.y, s.a, len * rand(.6, 1.1), 0, 0);
  for (const s of segs) {
    const dx = s.nx - s.x, dy = s.ny - s.y, L = Math.hypot(dx, dy) || 1, px = -dy / L, py = dx / L;
    const w0 = s.w * (1 - .55 * s.d0 / maxD), w1 = s.w * (1 - .55 * s.d1 / maxD), b = pos.length / 3;
    pos.push(s.x + px * w0, s.y + py * w0, 0, s.x - px * w0, s.y - py * w0, 0, s.nx + px * w1, s.ny + py * w1, 0, s.nx - px * w1, s.ny - py * w1, 0);
    aS.push(s.d0 / maxD, s.d0 / maxD, s.d1 / maxD, s.d1 / maxD); aE.push(1, -1, 1, -1);
    idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aS', new BufferAttribute(new Float32Array(aS), 1));
  g.setAttribute('aE', new BufferAttribute(new Float32Array(aE), 1));
  g.setIndex(idx);
  return g;
}

// ---------- faces squashed on the glass ----------
// A little creature pressed flat against the inside of the glass: pale where
// it is squashed, big eyes, squished cheeks and nose, two hands with fingers
// spread, a breath of fog round it. A few kinds (ears, antennae, fluff).
function faceTexture(color, kind, blink) {
  return canvasTex(256, 256, (g, w) => {
    const c = new Color(color), hsl = {}; c.getHSL(hsl);
    const H = Math.round(hsl.h * 360), body = `hsl(${H},70%,66%)`, pale = `hsl(${H},75%,86%)`, edge = `hsl(${H},55%,42%)`;
    // breath fog
    let gr = g.createRadialGradient(128, 128, 60, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    // ears / antennae / fluff behind the head
    g.fillStyle = body; g.strokeStyle = edge; g.lineWidth = 5;
    if (kind === 0) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 40, 70); g.lineTo(128 + s * 82, 22); g.lineTo(128 + s * 88, 92); g.closePath(); g.fill(); g.stroke(); }
    if (kind === 1) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128 + s * 22, 58); g.quadraticCurveTo(128 + s * 40, 20, 128 + s * 58, 18); g.stroke(); g.beginPath(); g.arc(128 + s * 60, 18, 11, 0, 7); g.fill(); g.stroke(); }
    // head, squashed a little wider than tall
    g.beginPath();
    if (kind === 2) { for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, r = 86 + (i % 2 ? 7 : -3); g.lineTo(128 + Math.cos(a) * r * 1.08, 132 + Math.sin(a) * r * .95); } }
    else g.ellipse(128, 132, 92, 84, 0, 0, Math.PI * 2);
    g.fill(); g.stroke();
    // the flattened patch where it presses on the glass
    gr = g.createRadialGradient(128, 136, 10, 128, 136, 70); gr.addColorStop(0, pale); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(128, 136, 74, 64, 0, 0, Math.PI * 2); g.fill();
    // eyes
    for (const s of [-1, 1]) {
      const x = 128 + s * 36, y = 116;
      if (blink) { g.strokeStyle = '#2a1e24'; g.lineWidth = 6; g.beginPath(); g.arc(x, y + 4, 16, Math.PI * .15, Math.PI * .85); g.stroke(); continue; }
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, 22, 26, 0, 0, 7); g.fill();
      g.fillStyle = '#2a1e24'; g.beginPath(); g.arc(x + s * -2, y + 4, 13, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x + s * -6, y - 2, 5, 0, 7); g.fill();
    }
    // squished nose, cheeks and an "o" mouth
    g.fillStyle = 'rgba(255,140,150,.85)';
    g.beginPath(); g.ellipse(128, 146, 13, 7, 0, 0, 7); g.fill();
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 62, 150, 17, 11, 0, 0, 7); g.fill(); }
    g.fillStyle = '#5a2632'; g.beginPath(); g.ellipse(128, 172, 11, 9, 0, 0, 7); g.fill();
    // hands pressed on the glass, fingers spread
    g.fillStyle = pale; g.strokeStyle = edge; g.lineWidth = 4;
    for (const s of [-1, 1]) {
      const x = 128 + s * 96, y = 196;
      for (let f = 0; f < 4; f++) { const a = -Math.PI / 2 + s * (-.9 + f * .55); g.beginPath(); g.arc(x + Math.cos(a) * 24, y + Math.sin(a) * 24, 8, 0, 7); g.fill(); g.stroke(); }
      g.beginPath(); g.arc(x, y, 20, 0, 7); g.fill(); g.stroke();
    }
  });
}

// onThump(x, y, strength): the play system rings the glass (ripples, a
// jolt, a sound). Returns the unrest object; update() every frame.
export function createUnrest(parent, { onThump = () => {} } = {}) {
  const group = new Group(); parent.add(group);
  const cracks = [], faces = [];
  const api = {
    group,
    get faces() { return faces.length; },
    get cracks() { return cracks.length; },
    // Cracks creeping out from a portal's rim (x, y, r) over `grow` s:
    // n main cracks round angle `at` (or all round when spread = true).
    // Returns a handle for release().
    crack(x, y, r, color, { n = 2, len = .1, grow = 1.2, at = Math.random() * Math.PI * 2, spread = false } = {}) {
      const starts = [];
      for (let i = 0; i < n; i++) {
        const a = spread ? at + i / n * Math.PI * 2 + rand(-.25, .25) : at + rand(-.6, .6);
        starts.push({ x: x + Math.cos(a) * r * .97, y: y + Math.sin(a) * r * .97, a: a + rand(-.25, .25) });
      }
      const mat = new ShaderMaterial({
        vertexShader: crackVert, fragmentShader: crackFrag, transparent: true, depthWrite: false, blending: AdditiveBlending,
        uniforms: { uGrow: { value: 0 }, uAlpha: { value: 1 }, uFlash: { value: 0 }, uColor: { value: new Color(color).lerp(new Color(0xffffff), .25) } },
      });
      const m = new Mesh(crackGeometry(starts, len), mat);
      m.position.z = .0025; m.renderOrder = 8; m.frustumCulled = false; group.add(m);
      const c = { m, mat, t: 0, grow, phase: 'grow', k: 0, tick: 0 };
      cracks.push(c);
      return c;
    },
    // It burst out: the cracks flash, then heal back into the rim.
    release(c) { if (c && c.phase === 'grow') { c.phase = 'heal'; c.t = 0; c.from = Math.max(.15, c.k); sfx.noise({ type: 'highpass', f: 4000, f2: 9000, d: .12, peak: .035 }); } },
    // Knock knock: something inside knocks at (x, y), and then (face) a
    // creature squashes itself against the glass there.
    knock(x, y, color, face = true) {
      const F = { x, y, color, t: 0, knocks: [0, .28], face, kind: Math.floor(Math.random() * 3), mesh: null, fog: null, blinked: false, gone: false, touched: 0 };
      faces.push(F);
      return F;
    },
    update(dt, t, touches = []) {
      for (let i = cracks.length - 1; i >= 0; i--) {
        const c = cracks[i]; c.t += dt;
        if (c.phase === 'grow') {
          // grows in little jumps, like glass giving way, with tiny creaks
          const k = clamp01(c.t / c.grow), jump = k + .04 * Math.sin(c.t * 37) * (1 - k);
          c.k = Math.max(c.k, Math.min(1, jump * jump * (3 - 2 * jump)));
          c.tick -= dt;
          if (c.tick <= 0 && k < 1) { c.tick = rand(.08, .2); sfx.noise({ type: 'highpass', f: rand(3500, 6000), d: .025, peak: .012 }); }
          c.mat.uniforms.uGrow.value = c.k; c.mat.uniforms.uAlpha.value = .85;
        } else {
          // flash, then the light runs back along the cracks into the rim
          const f = Math.max(0, 1 - c.t / .25);
          c.mat.uniforms.uFlash.value = f;
          const h = clamp01((c.t - .12) / .45);
          c.mat.uniforms.uGrow.value = c.from * (1 - h * h);
          c.mat.uniforms.uAlpha.value = 1 - h * .5;
          if (h >= 1) { group.remove(c.m); c.m.geometry.dispose(); c.mat.dispose(); cracks.splice(i, 1); }
        }
      }
      for (let i = faces.length - 1; i >= 0; i--) {
        const F = faces[i], before = F.t; F.t += dt;
        for (const at of F.knocks) if (before < at && F.t >= at) { onThump(F.x, F.y, .6); sfx.tone({ type: 'sine', f: 90, f2: 55, d: .14, peak: .16 }); sfx.noise({ type: 'lowpass', f: 900, d: .08, peak: .08 }); }
        const SLAM = .75, PULL = 2.6;
        if (F.face && !F.mesh && F.t >= SLAM) {
          F.tex = faceTexture(F.color, F.kind, false);
          F.mesh = new Mesh(new PlaneGeometry(.13, .13), new MeshBasicMaterial({ map: F.tex, transparent: true, depthWrite: false, toneMapped: false }));
          F.mesh.position.set(F.x, F.y, -.003); F.mesh.renderOrder = 1; group.add(F.mesh);
          F.fog = new Mesh(new PlaneGeometry(.16, .16), new MeshBasicMaterial({ map: textures().glow, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
          F.fog.position.set(F.x, F.y, .0018); F.fog.renderOrder = 6; group.add(F.fog);
          onThump(F.x, F.y, 1);
          sfx.tone({ type: 'sine', f: 75, f2: 45, d: .2, peak: .2 }); sfx.noise({ type: 'lowpass', f: 1200, d: .12, peak: .1 });
          sfx.tone({ type: 'triangle', at: .15, f: 700, f2: 480, d: .35, peak: .025 }); // a squeaky slide down the glass
        }
        if (!F.mesh) { if (!F.face && F.t > 1) faces.splice(i, 1); continue; }
        // Touched: a giggle, and it ducks away at once.
        if (!F.touched && F.t < PULL) {
          for (const tc of touches) if (tc.d < .05 && tc.d > -.05 && Math.hypot(tc.x - F.x, tc.y - F.y) < .07) {
            F.touched = F.t; sfx.tone({ type: 'triangle', f: 880, f2: 1320, d: .1, peak: .04 }); sfx.tone({ type: 'triangle', at: .11, f: 990, f2: 1480, d: .12, peak: .04 }); break;
          }
        }
        const pullAt = F.touched ? Math.min(PULL, F.touched + .1) : PULL;
        const u = F.t - SLAM, slam = easeOutBack(u / .18), away = clamp01((F.t - pullAt) / .3);
        const s = (.55 + .45 * slam) * (1 - .45 * away);
        F.mesh.scale.set(s * (1 + .08 * Math.max(0, 1 - u / .3)), s * (1 - .06 * Math.max(0, 1 - u / .3)), 1);
        F.mesh.position.y = F.y - .014 * clamp01((u - .3) / 1.4);
        F.mesh.material.opacity = Math.min(1, u / .08) * (1 - away);
        F.fog.material.opacity = .28 * Math.min(1, u / .2) * Math.max(0, 1 - Math.max(0, F.t - pullAt) / 1.6);
        F.fog.position.y = F.mesh.position.y;
        // a blink half way
        if (!F.blinked && u > 1.0) { F.blinked = true; F.mesh.material.map = faceTexture(F.color, F.kind, true); }
        if (F.blinked && !F.unblink && u > 1.14) { F.unblink = true; F.mesh.material.map.dispose(); F.mesh.material.map = F.tex; }
        if (F.t > pullAt + 1.6) { disposeTree(F.mesh); disposeTree(F.fog); group.remove(F.mesh, F.fog); if (F.blinked && !F.unblink) F.tex.dispose(); faces.splice(i, 1); }
      }
    },
    clear() {
      for (const c of cracks) { group.remove(c.m); c.m.geometry.dispose(); c.mat.dispose(); }
      for (const F of faces) if (F.mesh) { if (F.mesh.material.map !== F.tex) F.tex.dispose(); disposeTree(F.mesh); disposeTree(F.fog); group.remove(F.mesh, F.fog); }
      cracks.length = 0; faces.length = 0;
    },
    // Faces pull back when a game starts (cracks are left to heal).
    hush() { for (const F of faces) if (F.mesh) F.touched = F.touched || F.t; else F.face = false; },
  };
  return api;
}
