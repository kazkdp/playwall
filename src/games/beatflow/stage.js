// Beat Flow's wall: a midnight-indigo stage backdrop (z = 0.001), a
// beat-reactive radial equalizer round the launch ring (the dark portal
// everything streams out of), and the score board (SCORE, STREAK with five
// flow pips, BEST, and a thin song-progress line). The equalizer is one
// InstancedMesh; the board is one canvas, redrawn only when it changes.
import { InstancedMesh, PlaneGeometry, MeshBasicMaterial, Mesh, AdditiveBlending, DynamicDrawUsage, Color } from '@iwsdk/core';
import { canvasTex, backdrop, textures } from '../kit.js';
import { hue } from './logic.js';

export function stageBackdrop(PW, PH) {
  return backdrop(PW, PH, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h * 0.55, 10, w / 2, h * 0.5, Math.max(w, h) * 0.75);
    gr.addColorStop(0, '#1d1450'); gr.addColorStop(0.45, '#110c33'); gr.addColorStop(1, '#05040f');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // a faint perspective dance floor grid in the lower half, a starry upper half
    g.strokeStyle = 'rgba(140,120,255,.10)'; g.lineWidth = 2;
    for (let i = -12; i <= 12; i++) { g.beginPath(); g.moveTo(w / 2 + i * w * 0.012, h * 0.55); g.lineTo(w / 2 + i * w * 0.11, h); g.stroke(); }
    for (let k = 0; k < 9; k++) { const y = h * 0.55 + (h * 0.45) * (k / 8) ** 1.8; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#fff';
    for (let i = 0; i < 160; i++) { const x = (i * 197) % w, y = (i * 89) % (h * 0.5), s = 1 + (i % 3); g.globalAlpha = 0.15 + (i % 6) * 0.08; g.fillRect(x, y, s, s); }
    g.globalAlpha = 1;
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  }, 1536);
}

