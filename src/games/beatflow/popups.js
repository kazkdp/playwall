// Beat Flow's Studio Kinetic Floating Popups:
//   Pre-bakes crisp, metallic-gradient kinetic callouts once at startup
//   ('3', '2', '1', 'DANCE!', 'PERFECT!', 'NICE!', 'GREAT POSE!', 'OOPS!',
//   'FLOW UP!', 'JUMP!', 'SUPER STOMP!', 'WIDE OPEN!', 'SWIPE!', 'SPARKLE!')
//   with auto-fit typography, delicate specular sheen, and playful overshoot
//   tilt-pop into a reusable 10-slot pool (zero per-frame allocations).
import { Mesh, PlaneGeometry, MeshBasicMaterial, DoubleSide, Vector3 } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { drawStudioText } from './typo.js';

const POPUP_SPECS = {
  '3':         { text: '3',            colors: ['#ffffff', '#a8fbff', '#00e6ff'], glow: '#00f0ff', big: true,  flare: true,  skew: -0.07 },
  '2':         { text: '2',            colors: ['#ffffff', '#dfc0ff', '#a24cff'], glow: '#b04dff', big: true,  flare: true,  skew: -0.07 },
  '1':         { text: '1',            colors: ['#ffffff', '#ffb5ef', '#ff2bd6'], glow: '#ff2bd6', big: true,  flare: true,  skew: -0.07 },
  dance:       { text: 'DANCE!',       colors: ['#ffffff', '#fff09c', '#ffb61c'], glow: '#ffc830', big: true,  flare: true,  skew: -0.09 },
  perfect:     { text: 'PERFECT!',     colors: ['#ffffff', '#fff0a4', '#ffb924'], glow: '#ffc830', big: false, flare: true,  skew: -0.08 },
  nice:        { text: 'NICE!',        colors: ['#ffffff', '#b2fcff', '#28e8ff'], glow: '#00f0ff', big: false, flare: false, skew: -0.06 },
  greatPose:   { text: 'GREAT POSE!',  colors: ['#ffffff', '#fff2aa', '#ffc230'], glow: '#ffd240', big: false, flare: true,  skew: -0.08 },
  oops:        { text: 'OOPS!',        colors: ['#fff0f4', '#ff98b0', '#ff4d74'], glow: '#ff355e', big: false, flare: false, skew:  0.04 },
  flowUp:      { text: 'FLOW UP!',     colors: ['#ffffff', '#ffc4f6', '#ff3ed6'], glow: '#ff2bd6', big: false, flare: true,  skew: -0.09 },
  jump:        { text: 'JUMP!',        colors: ['#ffffff', '#ffec98', '#ffad1f'], glow: '#ffb820', big: false, flare: false, skew: -0.08 },
  superStomp:  { text: 'SUPER STOMP!', colors: ['#ffffff', '#a8ffd0', '#1ce880'], glow: '#28f08a', big: false, flare: true,  skew: -0.08 },
  spread:      { text: 'WIDE OPEN!',   colors: ['#ffffff', '#fff2a8', '#ffc430'], glow: '#ffd240', big: false, flare: true,  skew: -0.08 },
  slice:       { text: 'SWIPE!',       colors: ['#ffffff', '#a8fcff', '#00e8ff'], glow: '#00f0ff', big: false, flare: false, skew: -0.10 },
  chime:       { text: 'SPARKLE!',     colors: ['#ffffff', '#ffd0f8', '#ff5ce4'], glow: '#ff4be0', big: false, flare: true,  skew: -0.07 },
};

