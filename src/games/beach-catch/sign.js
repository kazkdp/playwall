// Beach Catch: the pass counter (Kas 2026-12-09: "the game should simply be about not dropping
// the ball and passing, so a counter should be up; if you drop, the counter starts again").
// A little driftwood sign hangs on two ropes just behind the glass in the top-left corner of the
// window, so it is always in view and never in the ball's path. Big painted number for the
// passes in a row, and a small gold star with the best run (kept in localStorage). The number
// pops when it grows and the sign swings gently when it starts again. Its canvas is redrawn only
// when the number changes. Round 4 (Kas: show the top score and update it every time it's
// beaten): the best run is as big as the count, under a gold star, and climbs live with the
// count once it is beaten; the first time in a run, set() reports a new best (the star glows).
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Group, Mesh, PlaneGeometry, BoxGeometry, CylinderGeometry, MeshBasicMaterial, CanvasTexture, SRGBColorSpace } from '@iwsdk/core';

const KEY = 'playwall_beach_best';
const store = () => { try { return window.localStorage; } catch { return null; } };

export function createSign({ PW, PH }) {
  const root = new Group();
  const w = Math.min(0.36, PW * 0.3), h = w * 0.5;
  const own = [], materials = [];
  const mat = m => { own.push(m); materials.push(m); return m; };
  // hang from the top edge, inside the top-left corner
  root.position.set(-PW / 2 + w / 2 + 0.05, PH / 2 - 0.02, -0.1);
  const swing = new Group(); root.add(swing);

  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let tex = null;
  if (canvas) { canvas.width = 256; canvas.height = 128; tex = new CanvasTexture(canvas); tex.colorSpace = SRGBColorSpace; own.push(tex); }
  let best = Number(store()?.getItem(KEY) ?? 0) || 0;
  let shown = -1, beaten = false;
  function draw(n) {
    if (!canvas) return;
    const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
    // weathered plank
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#c9a77a'); gr.addColorStop(1, '#a8845a');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(90,60,30,0.35)'; g.lineWidth = 2;
    for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(0, i * H / 5 + Math.sin(i) * 3); g.bezierCurveTo(W * 0.3, i * H / 5 - 4, W * 0.7, i * H / 5 + 5, W, i * H / 5); g.stroke(); }
    g.strokeStyle = '#7a5532'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8);
    // the count (left) and the best run (right, on a gold star), split by a carved line
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const big = n >= 100 ? 64 : 84;
    g.font = `bold ${big}px system-ui, sans-serif`;
    g.lineWidth = 10; g.strokeStyle = '#ffffff'; g.strokeText(String(n), W * 0.3, H * 0.55);
    g.fillStyle = '#ff5a3c'; g.fillText(String(n), W * 0.3, H * 0.55);
    g.strokeStyle = 'rgba(90,60,30,0.6)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(W * 0.56, H * 0.16); g.lineTo(W * 0.56, H * 0.84); g.stroke();
    const sx = W * 0.78, sy = H * 0.52, r = 50;
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.5 : r; g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); }
    g.closePath(); g.fillStyle = beaten ? '#ffe680' : '#ffd23f'; g.fill(); g.strokeStyle = '#b8860b'; g.lineWidth = 4; g.stroke();
    g.font = `bold ${best >= 100 ? 30 : 40}px system-ui, sans-serif`;
    g.lineWidth = 6; g.strokeStyle = '#fff6d0'; g.strokeText(String(best), sx, sy + 4);
    g.fillStyle = '#6b3d10'; g.fillText(String(best), sx, sy + 4);
    if (tex) tex.needsUpdate = true;
  }

  const board = new Mesh(new BoxGeometry(w, h, 0.018), mat(new MeshBasicMaterial({ color: 0x8a6440 })));
  const face = new Mesh(new PlaneGeometry(w * 0.98, h * 0.96), mat(new MeshBasicMaterial({ map: tex, color: tex ? 0xffffff : 0xc9a77a })));
  face.position.z = 0.0095;
  const drop = 0.07;
  board.position.y = face.position.y = -drop - h / 2;
  const ropeMat = mat(new MeshBasicMaterial({ color: 0x6b5236 }));
  // both ropes in one geometry (one draw call)
  const ropeL = new CylinderGeometry(0.003, 0.003, drop, 5).translate(-w * 0.38, -drop / 2, 0);
  const ropeR = new CylinderGeometry(0.003, 0.003, drop, 5).translate(w * 0.38, -drop / 2, 0);
  const ropeGeo = mergeGeometries([ropeL, ropeR]);
  ropeL.dispose(); ropeR.dispose();
  own.push(board.geometry, face.geometry, ropeGeo);
  swing.add(new Mesh(ropeGeo, ropeMat));
  swing.add(board, face);
  draw(0); shown = 0;

  let pop = 0, sway = 0, swayV = 0;
  return {
    root, materials,
    get best() { return best; },
    // returns true the first time in a run that the best is beaten
    set(n) {
      if (n === shown) return false;
      let fresh = false;
      if (n === 0) beaten = false;
      if (n > best) {
        best = n; fresh = !beaten; beaten = true;
        try { store()?.setItem(KEY, String(best)); } catch { /* private mode */ }
      }
      if (n > shown) pop = 1; else swayV += 2.4;
      if (fresh) swayV += 1.6;
      shown = n;
      draw(n);
      return fresh;
    },
    update(dt) {
      pop = Math.max(0, pop - dt * 3.5);
      const s = 1 + Math.sin(pop * Math.PI) * 0.22;
      board.scale.setScalar(s); face.scale.setScalar(s);
      swayV += (-sway * 40 - swayV * 2.2) * dt; sway += swayV * dt;
      swing.rotation.z = sway * 0.25;
    },
    dispose() { for (const o of own) o.dispose?.(); },
  };
}
