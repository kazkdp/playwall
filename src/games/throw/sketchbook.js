// Open sketchbook wall for Throw! (replaces the old pencil book.js, portal tear.js,
// and floating HUD board).
// - Displays varied-size sketched outlines of all creatures on the current spread.
// - Creatures peel physically off their outline into 3D paper flight (no pencil, no portal),
//   either in gentle waves or immediately when poked by hand on the page!
// - Returning coloured creatures stamp back onto their outline with rich duo-tone
//   watercolour washes and procedural species patterns (matching their 3D markings).
// - Handwritten page score (got / total), page number, and generous 3:00 timer are
//   drawn right on the sketchbook page itself.
// - Completing a page flips a real 3D paper sheet across the gutter to the next spread.
import {
  Group, Mesh, PlaneGeometry, MeshBasicMaterial, MeshStandardMaterial,
  CanvasTexture, SRGBColorSpace, DoubleSide, Color,
} from '@iwsdk/core';
import { rand, clamp01, easeOutBack, sfx, RAINBOW, animateSpillIn } from '../kit.js';
import { OUTLINES, accentColorFor } from './paper-roster.js';
import { splatCanvases } from './splash.js';

export const PEEL_T = 0.42;

const css = c => '#' + new Color(c).getHexString();

// Species-specific 2D markings clipped inside the painted silhouette (px coords, +y down, r radius)
function drawSpeciesMarkings(g, kind, r, accCss) {
  g.fillStyle = accCss;
  g.strokeStyle = accCss;
  g.globalAlpha = 0.86;
  if (kind === 'plane') {
    // Nose dart + wingtip racing stripes
    g.beginPath(); g.arc(r * 0.82, 0, r * 0.28, 0, Math.PI * 2); g.fill();
    g.lineWidth = Math.max(2, r * 0.09);
    g.beginPath();
    g.moveTo(-r * 0.85, -r * 0.45); g.lineTo(-r * 0.15, -r * 0.18);
    g.moveTo(-r * 0.78, r * 0.42); g.lineTo(-r * 0.15, r * 0.16);
    g.stroke();
  } else if (kind === 'butterfly') {
    // Wingtip margins + twin Monarch eyespots + hindwing dots
    for (const sx of [-1, 1]) {
      g.beginPath(); g.arc(sx * r * 0.82, -r * 0.42, r * 0.26, 0, Math.PI * 2); g.fill();
      g.lineWidth = Math.max(1.8, r * 0.065);
      g.beginPath(); g.arc(sx * r * 0.48, -r * 0.34, r * 0.16, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(sx * r * 0.34, r * 0.42, r * 0.10, 0, Math.PI * 2); g.fill();
    }
  } else if (kind === 'crane') {
    // Chiyogami diagonal wing stripes + bright crown/beak
    g.beginPath(); g.arc(r * 0.06, -r * 0.78, r * 0.26, 0, Math.PI * 2); g.fill();
    g.lineWidth = Math.max(1.8, r * 0.065);
    for (let k = -2; k <= 2; k++) {
      g.beginPath();
      g.moveTo(-r * 0.9, -r * 0.25 + k * r * 0.16);
      g.lineTo(r * 0.95, -r * 0.65 + k * r * 0.16);
      g.stroke();
    }
  } else if (kind === 'manta') {
    // Reef constellation spots + swept wingtip trim
    const spots = [[-0.28, -0.10], [0.28, -0.10], [0, -0.24], [-0.46, 0.02], [0.46, 0.02], [-0.18, 0.14], [0.18, 0.14], [0, 0.02]];
    for (const [ux, uy] of spots) {
      g.beginPath(); g.arc(ux * r, uy * r, r * 0.065, 0, Math.PI * 2); g.fill();
    }
    for (const sx of [-1, 1]) {
      g.beginPath(); g.arc(sx * r * 0.90, 0, r * 0.22, 0, Math.PI * 2); g.fill();
    }
  } else if (kind === 'bat') {
    // Ear tips + scalloped wing-rib crescents
    for (const sx of [-1, 1]) {
      g.beginPath(); g.arc(sx * r * 0.18, -r * 0.46, r * 0.14, 0, Math.PI * 2); g.fill();
      g.lineWidth = Math.max(1.8, r * 0.06);
      g.beginPath(); g.arc(sx * r * 0.56, 0, r * 0.28, -Math.PI * 0.7, Math.PI * 0.5); g.stroke();
    }
  } else if (kind === 'dragonfly') {
    // Ringed needle abdomen + stained-glass wingtip bars
    g.lineWidth = Math.max(2, r * 0.07);
    for (let y = 0.10; y <= 0.85; y += 0.18) {
      g.beginPath(); g.moveTo(-r * 0.14, y * r); g.lineTo(r * 0.14, y * r); g.stroke();
    }
    for (const sx of [-1, 1]) {
      g.fillRect(sx > 0 ? r * 0.68 : -r * 0.96, -r * 0.55, r * 0.28, r * 0.78);
    }
  } else if (kind === 'jellyfish') {
    // Alternating pleated lampshade wedges
    for (const ux of [-0.48, -0.14, 0.18, 0.50]) {
      g.beginPath();
      g.moveTo(0, -r * 0.88);
      g.lineTo((ux - 0.13) * r, -r * 0.10);
      g.lineTo((ux + 0.13) * r, -r * 0.10);
      g.closePath();
      g.fill();
    }
  } else if (kind === 'pterodactyl') {
    // Prehistoric crest blaze + double wingtip warpaint
    g.beginPath(); g.arc(0, -r * 0.56, r * 0.22, 0, Math.PI * 2); g.fill();
    for (const sx of [-1, 1]) {
      g.beginPath(); g.arc(sx * r * 0.88, r * 0.02, r * 0.24, 0, Math.PI * 2); g.fill();
    }
  } else if (kind === 'shuriken') {
    // Opposing two-tone pinwheel quadrants + center star
    g.fillRect(0, -r, r, r);
    g.fillRect(-r, 0, r, r);
    g.fillStyle = '#fffdf6';
    g.beginPath(); g.arc(0, 0, r * 0.18, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

// Draw one creature outline/fill onto any 2D context centered at (cx, cy) with radius `r` (px) and `rot` (rad)
export function drawCreatureArt(g, kind, cx, cy, r, rot, {
  mode = 'on_page', colors = null, rainbow = false, sectionColors = null,
  targetColor = null, targetColors = null,
} = {}) {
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
  const outlineHex = idx => {
    if (art.sections && targetColors?.[idx] != null) return css(targetColors[idx]);
    if (targetColor != null) return css(targetColor);
    return null;
  };

  if (mode === 'on_page') {
    // Crisp white paper cutout sitting on the page with a thin coloured ink outline indicating capture colour!
    g.save();
    g.shadowColor = 'rgba(65, 45, 25, 0.25)';
    g.shadowBlur = Math.max(3, r * 0.15);
    g.shadowOffsetX = r * 0.045;
    g.shadowOffsetY = r * 0.055;
    g.fillStyle = '#fffdf8';
    for (const p of polys) { trace(p); g.closePath(); g.fill(); }
    g.restore();
    g.lineWidth = Math.max(2.0, r * 0.036);
    g.lineJoin = 'round'; g.lineCap = 'round';
    polys.forEach((p, idx) => {
      g.strokeStyle = outlineHex(idx) ?? 'rgba(46, 44, 58, 0.88)';
      trace(p); g.closePath(); g.stroke();
    });
    g.strokeStyle = 'rgba(70, 68, 86, 0.36)';
    g.lineWidth = Math.max(1.0, r * 0.018);
    for (const c of art.creases ?? []) { trace(c); g.stroke(); }
  } else if (mode === 'out') {
    // Creature has peeled off: leave a thin coloured dotted outline on the page!
    g.lineWidth = Math.max(1.8, r * 0.030);
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.setLineDash([Math.max(4, r * 0.09), Math.max(3, r * 0.06)]);
    polys.forEach((p, idx) => {
      g.strokeStyle = outlineHex(idx) ?? 'rgba(85, 76, 68, 0.42)';
      g.globalAlpha = outlineHex(idx) ? 0.72 : 0.45;
      trace(p); g.closePath(); g.stroke();
    });
    g.setLineDash([]);
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(95, 86, 78, 0.16)';
    g.lineWidth = Math.max(1.0, r * 0.015);
    for (const c of art.creases ?? []) { trace(c); g.stroke(); }
  } else if (mode === 'colored') {
    // Returned in full patterned duo-tone watercolour!
    const mainCol = colors?.[0] ?? 0xff4081;
    const accCol = accentColorFor(mainCol);
    // Soft watercolour paper bloom underneath
    g.save();
    g.shadowColor = css(mainCol);
    g.shadowBlur = Math.max(6, r * 0.22);
    g.globalAlpha = 0.28;
    g.fillStyle = css(mainCol);
    for (const p of polys) { trace(p); g.closePath(); g.fill(); }
    g.restore();

    if (art.sections && sectionColors) {
      art.sections.forEach((p, idx) => {
        const col = sectionColors[idx] ?? mainCol;
        const secAcc = accentColorFor(col);
        g.save();
        trace(p); g.closePath(); g.clip();
        g.fillStyle = css(col);
        g.globalAlpha = 0.90;
        g.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
        // Dragon scale chevron bands inside each section
        g.strokeStyle = css(secAcc);
        g.lineWidth = Math.max(2, r * 0.055);
        g.globalAlpha = 0.85;
        for (let k = -4; k <= 4; k++) {
          g.beginPath();
          g.moveTo(k * r * 0.24 - r * 0.12, -r);
          g.lineTo(k * r * 0.24 + r * 0.18, r);
          g.stroke();
        }
        g.restore();
      });
    } else if (rainbow) {
      const grad = g.createLinearGradient(-r, -r * 0.6, r, r * 0.6);
      RAINBOW.forEach((c, i) => grad.addColorStop(i / (RAINBOW.length - 1), css(c)));
      g.save();
      g.beginPath();
      for (const p of polys) {
        p.forEach(([x, y], i) => { if (i === 0) g.moveTo(x * r, -y * r); else g.lineTo(x * r, -y * r); });
        g.closePath();
      }
      g.clip();
      g.fillStyle = grad;
      g.globalAlpha = 0.90;
      g.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
      drawSpeciesMarkings(g, kind, r, '#ffffff');
      g.restore();
    } else {
      g.save();
      g.beginPath();
      for (const p of polys) {
        p.forEach(([x, y], i) => { if (i === 0) g.moveTo(x * r, -y * r); else g.lineTo(x * r, -y * r); });
        g.closePath();
      }
      g.clip();
      const grad = g.createLinearGradient(-r * 0.8, -r * 0.8, r * 0.8, r * 0.8);
      grad.addColorStop(0, css(mainCol));
      grad.addColorStop(1, css(mainCol));
      g.fillStyle = grad;
      g.globalAlpha = 0.90;
      g.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
      drawSpeciesMarkings(g, kind, r, css(accCol));
      // Paper crease highlight wash
      g.fillStyle = 'rgba(255,255,255,0.16)';
      if (polys[0]) { trace(polys[0]); g.closePath(); g.fill(); }
      g.restore();
    }
    // Jellyfish coloured trailing ribbons
    if (kind === 'jellyfish') {
      g.strokeStyle = css(rainbow ? 0xffd43b : accCol);
      g.lineWidth = Math.max(2.2, r * 0.05);
      g.lineCap = 'round';
      for (const c of (art.creases ?? []).slice(5)) { trace(c); g.stroke(); }
    }
    // Dragon dorsal spine accents
    if (kind === 'dragon' && sectionColors) {
      g.strokeStyle = css(accentColorFor(sectionColors[0] ?? mainCol));
      g.lineWidth = Math.max(2.2, r * 0.045);
      g.lineCap = 'round';
      for (const c of (art.creases ?? []).slice(1)) { trace(c); g.stroke(); }
    }
    // Crisp dark ink outline & fold lines
    g.strokeStyle = 'rgba(34, 30, 46, 0.92)';
    g.lineWidth = Math.max(2.0, r * 0.038);
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const p of polys) { trace(p); g.closePath(); g.stroke(); }
    g.strokeStyle = 'rgba(34, 30, 46, 0.36)';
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
    for (const side of [0, 1]) {
      for (let i = 0; i < 6; i++) {
        const x = side ? PX - 3 - i * 3.2 : 3 + i * 3.2;
        bg.strokeStyle = `rgba(110,80,45,${.22 - i * .03})`;
        bg.lineWidth = 1;
        bg.beginPath(); bg.moveTo(x, 6 + i * 2); bg.lineTo(x, PY - 6 - i * 2); bg.stroke();
      }
    }
    bg.strokeStyle = 'rgba(110,80,45,0.18)';
    bg.lineWidth = 2;
    for (const y of [3, PY - 3]) {
      bg.beginPath();
      bg.moveTo(0, y);
      bg.quadraticCurveTo(gx * .5, y + (y < PY / 2 ? 5 : -5), gx, y);
      bg.quadraticCurveTo(gx * 1.5, y + (y < PY / 2 ? 5 : -5), PX, y);
      bg.stroke();
    }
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
    sg.beginPath(); sg.arc(px, p1, Math.max(2, w * k * .38), 0, Math.PI * 2); gFill(sg);
    dirty = true;
  }
  function gFill(g) { g.fill(); }

  // Find an unpeeled slot on the page when the player pokes/touches the sketchbook
  function slotAt(x, y, pad = 0.03) {
    let best = null, bd = 99;
    for (const s of slots) {
      if (s.state !== 'on_page') continue;
      const d = Math.hypot(x - s.x, y - s.y);
      if (d <= s.r * 1.15 + pad && d < bd) { bd = d; best = s; }
    }
    return best;
  }

  function drawHandwrittenHud() {
    const scale = Math.min(PX / 1024, PY / 600);
    const padX = 40 * scale, padY = 28 * scale;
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

    const rx = PX - padX;
    const sec = Math.max(0, Math.ceil(hud.timeLeft));
    const minStr = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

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

    wg.strokeStyle = hud.complete ? '#ff4081' : 'rgba(65, 56, 48, 0.45)';
    wg.lineWidth = 2.4 * scale;
    wg.beginPath();
    wg.moveTo(rx - 156 * scale, padY + 50 * scale);
    wg.quadraticCurveTo(rx - 86 * scale, padY + 55 * scale, rx - 12 * scale, padY + 49 * scale);
    wg.stroke();

    if (hud.over && !hud.complete) {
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
    wg.globalAlpha = 0.80;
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
        targetColor: s.targetColor,
        targetColors: s.targetColors,
      });
    }
    drawHandwrittenHud();
    wallTex.needsUpdate = true;
    dirty = false;
  }

  // ---- 3D Peel-off cutout animation ----
  const peelGroup = new Group();
  free.add(peelGroup);
  const peels = [];
  function peel(slot) {
    const CPX = 192;
    const c = document.createElement('canvas');
    c.width = c.height = CPX;
    drawCreatureArt(c.getContext('2d'), slot.kind, CPX / 2, CPX / 2, CPX * 0.42, slot.rot, {
      mode: 'on_page',
      targetColor: slot.targetColor,
      targetColors: slot.targetColors,
    });
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    const mat = new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false });
    const size = slot.r * 2.35;
    const hinge = new Group();
    const side = slot.x < 0 ? -1 : 1;
    hinge.position.set(slot.x + side * slot.r * 0.55, slot.y - slot.r * 0.45, 0.004);
    peelGroup.add(hinge);
    const mesh = new Mesh(new PlaneGeometry(size, size), mat);
    mesh.position.set(-side * slot.r * 0.55, slot.r * 0.45, 0);
    mesh.renderOrder = 5;
    hinge.add(mesh);
    peels.push({ hinge, mesh, mat, tex, side, t: 0 });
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
      drawCreatureArt(c.getContext('2d'), slot.kind, CPX / 2, CPX / 2, CPX * 0.42, slot.rot, {
        mode: 'on_page',
        targetColor: slot.targetColor,
        targetColors: slot.targetColors,
      });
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
  flipGeo.translate(PW / 4, 0, 0);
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
    for (let i = peels.length - 1; i >= 0; i--) {
      const p = peels[i];
      p.t += dt;
      const k = clamp01(p.t / PEEL_T);
      const e = easeOutBack(k);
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
    if (flip) {
      flip.t += dt;
      const k = clamp01(flip.t / flip.dur);
      const smooth = k * k * (3 - 2 * k);
      flipHinge.rotation.y = -smooth * Math.PI;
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
    setPage, setHud, markDirty, peel, turnPage, slotAt, spillIn,
    paintSplat, paintDot, paintDrip, inWall,
    clearEffects, update, dispose,
    get turning() { return !!flip; },
    get slots() { return slots; },
  };
}
