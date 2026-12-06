// Open sketchbook wall for Throw! (replaces the old pencil book.js, portal tear.js,
// and floating HUD board).
// - Displays varied-size sketched outlines of all creatures on the current spread.
// - Creatures peel physically off their outline into 3D paper flight (no pencil, no portal).
// - Returning coloured creatures lock back onto their outline in full watercolour/paint.
// - Handwritten page score (got / total), page number, and generous 3:00 timer are
//   drawn right on the sketchbook page itself.
// - Missed balls still splat paint onto the page underneath the outlines and header.
// - Completing a page flips a real 3D paper sheet across the gutter to the next spread.
import {
  Group, Mesh, PlaneGeometry, MeshBasicMaterial, MeshStandardMaterial,
  CanvasTexture, SRGBColorSpace, DoubleSide, Color,
} from '@iwsdk/core';
import { rand, clamp01, easeOutBack, sfx, RAINBOW, animateSpillIn } from '../kit.js';
import { OUTLINES } from './paper-roster.js';
import { splatCanvases } from './splash.js';

export const PEEL_T = 0.42;

const css = c => '#' + new Color(c).getHexString();

// Draw one creature outline/fill onto any 2D context centered at (cx, cy) with radius `r` (px) and `rot` (rad)
function drawCreatureArt(g, kind, cx, cy, r, rot, { mode = 'on_page', colors = null, rainbow = false, sectionColors = null } = {}) {
  const art = OUTLINES[kind] ?? OUTLINES.plane;
  g.save();
  g.translate(cx, cy);
  g.rotate(rot);
  const trace = pts => {
    g.beginPath();
    pts.forEach(([x, y], i) => {
      const px = x * r, py = -y * r;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    });
  };
  const polys = art.sections ?? [...(art.fill ?? []), ...(art.extra ?? [])];

  if (mode === 'on_page') {
    // Crisp white paper cutout sitting on the page with subtle lift shadow
    g.save();
    g.shadowColor = 'rgba(70, 50, 30, 0.22)';
    g.shadowBlur = Math.max(3, r * 0.14);
    g.shadowOffsetX = r * 0.04;
    g.shadowOffsetY = r * 0.05;
    g.fillStyle = '#fffdf8';
    for (const p of polys) { trace(p); g.closePath(); g.fill(); }
    g.restore();
    // Crisp graphite outline + light internal fold lines
    g.strokeStyle = 'rgba(46, 44, 58, 0.88)';
    g.lineWidth = Math.max(1.8, r * 0.036);
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const p of polys) { trace(p); g.closePath(); g.stroke(); }
    g.strokeStyle = 'rgba(70, 68, 86, 0.45)';
    g.lineWidth = Math.max(1.1, r * 0.02);
    for (const c of art.creases ?? []) { trace(c); g.stroke(); }
  } else if (mode === 'out') {
    // Creature has peeled off: leave a faint sketched dotted/pencil outline on the page
    g.strokeStyle = 'rgba(85, 76, 68, 0.36)';
    g.lineWidth = Math.max(1.4, r * 0.026);
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.setLineDash([Math.max(4, r * 0.09), Math.max(3, r * 0.07)]);
    for (const p of polys) { trace(p); g.closePath(); g.stroke(); }
    g.setLineDash([]);
    g.strokeStyle = 'rgba(95, 86, 78, 0.18)';
    g.lineWidth = Math.max(1.0, r * 0.016);
    for (const c of art.creases ?? []) { trace(c); g.stroke(); }
  } else if (mode === 'colored') {
    // Returned in full colour! Rich painterly fill + crisp inked outline
    if (art.sections && sectionColors) {
      art.sections.forEach((p, idx) => {
        const col = sectionColors[idx] ?? colors?.[0] ?? 0xff4081;
        trace(p); g.closePath();
        g.fillStyle = css(col);
        g.globalAlpha = 0.88;
        g.fill();
        g.globalAlpha = 1;
      });
    } else if (rainbow) {
      const grad = g.createLinearGradient(-r, -r * 0.6, r, r * 0.6);
      RAINBOW.forEach((c, i) => grad.addColorStop(i / (RAINBOW.length - 1), css(c)));
      g.fillStyle = grad;
      g.globalAlpha = 0.88;
      for (const p of polys) { trace(p); g.closePath(); g.fill(); }
      g.globalAlpha = 1;
    } else {
      const col = colors?.[0] ?? 0xff4081;
      g.fillStyle = css(col);
      g.globalAlpha = 0.86;
      for (const p of polys) { trace(p); g.closePath(); g.fill(); }
      g.globalAlpha = 1;
      // Subtle lighter highlight wash along one side so it reads like watercolour/cardstock
      g.fillStyle = 'rgba(255,255,255,0.18)';
      if (polys[0]) { trace(polys[0]); g.closePath(); g.fill(); }
    }
    // Crisp dark ink outline & fold lines
    g.strokeStyle = 'rgba(34, 30, 46, 0.92)';
    g.lineWidth = Math.max(2.0, r * 0.038);
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const p of polys) { trace(p); g.closePath(); g.stroke(); }
    g.strokeStyle = 'rgba(34, 30, 46, 0.35)';
    g.lineWidth = Math.max(1.2, r * 0.022);
    for (const c of art.creases ?? []) { trace(c); g.stroke(); }
  }
  g.restore();
}

