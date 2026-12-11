// Points that pop up in the sky where you hit something ("+150 x3"), and the big end-of-run
// score board. Canvas-texture planes behind the glass (stencilled), a small fixed pool; a canvas
// is redrawn only when its pop starts, so there is no per-frame allocation.
import {
  Mesh, PlaneGeometry, MeshBasicMaterial, CanvasTexture, SRGBColorSpace,
} from '@iwsdk/core';

const POOL = 8;
const LIFE = 1.15;

function makeCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function outlinedText(g, text, x, y, size, fill) {
  g.font = `900 ${size}px system-ui, -apple-system, sans-serif`;
  g.lineJoin = 'round';
  g.lineWidth = size * 0.22;
  g.strokeStyle = 'rgba(20, 12, 40, 0.92)';
  g.strokeText(text, x, y);
  g.fillStyle = fill;
  g.fillText(text, x, y);
}

export function createScorePops({ parent, stencilIn }) {
  const geos = [];
  const mats = [];
  const texs = [];
  const popGeo = new PlaneGeometry(1.5, 0.56);
  geos.push(popGeo);

  const pops = [];
  for (let i = 0; i < POOL; i++) {
    const canvas = makeCanvas(256, 96);
    const tex = canvas ? new CanvasTexture(canvas) : null;
    if (tex) { tex.colorSpace = SRGBColorSpace; texs.push(tex); }
    const mat = stencilIn(new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    mats.push(mat);
    const mesh = new Mesh(popGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 20;
    parent.add(mesh);
    pops.push({ mesh, mat, canvas, tex, t: 0, active: false, x: 0, y: 0, z: 0, size: 1 });
  }
  let cursor = 0;

  // the end-of-run board: SCORE / BEST, centred in the sky
  const boardCanvas = makeCanvas(512, 256);
  const boardTex = boardCanvas ? new CanvasTexture(boardCanvas) : null;
  if (boardTex) { boardTex.colorSpace = SRGBColorSpace; texs.push(boardTex); }
  const boardMat = stencilIn(new MeshBasicMaterial({ map: boardTex, transparent: true, depthWrite: false, toneMapped: false }));
  mats.push(boardMat);
  const boardGeo = new PlaneGeometry(4.4, 2.2);
  geos.push(boardGeo);
  const board = new Mesh(boardGeo, boardMat);
  board.visible = false;
  board.renderOrder = 21;
  parent.add(board);
  let boardT = 0;

  /** "+150" (with "x3" when the combo multiplier is up) at a sky point. */
  function pop(x, y, z, points, mult = 1, color = '#ffe066') {
    const p = pops[cursor];
    cursor = (cursor + 1) % POOL;
    if (p.canvas) {
      const g = p.canvas.getContext('2d');
      g.clearRect(0, 0, 256, 96);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const big = mult > 1 ? 54 : 60;
      outlinedText(g, `+${points}`, mult > 1 ? 104 : 128, 50, big, color);
      if (mult > 1) outlinedText(g, `x${mult}`, 214, 52, 40, '#ff6bd6');
      p.tex.needsUpdate = true;
    }
    p.active = true;
    p.t = 0;
    p.x = x; p.y = y; p.z = z;
    p.size = points >= 500 ? 1.7 : points >= 150 ? 1.25 : 1;
    p.mesh.visible = true;
  }

  function showBoard(score, best, isBest) {
    if (boardCanvas) {
      const g = boardCanvas.getContext('2d');
      g.clearRect(0, 0, 512, 256);
      g.fillStyle = 'rgba(18, 24, 40, 0.72)';
      g.beginPath();
      g.roundRect?.(12, 12, 488, 232, 48);
      g.fill();
      g.strokeStyle = 'rgba(255, 212, 59, 0.95)';
      g.lineWidth = 6;
      g.stroke();
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      outlinedText(g, score.toLocaleString('en-US'), 256, 106, 104, '#ffe066');
      outlinedText(g, isBest ? 'NEW BEST!' : `BEST ${best.toLocaleString('en-US')}`, 256, 196, 44, isBest ? '#ff6bd6' : '#cfe8ff');
      boardTex.needsUpdate = true;
    }
    board.visible = true;
    boardT = 0;
  }

  function hideBoard() { board.visible = false; }

  function update(dt, framing) {
    for (const p of pops) {
      if (!p.active) continue;
      p.t += dt;
      const k = p.t / LIFE;
      if (k >= 1) { p.active = false; p.mesh.visible = false; continue; }
      const grow = k < 0.15 ? 0.6 + (k / 0.15) * 0.55 : 1.15 - Math.min(0.15, (k - 0.15) * 0.4);
      p.mesh.position.set(p.x, p.y + k * 0.7, p.z + 0.3);
      p.mesh.scale.setScalar(grow * p.size);
      p.mat.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    }
    if (board.visible) {
      boardT += dt;
      const s = boardT < 0.35 ? 0.4 + (boardT / 0.35) * 0.7 : 1.1 - Math.min(0.1, (boardT - 0.35) * 0.5);
      board.position.set(0, framing.centerY - 0.15 + Math.sin(boardT * 1.8) * 0.06, -6.6);
      board.scale.setScalar(s);
    }
  }

  function reapplyStencils() { for (const m of mats) stencilIn(m); }

  function dispose() {
    for (const p of pops) p.mesh.removeFromParent();
    board.removeFromParent();
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (const t of texs) t.dispose();
  }

  return { pop, showBoard, hideBoard, update, reapplyStencils, dispose };
}
