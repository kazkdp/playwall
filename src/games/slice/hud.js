// Fruit Slice wall pieces: the dark backdrop and the score board high on the
// wall (score, three glowing hearts, best). The board is one canvas plane,
// redrawn only when something on it changes. No words, just numbers and icons.
import { Mesh, PlaneGeometry, MeshBasicMaterial } from '@iwsdk/core';
import { canvasTex, backdrop } from '../kit.js';
import { streakMult } from './logic.js';

export function sliceBackdrop(PW, PH) {
  return backdrop(PW, PH, (g, w, h) => {
    // warm midnight wood: dark planks with a soft grain and a vignette
    g.fillStyle = '#17110f'; g.fillRect(0, 0, w, h);
    const planks = Math.max(4, Math.round(w / 260));
    for (let i = 0; i < planks; i++) {
      const x = i * w / planks, pw = w / planks;
      const gr = g.createLinearGradient(x, 0, x + pw, 0);
      const l = 20 + (i * 37 % 9);
      gr.addColorStop(0, `hsl(18,22%,${l * 0.42}%)`); gr.addColorStop(0.5, `hsl(20,20%,${l * 0.5}%)`); gr.addColorStop(1, `hsl(18,22%,${l * 0.4}%)`);
      g.fillStyle = gr; g.fillRect(x + 2, 0, pw - 4, h);
      g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 1, 0); g.lineTo(x + 1, h); g.stroke();
      g.strokeStyle = 'rgba(255,220,190,.035)'; g.lineWidth = 2;
      for (let k = 0; k < 14; k++) {
        const gx = x + pw * (0.1 + 0.8 * ((k * 53 + i * 17) % 100) / 100);
        g.beginPath(); g.moveTo(gx, 0);
        for (let y = 0; y <= h; y += 40) g.lineTo(gx + Math.sin(y / 120 + k + i) * 6, y);
        g.stroke();
      }
    }
    const v = g.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.7);
    v.addColorStop(0, 'rgba(60,30,40,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)');
    g.fillStyle = v; g.fillRect(0, 0, w, h);
    // a few faded old slash marks, a hint of what to do
    g.lineCap = 'round';
    for (const [x0, y0, x1, y1, c] of [[0.12, 0.72, 0.34, 0.5, '255,208,0'], [0.66, 0.78, 0.9, 0.56, '0,240,255'], [0.4, 0.86, 0.6, 0.7, '255,80,120']]) {
      for (const [lw, a] of [[26, 0.04], [8, 0.08]]) { g.strokeStyle = `rgba(${c},${a})`; g.lineWidth = lw; g.beginPath(); g.moveTo(x0 * w, y0 * h); g.quadraticCurveTo((x0 + x1) / 2 * w, (y0 + y1) / 2 * h - 30, x1 * w, y1 * h); g.stroke(); }
    }
  });
}

function heart(g, x, y, s, fill, glow) {
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100);
  g.beginPath(); g.moveTo(0, 30);
  g.bezierCurveTo(-70, -20, -40, -75, 0, -38);
  g.bezierCurveTo(40, -75, 70, -20, 0, 30); g.closePath();
  if (glow) { g.shadowColor = glow; g.shadowBlur = 40; }
  g.fillStyle = fill; g.fill(); g.shadowBlur = 0;
  g.lineWidth = 6; g.strokeStyle = glow ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.25)'; g.stroke();
  g.restore();
}
function trophy(g, x, y, s, lit) {
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100);
  if (lit) { g.shadowColor = '#ffd000'; g.shadowBlur = 40; }
  g.fillStyle = lit ? '#ffd000' : '#c9a227';
  g.beginPath(); g.moveTo(-34, -40); g.lineTo(34, -40); g.quadraticCurveTo(32, 10, 0, 18); g.quadraticCurveTo(-32, 10, -34, -40); g.fill();
  g.lineWidth = 9; g.strokeStyle = g.fillStyle; g.beginPath(); g.arc(-36, -20, 16, Math.PI * 0.5, Math.PI * 1.5); g.stroke(); g.beginPath(); g.arc(36, -20, 16, -Math.PI * 0.5, Math.PI * 0.5); g.stroke();
  g.fillRect(-8, 16, 16, 18); g.fillRect(-26, 32, 52, 12);
  g.restore();
}
function fruitIcon(g, x, y, s) {
  g.save(); g.translate(x, y);
  g.fillStyle = '#2f8a32'; g.beginPath(); g.arc(0, 0, s, 0, Math.PI); g.fill();
  g.fillStyle = '#c9f2a4'; g.beginPath(); g.arc(0, 0, s * 0.86, 0, Math.PI); g.fill();
  g.fillStyle = '#ff2448'; g.beginPath(); g.arc(0, 0, s * 0.78, 0, Math.PI); g.fill();
  g.fillStyle = '#1a0d10'; for (const a of [0.6, 1.2, 1.9, 2.5]) { g.beginPath(); g.ellipse(Math.cos(a) * s * 0.5, Math.sin(a) * s * 0.5, 4, 6, a, 0, 7); g.fill(); }
  g.restore();
}