const BARS = 48;
// The equalizer and the launch ring, centred at (cx, cy) on the wall.
export function createEqualizer(parent, PW, PH) {
  const geo = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const mat = new MeshBasicMaterial({ map: textures().glow, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const bars = new InstancedMesh(geo, mat, BARS);
  bars.instanceMatrix.setUsage(DynamicDrawUsage); bars.setColorAt(0, new Color()); bars.instanceColor.setUsage(DynamicDrawUsage);
  bars.frustumCulled = false; bars.renderOrder = 2; bars.position.z = 0.003; parent.add(bars);
  const ringGeo = new PlaneGeometry(1, 1);
  const ringMat = new MeshBasicMaterial({ map: textures().ring, color: 0x8a7bff, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const ring = new Mesh(ringGeo, ringMat); ring.position.z = 0.004; ring.renderOrder = 2; parent.add(ring);
  const holeTex = canvasTex(128, 128, g => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 63); gr.addColorStop(0, 'rgba(0,0,0,.95)'); gr.addColorStop(0.7, 'rgba(0,0,0,.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const holeMat = new MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, toneMapped: false });
  const hole = new Mesh(ringGeo, holeMat); hole.position.z = 0.002; hole.renderOrder = 1; parent.add(hole);
  const arr = bars.instanceMatrix.array, col = bars.instanceColor.array, rgb = [0, 0, 0];
  const R0 = Math.min(PW, PH) * 0.2;
  let gold = 0;
  return {
    flashGold() { gold = 1; },
    // cx, cy: centre on the wall; kick 0..1 (just hit), energy 0..1 (riding,
    // flow), flow 0..4, t: time
    update(dt, cx, cy, kick, energy, flow, t) {
      gold = Math.max(0, gold - dt * 1.2);
      const r0 = R0 * (1 + kick * 0.08);
      for (let i = 0; i < BARS; i++) {
        const a = i / BARS * Math.PI * 2;
        const wave = 0.5 + 0.5 * Math.sin(t * 3.1 + i * 0.7) * Math.sin(t * 1.7 - i * 0.31);
        const len = R0 * (0.12 + kick * 0.55 * (0.6 + 0.4 * Math.sin(i * 2.3)) + energy * 0.5 * wave + flow * 0.06 + gold * 0.6);
        const ca = Math.cos(a), sa = Math.sin(a), wdt = R0 * 0.09;
        // bar along the radius: x axis = tangent * width, y axis = radial * length
        const o = i * 16;
        arr[o] = -sa * wdt; arr[o + 1] = ca * wdt; arr[o + 2] = 0; arr[o + 3] = 0;
        arr[o + 4] = ca * len; arr[o + 5] = sa * len; arr[o + 6] = 0; arr[o + 7] = 0;
        arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = 1; arr[o + 11] = 0;
        arr[o + 12] = cx + ca * r0; arr[o + 13] = cy + sa * r0; arr[o + 14] = 0; arr[o + 15] = 1;
        hue(0.72 - 0.25 * energy + (flow >= 3 ? i / BARS + t * 0.1 : 0) * (flow >= 3 ? 1 : 0), 0.9, 0.55, rgb);
        const k = 0.35 + kick * 0.5 + energy * 0.3;
        col[i * 3] = (rgb[0] + (1 - rgb[0]) * gold * 0.2 + gold) * k; col[i * 3 + 1] = (rgb[1] + gold * 0.8) * k; col[i * 3 + 2] = rgb[2] * (1 - gold * 0.7) * k;
      }
      bars.instanceMatrix.needsUpdate = true; bars.instanceColor.needsUpdate = true;
      const s = R0 * 2 * (1.0 + kick * 0.12);
      ring.position.x = hole.position.x = cx; ring.position.y = hole.position.y = cy;
      ring.scale.set(s, s, 1); hole.scale.set(s * 1.05, s * 1.05, 1);
      ringMat.color.setHex(gold > 0.05 ? 0xffd34d : 0x8a7bff).multiplyScalar(0.6 + kick * 0.8 + gold);
    },
    dispose() {
      bars.removeFromParent(); ring.removeFromParent(); hole.removeFromParent();
      bars.dispose(); geo.dispose(); mat.dispose(); ringGeo.dispose(); ringMat.dispose(); holeMat.dispose(); holeTex.dispose();
    },
  };
}

// The score board high on the wall.
export function createHud(PW, PH) {
  const w = Math.min(PW * 0.9, 1.0, PH * 0.3 * 4), h = w / 4;
  const W = 1024, H = 256;
  const tex = canvasTex(W, H, () => {}), g = tex.image.getContext('2d');
  const geo = new PlaneGeometry(w, h);
  const mat = new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
  const mesh = new Mesh(geo, mat);
  mesh.position.set(0, PH / 2 - h / 2 - Math.min(0.03, PH * 0.04), 0.005);
  mesh.renderOrder = 3;
  let key = '';
  const FLOW_C = ['#8a7bff', '#00f0ff', '#ff2bd6', '#ffd34d', '#ffffff'];
  function draw(s) {
    const prog = Math.round((s.progress ?? 0) * 60);
    const k = `${s.phase}|${s.score}|${s.streak}|${s.best}|${s.flow}|${s.newBest}|${prog}`;
    if (k === key) return; key = k;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(8,6,24,.84)'; g.beginPath(); g.roundRect(8, 8, W - 16, H - 16, 56); g.fill();
    g.lineWidth = 6; g.strokeStyle = FLOW_C[s.flow] + 'aa'; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const col = (x, label, value, c, big = 96) => {
      g.font = '800 34px system-ui, sans-serif'; g.fillStyle = 'rgba(200,190,255,.75)'; g.fillText(label, x, 58);
      g.font = `900 ${big}px system-ui, sans-serif`; g.fillStyle = '#fff'; g.shadowColor = c; g.shadowBlur = 26; g.fillText(String(value), x, 140, 300); g.shadowBlur = 0;
    };
    if (s.phase !== 'over') {
      col(190, 'SCORE', s.score, '#00f0ff');
      col(W / 2, 'STREAK', s.streak, FLOW_C[s.flow]);
      for (let i = 0; i < 4; i++) {
        g.beginPath(); g.arc(W / 2 - 54 + i * 36, 204, 11, 0, 7);
        g.fillStyle = i < s.flow ? FLOW_C[i + 1] : 'rgba(255,255,255,.12)'; g.fill();
      }
      col(W - 190, 'BEST', s.best, '#ffd34d', 80);
      // song progress
      g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(90, H - 30, W - 180, 6);
      g.fillStyle = FLOW_C[s.flow]; g.fillRect(90, H - 30, (W - 180) * Math.min(1, s.progress ?? 0), 6);
    } else {
      col(W / 2 - 150, 'SCORE', s.score, s.newBest ? '#ffd34d' : '#00f0ff', 120);
      col(W - 200, s.newBest ? 'NEW BEST!' : 'BEST', s.best, '#ffd34d', 90);
      g.font = '800 30px system-ui, sans-serif'; g.fillStyle = 'rgba(255,211,77,.9)'; g.fillText('clap the gold ball to dance again', W / 2, H - 36);
    }
    tex.needsUpdate = true;
  }
  return {
    mesh, draw, width: w, height: h,
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); tex.dispose(); },
  };
}
