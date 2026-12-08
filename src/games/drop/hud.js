// Terrarium Drop: the wall. A dark, cosy botanical backdrop (midnight slate
// with leaf silhouettes and faint fireflies) painted on the wall, a merge
// wheel showing all 9 fruits in size order with arrows (so the ladder is
// clear without words), a score panel (score and best, with a crown) and a
// ring where the next fruit waits. Canvas art; redrawn only when it changes.
import { Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture, SRGBColorSpace } from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { drawFruitIcon, FRUIT_COLORS } from './fruits.js';

function lcg(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function hudLayout(PW, PH) {
  const m = Math.min(0.05, PW * 0.04);
  const wheelR = Math.max(0.08, Math.min(PH * 0.3, PW * 0.17, 0.2));
  const panelW = Math.min(PW * 0.42, 0.56), panelH = panelW * 0.3;
  return {
    m, wheelR,
    wheel: { x: -PW / 2 + m + wheelR, y: PH / 2 - m - wheelR },
    panel: { x: 0, y: PH / 2 - m - panelH / 2, w: panelW, h: panelH },
    next: { x: PW / 2 - m - wheelR * 0.62, y: PH / 2 - m - wheelR * 0.62, r: wheelR * 0.5 },
  };
}

export function createHud({ PW, PH, group }) {
  const L = hudLayout(PW, PH);
  const px = 2048, pxH = Math.round(px * PH / PW), k = px / PW;     // pixels per metre
  const toPx = (x, y) => [(x + PW / 2) * k, (PH / 2 - y) * k];
  let reached = 4;                                                   // highest tier seen (lights the wheel)

  function paint(g, w, h) {
    // midnight slate with a soft green-teal glow behind the bowl
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0d1418'); bg.addColorStop(1, '#121c1a');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const glow = g.createRadialGradient(w / 2, h * 0.75, 10, w / 2, h * 0.75, w * 0.5);
    glow.addColorStop(0, 'rgba(60,140,110,0.32)'); glow.addColorStop(1, 'rgba(60,140,110,0)');
    g.fillStyle = glow; g.fillRect(0, 0, w, h);
    // leaf silhouettes growing in from the edges
    const rnd = lcg(11);
    for (let i = 0; i < 46; i++) {
      const side = i % 4, t = rnd();
      const x = side === 0 ? rnd() * w * 0.12 : side === 1 ? w - rnd() * w * 0.12 : t * w;
      const y = side < 2 ? t * h : side === 2 ? h - rnd() * h * 0.12 : rnd() * h * 0.08;
      const s = (0.04 + rnd() * 0.07) * w * 0.5, a = rnd() * Math.PI * 2;
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = `rgba(${30 + rnd() * 30 | 0},${70 + rnd() * 50 | 0},${55 + rnd() * 30 | 0},${0.35 + rnd() * 0.3})`;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.5, -s * 0.35, s, 0); g.quadraticCurveTo(s * 0.5, s * 0.35, 0, 0); g.fill();
      g.strokeStyle = 'rgba(120,200,150,0.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(s * 0.9, 0); g.stroke();
      g.restore();
    }
    // faint fireflies
    for (let i = 0; i < 70; i++) {
      const x = rnd() * w, y = rnd() * h, r = 1.5 + rnd() * 3;
      const gg = g.createRadialGradient(x, y, 0, x, y, r * 4);
      gg.addColorStop(0, 'rgba(255,240,170,0.7)'); gg.addColorStop(1, 'rgba(255,240,170,0)');
      g.fillStyle = gg; g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
    }
    // the merge wheel: 9 fruits round a ring, biggest last, arrows between
    const [cx, cy] = toPx(L.wheel.x, L.wheel.y), R = L.wheelR * k * 0.74;
    g.strokeStyle = 'rgba(150,255,210,0.25)'; g.lineWidth = R * 0.05;
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    const ang = i => -Math.PI / 2 + i * Math.PI * 2 / 10;     // 9 fruits + a gap where the loop closes
    for (let i = 0; i < 8; i++) {
      const a0 = ang(i) + 0.17, a1 = ang(i + 1) - 0.17;
      g.strokeStyle = i < reached ? 'rgba(200,255,230,0.85)' : 'rgba(200,255,230,0.3)'; g.lineWidth = R * 0.04; g.lineCap = 'round';
      g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke();
      const ax = cx + Math.cos(a1) * R, ay = cy + Math.sin(a1) * R, tang = a1 + Math.PI / 2;
      g.beginPath(); g.moveTo(ax, ay);
      g.lineTo(ax - Math.cos(tang - 0.5) * R * 0.1, ay - Math.sin(tang - 0.5) * R * 0.1); g.moveTo(ax, ay);
      g.lineTo(ax - Math.cos(tang + 0.5) * R * 0.1, ay - Math.sin(tang + 0.5) * R * 0.1); g.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const fr = R * (0.13 + i * 0.022), x = cx + Math.cos(ang(i)) * R, y = cy + Math.sin(ang(i)) * R;
      g.globalAlpha = i <= reached ? 1 : 0.35;
      drawFruitIcon(g, x, y, fr, i, i <= reached ? 1 : 0);
      g.globalAlpha = 1;
    }
    // two watermelons -> a rainbow trophy in the middle
    drawFruitIcon(g, cx - R * 0.2, cy, R * 0.15, 8, 0.6);
    drawFruitIcon(g, cx + R * 0.2, cy, R * 0.15, 8, 0.6);
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = `bold ${R * 0.2 | 0}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('+', cx, cy);
    const sg = g.createLinearGradient(cx - R * 0.15, 0, cx + R * 0.15, 0);
    ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa'].forEach((c, i) => sg.addColorStop(i / 4, c));
    g.fillStyle = sg; star(g, cx, cy + R * 0.38, R * 0.14);
    // the next fruit's ring
    const [nx, ny] = toPx(L.next.x, L.next.y), nr = L.next.r * k;
    const ng = g.createRadialGradient(nx, ny, nr * 0.2, nx, ny, nr * 1.4);
    ng.addColorStop(0, 'rgba(120,255,210,0.25)'); ng.addColorStop(1, 'rgba(120,255,210,0)');
    g.fillStyle = ng; g.fillRect(nx - nr * 1.5, ny - nr * 1.5, nr * 3, nr * 3);
    g.strokeStyle = 'rgba(180,255,230,0.7)'; g.lineWidth = nr * 0.07;
    g.beginPath(); g.arc(nx, ny, nr, 0, Math.PI * 2); g.stroke();
    // a little arrow from the next ring down towards the bowl
    g.strokeStyle = 'rgba(180,255,230,0.45)'; g.lineWidth = nr * 0.06; g.setLineDash([nr * 0.12, nr * 0.12]);
    g.beginPath(); g.moveTo(nx - nr * 0.9, ny + nr * 0.9); g.quadraticCurveTo(nx - nr * 2.2, ny + nr * 2.6, w / 2 + nr * 0.8, h * 0.62); g.stroke();
    g.setLineDash([]);
  }
  const back = new Mesh(new PlaneGeometry(PW, PH), new MeshBasicMaterial({ map: canvasTex(px, pxH, paint), toneMapped: false }));
  back.position.z = 0.001;
  group.add(back);
  function repaint() {
    const tex = back.material.map, c = tex.image, g = c.getContext('2d');
    paint(g, c.width, c.height); tex.needsUpdate = true;
  }

  // score panel (its own small canvas, redrawn when the numbers change)
  const pc = document.createElement('canvas'); pc.width = 768; pc.height = Math.round(768 * L.panel.h / L.panel.w);
  const ptex = new CanvasTexture(pc); ptex.colorSpace = SRGBColorSpace;
  const panel = new Mesh(new PlaneGeometry(L.panel.w, L.panel.h), new MeshBasicMaterial({ map: ptex, transparent: true, depthWrite: false, toneMapped: false }));
  panel.position.set(L.panel.x, L.panel.y, 0.004); panel.renderOrder = 1;
  group.add(panel);
  let shown = { score: -1, best: -1, mood: '' };
  function drawPanel(score, best, mood) {
    const g = pc.getContext('2d'), w = pc.width, h = pc.height;
    g.clearRect(0, 0, w, h);
    const r = h * 0.3;
    g.fillStyle = mood === 'over' ? 'rgba(40,18,14,0.88)' : 'rgba(8,22,20,0.85)';
    rr(g, 4, 4, w - 8, h - 8, r); g.fill();
    g.strokeStyle = mood === 'best' ? '#ffd43b' : mood === 'over' ? '#ff9a5a' : 'rgba(150,255,210,0.8)'; g.lineWidth = 6;
    rr(g, 4, 4, w - 8, h - 8, r); g.stroke();
    g.textBaseline = 'middle'; g.textAlign = 'left';
    // score: big and white
    g.fillStyle = '#ffffff'; g.font = `bold ${h * 0.62 | 0}px sans-serif`;
    g.shadowColor = 'rgba(150,255,210,0.9)'; g.shadowBlur = 18;
    g.fillText(String(score), w * 0.06, h * 0.54);
    g.shadowBlur = 0;
    // best: a crown and the number, gold
    const bx = w * 0.62;
    g.fillStyle = '#ffd43b';
    crown(g, bx, h * 0.5, h * 0.22);
    g.font = `bold ${h * 0.36 | 0}px sans-serif`;
    g.fillText(String(best), bx + h * 0.3, h * 0.54);
    ptex.needsUpdate = true;
  }

  return {
    layout: L,
    setScore(score, best, mood = '') {
      if (shown.score === score && shown.best === best && shown.mood === mood) return;
      shown = { score, best, mood }; drawPanel(score, best, mood);
    },
    reach(tier) { if (tier > reached) { reached = tier; repaint(); } },
    panel,
    dispose() { back.geometry.dispose(); back.material.map.dispose(); back.material.dispose(); panel.geometry.dispose(); ptex.dispose(); panel.material.dispose(); },
  };
}

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
function crown(g, x, y, s) {
  g.beginPath(); g.moveTo(x - s, y + s * 0.6); g.lineTo(x - s, y - s * 0.4); g.lineTo(x - s * 0.5, y + s * 0.05); g.lineTo(x, y - s * 0.7);
  g.lineTo(x + s * 0.5, y + s * 0.05); g.lineTo(x + s, y - s * 0.4); g.lineTo(x + s, y + s * 0.6); g.closePath(); g.fill();
}
export { FRUIT_COLORS };