export function createSketchbook({ PW, PH, group, free }) {
  const PX = 1024, PY = Math.round(PX * PH / PW);

  // Layer 1: static warm sketchbook paper + gutter + stacked edges + ribbon
  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = PX; baseCanvas.height = PY;
  const bg = baseCanvas.getContext('2d');
  function drawBasePaper() {
    const gr = bg.createRadialGradient(PX / 2, PY * .45, 40, PX / 2, PY / 2, PX * .75);
    gr.addColorStop(0, '#fffaf0');
    gr.addColorStop(1, '#ede1cb');
    bg.fillStyle = gr;
    bg.fillRect(0, 0, PX, PY);
    // Subtle paper fibres & grain
    let seed = 4242;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1400; i++) {
      const x = rnd() * PX, y = rnd() * PY, a = rnd() * Math.PI, l = 3 + rnd() * 11;
      bg.strokeStyle = `rgba(${rnd() < .5 ? '150,120,80' : '255,255,255'},${.04 + rnd() * .06})`;
      bg.lineWidth = .6 + rnd() * .8;
      bg.beginPath(); bg.moveTo(x, y); bg.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); bg.stroke();
    }
    for (let i = 0; i < 2400; i++) {
      bg.fillStyle = `rgba(120,90,50,${.02 + rnd() * .04})`;
      bg.fillRect(rnd() * PX, rnd() * PY, 1.5, 1.5);
    }
    // Shadowed center gutter
    const gx = PX / 2;
    const gut = bg.createLinearGradient(gx - PX * .085, 0, gx + PX * .085, 0);
    gut.addColorStop(0, 'rgba(90,60,30,0)');
    gut.addColorStop(.42, 'rgba(90,60,30,0.14)');
    gut.addColorStop(.5, 'rgba(70,45,20,0.30)');
    gut.addColorStop(.58, 'rgba(90,60,30,0.14)');
    gut.addColorStop(1, 'rgba(90,60,30,0)');
    bg.fillStyle = gut;
    bg.fillRect(gx - PX * .085, 0, PX * .17, PY);
    bg.strokeStyle = 'rgba(80,55,30,0.35)';
    bg.lineWidth = 1.5;
    bg.beginPath(); bg.moveTo(gx, 0); bg.lineTo(gx, PY); bg.stroke();
    // Stacked page edges at left and right
    for (const side of [0, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = side ? PX - 3 - i * 3.2 : 3 + i * 3.2;
        bg.strokeStyle = `rgba(110,80,45,${.22 - i * .03})`;
        bg.lineWidth = 1;
        bg.beginPath(); bg.moveTo(x, 6 + i * 2); bg.lineTo(x, PY - 6 - i * 2); bg.stroke();
      }
    }
    // Gentle curved top/bottom page edges
    bg.strokeStyle = 'rgba(110,80,45,0.18)';
    bg.lineWidth = 2;
    for (const y of [3, PY - 3]) {
      bg.beginPath();
      bg.moveTo(0, y);
      bg.quadraticCurveTo(gx * .5, y + (y < PY / 2 ? 5 : -5), gx, y);
      bg.quadraticCurveTo(gx * 1.5, y + (y < PY / 2 ? 5 : -5), PX, y);
      bg.stroke();
    }
    // Red silk bookmark ribbon near the top of the gutter
    bg.fillStyle = '#d23a4f';
    bg.beginPath();
    bg.moveTo(gx + 5, 0); bg.lineTo(gx + 20, 0);
    bg.quadraticCurveTo(gx + 30, PY * .18, gx + 42, PY * .26);
    bg.lineTo(gx + 34, PY * .28); bg.lineTo(gx + 28, PY * .25);
    bg.quadraticCurveTo(gx + 16, PY * .17, gx + 5, 0);
    bg.fill();
  }
  drawBasePaper();

  // Layer 2: missed-ball paint splats (cleared on each page turn)
  const splatCanvas = document.createElement('canvas');
  splatCanvas.width = PX; splatCanvas.height = PY;
  const sg = splatCanvas.getContext('2d');

  // Composite canvas shown on the wall mesh
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = PX; wallCanvas.height = PY;
  const wg = wallCanvas.getContext('2d');
  const wallTex = new CanvasTexture(wallCanvas);
  wallTex.colorSpace = SRGBColorSpace;
  wallTex.anisotropy = 8;
  const backdrop = new Mesh(new PlaneGeometry(PW, PH), new MeshBasicMaterial({ map: wallTex, toneMapped: false }));
  backdrop.position.z = .001;
  group.add(backdrop);

  const tint = document.createElement('canvas');
  tint.width = tint.height = 128;
  const tg2 = tint.getContext('2d');
  const inWall = (x, y) => Math.abs(x) < PW / 2 && Math.abs(y) < PH / 2;

  let slots = [];
  let hud = { page: 1, got: 0, total: 0, timeLeft: 180, started: false, over: false, complete: false };
  let lastHudKey = '';
  let dirty = true;

  function toPx(x, y) {
    return [(x / PW + 0.5) * PX, (0.5 - y / PH) * PY];
  }

  function paintSplat(x, y, color, sx, sy, rot, shape) {
    if (!inWall(x, y)) return false;
    tg2.globalCompositeOperation = 'source-over';
    tg2.clearRect(0, 0, 128, 128);
    tg2.drawImage(splatCanvases()[shape % 4], 0, 0);
    tg2.globalCompositeOperation = 'source-in';
    tg2.fillStyle = css(color);
    tg2.fillRect(0, 0, 128, 128);
    const [px, py] = toPx(x, y), k = PX / PW;
    sg.save();
    sg.translate(px, py);
    sg.rotate(-rot);
    sg.drawImage(tint, -sx * k / 2, -sy * k / 2, sx * k, sy * k);
    sg.restore();
    dirty = true;
    return true;
  }

  function paintDot(x, y, color, r) {
    const [px, py] = toPx(x, y), k = PX / PW;
    sg.fillStyle = css(color);
    sg.beginPath();
    sg.arc(px, py, Math.max(1, r * k), 0, Math.PI * 2);
    sg.fill();
    dirty = true;
  }

  function paintDrip(x, y0, y1, color, w) {
    const [px, p0] = toPx(x, y0), [, p1] = toPx(x, y1), k = PX / PW;
    sg.strokeStyle = css(color);
    sg.lineCap = 'round';
    sg.lineWidth = Math.max(2, w * k * .45);
    sg.beginPath(); sg.moveTo(px, p0); sg.lineTo(px, p1); sg.stroke();
    sg.fillStyle = css(color);
    sg.beginPath(); sg.arc(px, p1, Math.max(2, w * k * .38), 0, Math.PI * 2); sg.fill();
    dirty = true;
  }

  function drawHandwrittenHud() {
    const scale = Math.min(PX / 1024, PY / 600);
    const padX = 40 * scale, padY = 28 * scale;
    // Top-left: handwritten page label ("p. 1")
    wg.save();
    wg.fillStyle = 'rgba(62, 54, 48, 0.72)';
    wg.font = `italic 600 ${Math.round(28 * scale)}px "Comic Sans MS", "Bradley Hand", "Segoe Print", cursive, sans-serif`;
    wg.textAlign = 'left'; wg.textBaseline = 'top';
    wg.fillText(`p. ${hud.page}`, padX, padY);
    wg.strokeStyle = 'rgba(85, 72, 60, 0.35)';
    wg.lineWidth = 2 * scale;
    wg.beginPath();
    wg.moveTo(padX - 2, padY + 34 * scale);
    wg.quadraticCurveTo(padX + 34 * scale, padY + 38 * scale, padX + 74 * scale, padY + 33 * scale);
    wg.stroke();

    // Top-right: handwritten score tally ("3 / 8") + generous 3:00 timer written right on the page
    const rx = PX - padX;
    const sec = Math.max(0, Math.ceil(hud.timeLeft));
    const minStr = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

    // Light cream wash behind the handwritten corner so stray paint splats never obscure it
    wg.fillStyle = 'rgba(255, 250, 240, 0.78)';
    wg.beginPath();
    wg.roundRect(rx - 178 * scale, padY - 10 * scale, 186 * scale, 108 * scale, 16 * scale);
    wg.fill();
    wg.strokeStyle = 'rgba(72, 62, 52, 0.28)';
    wg.lineWidth = 2 * scale;
    wg.stroke();

    wg.textAlign = 'right'; wg.textBaseline = 'top';
    wg.fillStyle = hud.complete ? '#e8437f' : '#302a28';
    wg.font = `bold ${Math.round(46 * scale)}px "Comic Sans MS", "Bradley Hand", "Segoe Print", cursive, sans-serif`;
    wg.fillText(`${hud.got} / ${hud.total}`, rx - 10 * scale, padY - 2 * scale);

    // Handwritten wavy underline under the tally
    wg.strokeStyle = hud.complete ? '#ff4081' : 'rgba(65, 56, 48, 0.45)';
    wg.lineWidth = 2.4 * scale;
    wg.beginPath();
    wg.moveTo(rx - 156 * scale, padY + 50 * scale);
    wg.quadraticCurveTo(rx - 86 * scale, padY + 55 * scale, rx - 12 * scale, padY + 49 * scale);
    wg.stroke();

    if (hud.over && !hud.complete) {
      // Gentle sketched "next page" circular arrow when time finishes
      const ax = rx - 52 * scale, ay = padY + 74 * scale, ar = 15 * scale;
      wg.strokeStyle = '#2596e8'; wg.lineWidth = 4 * scale; wg.lineCap = 'round';
      wg.beginPath(); wg.arc(ax, ay, ar, -Math.PI * 0.15, Math.PI * 1.45); wg.stroke();
      wg.fillStyle = '#2596e8';
      wg.beginPath(); wg.moveTo(ax + 3 * scale, ay - ar - 7 * scale); wg.lineTo(ax + 15 * scale, ay - ar); wg.lineTo(ax + 3 * scale, ay - ar + 7 * scale); wg.fill();
      wg.fillStyle = '#2596e8';
      wg.font = `bold ${Math.round(22 * scale)}px "Comic Sans MS", "Segoe Print", cursive, sans-serif`;
      wg.fillText('next', rx - 78 * scale, padY + 62 * scale);
    } else if (hud.complete) {
      wg.fillStyle = '#e8437f';
      wg.font = `bold ${Math.round(24 * scale)}px "Comic Sans MS", "Segoe Print", cursive, sans-serif`;
      wg.fillText('★ done!', rx - 12 * scale, padY + 60 * scale);
    } else {
      wg.fillStyle = hud.started && sec <= 15 ? '#e8386d' : 'rgba(62, 54, 48, 0.78)';
      wg.font = `bold ${Math.round(28 * scale)}px "Comic Sans MS", "Segoe Print", cursive, sans-serif`;
      wg.fillText(hud.started ? minStr : '3:00', rx - 12 * scale, padY + 58 * scale);
    }
    wg.restore();
  }

  function redraw() {
    wg.clearRect(0, 0, PX, PY);
    wg.drawImage(baseCanvas, 0, 0);
    wg.save();
    wg.globalAlpha = 0.85;
    wg.drawImage(splatCanvas, 0, 0);
    wg.restore();
    const k = PX / PW;
    for (const s of slots) {
      if (s.spillHidden) continue;   // still flying out of the portal (spillIn)
      const [px, py] = toPx(s.x, s.y);
      drawCreatureArt(wg, s.kind, px, py, s.r * k, s.rot, {
        mode: s.state === 'colored' ? 'colored' : s.state === 'on_page' ? 'on_page' : 'out',
        colors: s.colors,
        rainbow: s.rainbow,
        sectionColors: s.sectionColors,
      });
    }
    drawHandwrittenHud();
    wallTex.needsUpdate = true;
    dirty = false;
  }

  // ---- 3D Peel-off cutout animation (replaces pencil drawing & portal) ----
  const peelGroup = new Group();
  free.add(peelGroup);
  const peels = [];
  function peel(slot) {
    // Render this creature's crisp cutout onto a small temporary plane hinged at one edge
    const CPX = 192;
    const c = document.createElement('canvas');
    c.width = c.height = CPX;
    drawCreatureArt(c.getContext('2d'), slot.kind, CPX / 2, CPX / 2, CPX * 0.42, slot.rot, { mode: 'on_page' });
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    const mat = new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false });
    const size = slot.r * 2.35;
    const hinge = new Group();
    // Hinge along the bottom-left edge so the paper peels diagonally up & out toward the player!
    const side = slot.x < 0 ? -1 : 1;
    hinge.position.set(slot.x + side * slot.r * 0.55, slot.y - slot.r * 0.45, 0.004);
    peelGroup.add(hinge);
    const mesh = new Mesh(new PlaneGeometry(size, size), mat);
    mesh.position.set(-side * slot.r * 0.55, slot.r * 0.45, 0);
    mesh.renderOrder = 5;
    hinge.add(mesh);
    peels.push({ hinge, mesh, mat, tex, side, t: 0 });
    // Soft crisp paper peel rustle
    sfx.noise({ type: 'bandpass', f: 1900, f2: 4200, q: 1.4, a: .006, d: .14, peak: .075 });
    dirty = true;
  }

  // ---- 0.19 Spill-Out: the page's creatures arc out of the portal ----
  // Each creature on the page flies out as a paper cutout from origin (the
  // portal the game opened from) to its outline, nearest first, and is
  // drawn onto the page as it lands. Cutouts live in `group`, so the
  // unfold window clips them like the page.
  const cards = [];
  function spillIn(origin) {
    const list = slots.filter(s => s.state === 'on_page');
    const meshes = list.map(slot => {
      const CPX = 128, c = document.createElement('canvas');
      c.width = c.height = CPX;
      drawCreatureArt(c.getContext('2d'), slot.kind, CPX / 2, CPX / 2, CPX * 0.42, slot.rot, { mode: 'on_page' });
      const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace;
      const size = slot.r * 2.35;
      const m = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false }));
      m.position.set(slot.x, slot.y, 0.006); m.renderOrder = 5;
      group.add(m); cards.push(m);
      slot.spillHidden = true;
      return m;
    });
    dirty = true;
    animateSpillIn(meshes, origin, {
      arc: 0.13,
      onLand: (m, i) => {
        list[i].spillHidden = false; dirty = true;
        dropCard(m);
        sfx.noise({ type: 'bandpass', f: 2200, f2: 3600, q: 1.4, a: .004, d: .07, peak: .03 });
      },
    });
  }
  function dropCard(m) {
    const i = cards.indexOf(m); if (i >= 0) cards.splice(i, 1);
    m.removeFromParent(); m.material.map.dispose(); m.material.dispose(); m.geometry.dispose();
  }

  // ---- 3D Page-turn sweep across the gutter ----
  const flipHinge = new Group();
  flipHinge.position.set(0, 0, 0.006);
  free.add(flipHinge);
  const flipGeo = new PlaneGeometry(PW / 2, PH, 10, 1);
  flipGeo.translate(PW / 4, 0, 0); // hinged cleanly at x = 0 (the gutter)
  const flipMat = new MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.9, side: DoubleSide });
  const flipMesh = new Mesh(flipGeo, flipMat);
  flipMesh.visible = false;
  flipMesh.renderOrder = 8;
  flipHinge.add(flipMesh);
  let flip = null;

  function turnPage(onMid) {
    flip = { t: 0, dur: 0.65, swapped: false, onMid };
    flipMesh.visible = true;
    flipHinge.rotation.y = 0;
    // Crisp paper page-turn whoosh
    sfx.noise({ type: 'bandpass', f: 1100, f2: 2800, q: 1.0, a: .02, d: .32, peak: .14 });
    sfx.noise({ type: 'highpass', f: 3200, q: .8, a: .04, d: .22, peak: .05, at: .08 });
  }

  function setPage(newSlots, pageNum) {
    slots = newSlots;
    sg.clearRect(0, 0, PX, PY);
    hud.page = pageNum;
    dirty = true;
  }

  function setHud(next) {
    const sec = Math.max(0, Math.ceil(next.timeLeft));
    const key = `${next.page}|${next.got}|${next.total}|${sec}|${next.started}|${next.over}|${next.complete}`;
    if (key === lastHudKey) return;
    lastHudKey = key;
    hud = { ...next };
    dirty = true;
  }

  function markDirty() { dirty = true; }

  function clearEffects() {
    for (const p of peels.splice(0)) {
      p.hinge.removeFromParent();
      p.mesh.geometry.dispose();
      p.mat.dispose();
      p.tex.dispose();
    }
    flip = null;
    flipMesh.visible = false;
  }

  function update(dt) {
    // Update active peel-off cutouts
    for (let i = peels.length - 1; i >= 0; i--) {
      const p = peels[i];
      p.t += dt;
      const k = clamp01(p.t / PEEL_T);
      const e = easeOutBack(k);
      // Peel lifts forward (+z) and curls smoothly away from the page
      p.hinge.rotation.x = e * 0.95;
      p.hinge.rotation.y = -p.side * e * 0.72;
      p.hinge.position.z = 0.004 + k * 0.045;
      p.mat.opacity = 1 - clamp01((p.t - PEEL_T * 0.55) / (PEEL_T * 0.45));
      if (p.t >= PEEL_T) {
        p.hinge.removeFromParent();
        p.mesh.geometry.dispose();
        p.mat.dispose();
        p.tex.dispose();
        peels.splice(i, 1);
      }
    }
    // Update 3D page turn animation
    if (flip) {
      flip.t += dt;
      const k = clamp01(flip.t / flip.dur);
      const smooth = k * k * (3 - 2 * k);
      flipHinge.rotation.y = -smooth * Math.PI;
      // Subtle paper arch lift while sweeping across
      flipHinge.position.z = 0.006 + Math.sin(smooth * Math.PI) * 0.035;
      if (!flip.swapped && k >= 0.5) {
        flip.swapped = true;
        flip.onMid?.();
      }
      if (k >= 1) {
        flip = null;
        flipMesh.visible = false;
      }
    }
    if (dirty) redraw();
  }

  function dispose() {
    clearEffects();
    for (const m of cards.slice()) dropCard(m);
    peelGroup.removeFromParent();
    flipHinge.removeFromParent();
    flipGeo.dispose();
    flipMat.dispose();
    backdrop.removeFromParent();
    backdrop.geometry.dispose();
    backdrop.material.dispose();
    wallTex.dispose();
  }

  return {
    setPage, setHud, markDirty, peel, turnPage, spillIn,
    paintSplat, paintDot, paintDrip, inWall,
    clearEffects, update, dispose,
    get turning() { return !!flip; },
    get slots() { return slots; },
  };
}