// The score board. w: width (m); the board is 4:1.
export function createHud(PW, PH) {
  const w = Math.min(PW * 0.9, 0.95, PH * 0.3 * 4), h = w / 4;
  const W = 1024, H = 256;
  const tex = canvasTex(W, H, () => {}), g = tex.image.getContext('2d');
  const geo = new PlaneGeometry(w, h);
  const mat = new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
  const mesh = new Mesh(geo, mat);
  mesh.position.set(0, PH / 2 - h / 2 - Math.min(0.03, PH * 0.04), 0.004);
  mesh.renderOrder = 3;
  let key = '';
  function draw(s) {
    const over = s.phase === 'over';
    const mult = streakMult(s.streak || 0);
    const k = `${mult}|${s.score}|${s.best}|${s.lives}|${over}|${s.newBest}|${s.hurt > 0}`;
    if (k === key) return; key = k;
    g.clearRect(0, 0, W, H);
    // a rounded dark glass panel with a soft neon edge
    g.fillStyle = 'rgba(10,6,14,.82)'; g.beginPath(); g.roundRect(8, 8, W - 16, H - 16, 60); g.fill();
    g.lineWidth = 6; g.strokeStyle = s.hurt > 0 ? 'rgba(255,90,90,.9)' : 'rgba(255,208,0,.45)'; g.stroke();
    g.textBaseline = 'middle'; g.font = '900 120px system-ui, sans-serif';
    if (!over) {
      fruitIcon(g, 92, 118, 46);
      g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.shadowColor = '#00f0ff'; g.shadowBlur = 24; g.fillText(String(s.score), 156, 134); g.shadowBlur = 0;
      if (mult > 1) {
        // the streak multiplier rides just after the score, hotter as it climbs
        const x = 156 + g.measureText(String(s.score)).width + 14;
        g.font = '900 64px system-ui, sans-serif'; g.fillStyle = ['#ffffff', '#ffffff', '#7dfcff', '#ffd000', '#ff5ad1'][mult];
        g.shadowColor = g.fillStyle; g.shadowBlur = 28; g.fillText('x' + mult, x, 150); g.shadowBlur = 0;
        g.font = '900 120px system-ui, sans-serif';
      }
      for (let i = 0; i < 3; i++) heart(g, W / 2 - 110 + i * 110, 140, 88, i < s.lives ? '#ff3b6b' : 'rgba(255,255,255,.08)', i < s.lives ? '#ff3b6b' : null);
      trophy(g, W - 270, 132, 70, false);
      g.textAlign = 'right'; g.fillStyle = '#ffe680'; g.font = '900 96px system-ui, sans-serif'; g.fillText(String(s.best), W - 60, 134);
    } else {
      // round over: the final score big in the middle, the trophy lit for a new best
      fruitIcon(g, 200, 118, 52);
      g.textAlign = 'center'; g.font = '900 150px system-ui, sans-serif'; g.fillStyle = '#ffffff';
      g.shadowColor = s.newBest ? '#ffd000' : '#00f0ff'; g.shadowBlur = 40; g.fillText(String(s.score), W / 2, 136); g.shadowBlur = 0;
      trophy(g, W - 250, 132, s.newBest ? 92 : 64, s.newBest);
      g.textAlign = 'right'; g.fillStyle = s.newBest ? '#ffd000' : '#ffe680'; g.font = '900 80px system-ui, sans-serif'; g.fillText(String(s.best), W - 70, 134);
    }
    tex.needsUpdate = true;
  }
  return {
    mesh, draw, height: h, width: w,
    // where heart i sits on the wall (wall coordinates), for its burst when lost
    heartPos(i, out) { out.x = mesh.position.x + ((W / 2 - 110 + i * 110) / W - 0.5) * w; out.y = mesh.position.y + (0.5 - 140 / H) * h; out.z = 0.03; return out; },
    dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); tex.dispose(); },
  };
}
