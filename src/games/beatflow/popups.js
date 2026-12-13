// Beat Flow's lightweight in-world floating 3D popups:
//   Pre-bakes crisp minimal single/short arcade words once at startup ('3', '2',
//   '1', 'DANCE!', 'PERFECT!', 'NICE!', 'GREAT POSE!', 'OOPS!', 'FLOW UP!',
//   'JUMP!', 'SUPER STOMP!') into a reusable 10-slot camera-facing billboard pool
//   with bouncy pop-in, upward drift, and zero per-frame allocations.
import { Mesh, PlaneGeometry, MeshBasicMaterial, DoubleSide, Vector3 } from '@iwsdk/core';
import { canvasTex } from '../kit.js';

const POPUP_SPECS = {
  '3':         { text: '3',          color: '#7df7ff', glow: '#00f0ff', big: true },
  '2':         { text: '2',          color: '#d89bff', glow: '#b04dff', big: true },
  '1':         { text: '1',          color: '#ff9ce8', glow: '#ff2bd6', big: true },
  dance:       { text: 'DANCE!',     color: '#fff6b8', glow: '#ffc830', big: true },
  perfect:     { text: 'PERFECT!',   color: '#fff6b8', glow: '#ffc830', big: false },
  nice:        { text: 'NICE!',      color: '#9bfbff', glow: '#00f0ff', big: false },
  greatPose:   { text: 'GREAT POSE!',color: '#fff6b8', glow: '#ffc830', big: false },
  oops:        { text: 'OOPS!',       color: '#ff96aa', glow: '#ff355e', big: false },
  flowUp:      { text: 'FLOW UP!',    color: '#ffe6ff', glow: '#ff2bd6', big: false },
  jump:        { text: 'JUMP!',       color: '#fff6b8', glow: '#ffb820', big: false },
  superStomp:  { text: 'SUPER STOMP!',color: '#b8ffd0', glow: '#38ff7a', big: false },
};

function bakeWordTexture(spec) {
  const W = 512, H = 160;
  return canvasTex(W, H, (g, w, h) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const fontSize = spec.big ? (spec.text.length === 1 ? 124 : 96) : 74;
    g.font = `900 ${fontSize}px system-ui, sans-serif`;
    // Soft luminous outer halo stroke
    g.lineJoin = 'round';
    g.lineWidth = 14;
    g.strokeStyle = spec.glow;
    g.globalAlpha = 0.42;
    g.strokeText(spec.text, w * 0.5, h * 0.52);
    // Crisp dark contrast outline so words stay razor-sharp over bright neon rails
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(10,6,24,0.85)';
    g.globalAlpha = 0.9;
    g.strokeText(spec.text, w * 0.5, h * 0.52);
    // Bright glowing text fill
    g.globalAlpha = 1;
    g.shadowColor = spec.glow;
    g.shadowBlur = 18;
    g.fillStyle = spec.color;
    g.fillText(spec.text, w * 0.5, h * 0.52);
    g.shadowBlur = 0;
  });
}

const POP_POOL = 10;

export function createPopups(free, clip = m => m) {
  const textures = {};
  for (const k in POPUP_SPECS) textures[k] = bakeWordTexture(POPUP_SPECS[k]);

  const geo = new PlaneGeometry(1, 160 / 512);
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
      x: 0, y: 0, z: 0,
    });
  }
  let cursor = 0;
  const _eye = new Vector3(0, 0, 1.2);

  return {
    spawn(key, x, y, z, width = 0.44, life = 0.72, rise = 0.20) {
      const tex = textures[key];
      if (!tex) return;
      const s = slots.find(q => !q.on) ?? slots[cursor++ % POP_POOL];
      s.on = true; s.age = 0; s.life = life; s.baseW = width; s.rise = rise;
      s.x = x; s.y = y; s.z = z;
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
        // Snappy spring overshoot on appear -> gentle upward drift -> clean fade out
        const pop = u < 0.16 ? (0.4 + 0.78 * (u / 0.16)) : (1.18 - 0.18 * Math.min(1, (u - 0.16) / 0.18));
        const fade = u < 0.62 ? 1 : Math.max(0, 1 - (u - 0.62) / 0.38);
        const w = s.baseW * pop;
        s.mesh.position.set(s.x, s.y + s.rise * (1 - (1 - u) * (1 - u)), s.z);
        s.mesh.scale.set(w, w, 1);
        s.mesh.lookAt(_eye);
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
