// Beat Flow's stage pieces: the beat-reactive radial equalizer round the
// launch ring (at the far end of the tunnel, everything streams out of it),
// and the score board on the wall (SCORE, STREAK with five
// flow pips, BEST, and a thin song-progress line). The equalizer is one
// InstancedMesh; the board is one canvas, redrawn only when it changes.
import { GLOW } from './clip.js';
import { InstancedMesh, PlaneGeometry, MeshBasicMaterial, Mesh, DynamicDrawUsage, Color } from '@iwsdk/core';
import { canvasTex, textures } from '../kit.js';
import { hue } from './logic.js';

const BARS = 48;
// The equalizer and the launch ring, centred at (cx, cy) in its parent (round 2:
// at the far end of the tunnel). R0: ring radius; decorate(material): the
// tunnel's stencil tag.
export function createEqualizer(parent, R0, decorate = m => m) {
  const geo = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const mat = decorate(new MeshBasicMaterial({ map: textures().glow, transparent: true, ...GLOW, depthWrite: false, toneMapped: false }));
  const bars = new InstancedMesh(geo, mat, BARS);
  bars.instanceMatrix.setUsage(DynamicDrawUsage); bars.setColorAt(0, new Color()); bars.instanceColor.setUsage(DynamicDrawUsage);
  bars.frustumCulled = false; bars.renderOrder = 2; bars.position.z = 0.003; parent.add(bars);
  const ringGeo = new PlaneGeometry(1, 1);
  const ringMat = decorate(new MeshBasicMaterial({ map: textures().ring, color: 0x8a7bff, transparent: true, ...GLOW, depthWrite: false, toneMapped: false }));
  const ring = new Mesh(ringGeo, ringMat); ring.position.z = 0.004; ring.renderOrder = 2; parent.add(ring);
  const holeTex = canvasTex(128, 128, g => { const gr = g.createRadialGradient(64, 64, 4, 64, 64, 63); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.3, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const holeMat = decorate(new MeshBasicMaterial({ map: holeTex, color: 0x8a7bff, transparent: true, ...GLOW, depthWrite: false, toneMapped: false }));
  const hole = new Mesh(ringGeo, holeMat); hole.position.z = -0.02; hole.renderOrder = 1; parent.add(hole);
  const arr = bars.instanceMatrix.array, col = bars.instanceColor.array, rgb = [0, 0, 0];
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
        hue(0.72 - 0.25 * energy + (flow >= 3 ? i / BARS + t * 0.1 : 0), 0.9, 0.55, rgb);
        const k = 0.35 + kick * 0.5 + energy * 0.3;
        col[i * 3] = (rgb[0] + (1 - rgb[0]) * gold * 0.2 + gold) * k; col[i * 3 + 1] = (rgb[1] + gold * 0.8) * k; col[i * 3 + 2] = rgb[2] * (1 - gold * 0.7) * k;
      }
      bars.instanceMatrix.needsUpdate = true; bars.instanceColor.needsUpdate = true;
      const s = R0 * 2 * (1.0 + kick * 0.12);
      ring.position.x = hole.position.x = cx; ring.position.y = hole.position.y = cy;
      ring.scale.set(s, s, 1); hole.scale.set(s * 1.05, s * 1.05, 1);
      ringMat.color.setHex(gold > 0.05 ? 0xffd34d : 0x8a7bff).multiplyScalar(0.6 + kick * 0.8 + gold);
      holeMat.color.setHex(gold > 0.05 ? 0xffd34d : 0x8a7bff).multiplyScalar(0.35 + kick * 0.4 + energy * 0.3 + gold);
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
  mesh.position.set(0, PH / 2 - h / 2 - Math.min(0.015, PH * 0.02), 0.005);
  mesh.renderOrder = 3;
  let key = '';
  const FLOW_C = ['#8a7bff', '#00f0ff', '#ff2bd6', '#ffd34d', '#ffffff'];
  function draw(s) {
    const prog = Math.round((s.progress ?? 0) * 60);
    const k = `${s.phase}|${s.score}|${s.streak}|${s.best}|${s.flow}|${s.newBest}|${prog}`;
    if (k === key) return; key = k;
    g.clearRect(0, 0, W, H);
    if (s.phase === 'over') {
      g.fillStyle = 'rgba(8,6,24,.84)'; g.beginPath(); g.roundRect(8, 8, W - 16, H - 16, 56); g.fill();
      g.lineWidth = 6; g.strokeStyle = FLOW_C[s.flow] + 'aa'; g.stroke();
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const col = (x, label, value, c, big = 96) => {
      g.font = '800 34px system-ui, sans-serif'; g.fillStyle = 'rgba(200,190,255,.75)'; g.fillText(label, x, 58);
      g.font = `900 ${big}px system-ui, sans-serif`; g.fillStyle = '#fff'; g.shadowColor = c; g.shadowBlur = 26; g.fillText(String(value), x, 140, 300); g.shadowBlur = 0;
    };
    if (s.phase !== 'over') {
      // round 3: a slim strip along the top edge of the wall (the tunnel stays clear);
      // no board, just glowing numbers, the flow pips and the song's progress
      g.textBaseline = 'alphabetic';
      const num = (x, label, value, c, align) => {
        g.textAlign = align;
        g.font = '800 26px system-ui, sans-serif'; g.fillStyle = 'rgba(210,200,255,.8)'; g.fillText(label, x, 34);
        g.font = '900 60px system-ui, sans-serif'; g.fillStyle = '#fff'; g.shadowColor = c; g.shadowBlur = 22; g.fillText(String(value), x, 92); g.shadowBlur = 0;
      };
      num(70, 'SCORE', s.score, '#00f0ff', 'left');
      num(W - 70, 'BEST', s.best, '#ffd34d', 'right');
      g.textAlign = 'center';
      g.font = '900 54px system-ui, sans-serif'; g.fillStyle = FLOW_C[s.flow]; g.shadowColor = FLOW_C[s.flow]; g.shadowBlur = 20;
      g.fillText(s.streak > 0 ? `${s.streak}` : '', W / 2, 70); g.shadowBlur = 0;
      for (let i = 0; i < 4; i++) {
        g.beginPath(); g.arc(W / 2 - 54 + i * 36, 92, 8, 0, 7);
        g.fillStyle = i < s.flow ? FLOW_C[i + 1] : 'rgba(255,255,255,.15)'; g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(70, 112, W - 140, 4);
      g.fillStyle = FLOW_C[s.flow]; g.fillRect(70, 112, (W - 140) * Math.min(1, s.progress ?? 0), 4);
      g.textBaseline = 'middle';
    } else {
      col(W / 2 - 150, 'SCORE', s.score, s.newBest ? '#ffd34d' : '#00f0ff', 120);
      col(W - 200, s.newBest ? 'NEW BEST!' : 'BEST', s.best, '#ffd34d', 90);
      g.font = '800 30px system-ui, sans-serif'; g.fillStyle = 'rgba(255,211,77,.9)'; g.fillText('clap the gold ball to dance again', W / 2, H - 36);
    }
    tex.needsUpdate = true;
  }
  return {
    mesh, draw, width: w, height: h,
    // where the score number sits (wall coords), for the score sparks to fly to
    scoreAt(out) { return out.set(mesh.position.x - w / 2 + w * (150 / W), mesh.position.y + h / 2 - h * (70 / H), mesh.position.z); },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); tex.dispose(); },
  };
}