function bakeWordTexture(spec) {
  const W = 640, H = 200;
  return canvasTex(W, H, (g, w, h) => {
    g.clearRect(0, 0, w, h);

    // Subtle crisp horizontal light-streak flare behind hero callouts (zero bulky boxes!)
    if (spec.flare) {
      const gr = g.createLinearGradient(w * 0.08, 0, w * 0.92, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.5, spec.glow);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.save();
      g.globalAlpha = 0.34;
      g.fillStyle = gr;
      g.fillRect(w * 0.08, h * 0.51, w * 0.84, 3);
      g.restore();
    }

    const baseSize = spec.big ? (spec.text.length === 1 ? 152 : 114) : 84;
    drawStudioText(g, spec.text, w * 0.5, h * 0.52, {
      size: baseSize,
      weight: 900,
      italic: true,
      skew: spec.skew ?? -0.07,
      tracking: spec.text.length === 1 ? 0 : (spec.big ? 5 : 3),
      maxW: w - 68,
      colors: spec.colors,
      glow: spec.glow,
      glowBlur: spec.big ? 24 : 18,
      extrude: spec.big ? 5 : 3.5,
      strokeAlpha: 0.52,
      sheen: true,
    });
  });
}

const POP_POOL = 10;

export function createPopups(free, clip = m => m) {
  const textures = {};
  for (const k in POPUP_SPECS) textures[k] = bakeWordTexture(POPUP_SPECS[k]);

  const geo = new PlaneGeometry(1, 200 / 640);
  const slots = [];
  for (let i = 0; i < POP_POOL; i++) {
    const mat = clip(new MeshBasicMaterial({
      map: textures.perfect,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false,
    }));
    const mesh = new Mesh(geo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 9;
    free.add(mesh);
    slots.push({
      mesh, mat, on: false, age: 0, life: 0.75, baseW: 0.42, rise: 0.22,
      tilt: 0, x: 0, y: 0, z: 0,
    });
  }
  let cursor = 0;
  let tiltFlip = 1;
  const _eye = new Vector3(0, 0, 1.2);

  return {
    spawn(key, x, y, z, width = 0.44, life = 0.72, rise = 0.20) {
      const tex = textures[key];
      if (!tex) return;
      const spec = POPUP_SPECS[key];
      const s = slots.find(q => !q.on) ?? slots[cursor++ % POP_POOL];
      s.on = true; s.age = 0; s.life = life; s.baseW = width; s.rise = rise;
      s.x = x; s.y = y; s.z = z;
      // Subtle playful tilt kick on action callouts; keep countdown dead-level
      s.tilt = spec?.big ? 0 : (0.055 * tiltFlip);
      tiltFlip = -tiltFlip;
      s.mat.map = tex;
      s.mat.opacity = 1;
      s.mesh.visible = true;
    },
    clear() {
      for (const s of slots) { s.on = false; s.mesh.visible = false; }
    },
    update(dt, eyePos) {
      if (eyePos) _eye.copy(eyePos);
      for (const s of slots) {
        if (!s.on) continue;
        s.age += dt;
        const u = s.age / s.life;
        if (u >= 1) { s.on = false; s.mesh.visible = false; continue; }
        // Crisp joyful spring overshoot on appear -> silky airy float -> clean fade out
        const pop = u < 0.14
          ? (0.35 + 0.86 * (u / 0.14))
          : (1.21 - 0.21 * Math.min(1, (u - 0.14) / 0.20));
        const fade = u < 0.62 ? 1 : Math.max(0, 1 - (u - 0.62) / 0.38);
        const w = s.baseW * pop;
        const easeRise = 1 - (1 - u) * (1 - u);
        s.mesh.position.set(s.x, s.y + s.rise * easeRise, s.z);
        s.mesh.scale.set(w, w, 1);
        s.mesh.lookAt(_eye);
        if (s.tilt) s.mesh.rotateZ(s.tilt * (1 - Math.min(1, u * 2.2)));
        s.mat.opacity = fade;
      }
    },
    counts() {
      let n = 0;
      for (const s of slots) if (s.on) n++;
      return n;
    },
    dispose() {
      for (const s of slots) { s.mesh.removeFromParent(); s.mat.dispose(); }
      geo.dispose();
      for (const k in textures) textures[k].dispose();
    },
  };
}
